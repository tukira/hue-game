import raw from '../data/sites/tu-dam.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}

const {frame,features}=JSON.parse(raw)
const {unit:k,origin,axis,east,north}=frame
const {center:[ox,oz],rotation}=layout.sites.chuatudam
const rad=Math.PI/180,r=rotation*rad,s=Math.sin(r),c=Math.cos(r)
const entrance=layout.nodes['chua-tu-dam']
export const point=(u,d)=>[ox+k*(u*c-d*s),oz-k*(u*s+d*c)]
function project([x,y]){
 const e=(x-origin[0])*east,n=(y-origin[1])*north,a=axis*rad
 return point(e*Math.cos(a)-n*Math.sin(a),e*Math.sin(a)+n*Math.cos(a))
}
const select=kind=>features.filter(f=>f.properties.kind===kind)
const anchors=select('anchor').map(({geometry:g,properties:p})=>{
 const [x,z]=project(g.coordinates),yaw=r+p.yaw*rad,u=k*p.scale
 return {...p,x,z,r:yaw,u,depthUnit:u,dem:g.coordinates[2],cos:Math.cos(yaw),sin:Math.sin(yaw)}
})
export const stops=select('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Chùa Từ Đàm',overview:true,point:project(g.coordinates),look:project(p.look)
}))
const areas=[...select('court'),...select('path')].map(({geometry:g,properties:p})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project)
}))
function edge(x,z){
 const u=((x-ox)*c-(z-oz)*s)/k,d=-((x-ox)*s+(z-oz)*c)/k
 return Math.max(u-21,-u-32,d-24,-d-46)*k
}
export const withinDamTemple=(x,z)=>edge(x,z)<=0
export const atDamTemple=(x,z)=>withinDamTemple(x,z)||Math.hypot(x-entrance[0],z-entrance[1])<=.72
// Feather only the temple terrace into the street datum.
export function templeRelief(x,z,base){
 return base*Math.max(0,Math.min(1,edge(x,z)/.18))
}
export function damTempleSite(ground){
 const objects=anchors.map(a=>({...a,y:ground(a.x,a.z)+.002}))
 function sample(x,z){
   if(!withinDamTemple(x,z))return undefined
   for(const a of objects){
     const u=Math.abs((x-a.x)*a.cos-(z-a.z)*a.sin)/a.u
     const v=((x-a.x)*a.sin+(z-a.z)*a.cos)/a.u
     if(a.asset==='an_ton'){
       if(Math.hypot(u,v)<6.6||u<2.5&&v>0&&v<7.9)return null
     }else if(u<a.width/2+.65&&Math.abs(v)<a.depth/2+.65||
       v>0&&v<25&&(u<5.2||Math.abs(u-10)<2.7))return null
   }
   return ground(x,z)+.003
 }
 return {objects,sample,areas,trees:[],lakes:[],ramps:[],cuts:[],unit:k,folder:'tu_dam',middle:point(0,-16),radius:7}
}
export function paintDamTemple(ctx){
 ctx.save()
 ctx.fillStyle='#be926c'
 ctx.beginPath()
 for(const p of areas[0].points)ctx.lineTo(...p)
 ctx.fill()
 for(const a of anchors){
   ctx.save()
   ctx.translate(a.x,a.z)
   ctx.rotate(-a.r)
   ctx.fillStyle='#a54d32'
   if(a.asset==='an_ton'){
     ctx.beginPath()
     ctx.arc(0,0,a.width*a.u/2,0,Math.PI*2)
     ctx.fill()
   }else ctx.fillRect(-a.width*a.u/2,-a.depth*a.u/2,a.width*a.u,a.depth*a.u)
   ctx.restore()
 }
 ctx.restore()
}
