import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {nodes,sites,waters,edges,profiles,route,waypoint,canRide} from '../game/map'
import {buildRoads,junctions} from '../game/road-profiles'
import {roadRadius,roadSegments} from '../game/placement'
import {floorSampler} from '../game/footing'
import {createTerrain,bounds} from '../game/terrain'
import {waterFeatures} from '../game/water'
import {metres} from '../game/city-gate'

const dam=sites.dapda
const r=dam.rotation*Math.PI/180
const at=(u,v)=>[dam.center[0]+u*Math.cos(r)+v*Math.sin(r),dam.center[1]-u*Math.sin(r)+v*Math.cos(r)]
const river=waterFeatures(waters).find(p=>p.id==='Sông Hương')
const terrain=createTerrain(new Map(),[],river.contains)
it('keeps the banks and posts solid with a separate viewing stop',async()=>{
 const b=await readFile('game/models/dapda.glb')
 const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
 const positions=gltf.meshes.flatMap(m=>m.primitives.map(p=>gltf.accessors[p.attributes.POSITION]))
 for(const accessor of positions)for(const bound of [accessor.min,accessor.max]){
   expect(Math.abs(bound[0])/metres).toBeLessThanOrEqual(dam.width/2+.0001)
   expect(Math.abs(bound[2])/metres).toBeLessThanOrEqual(dam.depth/2+.0001)
 }
 const stop=nodes[dam.arrival]
 expect(river.contains(...stop)).toBe(false)
 expect(terrain.line(stop,nodes['loi-ngam-dap-da'])).toBe(true)
 for(const side of [-1,1]){
   expect(river.contains(...at(side*dam.width/2,0))).toBe(false)
   expect(river.contains(...at(0,side*.6))).toBe(true)
   for(let i=-10;i<=10;i++){
     const p=at(i*dam.width/20,side*dam.depth/2)
     expect(terrain.clear(p)).toBe(false)
     expect(terrain.surface(p,1)).toBe('blocked')
   }
 }
 expect(terrain.clear(dam.center)).toBe(true)
 expect(terrain.line(at(0,-.6),at(0,.6))).toBe(false)
})

it('routes both ways between Lê Lợi and both map edges via the dam',()=>{
 const start='phu-xuan-le-loi-01'
 // The playable boundary must include the rounded cap at each terminus.
 for(const margin of [nodes['nguyen-sinh-cung-cuoi'][1]-bounds.top,bounds.right-nodes['han-mac-tu-cuoi'][0]]){
   expect(margin).toBeGreaterThanOrEqual(roadRadius)
   expect(margin).toBeLessThan(roadRadius+.1)
 }
 for(const end of ['nguyen-sinh-cung-cuoi','han-mac-tu-cuoi']){
   for(const [a,b] of [[start,end],[end,start]]){
     const path=[a,...route(nodes[a],b,terrain,true)]
     expect(path.at(-1)).toBe(b)
     expect(path).toContain(dam.crossing[0])
     expect(path).toContain(dam.crossing[1])
     for(let i=1;i<path.length;i++){
       const p=waypoint(path[i-1]),q=waypoint(path[i])
       expect(terrain.line(p,q)).toBe(true)
       expect(canRide(p,q)).toBe(true)
     }
   }
 }
})
it('connects the old Bà Triệu spur to both banks with a parallel through road',()=>{
 const west=dam.crossing[0],junction='thuan-hoa-ba-trieu',east='han-mac-tu-ba-trieu'
 const [x,z]=nodes[junction], [u,v]=nodes[east]
 expect((u-x)*Math.sin(r)+(v-z)*Math.cos(r)).toBeCloseTo(0,6)
 // Route via Bà Triệu explicitly. A direct trip can still be shorter over the dam.
 for(const [a,b] of [[west,junction],[junction,west],[junction,east],[east,junction]]){
   const path=[a,...route(nodes[a],b,terrain,true)]
   expect(path.at(-1)).toBe(b)
   expect(path).not.toContain(dam.crossing[1])
   for(let i=1;i<path.length;i++){
     const from=waypoint(path[i-1]),to=waypoint(path[i])
     expect(canRide(from,to)&&terrain.line(from,to)).toBe(true)
   }
 }
 expect(edges.filter(e=>e.a===junction||e.b===junction)).toHaveLength(3)
 expect(edges.filter(e=>e.a===east||e.b===east)).toHaveLength(3)
})

it('aligns both street approaches with the crest and covers both shoulders',()=>{
 const mesh=buildRoads(roadSegments(edges,nodes),edges,junctions(edges),profiles)
 const height=floorSampler(mesh.geometry)
 for(const [i,id] of ['phu-xuan-le-loi-01','nguyen-sinh-cung-01'].entries()){
   const [x,z]=nodes[id]
   expect((x-dam.center[0])*Math.sin(r)+(z-dam.center[1])*Math.cos(r)).toBeCloseTo(0,5)
   const side=i?1:-1
   for(const v of [-.24,-.17,0,.17,.24]){
     let prev=height(...at(side*dam.width/2,v))
     expect(prev).toBeGreaterThan(.074)
     // Past the ramp, the sidewalk crosses a raised kerb at the side street.
     for(let j=1;j<=46;j++){
       const h=height(...at(side*(dam.width/2+j*.01),v))
       expect(h).toBeGreaterThan(.015)
       expect(h).toBeLessThanOrEqual(prev+.0001)
       expect(prev-h).toBeLessThan(.0016)
       prev=h
     }
   }
 }
 mesh.traverse(o=>{o.geometry.dispose();o.material.dispose()})
})

it('joins the deck without a step or a switch to boats',()=>{
 const mesh=buildRoads(roadSegments(edges,nodes),edges,junctions(edges),profiles)
 const height=floorSampler(mesh.geometry)
 const [a,b]=dam.crossing.map(id=>nodes[id])
 let previous=height(...a)
 for(let i=0;i<=200;i++){
   const p=a.map((n,k)=>n+(b[k]-n)*i/200)
   expect(terrain.surface(p,0)).toBe('road')
   const h=height(...p)
   expect(h).toBeGreaterThan(.025)
   expect(Math.abs(h-previous)).toBeLessThan(.004)
   previous=h
 }
 expect(height(...dam.center)).toBeCloseTo(dam.deckHeight,2)
 mesh.traverse(o=>{o.geometry.dispose();o.material.dispose()})
})
