import {metres} from './city-gate.js'
import {deckHeight} from './thanh-long.js'
import {lakeFloor} from './tinh-tam.js'
import {crossingAt} from './moat.js'
import {forecourt} from './citadel.js'

// Index only walkable triangles. A vertical sample then visits one local cell.
export function triangleSampler(parts){
 const cells=new Map()
 for(const {geometry,matrixWorld} of parts){
  const position=geometry.attributes.position
  const vertices=matrixWorld?new Float64Array(position.count*3):position.array
  if(matrixWorld){
   // A narrow, skew end triangle must still cover the exact bank node.
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i),m=matrixWorld.elements
    for(let k=0;k<3;k++)vertices[i*3+k]=m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]
   }
  }
  const indices=geometry.index.array
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
   const x=vertices[a],z=vertices[a+2],u=vertices[b]-x,v=vertices[b+2]-z,s=vertices[c]-x,t=vertices[c+2]-z
   const det=u*t-v*s
   if(Math.abs(det)<1e-10)continue
   const tri={x,z,u,v,s,t,det,y:vertices[a+1],dy:vertices[b+1]-vertices[a+1],dz:vertices[c+1]-vertices[a+1]}
   for(let j=Math.floor(x+Math.min(0,u,s));j<=x+Math.max(0,u,s);j++){
     for(let k=Math.floor(z+Math.min(0,v,t));k<=z+Math.max(0,v,t);k++){
       const key=j*256+k
       if(!cells.has(key))cells.set(key,[])
       cells.get(key).push(tri)
     }
   }
  }
 }
 return (x,z)=>{
   let y=0
   for(const p of cells.get(Math.floor(x)*256+Math.floor(z))||[]){
     const a=((x-p.x)*p.t-(z-p.z)*p.s)/p.det
     const b=((z-p.z)*p.u-(x-p.x)*p.v)/p.det
     if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)y=Math.max(y,p.y+a*p.dy+b*p.dz)
   }
   return y
 }
}

export function floorSampler(geometry,park,stele,school,haiBaTrung){
 const paving=triangleSampler([{geometry}])
 const {center:[cx,cz],angle,width,depth}=forecourt
 const cos=Math.cos(angle),sin=Math.sin(angle)
 return (x,z)=>{
   if(crossingAt(x,z))return .036
   const dx=x-cx,dz=z-cz
   let y=Math.abs(dx*cos-dz*sin)<width/2&&Math.abs(dx*sin+dz*cos)<depth/2?.013:0
   y=Math.max(y,paving(x,z))
   if(park?.model==='thuongbac'&&Math.abs(x-park.x)<1&&Math.abs(z-park.z)<1){
     const u=Math.abs(((x-park.x)*Math.cos(park.r)-(z-park.z)*Math.sin(park.r))*metres)
     const v=-((x-park.x)*Math.sin(park.r)+(z-park.z)*Math.cos(park.r))*metres
     if(u<5.83&&Math.abs(v-5.52)<5.83)y=.77/metres
     else if(u<2&&v>=-1.81&&v<-.31)y=(.07+.14*Math.min(4,1+Math.floor((v+1.81)/.37)))/metres
   }
   if(stele?.model==='biaquochoc'&&Math.abs(x-stele.x)<2.2&&Math.abs(z-stele.z)<2.2){
     const lateral=((x-stele.x)*Math.cos(stele.r)-(z-stele.z)*Math.sin(stele.r))*metres
     const u=Math.abs(lateral)
     const v=-((x-stele.x)*Math.sin(stele.r)+(z-stele.z)*Math.cos(stele.r))*metres
     if(u<11.5&&Math.abs(v)<3.35)y=1.74/metres
     else if(u<3.5&&Math.abs(v)<5.2)y=(.06+1.68*Math.ceil((5.2-Math.abs(v))/.21)/9)/metres
     else if(u<16&&v>=-6.1-lateral*1.4/32&&v<8)y=Math.max(y,.061/metres)
     else if(u<32&&v>=8+Math.max(0,u-17)/3&&v<=22+4.4*Math.cos(Math.min(1,u/11)*Math.PI/2)**2)y=.072/metres
   }
   if(school?.model==='quochoc'&&Math.abs(x-school.x)<1.5&&Math.abs(z-school.z)<1.5){
     const u=Math.abs(((x-school.x)*Math.cos(school.r)-(z-school.z)*Math.sin(school.r))*metres)
     const v=-((x-school.x)*Math.sin(school.r)+(z-school.z)*Math.cos(school.r))*metres+school.d*metres
     if(u<20.8&&v>.15&&v<39.85){
       const lawn=u>.64&&u<6.48&&v>3.03&&v<21.87&&Math.abs(v-14.38)>.59&&Math.hypot(u,v-14.38)>3.8
       const covered=u>5.5&&u<12.77&&Math.abs(v-23.74)<1.07
       const pitch=u<7&&Math.abs(v-35.67)<3.05
       y=(covered?.127:pitch?.105:lawn?.102:.054)/metres
     }
   }
   if(haiBaTrung?.model==='haibatrung'&&Math.abs(x-haiBaTrung.x)<1.5&&Math.abs(z-haiBaTrung.z)<1.5){
     const {x:a,z:b,r}=haiBaTrung
     const u=Math.abs(((x-a)*Math.cos(r)-(z-b)*Math.sin(r))*metres)
     const v=-((x-a)*Math.sin(r)+(z-b)*Math.cos(r))*metres+haiBaTrung.d*metres
     if(u<17.825&&v>.15&&v<39.85){
       const lawn=Math.abs(u-5.35)<3.06&&Math.abs(v-9.93)<7
       const pitch=u<7&&Math.abs(v-36.83)<2.275
       y=(pitch?.1:lawn?.102:.056)/metres
     }
   }
   return Math.max(y,lakeFloor(x,z),deckHeight(x,z))
 }
}

// Each stylised leg is a single cylinder. Solve its length and angle from hip to sole.
export function fitLegs(legs,walker,floor,x,z,y,yaw,phase){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 legs.forEach((leg,i)=>{
   const sign=i?1:-1
   const forward=phase?sign*Math.cos(phase)*.054:0
   const side=leg.position.x*walker.scale.x,reach=forward*walker.scale.z
   const ground=floor(x+side*c+reach*s,z-side*s+reach*c)
   const sole=(ground-y)/walker.scale.y+.035*Math.max(0,sign*Math.sin(phase))
   const hip=.136
   leg.position.y=(hip+sole)/2
   leg.position.z=forward/2
   leg.scale.y=Math.hypot(hip-sole,forward)
   leg.rotation.x=Math.atan2(-forward,hip-sole)
 })
}
