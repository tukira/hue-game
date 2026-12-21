import {replacements} from '../game/imperial.js'
import {beforeAll, expect, it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {siteRelief} from '../game/site-relief'
import {decodeHue} from './hueDem'
import {buildGameRelief} from './gameRelief'
import {buildKhiemTerrain} from '../game/khiem-terrain'
import {waterFeatures} from '../game/water'
import {edges, nodes, places, profiles, waters} from '../game/map'
import {placeLandmarks, roadSegments} from '../game/placement'
import {buildRoads, junctions} from '../game/road-profiles'
import {floorSampler} from '../game/footing'
import {inMoat} from '../game/moat'
import {imperialFloor,layers} from '../game/imperial.js'
import {kienSite,atKien} from '../game/kien-trung.js'
import {thaiHoaSite,atThaiHoa} from '../game/thai-hoa.js'
import {palaceSite,atPalace} from '../game/an-dinh.js'
import {camSite,atCam} from '../game/phu-cam.js'
import {tuSite,atTu,withinTu} from '../game/tu-lang.js'
import {atDamTemple,withinDamTemple,damTempleSite} from '../game/tu-dam.js'
import {atMu,withinMu,muSite,hill} from '../game/thien-mu.js'
import {giaoSite,atGiao,withinGiao} from '../game/nam-giao.js'
import {xuongSite,atXuong,withinXuong} from '../game/xuong-lang.js'
import {thoSite,atTho,withinTho} from '../game/thien-tho.js'
import {atUng,withinUng,ungSurface} from '../game/ung-plan.js'
import {atHieu,within,siteSurface} from '../game/hieu-plan.js'
import {nearWall,inPalace,waterGates} from '../game/citadel'
import {allBridges} from '../game/moat'
import {createTerrain} from '../game/terrain'
import {laneLimit} from '../game/city-gate'
import {footAccess} from '../game/map'
import {deckHeight} from '../game/thanh-long'
import {canalRails} from '../game/canal-bridges'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const features = waterFeatures(waters)
const roads = roadSegments(edges,nodes)
const lots = placeLandmarks(places.filter(p=>!replacements.has(p.id)&&p.id!=='chuatudam'&&p.id!=='chuathienmu'&&p.id!=='langminhmang'&&p.id!=='dienkientrung'&&p.id!=='dienthaihoa'&&p.id!=='cungandinh'&&p.id!=='nhathophucam'&&p.id!=='langdongkhanh'&&p.id!=='dannamgiao'&&p.id!=='langthieutri'&&p.id!=='langgialong'&&p.id!=='langkhaidinh'),nodes,roads,(x,z)=>inMoat(x,z)||features.some(f=>f.contains(x,z)))
let khiem,survey, relief, dem

beforeAll(async()=>{
  const bytes = await readFile('hue_dem.tif')
  dem = await decodeHue(Uint8Array.from(bytes).buffer)
  const park = buildKhiemTerrain(new Scene(),null,features,await readFile('viewer/public/height.bin'))
  khiem=park;survey = park.terrain
  relief = buildGameRelief(dem,survey,lots,features,undefined,siteRelief)
  return ()=>{
    relief.geometry.dispose()
    survey.dispose()
  }
},30000)



it('leaves both lower rows of the actual Phẩm Sơn mesh clear of the crossing',async()=>{
 const bytes=await readFile('game/models/thai_hoa/dai_trieu_nghi.glb')
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
 const mesh=scene.getObjectByName('pham_son')
 thaiHoaSite(()=>0).prepareMesh(mesh)
 const pos=mesh.geometry.attributes.position
 let gap=Infinity
 for(let i=0;i<pos.count;i++)gap=Math.min(gap,Math.abs(pos.getZ(i)-32.3))
 expect(gap).toBeGreaterThan(1.3)
})

it('keeps paving above water, with consistent winding and clear travel lanes',()=>{
 const paving=buildRoads(roads,edges,junctions(edges),profiles,false,relief.sample)
 const floor=floorSampler(paving.geometry)
 const wet=(x,z)=>inMoat(x,z)||features.some(f=>f.contains(x,z))
 const groundAt=(x,z)=>withinMu(x,z)?hill(x,z):relief.sample(x,z)
 const temple=damTempleSite(groundAt),mu=muSite()
 const kien=kienSite(groundAt)
 const thai=thaiHoaSite(groundAt)
 const dinh=palaceSite(groundAt)
 const cam=camSite(groundAt)
 const tu=tuSite(groundAt)
 const giao=giaoSite(groundAt)
 const xuong=xuongSite(groundAt,true)
 const tho=thoSite(groundAt,true)
 const ung=ungSurface(true)
 const hieu=siteSurface(groundAt,true)
 function siteClearance(x,z){
   if(withinDamTemple(x,z))return temple.sample(x,z)
   if(withinMu(x,z))return mu.sample(x,z)
   const inside=imperialFloor(x,z)
   if(inside!==undefined)return inside
   if(atKien(x,z))return layers.royal?kien.sample(x,z):undefined
   if(atThaiHoa(x,z))return layers.court?thai.sample(x,z):undefined
   if(atPalace(x,z))return dinh.sample(x,z)
   if(atCam(x,z))return cam.sample(x,z)
   if(withinTu(x,z))return tu.sample(x,z)
   if(withinGiao(x,z))return giao.sample(x,z)
   if(withinXuong(x,z))return xuong.sample(x,z)
   if(withinTho(x,z))return tho.sample(x,z)
   const terrace=ung.sample(x,z)
   if(terrace!==undefined)return terrace
   const value=hieu.sample(x,z)
   return value===undefined?khiem.sample(x,z,true):value
 }

 const world=createTerrain(lots,[],wet,siteClearance)
 const pos=paving.geometry.attributes.position
 const is=paving.geometry.index.array
 const errors=new Set()
 function checkSurface(x,z,y){
   if(!Number.isFinite(x+z+y))errors.add('non-finite vertex')
   if(nearWall(x,z,0))errors.add('wall '+[x,z])
   if(inMoat(x,z)&&!allBridges.some(m=>{
     const dx=x-m.x,dz=z-m.z,s=dx*m.s+dz*m.c
     return s>=m.start-.04&&s<=m.end&&Math.abs(dx*m.c-dz*m.s)<=m.width/2+.001
   }))errors.add('moat '+[x,z])
   for(const f of features)if(f.contains(x,z)){
     if(!['Sông Hương','Sông Ngự Hà'].includes(f.id)||y<=(f.level??.008))errors.add(f.id+' '+[x,z])
   }
 }
 for(let i=0;i<pos.count;i++)checkSurface(pos.getX(i),pos.getZ(i),pos.getY(i))
 for(let k=0;k<is.length;k+=3){
   const [a,b,c]=is.subarray(k,k+3)
   const area=(pos.getX(b)-pos.getX(a))*(pos.getZ(c)-pos.getZ(a))-(pos.getZ(b)-pos.getZ(a))*(pos.getX(c)-pos.getX(a))
   if(!(area< -1e-10))errors.add('folded triangle '+k)
   const center=i=>(pos.getComponent(a,i)+pos.getComponent(b,i)+pos.getComponent(c,i))/3
   checkSurface(center(0),center(2),center(1))
 }
 const worldRiver=features.find(f=>f.id==='Sông Hương')
 const canal=features.find(f=>f.id==='Sông Ngự Hà')
 expect(canalRails).toHaveLength(12)
 for(const {x,z} of canalRails)expect(world.clear([x,z])).toBe(false)
 const checks=[...edges,...Object.entries(footAccess).map(([a,b])=>({a,b,walk:true}))]
 for(const {a,b,walk} of checks){
   const [x,z]=nodes[a],[u,v]=nodes[b],l=Math.hypot(u-x,v-z),n=Math.ceil(l/.035)
   const arch=waterGates.some(g=>g.arrival===a||g.arrival===b)
   const rails=canalRails.filter(r=>r.a===a&&r.b===b)
   let prev
   for(let j=0;j<=n;j++){
     const X=x+(u-x)*j/n,Z=z+(v-z)*j/n
     const limit=inPalace([X,Z])?.025:laneLimit(X,Z)
     for(const off of walk?[0]:[0,-limit,limit]){
       const p=X+off*(v-z)/l,q=Z-off*(u-x)/l
       if(!world.clear([p,q]))errors.add('blocked '+a+' '+b)
       if(walk)continue
       if(canal.contains(p,q)&&!arch&&rails.length!==2)errors.add('missing canal bridge '+a)
       if(worldRiver.contains(p,q)&&![a,b].some(id=>/^(cau-|le-loi-dap-da|dap-da-vi-da)/.test(id)))errors.add('river '+a+' '+b)
       if(off)continue
       const h=floor(p,q)
       if(!(h>.005))errors.add('gap '+a+' '+b)
       if(j&&Math.abs(prev-h)>(deckHeight(p,q)?.037:.012))errors.add('step '+a+' '+b)
       prev=h
     }
   }
 }
 paving.geometry.dispose()
 expect([...errors].slice(0,20)).toEqual([])
},30000)
