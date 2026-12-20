import {expect,it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {ungSurface,project,geographic,flights,point,unit,stops} from '../game/ung-plan'
import {createTerrain} from '../game/terrain'
import {nodes,edges,waters} from '../game/map'
import {roadSegments} from '../game/placement'
import {waterFeatures} from '../game/water'
import {decodeHue} from './hueDem'

const site=ungSurface()
const features=waterFeatures(waters)
const terrain=createTerrain(new Map(),[],(x,z)=>features.some(f=>f.contains(x,z)),site.sample)
const start=nodes['lang-khai-dinh']
it('keeps DEM samples and the WGS84 axis independent of local GLB frames',async()=>{
 const dem=await decodeHue(Uint8Array.from(await readFile('hue_dem.tif')).buffer)
 for(const a of site.objects){
   const q=geographic(a.x,a.z)
   const [x,z]=project(q)
   expect(x).toBeCloseTo(a.x,7)
   expect(z).toBeCloseTo(a.z,7)
   const u=(q[0]-dem.lon)/dem.degreesX,v=(q[1]-dem.lat)/dem.degreesY,i=Math.floor(u),j=Math.floor(v)
   const row=k=>dem.grid[k*dem.width+i]*(1+i-u)+dem.grid[k*dem.width+i+1]*(u-i)
   expect(a.dem).toBeCloseTo(row(j)*(1+j-v)+row(j+1)*(v-j),2)
 }
 for(const asset of new Set(site.objects.map(a=>a.asset))){
   const bytes=await readFile('game/models/ung_lang/'+asset+'.glb')
   const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
   expect(gltf.materials).toHaveLength(1)
   for(const mesh of gltf.meshes)for(const p of mesh.primitives)expect(p.attributes.COLOR_0).toBeDefined()
 }
})
it('keeps all 127 risers continuous and closes the gaps beside the balustrades',()=>{
 expect(flights.reduce((n,f)=>n+f.steps,0)).toBe(127)
 for(const f of flights){
   for(const [x,w] of f.lanes){
     for(let i=0;i<=f.steps;i++){
       const t=i/f.steps
       const y=site.sample(...point(f.a+(f.b-f.a)*t,x))
       expect(y,'flight '+f.steps+' step '+i+' lane '+x).toBeCloseTo(site.datum+unit*(f.offsetM+f.riseM*t),4)
     }
     expect(site.sample(...point((f.a+f.b)/2,x+w/2))).toBe(null)
   }
 }
})
it('connects each visit in both directions and keeps paths off the walls',()=>{
 const points=[start,...stops.map(s=>s.point)]
 for(const a of points)for(const b of points){
   if(a===b)continue
   const path=terrain.path(a,b)
   expect(path.at(-1),a+' → '+b).toEqual(b)
   let p=a
   for(const q of path){
     expect(terrain.line(p,q)).toBe(true)
     p=q
   }
 }
 for(const [x,z,dx,dz] of roadSegments(edges,nodes)){
   for(let j=0;j<=100;j++){
     const [a,b]=point(0)
     const depth=z+dz*j/100-b
     if(depth>-.45&&depth<125*unit+.45)expect(Math.abs(x+dx*j/100-a)).toBeGreaterThan(24.25*unit+.36)
   }
 }
})
