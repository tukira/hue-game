import {crossingAt} from './moat.js'
import {forecourt} from './citadel.js'

// Index only walkable triangles. A vertical sample then visits one local cell.
export function floorSampler(geometry){
 const cells=new Map(),vertices=geometry.attributes.position.array,indices=geometry.index.array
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
 const {center:[cx,cz],angle,width,depth}=forecourt
 const cos=Math.cos(angle),sin=Math.sin(angle)
 return (x,z)=>{
   if(crossingAt(x,z))return .036
   const dx=x-cx,dz=z-cz
   let y=Math.abs(dx*cos-dz*sin)<width/2&&Math.abs(dx*sin+dz*cos)<depth/2?.013:0
   for(const p of cells.get(Math.floor(x)*256+Math.floor(z))||[]){
     const a=((x-p.x)*p.t-(z-p.z)*p.s)/p.det
     const b=((z-p.z)*p.u-(x-p.x)*p.v)/p.det
     if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)y=Math.max(y,p.y+a*p.dy+b*p.dz)
   }
   return y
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
