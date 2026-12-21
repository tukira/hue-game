import raw from '../data/sites/an-dinh.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
const {features,frame}=JSON.parse(raw)
const {center,rotation,scale:k,arrival}=layout.sites.cungandinh
const [X,Z]=center,entry=layout.nodes[arrival],rad=Math.PI/180
const r=rotation*rad,c=Math.cos(r),s=Math.sin(r)
export const point=(u,v)=>[X+k*(u*c+v*s),Z+k*(v*c-u*s)]
function local(x,z){
 return [((x-X)*c-(z-Z)*s)/k,((z-Z)*c+(x-X)*s)/k]
}
function project([lon,lat]){
 const x=(lon-frame.origin[0])*106800,z=(frame.origin[1]-lat)*110680
 const a=frame.angle*rad
 return point(x*Math.cos(a)-z*Math.sin(a),z*Math.cos(a)+x*Math.sin(a))
}
const get=kind=>features.filter(f=>f.properties.kind===kind)
export const stops=get('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Cung An Định',point:project(g.coordinates),look:project(p.look)
}))
export const palaceLakes=get('lake').map(({geometry:g},i)=>({
 id:'An Định '+i,level:.006,outline:g.coordinates[0].slice(0,-1).map(project)
}))
const areas=features.filter(f=>['court','garden','wall'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project),color:0xc2a283
}))
areas.push({kind:'path',points:[entry,point(0,35),point(0,31)],width:2.4})
export function atPalace(x,z){
 if(Math.abs(x-X)>1.65||Math.abs(z-Z)>2.42)return false
 const [u,v]=local(x,z)
 return (Math.abs(u)<24&&v>=-65&&v<38)||Math.hypot(x-entry[0],z-entry[1])<.67
}
export function palaceSite(ground){
 const objects=get('anchor').map(({properties:p,geometry:{coordinates:q}})=>{
   const [x,z]=project(q),angle=r+p.yaw*rad
   return {...p,x,z,r:angle,y:ground(x,z)+p.offsetM*k,u:k*p.scale,depthUnit:k*p.scale,dem:q[2],cos:Math.cos(angle),sin:Math.sin(angle)}
 })
 const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
   const [u,v]=points[i],dx=x-u,dz=z-v
   return {u,v,dx,dz,len2:dx*dx+dz*dz}
 }))
 function sample(x,z){
   if(!atPalace(x,z))return
   for(const {u,v,dx,dz,len2} of walls){
     const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/len2))
     if(Math.hypot(x-u-t*dx,z-v-t*dz)<.019)return null
   }
   const [u,v]=local(x,z),a=Math.abs(u),base=ground(x,z)
   if(Math.hypot(u,v+25)<1.86)return null
   if(a>1.23&&a<12&&Math.abs(v+56)<6.13)return null
   if(a>1.3&&a<6.45&&Math.abs(v-31)<1.76)return null
   if(Math.hypot(u,v-20.5)<5.68||a<6.75&&Math.abs(v-20.5)<1.25)return null
   if(Math.abs(a-6.28)<3.16&&Math.abs(Math.abs(v+25)-5.36)<3.62)return null
   if(a<1.38&&v<13.7&&v>-1.9)return base+k*1.1*Math.min(1,(13.7-v)/2.1)
   if(a<18.5&&v>-9.94&&v<11.95)return null
   if(Math.abs(a-14.5)<3.94&&Math.abs(v+25)<11.36)return null
   if(Math.abs(a-7)<5.21&&Math.abs(v+43)<5.22)return null
   return base
 }
 const pines=get('tree').map(({geometry:g},i)=>{
   const [x,z]=project(g.coordinates)
   return [x,z,ground(x,z),.25+.031*(i%4)]
 })
 return {objects,sample,areas,pines,trees:[],cuts:[],lakes:palaceLakes,ramps:[],unit:k,folder:'an_dinh',middle:center,radius:9}
}
export function paintPalace(ctx){
 ctx.save()
 for(const a of areas){
   ctx.beginPath()
   for(const p of a.points)ctx.lineTo(...p)
   if(a.kind==='wall'||a.kind==='path'){
     ctx.lineWidth=a.kind==='wall'?.019:.07
     ctx.strokeStyle=a.kind==='wall'?'#846043':'#d7bb92'
     ctx.stroke()
   }else{ctx.fillStyle=a.kind==='garden'?'#758e4c':'#d9b786';ctx.fill()}
 }
 ctx.translate(X,Z)
 ctx.rotate(-r)
 ctx.scale(k,k)
 ctx.fillStyle='#a35334'
 ctx.fillRect(-18,-10,36,20)
 ctx.fillRect(-6,30,12,2)
 ctx.fillStyle='#766454'
 ctx.beginPath();ctx.arc(0,20.5,4.8,0,Math.PI*2);ctx.fill()
 for(const s of [-1,1]){
   ctx.fillStyle='#ac5135'
   ctx.fillRect(s*14.5-3,-36,6,22)
   ctx.fillStyle='#a08a6d'
   ctx.fillRect(s*7-5,-48,10,10)
 }
 ctx.restore()
}
