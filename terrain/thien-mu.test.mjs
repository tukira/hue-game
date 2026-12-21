import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nearRoad,roadSegments,roadRadius} from '../game/placement'
import {nodes,waters,edges} from '../game/map'
import {waterFeatures} from '../game/water'
import {createTerrain} from '../game/terrain'
import {muSite,atMu,point,stops,hill} from '../game/thien-mu'
const site=muSite()
const water=waterFeatures(waters)
const terrain=createTerrain(new Map(),[],(x,z)=>water.some(w=>w.contains(x,z)),site.sample)
it('places the seven-tier tower inland on dry ground and resolves each pagoda model',async()=>{
 expect(site.objects).toHaveLength(17)
 for(const a of site.objects){
   expect(a.dem).toBeGreaterThan(0)
   expect(water.some(w=>w.contains(a.x,a.z)),a.name).toBe(false)
   const file=await readFile('game/models/thien_mu/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
   if(a.asset==='phuoc_duyen'){
     const doc=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)))
     expect(doc.nodes.filter(n=>n.name.startsWith('tang_'))).toHaveLength(7)
   }
 }
})
it('climbs the river stairway and passes through the three open arches',()=>{
 const start=nodes['chua-thien-mu']
 expect(Math.hypot(...point(0,0).map((v,i)=>v-start[i]))).toBeLessThan(.0001)
 for(let d=0;d<=20;d+=.25){
   expect(terrain.clear(point(0,d))).toBe(true)
   expect(hill(...point(0,d+.25))-hill(...point(0,d))).toBeLessThan(.006)
 }
 expect(hill(...point(0,18))).toBeCloseTo(6.6*.039,5)
 for(const u of [-4.2,0,4.2])expect(terrain.clear(point(u,52))).toBe(true)
 for(const [u,d] of [[2.5,52],[0,36],[0,91],[36,105]])expect(terrain.clear(point(u,d))).toBe(false)
})
it('connects all nine stops to the foot of the stairs',()=>{
 let prev=nodes['chua-thien-mu']
 expect(stops).toHaveLength(9)
 for(const stop of stops){
   expect(atMu(...stop.point)).toBe(true)
   expect(terrain.path(prev,stop.point).at(-1),stop.name).toEqual(stop.point)
   prev=stop.point
 }
 expect(terrain.path(prev,nodes['chua-thien-mu']).at(-1)).toEqual(nodes['chua-thien-mu'])
},30000)

it('keeps the hillside and rear enclosure clear of Lê Quang Quyền and An Ninh',()=>{
 const roads=roadSegments(edges,nodes)
 for(let d=2;d<=226;d+=2){
   for(const u of [-42,42]){
     const [x,z]=point(u,d)
     expect(nearRoad(roads,x,z,roadRadius),[u,d].join()).toBe(false)
     expect(terrain.clear([x,z])).toBe(true)
   }
 }
})
