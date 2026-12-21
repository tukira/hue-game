import {character} from './street-character.js'
import * as T from 'three'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {waterGates} from './citadel.js'
import {approachDistance,openingWidth} from './city-gate.js'
import {crossings} from './moat.js'
import {roadRadius} from './placement.js'

const deckEnds=new Map(waterGates.map(g=>[g.arrival,g.width/2]))
const dam=layout.sites.dapda
const apron=.43
// Match the coping, sidewalk, pale edge line and asphalt of art_source/dap_da.
const crestWidths=[dam.deckWidth+.1,dam.deckWidth+.087,dam.deckWidth-.01,dam.deckWidth-.035]
const crestColors=[0x977952,0xbea98a,0xede0bc,0x747377].map(c=>new T.Color(c))

// Ease into a nearly constant grade, leaving the intersecting street level.
function approachRise(t){
 const ease=.055
 if(t<ease)return t*t/(2*ease*(1-ease))
 if(t>1-ease)return 1-(1-t)**2/(2*ease*(1-ease))
 return (t-ease/2)/(1-ease)
}

// Continue the sloping stone faces to ground level outside the walkable mesh.
function addAbutments(mesh,sections,nx,nz){
 const points=[],indices=[],colors=[],courses=[]
 const stone=new T.Color(0xc9b188),base=new T.Color(0x92795b)
 for(const side of [-1,1])for(const rows of sections){
   let last
   for(const [x,z,r,y,blend] of rows){
     const i=points.length/3,foot=r+.11*blend
     points.push(x+side*nx*r,y,z+side*nz*r,x+side*nx*foot,-.004,z+side*nz*foot)
     // Continue the six staggered courses of one-metre stones in the GLB.
     const u=((x-dam.center[0])*nz-(z-dam.center[1])*nx)/.05
     courses.push(u,(y+.026)/.017,u,.022/.017)
     colors.push(...stone,...base)
     if(last!==undefined){
       if(side===-1)indices.push(last,i,last+1,last+1,i,i+1)
       else indices.push(last,last+1,i,last+1,i+1,i)
     }
     last=i
   }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(courses,2))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 const material=new T.MeshLambertMaterial({vertexColors:true})
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 blockUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblockUV=uv;')
   shader.fragmentShader='varying vec2 blockUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 cell=blockUV+vec2(.5*mod(floor(blockUV.y),2.),0.);
     vec2 edge=abs(fract(cell+.5)-.5);
     float joint=min(edge.x,edge.y);
     float grain=fract(sin(dot(floor(cell),vec2(23.17,35.63)))*7251.6);
     diffuseColor.rgb*=(.87+.28*grain)*mix(.53,1.,smoothstep(.01,.06,joint));
   `)
 }
 const walls=new T.Mesh(geometry,material)
 walls.receiveShadow=true
 mesh.add(walls)
}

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
 // Narrow flagstone walks between precinct walls. Keep the entrance crossing wide.
 const alley={colors:[0x856853,0xc69872,0xaa8769,0xdec99f].map(n=>new T.Color(n)),widths:[.142,.133,.119,.11]}
 // Preserve the playable widths and junction interpolation. Zero courses
 // suppress masonry seams on asphalt without changing the dam approaches.
 const surfaces={
   concrete:[0x636462,0xb6aea1,0xeee8cb,0x918d87,.31,0],
   steel:[0x49585c,0x99a6a0,0xeee7c6,0x777e81,.26,0],
   lookout:[0x71614c,0xcabda8,0xf6deaa,0x868387,.3,0],
   crest:[0x977952,0xbea98a,0xede0bc,0x747377,.27,0],
   gate:[0x5d4434,0x946043,0xc7915b,0xb29376,.17,4],
   imperialGate:[0x803633,0xb73835,0xffc448,0xecc78d,.2,4],
   pond:[0x466459,0x829a84,0xd7b67c,0xc7bda0,.19,3],
   court:[0x69634f,0x9b9985,0xd7c8a9,0xaca998,.21,2],
   west:[0x66543e,0x988663,0xbeb98e,0xe6c79c,.15,2],
   east:[0x734732,0xb2664a,0xe7ba71,0xe0aa79,.14,2],
   mosaic:[0x82594a,0x9b604c,0x78a6a1,0xe5c1a8,.13,4],
   tomb:[0x544e36,0x8e8558,0xb59565,0xd5b489,.22,3],
   brick:[0x764331,0xa55b3b,0xd59564,0xc57850,.093,5],
   field:[0x696635,0xa8aa57,0xd5b575,0xd6b684,.23,2],
   stone:[0x4f5352,0x797d79,0xd2c7af,0xa8a49d,.14,3],
   canal:[0x545e56,0xa59c79,0xf4ddae,0x858681,.28,0],
   junction:[0x766451,0xb39c72,0xe8cda3,0x989080,.29,0],
   park:[0x516350,0x9eae77,0xeac288,0xdcc09b,.17,2],
   school:[0x834932,0xb67850,0xedd4a1,0xa99984,.21,0],
   highway:[0x5b5750,0x948674,0xf2deb3,0x77777b,.28,0],
   city:[0x6a5951,0xcab397,0xf9dfaa,0x858183,.25,0],
   campus:[0x805136,0xb96b4a,0xffe6bd,0x968c82,.23,0],
   avenue:[0x706057,0xd3be9e,0xeee0bf,0x938e89,.26,0],
   river:[0x515e58,0xbba381,0x698479,0xc2b39c,.21,2],
   wall:[0x75513e,0xa06349,0xdec098,0xc8ad89,.15,3],
   garden:finishes.nha_vuon,temple:finishes.thien_mon,craft:finishes.lang_nghe,
   market:[0x724532,0xc27348,0xffdaa4,0xd2a47d,.12,4],
   tea:[0x693c32,0xad5941,0xffcc88,0xdba773,.11,3],
   rice:[0x514b34,0x8c8452,0xe9c690,0xd8b38a,.16,3],
   food:[0x785643,0xb87d53,0x637b73,0xd9b78c,.14,2],
   residential:[0x78604a,0xc09772,0xe3c39c,0xc3ac93,.17,3],
   pine:[0x565746,0x918860,0xcfc2a1,0xb8b19c,.22,2]
 }
 const special=new Map()
 for(const edge of edges){
   const finish=surfaces[character(edge)]
   if(!finish)continue
   const narrow=edge.profile==='le_hoi'&&!['Ngọ Môn','Cầu Trung Đạo'].includes(edge.name)
   // The Trung Đạo deck is .49 wide between the two Thái Dịch ponds.
   const pond=edge.name==='Cầu Trung Đạo'||edge.b==='hoang-thanh-ngo-mon-02'||edge.a==='hoang-thanh-ngo-mon-02'
   const widths=pond?[.41,.386,.333,.31]:narrow?alley.widths:styles[edge.profile].widths
   special.set(edge,{colors:finish.slice(0,4).map(n=>new T.Color(n)),widths,finish})
 }
 const styleFor=e=>special.get(e)??(e.profile==='le_hoi'&&e.name!=='Ngọ Môn'&&e.name!=='Cầu Trung Đạo'?alley:styles[e.profile])
 // All incident arms use exactly the same section at a junction.
 const joints=new Map()
 for(const [id,arms] of links){
   const parts=arms.map(styleFor)
   const colors=parts[0].colors.map((_,i)=>parts.reduce((c,p)=>c.add(p.colors[i]),new T.Color(0)).multiplyScalar(1/parts.length))
   const widths=parts[0].widths.map((_,i)=>parts.reduce((w,p)=>w+p.widths[i],0)/parts.length)
   joints.set(id,{colors,widths})
 }
 const pos=[],rgb=[],pattern=[],indices=[],caps=new Set()
 let abutments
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
     arms.get(id).push({angle:Math.atan2(sign*dz,sign*dx),length:Math.sqrt(l2),other:id===a?b:a})
   }
 }
 for(const list of arms.values())list.sort((a,b)=>a.angle-b.angle)
 const throat=(openingWidth-.004)/(2*roadRadius)
 for(const [index,[x,z,dx,dz,l2]] of roads.entries()){
   const len=Math.sqrt(l2),{a,b,profile}=edges[index],style=styleFor(edges[index])
   if(nguyenHoang&&(a==='cau-nguyen-hoang'||b==='cau-nguyen-hoang'))continue
   const [,,,,step,tiles]=style.finish??finishes[profile]
   const start=approachDistance(x,z)<.001,end=approachDistance(x+dx,z+dz)<.001
   const bridge=(start||end)&&crossings.find(p=>Math.hypot((end?x+dx:x)-p.x,(end?z+dz:z)-p.z)<.001
     &&(dx*p.s+dz*p.c)*(end?-1:1)>0)
   const cut=bridge?bridge.end:.24,reach=bridge?cut+.24:.67
   const blend=Math.min(len*.48,1.15),flat=Math.min(.32,blend*.65)
   // Stop the flat paving at the two feet of the arched bridge.
   const from=deckEnds.get(a)??0
   const to=len-(deckEnds.get(b)??0)
   const stops=new Set([from,to])
   // Taper both approaches to meet the Blender asphalt. Carry the paving
   // just below the GLB for picking and for the walking height sampler.
   const crossing=a===dam.crossing[0]&&b===dam.crossing[1]
   let near,far
   if(crossing){
     near=Math.hypot(x-dam.center[0],z-dam.center[1])-dam.width/2
     far=near+dam.width
     abutments={rows:[[],[]],nx:-dz/len,nz:dx/len}
     for(let i=0;i<=24;i++){
       stops.add(T.MathUtils.lerp(apron,near,i/24))
       stops.add(T.MathUtils.lerp(far,len-apron,i/24))
     }
   }
   // Short cross sections follow the hillside even on long uninterrupted roads.
   if(groundAt&&Math.max(z,z+dz)>14){
     const n=Math.ceil(len/.16)
     for(let i=1;i<n;i++)stops.add(len*i/n)
   }
   for(let j=0;j<=6;j++){
     const d=flat+(blend-flat)*j/6
     stops.add(d);stops.add(len-d)
   }
   // Sample both lips of each crossing so the kerb turns gradually.
   const run=Math.min(.31,to-from)
   for(let j=0;j<=6;j++){
     if(from>0)stops.add(from+run*j/6)
     if(to<len)stops.add(to-run*j/6)
     if(start||end){
       const d=cut+(reach-cut)*j/6
       stops.add(start?d:len-d)
       if(bridge){
         const v=T.MathUtils.lerp(bridge.start,cut,j/6)
         stops.add(start?v:len-v)
       }
     }
   }
   let previous=-Infinity
   for(const t of [...stops].sort((a,b)=>a-b)){
     if(t<from||t>to)continue
     if(t!==to&&t!==from&&(t-previous<1e-5||to-t<1e-5))continue
     previous=t
     const joint=joints.get(t<len/2?a:b)
     const f=T.MathUtils.smoothstep(Math.min(t,len-t),flat,blend)
     const distance=start?t:len-t
     let scale=1
     if(start||end){
       const lip=bridge?bridge.width/(2*roadRadius):throat
       scale=bridge&&distance<cut
         ?T.MathUtils.lerp(throat,lip,T.MathUtils.smoothstep(distance,bridge.start,cut))
         :T.MathUtils.lerp(lip,1,T.MathUtils.smoothstep(distance,cut,reach))
     }
     if(from>0||to<len){
       const gap=from>0?t-from:to-t
       scale*=T.MathUtils.lerp(.4/(2*roadRadius),1,T.MathUtils.smoothstep(gap,0,run))
     }
     const X=x+dx*t/len,Z=z+dz*t/len
     const ramp=crossing?T.MathUtils.clamp(Math.min((t-apron)/(near-apron),(len-t-apron)/(len-far-apron)),0,1):0
     const taper=T.MathUtils.smoothstep(ramp,0,1)
     for(let k=0;k<4;k++){
       const width=T.MathUtils.lerp(joint.widths[k],style.widths[k],f)*scale
       const w=T.MathUtils.lerp(width,crestWidths[k],taper)/2
       const color=joint.colors[k].clone().lerp(style.colors[k],f)
       let y=.016+.004*k
       if(crossing){
         color.lerp(crestColors[k],taper)
         y=T.MathUtils.lerp(y,dam.deckHeight-.004+.0013*k,approachRise(ramp))
         if(k===0&&(t<=near||t>=far))abutments.rows[t<=near?0:1].push([X,Z,w,y,taper])
       }
       const fade=(k===3&&tiles?f:k===1?-f:0)*(1-taper)
       const i=vertex(X-dz*w/len,y,Z+dx*w/len,color,0,t/step,fade,tiles)
       vertex(X+dz*w/len,y,Z-dx*w/len,color,1,t/step,fade,tiles)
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
         // Complete the rounded kerb on the level apron before the ascent.
         // The river side of Lê Lợi continues straight across the next junction.
         // Use that free stretch to round the turn from Trường Tiền.
         const riverBend=left.other==='cau-truong-tien-nam'&&right.other===dam.crossing[0]
         const reach=dam.crossing.includes(id)?apron:Math.min(.47*left.length,(riverBend?.9:.47)*right.length)
         const limit=reach-r/Math.tan(angle/2)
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
 if(abutments)addAbutments(mesh,abutments.rows,abutments.nx,abutments.nz)
 mesh.receiveShadow=true
 return mesh
}
