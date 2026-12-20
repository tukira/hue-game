import {expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,edges} from '../game/map'
import {createTerrain} from '../game/terrain'
import {nearRoad,roadSegments,roadRadius} from '../game/placement'
import {giaoSite,point,stops,atGiao} from '../game/nam-giao'
const site=giaoSite(()=>.1)
const terrain=createTerrain(new Map(),[],()=>false,site.sample)
const roads=roadSegments(edges,nodes)
it('keeps the expanded enclosure clear of roads and loads the anchored assets',async()=>{
 expect(site.objects).toHaveLength(20)
 for(const a of site.objects){
   expect(a.dem).toBeGreaterThan(0)
   const file=await readFile('game/models/nam_giao/'+a.asset+'.glb')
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
it('climbs the three terraces on all four axes and blocks the parapets',()=>{
 for(const [u,v] of [[0,1],[0,-1],[1,0],[-1,0]]){
   let y=.1
   for(let d=85;d>=0;d-=.25){
     const h=site.sample(...point(d*u,d*v))
     expect(h).not.toBeNull()
     expect(h).toBeGreaterThanOrEqual(y-.0011)
     expect(h-y).toBeLessThan(.005)
     y=h
   }
   expect(y).toBeCloseTo(.101+4.74*.024,5)
 }
 expect(site.sample(...point(82.5,20))).toBe(null)
 expect(site.sample(...point(41.5,15))).toBe(null)
 expect(site.sample(...point(14.32,14.32))).toBe(null)
})
it('connects the entrance and all eight walking stops',()=>{
 const start=nodes['dan-nam-giao']
 expect(atGiao(...start)).toBe(true)
 expect(stops).toHaveLength(8)
 let previous=start
 for(const s of stops){
   expect(atGiao(...s.point),s.name).toBe(true)
   for(const p of [previous,start])expect(terrain.path(p,s.point).at(-1),s.name).toEqual(s.point)
   previous=s.point
 }
 expect(terrain.path(previous,start).at(-1)).toEqual(start)
},30000)
