import {expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,edges} from '../game/map'
import {createTerrain} from '../game/terrain'
import {nearRoad,roadSegments,roadRadius} from '../game/placement'
import {tuSite,point,stops,atTu} from '../game/tu-lang'
const site=tuSite(()=>.1)
const terrain=createTerrain(new Map(),[],()=>false,site.sample)
const roads=roadSegments(edges,nodes)
it('keeps the expanded enclosure clear of roads and loads the anchored assets',async()=>{
 expect(site.objects).toHaveLength(16)
 for(const a of site.objects){
   expect(a.dem).toBeGreaterThan(0)
   const file=await readFile('game/models/tu_lang/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
 }
 for(const a of site.areas.filter(a=>a.kind==='wall')){
   for(const [i,[x,z]] of a.points.slice(1).entries()){
     const [u,v]=a.points[i]
     for(let j=0;j<=60;j++)
       expect(nearRoad(roads,x+(u-x)*j/60,z+(v-z)*j/60,roadRadius),[x,z].join()).toBe(false)
   }
 }
})
it('lets walkers use the side stairs and keeps the central door and pond closed',()=>{
 const sample=(x,z)=>site.sample(...point('temple',x,z))
 expect(sample(0,32)).toBeNull()
 expect(sample(-6,45)).toBeNull()
 for(const x of [-4,4]){
   expect(sample(x,32)).toBeCloseTo(.1+2.36*.04,5)
   for(let v=24;v<40;v+=.25)expect(Math.abs(sample(x,v)-sample(x,v+.25))).toBeLessThan(.007)
 }
})
it('connects the entrance and all eight walking stops',()=>{
 const start=nodes['lang-dong-khanh']
 expect(atTu(...start)).toBe(true)
 expect(stops).toHaveLength(8)
 let previous=start
 for(const s of stops){
   expect(atTu(...s.point),s.name).toBe(true)
   for(const p of [previous,start])expect(terrain.path(p,s.point).at(-1),s.name).toEqual(s.point)
   previous=s.point
 }
 expect(terrain.path(previous,start).at(-1)).toEqual(start)
},30000)
