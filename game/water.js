import {insideWater} from './placement.js'

// Cut short tangent arcs into the existing polygon. Limit both ends of each
// segment so the curves cannot meet or reverse along a short bank.
export function roundBank(points,radius,steps=6){
 return points.flatMap(([x,z],i)=>{
   const [a,b]=points[(i+points.length-1)%points.length], [u,v]=points[(i+1)%points.length]
   const l=Math.hypot(a-x,b-z),r=Math.hypot(u-x,v-z)
   const span=Math.min(radius,.36*l,.36*r)
   if(!span)return [[x,z]]
   return Array.from({length:steps+1},(_,j)=>{
     const t=j/steps,p=span*(1-t)**2/l,q=span*t*t/r
     return [x+p*(a-x)+q*(u-x),z+p*(b-z)+q*(v-z)]
   })
 })
}

// One definition for the river, its islands and the shared edge at a confluence.
export function waterFeatures(waters){
 const rounded=waters.map(({id,outline,holes,level})=>{
   // The river already has detailed contours and shared confluence edges.
   const radius=id==='Sông Ngự Hà'?.32:id==='Hồ Tịnh Tâm'?.18:id==='Hồ Thủy Tiên'?.48:.14
   return {id,level,outline:id==='Sông Hương'||level!=null?outline:roundBank(outline,radius,6),holes}
 })
 const edges=new Map()
 const key=([x,z],[a,b])=>x<a||(x===a&&z<b)?[x,z,a,b].join():[a,b,x,z].join()
 for(const {outline} of rounded){
   outline.forEach((p,i)=>{
     const id=key(p,outline[(i+1)%outline.length])
     edges.set(id,(edges.get(id)??0)+1)
   })
 }
 return rounded.map(({id,level,outline,holes=[]})=>{
   const rings=[outline,...holes]
   const banks=[]
   for(const ring of rings)ring.forEach((p,i)=>{
     const q=ring[(i+1)%ring.length]
     if(edges.get(key(p,q))!==2)banks.push([p,q])
   })
   const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1])
   const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
   const exterior=[outline]
   const contains=(x,z)=>x>=left&&x<=right&&z>=top&&z<=bottom&&
     insideWater(exterior,x,z)&&!insideWater(holes,x,z)
   return {id,level,rings,banks,contains}
 })
}
