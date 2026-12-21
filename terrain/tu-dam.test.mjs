import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,edges,waters} from '../game/map'
import {roadSegments,clearRoads,nearRoad,roadRadius} from '../game/placement'
import {waterFeatures} from '../game/water'
import {createTerrain} from '../game/terrain'
import {damTempleSite,atDamTemple,stops} from '../game/tu-dam'
const site=damTempleSite(()=>0)
const roads=roadSegments(edges,nodes),water=waterFeatures(waters)
const terrain=createTerrain(new Map(),[],()=>false,site.sample)
it('keeps both Từ Đàm buildings on dry land clear of the junction',async()=>{
 expect(site.objects).toHaveLength(2)
 for(const a of site.objects){
   expect(a.dem).toBeGreaterThan(0)
   expect(terrain.clear([a.x,a.z])).toBe(false)
   expect(water.some(w=>w.contains(a.x,a.z))).toBe(false)
   expect(clearRoads(roads,a.x,a.z,a.width*a.u/2,a.depth*a.u/2,a.r),a.name).toBe(true)
   const file=await readFile('game/models/tu_dam/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
   const doc=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)))
   if(a.asset==='an_ton'){
     expect(doc.nodes.filter(n=>n.name.startsWith('an_ton_'))).toHaveLength(7)
     expect(Math.max(...doc.meshes.flatMap(m=>m.primitives.map(p=>doc.accessors[p.attributes.POSITION].max[1])))).toBeCloseTo(27)
   }
 }
 for(const p of site.areas[0].points)expect(nearRoad(roads,...p,roadRadius),p.join()).toBe(false)
})
it('connects the entrance and both viewing points',()=>{
 const start=nodes['chua-tu-dam']
 expect(atDamTemple(...start)).toBe(true)
 expect(stops).toHaveLength(2)
 let prev=start
 for(const {point} of stops){
   expect(atDamTemple(...point)).toBe(true)
   expect(terrain.path(prev,point).at(-1)).toEqual(point)
   prev=point
 }
 expect(terrain.path(prev,start).at(-1)).toEqual(start)
})
