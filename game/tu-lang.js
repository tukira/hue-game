import raw from '../data/sites/tu-lang.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {waterFeatures} from './water.js'

const {features,frame}=JSON.parse(raw)
const {unit:k,temple,tomb}=layout.sites.langdongkhanh.courts
const entry=layout.nodes['lang-dong-khanh']
const rad=Math.PI/180
const frames={temple,tomb}
export function point(zone,u,v){
 const [x,z,r]=frames[zone],c=Math.cos(r*rad),s=Math.sin(r*rad)
 return [x+k*(u*c+v*s),z+k*(v*c-u*s)]
}
function local(zone,x,z){
 const [a,b,r]=frames[zone],c=Math.cos(r*rad),s=Math.sin(r*rad)
 return [((x-a)*c-(z-b)*s)/k,((x-a)*s+(z-b)*c)/k]
}
function project(zone,[x,y]){
 const {origin:[lon,lat],angle}=frame[zone]
 const u=(x-lon)*106800,v=(lat-y)*110680,c=Math.cos(angle*rad),s=Math.sin(angle*rad)
 return point(zone,u*c-v*s,u*s+v*c)
}
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const stops=select('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Tư Lăng',point:project(p.zone,g.coordinates),look:project(p.zone,p.look)
}))
const areas=features.filter(f=>['court','path','garden','wall'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(q=>project(p.zone,q))
}))
// Both short approaches meet at the existing Đoàn Nhữ Hài stop.
areas.push({kind:'path',width:2.55,points:[point('temple',-27,10),entry,point('tomb',0,25)]})
const anchors=select('anchor').map(({geometry:g,properties:p})=>{
 const [x,z]=project(p.zone,g.coordinates),r=(frames[p.zone][2]+p.yaw)*rad,u=k*p.scale
 return {...p,x,z,r,u,depthUnit:u*(p.depthScale??1),dem:g.coordinates[2],cos:Math.cos(r),sin:Math.sin(r)}
})
export const tuWaters=select('lake').map(({geometry:g,properties:p})=>({
 id:p.name,outline:g.coordinates[0].slice(0,-1).map(q=>project(p.zone,q)),level:.044
}))
const [pond]=waterFeatures(tuWaters)
const plots=select('boundary').map(({properties:{zone},geometry:g})=>{
 const [[x,z],,[a,b]]=g.coordinates[0].map(q=>local(zone,...project(zone,q)))
 const center=anchors.find(p=>p.zone===zone&&Math.hypot(p.x-frames[zone][0],p.z-frames[zone][1])<.001)
 return {zone,y:(center.dem-5)*.014,dist(X,Z){
   const [u,v]=local(zone,X,Z)
   return Math.max(x-u,u-a,z-v,v-b)
 }}
})
function forecourt(x,z){
 const [u,v]=local('temple',x,z)
 return u>=-27&&u<=22&&v>=32&&v<=51
}
export function withinTu(x,z){
 return x>-9.84&&x<-1.95&&z>17.7&&z<22.6&&
   (plots.some(p=>p.dist(x,z)<6)||Math.hypot(x-entry[0],z-entry[1])<1.17||forecourt(x,z))
}
export const atTu=(x,z)=>withinTu(x,z)||Math.hypot(x-entry[0],z-entry[1])<1.35
const clamp=t=>Math.max(0,Math.min(t,1))
export function tuRelief(x,z,base){
 if(x<-9.75||x>-2.1||z<17.75||z>22)return base
 for(const p of plots){
   const d=p.dist(x,z)
   const f=clamp((d-1.6)/(p.zone==='tomb'?3.4:5.7))
   if(f<1)return p.y+(base-p.y)*f*f*(3-2*f)
 }
 return base
}
const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
 const [u,v]=points[i],dx=x-u,dz=z-v
 return {u,v,dx,dz,len2:dx*dx+dz*dz}
}))
export function tuSite(ground){
 const objects=anchors.map(a=>({...a,y:ground(a.x,a.z)+a.offsetM*a.u}))
 function sample(x,z){
   if(!withinTu(x,z))return
   if(pond.contains(x,z))return null
   for(const {u,v,dx,dz,len2} of walls){
     const t=clamp(((x-u)*dx+(z-v)*dz)/len2)
     if(Math.hypot(x-u-t*dx,z-v-t*dz)<.027)return null
   }
   let y=ground(x,z)
   for(const a of objects){
     const u=((x-a.x)*a.cos-(z-a.z)*a.sin)/a.u
     const v=((x-a.x)*a.sin+(z-a.z)*a.cos)/a.depthUnit
     for(const [px,pz,w,h] of a.blocks)
       if(Math.abs(u-px)<w/2+.43&&Math.abs(v-pz)<h/2+.43)return null
     if(a.asset==='cung_mon'&&Math.abs(u)<6.65&&Math.abs(v)<8){
       const run=v>0?4.5:4
       y=Math.max(y,a.y+2.36*a.u*clamp((3.5+run-Math.abs(v))/run))
     }
     if(a.asset==='dien_ngung_hy'&&Math.abs(u)<2.3&&v<13.9&&v>0)
       y=Math.max(y,a.y+.76*a.u*clamp((13.9-v)/1.9))
   }
   return y
 }
 const pines=[],pads=[]
 function tree(zone,u,v,h){
   const [x,z]=point(zone,u,v)
   pines.push([x,z,ground(x,z),h])
 }
 for(const s of [-1,1]){
   for(let j=0;j<5;j++){
     tree('tomb',s*(4.7+j*.44),22+j*2.7,.32+j%3*.045)
     tree('temple',-26-j*2.9,10+s*(4+j*.44),.31+j%3*.043)
   }
   for(let j=0;j<7;j++)tree('tomb',15.8*s,-33+7*j,.36+j%4*.043)
   for(let j=0;j<6;j++)tree('temple',s*23.2,-11+j*7.7,.34+j%3*.047)
   tree('temple',s*10.4,22,.23)
 }
 for(let i=0;i<195;i++){
   const [x,z]=point('temple',-20+i*9.137%27,42+i*5.31%8)
   if(pond.contains(x,z))pads.push([x,z,pond.level+.003+(i%3)*.0004,.018+(i%5)*.004])
 }
 return {objects,sample,areas,pads,lakes:tuWaters,trees:[],pines,ramps:[],cuts:[],folder:'tu_lang',middle:entry,radius:12}
}
export function paintTu(ctx){
 ctx.save()
 for(const a of areas){
   ctx.beginPath()
   for(const p of a.points)ctx.lineTo(...p)
   if(a.width){ctx.lineWidth=a.width*k;ctx.strokeStyle=a.kind==='wall'?'#736455':'#d7c6a4';ctx.stroke()}
   else{ctx.fillStyle=a.kind==='garden'?'#61784c':'#b68a6b';ctx.fill()}
 }
 for(const a of anchors){
   if(a.asset==='bai_dinh')continue
   ctx.save()
   ctx.translate(a.x,a.z)
   ctx.rotate(-a.r)
   ctx.fillStyle=a.zone==='temple'?'#a9532e':'#65605b'
   for(const [u,v,w,d] of a.blocks)ctx.fillRect((u-w/2)*a.u,(v-d/2)*a.depthUnit,w*a.u,d*a.depthUnit)
   ctx.restore()
 }
 ctx.restore()
}
