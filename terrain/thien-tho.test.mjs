import {expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,waters} from '../game/map'
import {waterFeatures} from '../game/water'
import {createTerrain} from '../game/terrain'
import {thoSite,point,stops,geographic} from '../game/thien-tho'
const site=thoSite(()=>.1,true)
const lakes=waterFeatures(waters)
const terrain=createTerrain(new Map(),[],(x,z)=>lakes.some(f=>f.contains(x,z)),site.sample)
it('keeps DEM anchors, the axial stairway and bridge connected',async()=>{
 for(const a of site.objects){
   const q=geographic(a.x,a.z)
   expect(a.dem).toBeGreaterThan(0)
   expect(q[1]).toBeGreaterThan(16.3593)
   const file=await readFile('game/models/thien_tho/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
 }
 const a=site.objects.find(a=>a.count)
 expect(a.count).toBe(7)
 for(let i=0;i<42;i++)expect(site.sample(...point(14+i,0))).toBeGreaterThan(0)
 expect(site.sample(...point(119,-138))).toBe(.098)
 expect(site.sample(...point(119,-145))).toBe(null)
})
it('walks to all nine stops from the entrance and back',()=>{
 const start=nodes['lang-gia-long']
 let previous=start
 for(const s of stops){
   expect(terrain.clear(s.point),s.name).toBe(true)
   for(const p of [previous,start])expect(terrain.path(p,s.point).at(-1),s.name).toEqual(s.point)
   previous=s.point
 }
 expect(terrain.path(previous,start).at(-1)).toEqual(start)
},30000)
