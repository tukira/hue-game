import * as T from 'three'
import {waterGates} from './citadel.js'
import {approachDistance,openingWidth} from './city-gate.js'
import {crossings} from './moat.js'
import {roadRadius} from './placement.js'

const deckEnds=new Map(waterGates.map(g=>[g.arrival,g.width/2]))

// Kerb, pavement, inlay, running surface, course length and tiles across.
const finishes={
 imperial:[0x755038,0xb76945,0xf5c067,0xe9bc85,.14,4],
 boulevard:[0x635346,0xe3c996,0x92745c,0xd4c4a8,.24,2],
 song_huong:[0x664737,0xa66642,0x54786c,0xdfab77,.069,1],
 nha_vuon:[0x555837,0x8e9958,0x785734,0xe7bf86,.115,3],
 thien_mon:[0x464f42,0x79916a,0xe2c37b,0xbdbea0,.18,1],
 lang_tam:[0x65543c,0xaa9059,0x6a5548,0xdcb583,.21,3],
 lang_nghe:[0x863e30,0xde8640,0x973632,0xefa46e,.098,4],
 lang_co:[0x544d34,0x9b984f,0x985e3e,0xd69b69,.125,2],
 sen:[0x395756,0x629487,0xffd5aa,0xe9d7bb,.154,1],
 le_hoi:[0x803633,0xb73835,0xffc448,0xf5ce8b,.18,4]
}

export function junctions(edges){
 const links=new Map()
 for(const edge of edges){
   for(const id of [edge.a,edge.b]){
     if(!links.has(id))links.set(id,[])
     links.get(id).push(edge)
   }
 }
 return links
}

export function buildRoads(roads,edges,links,profiles,nguyenHoang=false,groundAt){
 const styles={}
 for(const [key,[,width]] of Object.entries(profiles)){
   const f=finishes[key],core=.337+.041*width
   styles[key]={colors:f.slice(0,4).map(n=>new T.Color(n)),widths:[2*roadRadius,.59,core+.032,core]}
 }
 // All incident arms use exactly the same section at a junction.
 const joints=new Map()
 for(const [id,arms] of links){
   const parts=arms.map(a=>styles[a.profile])
   const colors=parts[0].colors.map((_,i)=>parts.reduce((c,p)=>c.add(p.colors[i]),new T.Color(0)).multiplyScalar(1/parts.length))
   const widths=parts[0].widths.map((_,i)=>parts.reduce((w,p)=>w+p.widths[i],0)/parts.length)
   joints.set(id,{colors,widths})
 }
 const pos=[],rgb=[],pattern=[],indices=[],caps=new Set()
 function vertex(x,y,z,c,u=0,v=0,fade=0,tiles=1){
   pos.push(x,y+(groundAt?.(x,z)??0),z);rgb.push(c.r,c.g,c.b);pattern.push(u,v,fade,tiles)
   return pos.length/3-1
 }
 // Sort the outgoing directions once so each inside corner gets one fillet.
 const arms=new Map()
 for(const [i,[,,dx,dz,l2]] of roads.entries()){
   const {a,b}=edges[i]
   for(const [id,sign] of [[a,1],[b,-1]]){
     if(!arms.has(id))arms.set(id,[])
     arms.get(id).push({angle:Math.atan2(sign*dz,sign*dx),length:Math.sqrt(l2)})
   }
 }
 for(const list of arms.values())list.sort((a,b)=>a.angle-b.angle)
 const throat=(openingWidth-.004)/(2*roadRadius)
 for(const [index,[x,z,dx,dz,l2]] of roads.entries()){
   const len=Math.sqrt(l2),{a,b,profile}=edges[index],style=styles[profile]
   if(nguyenHoang&&(a==='cau-nguyen-hoang'||b==='cau-nguyen-hoang'))continue
   const [,,,,step,tiles]=finishes[profile]
   const start=approachDistance(x,z)<.001,end=approachDistance(x+dx,z+dz)<.001
   const bridge=(start||end)&&crossings.find(p=>Math.hypot((end?x+dx:x)-p.x,(end?z+dz:z)-p.z)<.001
     &&(dx*p.s+dz*p.c)*(end?-1:1)>0)
   const cut=bridge?bridge.end:.24,reach=bridge?cut+.24:.67
   const blend=Math.min(len*.48,1.15),flat=Math.min(.32,blend*.45)
   // Stop the flat paving at the two feet of the arched bridge.
   const from=deckEnds.get(a)??0
   const to=len-(deckEnds.get(b)??0)
   const stops=new Set([from,to])
   // Short cross sections follow the hillside even on long uninterrupted roads.
   if(groundAt&&Math.max(z,z+dz)>14){
     const n=Math.ceil(len/.16)
     for(let i=1;i<n;i++)stops.add(len*i/n)
   }
   for(let j=0;j<=4;j++){
     const d=flat+(blend-flat)*j/4
     stops.add(d);stops.add(len-d)
   }
   if(start||end)for(const d of [cut,reach])if(d<len)stops.add(start?d:len-d)
   for(const t of [...stops].sort((a,b)=>a-b)){
     if(t<from||t>to)continue
     const joint=joints.get(t<len/2?a:b)
     const f=T.MathUtils.smoothstep(Math.min(t,len-t),flat,blend)
     const distance=start?t:len-t
     const scale=!(start||end)?1:distance<cut?throat:
       T.MathUtils.lerp(bridge?bridge.width/(2*roadRadius):throat,1,Math.min(1,(distance-cut)/(reach-cut)))
     const X=x+dx*t/len,Z=z+dz*t/len
     for(let k=0;k<4;k++){
       const w=T.MathUtils.lerp(joint.widths[k],style.widths[k],f)*scale/2
       const color=joint.colors[k].clone().lerp(style.colors[k],f),y=.016+.004*k
       const i=vertex(X-dz*w/len,y,Z+dx*w/len,color,0,t/step,k===3?f:k===1?-f:0,tiles)
       vertex(X+dz*w/len,y,Z-dx*w/len,color,1,t/step,k===3?f:k===1?-f:0,tiles)
       if(t>from)indices.push(i-8,i,i-7,i-7,i,i+1)
     }
   }
   for(const [id,X,Z,gate] of [[a,x,z,start],[b,x+dx,z+dz,end]]){
     if(deckEnds.has(id)||caps.has(id))continue
     caps.add(id)
     const joint=joints.get(id)
     joint.colors.forEach((c,k)=>{
       const r=joint.widths[k]*(gate?throat:1)/2,y=.016+.004*k
       const center=vertex(X,y,Z,c)
       for(let j=0;j<=40;j++){
         const angle=j*Math.PI/20
         const i=vertex(X+r*Math.cos(angle),y,Z+r*Math.sin(angle),c)
         if(j)indices.push(center,i,i-1)
       }
       if(gate)return
       const list=arms.get(id)
       for(const [n,left] of list.entries()){
         const right=list[(n+1)%list.length]
         const angle=(right.angle-left.angle+2*Math.PI)%(2*Math.PI)
         if(angle<.01||angle>=Math.PI-.03)continue
         // Intersect the two offset kerbs, then round back to their tangents.
         const bisector=left.angle+angle/2,d=r/Math.sin(angle/2)
         const u=X+d*Math.cos(bisector),v=Z+d*Math.sin(bisector)
         const limit=.47*Math.min(left.length,right.length)-r/Math.tan(angle/2)
         const span=Math.min(limit,[.145,.16,.24,.255][k]*Math.min(1,1/Math.tan(angle/2)))
         if(span<.008)continue
         const origin=vertex(u,y,v,c)
         for(let j=0;j<=10;j++){
           const t=j/10,p=span*(1-t)**2,q=span*t*t
           const i=vertex(u+p*Math.cos(left.angle)+q*Math.cos(right.angle),y,
             v+p*Math.sin(left.angle)+q*Math.sin(right.angle),c)
           if(j)indices.push(origin,i,i-1)
         }
       }
     })
   }
 }
 const g=new T.BufferGeometry()
 for(const [name,data,size] of [['position',pos,3],['color',rgb,3],['course',pattern,4]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,size))
 g.setIndex(indices);g.computeVertexNormals()
 const mat=new T.MeshLambertMaterial({vertexColors:true})
 mat.onBeforeCompile=s=>{
   s.vertexShader='attribute vec4 course; varying vec4 tile;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n tile=course;')
   s.fragmentShader='varying vec4 tile;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 st=vec2(tile.x*tile.w+.5*mod(floor(tile.y),2.)*step(2.5,tile.w),tile.y);
     vec2 uv=abs(fract(st+.5)-.5);
     float joint=min(uv.y,mix(1.,uv.x,step(1.5,tile.w)));
     float fade=1.-smoothstep(.06,.38,fwidth(tile.y));
     diffuseColor.rgb*=1.-.24*(1.-smoothstep(.004,.035,joint))*max(tile.z,0.)*fade;
     float diamond=abs(abs(tile.x-.5)-.438)*11.+abs(fract(tile.y*2.)-.5);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.75,.34),max(-tile.z,0.)*fade*(1.-smoothstep(.04,.1,abs(diamond-.335))));
   `)
 }
 const mesh=new T.Mesh(g,mat)
 mesh.receiveShadow=true
 return mesh
}
