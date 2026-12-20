import {beforeAll,expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {decodeHue} from './hueDem'
import {buildGameRelief} from './gameRelief'
import {buildKhiemTerrain} from '../game/khiem-terrain'
import {waterFeatures} from '../game/water'
import {waters,nodes} from '../game/map'
import {createTerrain} from '../game/terrain'
import {anchors,geographic,project,hieuStops,hieuWaters,siteSurface,relief,unit} from '../game/hieu-plan'

let site,map,ground
beforeAll(async()=>{
 const dem=await decodeHue(Uint8Array.from(await readFile('hue_dem.tif')).buffer)
 const features=waterFeatures(waters)
 const park=buildKhiemTerrain(new Scene(),null,features,await readFile('viewer/public/height.bin'))
 const surface=buildGameRelief(dem,park.terrain,new Map(),features,undefined,relief)
 ground=surface.sample
 site=siteSurface(ground,true)
 map=createTerrain(new Map(),[],(x,z)=>features.some(f=>f.contains(x,z)),site.sample)
 return ()=>{park.terrain.dispose();surface.geometry.dispose()}
},20000)
it('keeps scale, rotation, asset coverage and the sacred axis',async()=>{
 expect(anchors.length).toBe(18)
 const gate=anchors[0]
 for(const a of anchors){
   const [x,z]=project(geographic(a.x,a.z))
   expect(x).toBeCloseTo(a.x,7)
   expect(z).toBeCloseTo(a.z,7)
   if(!a.yaw&&!a.asset.includes('tru_bieu')&&!['cau_ta_phu','cau_huu_bat'].includes(a.asset)){
     expect(Math.abs((x-gate.x)*gate.cos-(z-gate.z)*gate.sin)/unit).toBeLessThan(.002)
   }
   const glb=await readFile('game/models/hieu_lang/'+a.asset+'.glb')
   expect(glb.toString('ascii',0,4)).toBe('glTF')
   const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
   expect(doc.materials).toHaveLength(1)
   for(const mesh of doc.meshes)for(const p of mesh.primitives)expect(p.attributes.COLOR_0).toBeDefined()
 }
})
it('connects each visit and keeps pedestrians on the four decks',()=>{
 const start=nodes['lang-minh-mang']
 expect(map.clear(start)).toBe(true)
 for(const stop of hieuStops){
   expect(map.clear(stop.point),stop.name).toBe(true)
   const path=map.path(start,stop.point)
   expect(path.length,stop.name).toBeGreaterThan(0)
 }
 const lakes=waterFeatures(hieuWaters)
 const spans=site.objects.filter(a=>a.deck)
 expect(spans).toHaveLength(4)
 for(const a of spans){
   expect(lakes.some(l=>l.contains(a.x,a.z)&&l.level<a.y)).toBe(true)
   for(let j=-49;j<=49;j++){
     const d=a.depthUnit*a.deck[1]*j/100
     const p=[a.x+d*a.sin,a.z+d*a.cos]
     expect(map.clear(p)).toBe(true)
     expect(map.surface(p,100)).toBe('land')
     expect(site.sample(...p)).toBeCloseTo(a.y-a.grade*d,6)
   }
   expect(map.clear([a.x+.15*a.cos,a.z-.15*a.sin])).toBe(false)
 }
})
it('retains the DEM under lake masks and at the gate beside the bank',()=>{
 for(const a of site.objects){
   const zM=ground(a.x,a.z)/unit+5
   // The game grid and GeoTIFF have different pitch and triangle diagonals.
   expect(Math.abs(zM-a.dem),a.name).toBeLessThan(.5)
 }
 const last=site.objects.find(a=>a.radius)
 expect(map.clear([last.x,last.z])).toBe(false)
 // The gate itself closes the last half metre of the flight.
 for(let i=2;i<=32;i++){
   const d=(last.radius+i*.5)*last.u
   const p=[last.x+d*last.sin,last.z+d*last.cos]
   expect(site.sample(...p)).toBeCloseTo(last.y-i*.15*last.u,6)
   expect(site.land(...p)).toBeLessThan(site.sample(...p))
 }
})

it('matches in-game frontage of the corresponding Khiêm Lăng landmarks',async()=>{
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
 const {MeshoptDecoder}=await import('meshoptimizer/decoder')
 const {Box3,Vector3}=await import('three')
 const {step}=await import('../game/khiem-plan')
 const {zones}=JSON.parse(await readFile('viewer/public/layout.json','utf8'))
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 async function load(path){
   const buffer=Uint8Array.from(await readFile(path)).buffer
   return (await loader.parseAsync(buffer,'')).scene
 }
 const size=obj=>new Box3().setFromObject(obj,true).getSize(new Vector3())
 const palace=await load('viewer/public/zone_palace.glb')
 const tomb=await load('viewer/public/zone_tomb.glb')
 for(const [zone,key,id] of [
   ['palace','kct_khiem_cung_mon','dai_hong_mon'],
   ['palace','kct_hoa_khiem_dien','dien_sung_an'],
   ['tomb','kct_bi_dinh','bi_dinh']
 ]){
   const ref=(zone==='palace'?palace:tomb).getObjectByName(key)
   const [, , , , , ,scaleZ]=zones[zone][key][0]
   const width=size(ref).z*step*scaleZ
   const model=await load('game/models/hieu_lang/'+id+'.glb')
   const actual=size(model).x*anchors.find(a=>a.asset===id).u
   expect(Math.abs(actual/width-1),id).toBeLessThan(.05)
 }
})

it('keeps the expanded grounds playable and joins the bridge to the stone steps',async()=>{
 const {bounds}=await import('../game/terrain')
 const {areas,sitePoint}=await import('../game/hieu-plan')
 for(const {points} of areas)for(const [x,z] of points){
   expect(x).toBeGreaterThan(bounds.left)
   expect(x).toBeLessThan(bounds.right)
   expect(z).toBeGreaterThan(bounds.top)
   expect(z).toBeLessThan(bounds.bottom)
 }
 const bridge=site.objects.find(a=>a.landing),tomb=site.objects.find(a=>a.steps)
 const end=site.ramps.find(r=>r.landing)
 const distance=tomb.u*(tomb.radius+tomb.steps[1])
 expect(end.end[0]).toBeCloseTo(tomb.x+tomb.sin*distance,4)
 expect(end.end[1]).toBeCloseTo(tomb.z+tomb.cos*distance,4)
 expect(bridge.y+bridge.grade*bridge.deck[1]*bridge.depthUnit/2).toBeCloseTo(tomb.y-tomb.u*tomb.steps[2],6)
 for(const sign of [-1,1]){
   expect(map.line(sitePoint(140,14*sign),sitePoint(203,14*sign))).toBe(true)
 }
})
