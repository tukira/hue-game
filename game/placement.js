import {gateModel,metres} from './city-gate.js'
// The outer strip includes both pavements. A road is a segment with round ends.
export const roadRadius=.31
export const setback=.018

export function roadSegments(edges,nodes){
 const roads=[]
 for(const {a,b} of edges){
   const [x,z]=nodes[a],[u,v]=nodes[b],dx=u-x,dz=v-z
   const l=dx*dx+dz*dz
   if(l)roads.push([x,z,dx,dz,l])
 }
 return roads
}

export function nearRoad(roads,x,z,r){
 return roads.some(([a,b,u,v,l])=>{
   const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/l))
   return (x-a-t*u)**2+(z-b-t*v)**2<r*r
 })
}

// Project onto the two building axes and the road normal. The margin on
// every axis also protects rounded ends and the inside corners of junctions.
export function clearRoads(roads,x,z,halfWidth,halfDepth,angle){
 const c=Math.cos(angle),s=Math.sin(angle),pad=roadRadius+setback
 const w=halfWidth+pad,d=halfDepth+pad
 for(const [a,b,u,v,l] of roads){
   const px=a+u*.5-x,pz=b+v*.5-z
   const dx=u*c-v*s,dz=u*s+v*c
   if(Math.abs(px*c-pz*s)>w+Math.abs(dx)*.5)continue
   if(Math.abs(px*s+pz*c)>d+Math.abs(dz)*.5)continue
   if(Math.abs(px*v-pz*u)>halfWidth*Math.abs(dz)+halfDepth*Math.abs(dx)+pad*Math.sqrt(l))continue
   return false
 }
 return true
}

export function insideWater(polygons,x,z){
 return polygons.some(poly=>{
   let inside=false
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
     const [a,b]=poly[i],[c,d]=poly[j]
     if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
   }
   return inside
 })
}

export function dryPlot(wet,x,z,w,d,r){
 if(wet(x,z))return false
 const c=Math.cos(r),s=Math.sin(r)
 for(const i of [-1,0,1])for(const j of [-1,0,1]){
   if((i||j)&&wet(x+i*w*c+j*d*s,z-i*w*s+j*d*c))return false
 }
 return true
}

// Both piers include the protruding plinth. Only the lintel spans the road.
export const gateOpening=.58
export function clearGateway(roads,x,z,r,size){
 const halfPier=(1.24-gateOpening)/4
 const offset=(gateOpening/2+halfPier)*size
 return [-1,1].every(side=>clearRoads(roads,x+side*offset*Math.cos(r),
   z-side*offset*Math.sin(r),(halfPier+.0125)*size,.27*size,r))
}

export function placeLandmarks(places,nodes,roads,wet,custom=new Map()){
 const result=new Map(),reserved=[]
 // The through gate is fixed on the processional axis. Reserve its site first.
 const priority=p=>p.id==='ngomon'?0:p.center?1:2
 for(const p of [...places].sort((a,b)=>priority(a)-priority(b))){
   if(!custom.has(p.id)&&['river','bridge'].includes(p.kind))continue
   const [x,z]=nodes[p.arrival]
   if(p.kind==='watergate'||p.kind==='dam'){
     const [a,b]=p.center,w=p.width/2,d=p.depth/2
     const lot={x:a,z:b,w,d,r:p.rotation*Math.PI/180,size:1,radius:Math.hypot(w,d)}
     result.set(p.id,lot)
     reserved.push([p.id,lot])
     continue
   }
   let size=(p.scale??1)*(p.id==='ngomon'?1.32:p.kind==='gate'?.93:.85)
   const passage=p.kind==='gate'&&!custom.has(p.id)
   let [w,d]=custom.has(p.id)?[.5*size,.5*size]:
     passage?[.69*size,.315*size]:
     p.id==='kydai'?[.502*size,.22*size]:
     [.57*size,.31*size]
   if(p.id==='phuvanlau'||p.id==='nghenhluongdinh'){
     w=size/2
     d=w+1.87/metres // include both external flights of steps
   }
   if(p.kind==='school'||(['gahue','biaquochoc','chodongba','thuongbac'].includes(p.id)&&custom.has(p.id))){
     w=p.width/2
     d=p.depth/2
   }
   if(p.id==='chotayloc'&&custom.has(p.id)){
     w=16/metres
     d=15/metres
   }
   if(p.id==='hotinhtam')w=d=.077
   let radius=Math.hypot(w,d)
   // Keep the riverside lawn beside Bia Quốc Học free of street houses.
   if(p.id==='biaquochoc')radius=1
   const [tx,tz]=p.center??[x-.48,z-.48]
   const nearby=roads.filter(edge=>nearRoad([edge],x,z,5+radius))
   let best,score=Infinity
   function consider(a,b,r){
     const cost=Math.hypot(a-x,b-z)+.6*Math.hypot(a-tx,b-tz)
     if(cost>=score||reserved.some(([id,lot])=>{
       const dx=lot.x-a,dz=lot.z-b
       // Facing plots across Lê Lợi share axes even when rotated by 180 degrees.
       const alignedSchool=(p.kind==='school'||lot.campus)&&Math.abs(Math.sin(r-lot.r))<1e-6
       if(alignedSchool||r===lot.r&&((id==='kydai'&&p.id==='phuvanlau')||
          (id.startsWith('cuuvithancong-')&&p.model===gateModel)||
          (p.id.startsWith('cuuvithancong-')&&lot.model===gateModel))){
         return Math.abs(dx*Math.cos(r)-dz*Math.sin(r))<lot.w+w+.025&&
           Math.abs(dx*Math.sin(r)+dz*Math.cos(r))<lot.d+d+.025
       }
       return dx*dx+dz*dz<(radius+lot.radius+.025)**2
     }))return
     if(passage?!clearGateway(nearby,a,b,r,size):!clearRoads(nearby,a,b,w,d,r))return
     if(!dryPlot(wet,a,b,w,p.model===gateModel?.24:d,r))return
     best={x:a,z:b,r,size,radius,w,d,passage,model:(p.id==='gahue'||p.id==='biaquochoc'||p.id==='chodongba'||p.id==='chotayloc'||p.id==='thuongbac')&&custom.has(p.id)?p.id:p.model}
     score=cost
   }
   consider(tx,tz,(p.rotation??45)*Math.PI/180)
   if(!best&&!passage&&p.kind!=='school'){
     // Face the entrance toward the arrival point, preferring the shortest approach.
     for(const factor of [1,.88,.76]){
       if(factor!==1){
         if(best&&Math.hypot(best.x-x,best.z-z)<1.23)break
         const ratio=factor===.88?.88:.76/.88
         size*=ratio;w*=ratio;d*=ratio;radius*=ratio
       }
       for(let ring=0;ring<48;ring++){
         const dist=d+roadRadius+.035+ring*.065
         if(dist>score)break
         for(let j=0;j<48;j++){
           const r=j*Math.PI/24
           const a=x-Math.sin(r)*dist,b=z-Math.cos(r)*dist
           consider(a,b,r)
           for(const delta of [-.52,.52])consider(a,b,r+delta)
         }
       }
     }
   }
   if(!best)throw new Error('Không có mặt bằng trống cho '+p.id)
   if(p.kind==='school'){
     best.campus=true
     if(['quochoc','haibatrung'].includes(p.id)&&custom.has(p.id))best.model=p.id
     else best.solid=[.57*size,.31*size]
   }
   result.set(p.id,best)
   reserved.push([p.id,best])
 }
 return result
}

// Shared lamp dimensions and daylight emissive colour for Phú Xuân and Đập Đá.
export const bridgeLamp=[
 [.181,.019,.312,.019,0x50516a],
 [.349,.057,.058,.056,0xff394a]
]

// Each beam is checked using its horizontal projection after tilting.
export function* bridgeRails({arrival,id},nodes,edges,roads,wet){
 const [x,z]=nodes[arrival]
 const phuXuan=id==='cauphuxuan',steel=id==='cautruongtien',bow=id==='caunguyenhoang',gazebo=id==='caudavien'
 const color=steel?0x9baeb9:bow?0xfff3dc:0xdfbe8a
 for(const e of edges.filter(e=>e.a===arrival||e.b===arrival)){
   const [u,v]=nodes[e.a===arrival?e.b:e.a]
   // Neighbours of the centre pin are the two bank intersections.
   const r=Math.atan2(u-x,v-z),span=Math.hypot(u-x,v-z)
   const n=steel?30:20
   const rise=i=>steel?.09+.172*Math.abs(Math.sin(3*Math.PI*i/n)):
     bow?.09+.47*(1-(i/n)**2):.102
   for(const side of [-1,1]){
     // A skew bank meets each rail at a different distance from the centre.
     const railOffset=.367
     const inChannel=t=>wet(x+t*Math.sin(r)+side*railOffset*Math.cos(r),
       z+t*Math.cos(r)-side*railOffset*Math.sin(r))
     let lo=0,hi=span+.6
     for(let i=0;i<18;i++){
       const mid=(lo+hi)/2
       if(inChannel(mid))lo=mid
       else hi=mid
     }
     const step=lo/n
     function* beam(t,y,w,h,d,c,tilt=0,offset=railOffset,shape){
       const a=x+t*Math.sin(r)+side*offset*Math.cos(r)
       const b=z+t*Math.cos(r)-side*offset*Math.sin(r)
       const depth=Math.abs(d*Math.cos(tilt))+Math.abs(h*Math.sin(tilt))
       if(clearRoads(roads,a,b,w/2,depth/2,r))yield [c,a,y,b,w,h,d,r,tilt,shape]
     }
     if(phuXuan){
       // Fit complete bays between the existing lamps, leaving their posts in place.
       const iron=0x465258
       function* post(t){
         yield* beam(t,.076,.008,.093,.008,iron,0,railOffset,'railPost')
         yield* beam(t,.037,.012,.014,.012,iron)
         yield* beam(t,.125,.014,.014,.014,iron,0,railOffset,'finial')
       }
       if(e.a===arrival)yield* post(0) // one shared centre post per side
       for(const [a,b,count] of [[0,4.5,3],[4.5,14.5,7],[14.5,n,4]]){
         const pitch=(b-a)*step/count
         for(let j=0;j<count;j++){
           const end=a*step+(j+1)*pitch
           yield* beam(end-pitch/2,.076,.005,.086,pitch,iron,0,railOffset,'phuXuan')
           if(j<count-1||b===n)yield* post(end)
         }
       }
     }
     for(let i=0;i<n;i++){
       const t=(i+.5)*step,h=rise(i),k=rise(i+1)
       if(phuXuan){
         yield* beam(t,.025,.038,.018,step+.001,0x646677,0,railOffset,'curb')
       }else{
         yield* beam(t,.05,.038,.045,step+.001,0x646677)
         yield* beam(t,(h+k)/2,.024,.021,Math.hypot(step,k-h)+.005,color,Math.atan2(h-k,step))
         if(steel||i%2===0)yield* beam(i*step,(h+.05)/2,.012,h-.05,.012,color)
       }
       if(steel){
         const dy=(i%2?h:k)-.07
         yield* beam(t,.07+dy/2,.008,.008,Math.hypot(step,dy),color,Math.atan2(i%2?dy:-dy,step))
       }
       if(!steel&&!bow&&i%10===4){
         for(const part of bridgeLamp)yield* beam(t,...part)
       }
       if(gazebo&&i===n/2){
         for(const s of [-1,1])yield* beam(t+s*.084,.171,.025,.31,.025,0xae4431,0,.433)
         yield* beam(t,.329,.186,.035,.267,0xa63829,0,.434)
         yield* beam(t,.364,.127,.039,.19,0xcf562b,0,.434)
       }
     }
   }
 }
}
