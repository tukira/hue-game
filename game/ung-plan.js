import raw from '../data/sites/ung-lang.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {metres} from './city-gate.js'

const {features,frame}=JSON.parse(raw)
const {origin:[lon,lat],axis,east,north,startM,lengthM,playLength,width}=frame
const {center:[ox,oz],rotation}=layout.sites.langkhaidinh
const az=Math.atan2((axis[0]-lon)*east,(axis[1]-lat)*north)
const sin=Math.sin(az),cos=Math.cos(az)
export const angle=rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
export const unit=1/metres
const half=width/2
// d follows the ascent, n is positive on the visitor's right.
export function point(d,n=0){
 return [ox+unit*(n*c-d*s),oz-unit*(d*c+n*s)]
}
function local(x,z){
 return [(-(x-ox)*s-(z-oz)*c)*metres,((x-ox)*c-(z-oz)*s)*metres]
}
function survey([x,y]){
 const a=(x-lon)*east,b=(y-lat)*north
 return [((a*sin+b*cos-startM)*playLength/lengthM),a*cos-b*sin]
}
export function geographic(x,z){
 const [d,n]=local(x,z),a=startM+d*lengthM/playLength
 return [lon+(a*sin+n*cos)/east,lat+(a*cos-n*sin)/north]
}
export const project=q=>point(...survey(q))
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const stops=select('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Ứng Lăng',point:project(g.coordinates),look:project(p.look)
}))
export const paths=select('path').map(({geometry:g,properties:p})=>({
 ...p,points:g.coordinates.map(project)
}))
export const flights=select('flight').map(({geometry:g,properties:p})=>{
 const [a,b]=g.coordinates.map(q=>survey(q)[0])
 return {...p,a,b}
})
export const courts=select('court').map(({geometry:g,properties:p})=>{
 const [[a,l],[b],[,r]]=g.coordinates[0].map(survey)
 return {...p,a,b,l,r}
})
const anchors=select('anchor').map(({geometry:{coordinates:q},properties:p})=>{
 const [x,z]=project(q),r=angle+p.yaw*Math.PI/180
 return {...p,x,z,r,dem:q[2],cos:Math.cos(r),sin:Math.sin(r)}
})
const inFrame=(x,z,pad)=>{
 if(Math.abs(x-ox)>8||Math.abs(z-oz)>8)return false
 const [d,n]=local(x,z)
 return Math.abs(n)<=half+pad&&d>=-3-pad&&d<=playLength+pad
}
export const withinUng=(x,z)=>inFrame(x,z,1)
export const atUng=(x,z)=>withinUng(x,z)||Math.hypot(x-ox,z-oz)<1.26
const entranceDEM=select('flight')[0].geometry.coordinates[0][2]
const base=(entranceDEM-5)*.018
const summit=flights.at(-1).offsetM+flights.at(-1).riseM
// The hill follows the surveyed DEM. Cut the soil only under the masonry
// (including a small margin for vertices of the coarser ground grid).
export function ungRelief(x,z,original,elevation){
 if(!inFrame(x,z,18))return original
 const [d,n]=local(x,z)
 const edge=Math.max(Math.abs(n)-half,d-playLength,0)
 const t=Math.min(1,Math.max(0,edge/18,(-d-3)/6))
 if(t===1)return original
 let h=base+(elevation(...geographic(x,z))-entranceDEM)*unit
 if(edge<2){
   const f=flights.find(f=>d<f.b+1.6)
   const top=base+unit*(f?.offsetM??summit)
   h=Math.min(h,top-.026)
   if(d<1.6)h=base-.005
 }
 return h+(original-h)*t*t*(3-2*t)
}

export function ungSurface(hasDem=true){
 const datum=hasDem?base:0
 const objects=anchors.map(o=>({...o,y:datum+o.offsetM*unit}))
 const obstacles=objects.filter(o=>o.blocks.length)
 const pavilion=objects.find(o=>o.asset==='bi_dinh')
 function sample(x,z){
   if(!withinUng(x,z))return
   const [d,n]=local(x,z)
   if(d< -3||d<0&&Math.abs(n)>10||Math.abs(n)>half+.15||d>playLength+.16)return
   if(Math.abs(n)>half-1||d>playLength-1||d<.8&&Math.abs(n)>9)return null
   if(d<0&&Math.abs(n)>8.06&&d>-.9)return null
   for(const a of obstacles){
     const u=((x-a.x)*a.cos-(z-a.z)*a.sin)*metres
     const v=-((x-a.x)*a.sin+(z-a.z)*a.cos)*metres
     if(a===pavilion&&Math.abs(u)<1.55&&v>=-5.3&&v<-1.42){
       return a.y+unit*.98*Math.min(1,(v+5.3)/1.8)
     }
     for(const [px,py,w,h] of a.blocks){
       if(Math.abs(u-px*a.scale[0])<w*a.scale[0]/2+.52&&Math.abs(v-py*a.scale[2])<h*a.scale[2]/2+.52)return null
     }
   }
   for(const f of flights){
     if(d<f.a)return datum+unit*f.offsetM
     if(d>f.b)continue
     // Ramps only inside the actual steps. Block both sides of each dragon
     // and the retaining wall across the gaps between neighbouring stairs.
     for(const [center,w] of f.lanes){
       const gap=Math.abs(n-center)-w/2
       if(Math.abs(gap)<.93)return null
       if(gap<0)return datum+unit*(f.offsetM+f.riseM*(d-f.a)/(f.b-f.a))
     }
     return d>f.b-1?null:datum+unit*f.offsetM
   }
   return datum+unit*summit
 }
 return {datum,objects,sample}
}

export function paintUng(ctx){
 ctx.save()
 for(const path of paths){
   ctx.beginPath()
   for(const p of path.points)ctx.lineTo(...p)
   ctx.strokeStyle='#cbb493';ctx.lineWidth=path.width*unit;ctx.stroke()
 }
 ctx.translate(ox,oz);ctx.rotate(-angle);ctx.scale(unit,-unit)
 for(const {a,b,l,r,offsetM} of courts){
   ctx.fillStyle=offsetM>12?'#d9c4a4':'#c6ae90'
   ctx.fillRect(l,a,r-l,b-a)
 }
 for(const {a,b,lanes} of flights)for(const [n,w] of lanes){
   ctx.fillStyle='#efe0c3';ctx.fillRect(n-w/2,a,w,b-a)
 }
 ctx.restore()
 for(const a of anchors){
   if(!a.blocks.length)continue
   ctx.save();ctx.translate(a.x,a.z);ctx.rotate(-a.r);ctx.scale(unit*a.scale[0],-unit*a.scale[2])
   ctx.fillStyle=a.asset==='bon_cay'?'#55753e':a.asset==='truc_phong'?'#9c5330':'#565355'
   if(a.asset==='cung_thien_dinh')ctx.fillRect(-17.5,-13,35,26)
   else for(const [x,y,w,d] of a.blocks)ctx.fillRect(x-w/2,y-d/2,w,d)
   ctx.restore()
 }
}
