import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {createTerrain} from '../game/terrain'
import {nodes,edges,waters} from '../game/map'
import {nearRoad,roadSegments,roadRadius} from '../game/placement'
import {waterFeatures} from '../game/water'
import {local} from '../game/citadel'
import {stops,thaiHoaSite,point,atThaiHoa} from '../game/thai-hoa'
const site=thaiHoaSite(()=>0)
const ponds=waterFeatures(waters).filter(w=>w.id.startsWith('Hồ Thái Dịch'))
const wet=(x,z)=>ponds.some(w=>w.contains(x,z))
const terrain=createTerrain(new Map(),[],wet,site.sample)
const start=nodes['dien-thai-hoa']
it('aligns the throne with Ngọ Môn and keeps both ponds and the side streets clear',async()=>{
 expect(ponds).toHaveLength(2)
 expect(site.objects).toHaveLength(3)
 const roads=roadSegments(edges,nodes)
 for(const a of site.objects){
   expect(local(a.x,a.z)[0]).toBeCloseTo(0,4)
   const file=await readFile('game/models/thai_hoa/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
   const gltf=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
   for(const mesh of gltf.meshes)for(const p of mesh.primitives){
     const {min,max}=gltf.accessors[p.attributes.POSITION]
     for(const x of [min[0],max[0]])for(const z of [min[2],max[2]]){
       const X=a.x+(x*a.cos+z*a.sin)*a.u,Z=a.z+(z*a.cos-x*a.sin)*a.u
       expect(wet(X,Z),mesh.name).toBe(false)
       // The audience court is itself part of the east-west pedestrian route.
       if(a.asset!=='dai_trieu_nghi')expect(nearRoad(roads,X,Z,roadRadius),mesh.name).toBe(false)
     }
   }
 }
})
it('connects the bridge and the two terraces to the open central doors',()=>{
 expect(atThaiHoa(...start)).toBe(true)
 expect(stops).toHaveLength(6)
 let prev=nodes['hoang-thanh-ngo-mon-02']
 for(const stop of stops){
   expect(atThaiHoa(...stop.point),stop.name).toBe(true)
   expect(terrain.path(prev,stop.point).at(-1),stop.name).toEqual(stop.point)
   expect(terrain.path(stop.point,start).at(-1),stop.name).toEqual(start)
   prev=stop.point
 }
 let h=0
 for(let v=44;v>=-4;v-=.125){
   const y=site.sample(...point(0,v))
   expect(y).toBeGreaterThanOrEqual(h-.001)
   h=y
 }
 expect(site.sample(...point(0,-7.3))).toBeNull()
 expect(site.sample(...point(5.18,18.2))).toBeNull()
 expect(site.sample(...point(4,8))).toBeNull()
},30000)
