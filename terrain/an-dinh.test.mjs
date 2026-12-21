import {expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,edges} from '../game/map'
import {createTerrain} from '../game/terrain'
import {nearRoad,roadSegments,roadRadius} from '../game/placement'
import {palaceSite,point,stops,atPalace} from '../game/an-dinh'
const site=palaceSite(()=>0)
const roads=roadSegments(edges,nodes)
it('keeps the palace, gate and gardens clear of the street',async()=>{
 expect(site.objects).toHaveLength(7)
 for(const a of site.objects){
   expect(a.dem).toBeGreaterThan(0)
   const file=await readFile('game/models/an_dinh/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
   const gltf=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
   for(const mesh of gltf.meshes)for(const p of mesh.primitives){
     const attr=gltf.accessors[p.attributes.POSITION],view=gltf.bufferViews[attr.bufferView]
     const start=28+file.readUInt32LE(12)+(view.byteOffset??0)+(attr.byteOffset??0)
     for(let i=0;i<attr.count;i++){
       const off=start+i*(view.byteStride??12)
       const x=file.readFloatLE(off),z=file.readFloatLE(off+8)
       const X=a.x+(x*a.cos+z*a.sin)*a.u,Z=a.z+(z*a.cos-x*a.sin)*a.u
       if(nearRoad(roads,X,Z,roadRadius))throw Error(mesh.name+' '+[x,z,X,Z].join())
     }
   }
 }
 for(const a of site.areas.filter(a=>a.kind!=='path'))for(const [x,z] of a.points)
   expect(nearRoad(roads,x,z,roadRadius),[x,z].join()).toBe(false)
 for(const [x,z] of site.pines)expect(nearRoad(roads,x,z,roadRadius),[x,z].join()).toBe(false)
 const [x,z]=point(0,39),[u,v]=point(0,0)
 expect(x).toBeGreaterThan(u)
 expect(z).toBeGreaterThan(v)
},30000)
it('connects the entrance, reception hall and garden',()=>{
 const terrain=createTerrain(new Map(),[],()=>false,site.sample)
 let p=nodes['cung-an-dinh']
 expect(atPalace(...p)).toBe(true)
 expect(stops).toHaveLength(7)
 for(const s of stops){
   expect(terrain.path(p,s.point).at(-1),s.name).toEqual(s.point)
   expect(terrain.path(s.point,p).at(-1),s.name).toEqual(p)
   p=s.point
 }
 expect(site.sample(...point(0,20.5))).toBeNull()
 expect(site.sample(...point(0,6))).toBeCloseTo(.032*1.1)
 expect(site.sample(...point(6,-56))).toBeNull()
 expect(site.sample(...point(0,-56))).toBe(0)
},30000)
