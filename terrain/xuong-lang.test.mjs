import {expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,waters} from '../game/map'
import {waterFeatures} from '../game/water'
import {createTerrain} from '../game/terrain'
import {xuongSite,point,stops,geographic} from '../game/xuong-lang'
const site=xuongSite(()=>.1,true)
const lakes=waterFeatures(waters)
const terrain=createTerrain(new Map(),[],(x,z)=>lakes.some(f=>f.contains(x,z)),site.sample)
it('keeps DEM anchors, both axes and three bridges connected',async()=>{
 for(const a of site.objects){
   const q=geographic(a.x,a.z)
   expect(a.dem).toBeGreaterThan(0)
   expect(q[1]).toBeGreaterThan(16.415)
   const file=await readFile('game/models/xuong_lang/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
 }
 expect(site.objects).toHaveLength(18)
 for(const n of [-9,0,9]){
   for(let d=52;d<=71;d+=.25)expect(site.sample(...point(d,n))).toBeGreaterThan(0)
 }
 expect(site.sample(...point(60,5))).toBe(null)
 expect(site.sample(...point(86,0))).toBe(null)
})
it('walks to all nine stops from the entrance and back',()=>{
 const start=nodes['lang-thieu-tri']
 let previous=start
 for(const s of stops){
   expect(terrain.clear(s.point),s.name).toBe(true)
   for(const p of [previous,start])expect(terrain.path(p,s.point).at(-1),s.name).toEqual(s.point)
   previous=s.point
 }
 expect(terrain.path(previous,start).at(-1)).toEqual(start)
},30000)
