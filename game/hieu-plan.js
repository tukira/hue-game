import {metres} from './city-gate.js'
import raw from '../data/sites/hieu-lang.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {waterFeatures} from './water.js'
import {insideWater} from './placement.js'

const {features,frame}=JSON.parse(raw)
const {origin:[lon,lat],axis,east,north,unitsPerM:k,datumM}=frame
const [ox,oz]=layout.sites.langminhmang.center
const rad=Math.PI/180
// Rotate the whole survey once. Positive station follows the sacred way,
// lateral +N is on the right when walking from the gate towards the tomb.
const bearing=Math.atan2((axis[1]-lat)*north,(lon-axis[0])*east)
const sb=Math.sin(bearing),cb=Math.cos(bearing)
const s=Math.sin(frame.rotation*rad),c=Math.cos(frame.rotation*rad)
// Monotone piecewise projection. Keep the same inverse for the DEM, including
// the compressed garden behind Bi Đình and the wooded margins.
function convert(knots,value,reverse=0){
 let i=1
 while(i<knots.length-1&&value>knots[i][reverse])i++
 const a=knots[i-1],b=knots[i],out=1-reverse
 return a[out]+(b[out]-a[out])*(value-a[reverse])/(b[reverse]-a[reverse])
}
const along=d=>convert(frame.along,d)
export function sitePoint(d,n){
 const a=along(d),b=Math.sign(n)*convert(frame.across,Math.abs(n))
 return [ox+s*a-c*b,oz+c*a+s*b]
}
function surveyPoint([x,y]){
 const u=(lon-x)*east,v=(y-lat)*north
 return [cb*u+sb*v,cb*v-sb*u]
}
export function project(q){return sitePoint(...surveyPoint(q))}
export function geographic(x,z){
 const a=x-ox,b=z-oz,lateral=b*s-a*c
 const d=convert(frame.along,a*s+b*c,1)
 const n=Math.sign(lateral)*convert(frame.across,Math.abs(lateral),1)
 return [lon-(cb*d-sb*n)/east,lat+(sb*d+cb*n)/north]
}
export const detailUnit=1/metres
export const unit=k
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const areas=features.filter(f=>['boundary','path','court','garden','wall'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project)
}))
const boundary=areas.find(a=>a.kind==='boundary').points
const xs=boundary.map(p=>p[0]),zs=boundary.map(p=>p[1])
const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
function outside(x,z){return Math.max(left-x,x-right,top-z,z-bottom)}
export const within=(x,z)=>outside(x,z)<=0&&insideWater([boundary],x,z)
export const atHieu=(x,z)=>within(x,z)||Math.hypot(x-ox,z-oz)<1.46
export const hieuWaters=select('lake').map(({geometry:g,properties:p})=>({
 id:p.name,outline:g.coordinates[0].slice(0,-1).map(project),level:(p.levelM-datumM)*k
}))
const lakes=waterFeatures(hieuWaters)
export const anchors=select('anchor').map(({geometry:{coordinates:q},properties:p})=>{
 const [x,z]=project(q),r=Math.PI+(frame.rotation+p.yaw)*rad
 const u=p.scale*detailUnit
 const obj={...p,x,z,r,u,depthUnit:u,dem:q[2],cos:Math.cos(r),sin:Math.sin(r)}
 if(!p.deck)return obj
 // Only the longitudinal span follows the mapped banks. Keep the width of
 // the deck and the height of the balustrades in the same scale as the gates.
 const [d]=surveyPoint(q),half=p.deck[1]/2
 const start=along(d-half),end=along(d+half)
 const approach=[start-along(d-half-p.approachM[0]),along(d+half+p.approachM[1])-end]
 return {...obj,depthUnit:(end-start)/p.deck[1],approach}
})
export const hieuStops=anchors.filter(a=>a.visit).map(a=>({
 name:a.name,point:project(a.visit.point),look:[a.x,a.z],body:a.visit.body,site:'Hiếu Lăng'
}))
export function relief(x,z,base,sample){
 if(outside(x,z)>.65)return base
 // Preserve the unsmoothed, reprojected survey. Feather only outside the perimeter.
 let distance=Infinity
 if(!within(x,z)){
   for(let i=1;i<boundary.length;i++){
     const [a,b]=boundary[i-1],dx=boundary[i][0]-a,dz=boundary[i][1]-b
     const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
     distance=Math.min(distance,Math.hypot(x-a-dx*t,z-b-dz*t))
   }
   if(distance>=.65)return base
 }else distance=0
 const t=distance/.65
 const h=(sample(...geographic(x,z))-datumM)*k
 return h+(base-h)*t*t*(3-2*t)
}

export function siteSurface(ground,hasDem){
 const objects=anchors.map(a=>{
   const {x,z,offsetM,deck}=a
   const h=ground(x,z)
   const height=(hasDem&&a.elevationMode==='dem'?(a.dem-datumM)*k:h)+offsetM*k
   // Span from abutment to abutment above the water, without tilting the piers.
   const lake=deck&&lakes.find(l=>l.contains(x,z))
   const y=deck?Math.max(height,(lake?.level??0)+.46*a.u+Math.abs(a.grade)*deck[1]*a.depthUnit/2):height
   return {...a,y}
 })
 // The final stair and bridge are separate assets. Fit the bottom step
 // to the landing, accounting for the taller flight without modifying DEM.
 const bridge=objects.find(a=>a.landing)
 for(const a of objects)if(a.elevationMode==='landing'){
   const landingY=bridge.y+bridge.grade*bridge.deck[1]*bridge.depthUnit/2
   a.y=landingY+a.steps[2]*a.u+a.offsetM*k
 }
 const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
   const [u,v]=points[i],dx=x-u,dz=z-v
   return {x:u,z:v,dx,dz,length:Math.hypot(dx,dz)}
 }))
 const spans=objects.filter(o=>o.deck)
 // DEM returns canopy/ground on shore, not a sounding on the lake.
 // Walking and sight lines use the rendered surface there.
 const cuts=[]
 for(const a of objects){
   if(!a.deck&&!a.steps)continue
   const [width,length]=a.deck??a.steps
   const near=a.deck?-length/2:a.radius
   const far=near+length+(a.elevationMode==='landing'?bridge.approach[1]/a.u:0)
   const point=(w,d)=>[a.x+a.u*w*a.cos+a.depthUnit*d*a.sin,a.z+a.depthUnit*d*a.cos-a.u*w*a.sin]
   const half=width/2
   cuts.push({outline:[point(-half,near),point(half,near),point(half,far),point(-half,far)]})
 }
 function land(x,z){
   if(outside(x,z)<=0){
     if(cuts.some(c=>insideWater([c.outline],x,z)))return 0
     for(const lake of lakes)if(lake.contains(x,z))return lake.level
   }
   return ground(x,z)
 }
 const ramps=[]
 for(const a of spans){
   for(const sign of [-1,1]){
     const dx=a.sin*sign,dz=a.cos*sign,l=a.deck[1]*a.depthUnit/2
     const start=[a.x+dx*l,a.z+dz*l]
     const length=a.approach[sign<0?1:0]
     ramps.push({start,end:[start[0]+dx*length,start[1]+dz*length],h:a.y-sign*l*a.grade,width:a.deck[0]*a.u,dx,dz,length,landing:a.landing&&sign<0})
   }
 }
 function sample(x,z){
   if(outside(x,z)>.1)return
   for(const w of walls){
     const u=x-w.x,v=z-w.z,d=u*w.dx+v*w.dz
     if(d>=0&&d<=w.length*w.length&&Math.abs(u*w.dz-v*w.dx)<.021*w.length)return null
   }
   let y=0
   for(const a of objects){
     const dx=(x-a.x)/a.u,dz=(z-a.z)/a.u
     const w=Math.abs(dx*a.cos-dz*a.sin),d=dx*a.sin+dz*a.cos
     if(a.deck&&w<=a.deck[0]/2&&Math.abs(d)*a.u<=a.deck[1]*a.depthUnit/2)return a.y-a.grade*d*a.u
     if(a.radius){
       if(Math.hypot(w,d)<a.radius+.55)return null
       const [width,length,h]=a.steps
       if(w<width/2&&d<a.radius+length&&d>a.radius)return a.y-a.u*h*(d-a.radius)/length
     }
     if(a.block&&w<a.block[0]/2&&Math.abs(d)<a.block[1]/2&&w>=(a.block[2]??0)/2)return null
     if(a.platform){
       const [width,depth,h,run]=a.platform
       const edge=Math.max(0,Math.abs(d)-depth/2)
       if(w<=width/2&&(!edge||w<2.3&&edge<=run))y=Math.max(y,a.y+a.u*h*(1-edge/run))
     }
   }
   for(const {start:[a,b],dx,dz,length,h,width,landing} of ramps){
     const u=((x-a)*dx+(z-b)*dz)/length
     if(u>=0&&u<=1&&Math.abs((x-a)*dz-(z-b)*dx)<=width/2)return landing?h:h+(ground(x,z)+.005-h)*u
   }
   if(lakes.some(l=>l.contains(x,z)))return null
   return y
 }
 return {objects,sample,ramps,land,cuts}
}
export function paintHieu(ctx){
 ctx.save()
 for(const {points,kind,width} of areas){
   ctx.beginPath()
   for(const p of points)ctx.lineTo(...p)
   if(kind==='court'||kind==='garden'){
     ctx.fillStyle=kind==='court'?'#bc906c':'#527843'
     ctx.fill()
   }else{
     ctx.strokeStyle=kind==='path'?'#e4c69e':'#84705c'
     ctx.lineWidth=width?width*detailUnit:1.8*k
     ctx.stroke()
   }
 }
 for(const {x,z,r,u,depthUnit,deck,platform,block,radius} of anchors){
   ctx.save();ctx.translate(x,z);ctx.rotate(-r)
   ctx.fillStyle=deck?'#dbc6a6':'#934529'
   if(radius){
     ctx.beginPath();ctx.arc(0,0,radius*u,0,Math.PI*2);ctx.strokeStyle='#78624e';ctx.stroke()
   }else{
     const [w,d]=deck??platform??block??[0,0]
     ctx.fillRect(-w*u/2,-d*depthUnit/2,w*u,d*depthUnit)
   }
   ctx.restore()
 }
 ctx.restore()
}
