import raw from '../data/sites/thien-mu.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {PlaneGeometry,Mesh} from 'three'

const {frame,features}=JSON.parse(raw)
const {unit:k,axis,origin,east,north,tower,compression}=frame
const {center:[ox,oz],rotation}=layout.sites.chuathienmu
const rad=Math.PI/180,r=rotation*rad,c=Math.cos(r),s=Math.sin(r)
export function point(u,d){
 return [ox+k*(u*c-(d-tower)*s),oz-k*(u*s+(d-tower)*c)]
}
function local(x,z){
 return [((x-ox)*c-(z-oz)*s)/k,tower-((x-ox)*s+(z-oz)*c)/k]
}
function project([lon,lat]){
 const e=(lon-origin[0])*east,n=(lat-origin[1])*north,a=axis*rad
 return point(e*Math.cos(a)-n*Math.sin(a),tower+compression*(e*Math.sin(a)+n*Math.cos(a)))
}
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const stops=select('visit').map(({properties:p,geometry:g})=>({
 ...p,site:'Chùa Thiên Mụ',point:project(g.coordinates),look:project(p.look)
}))
const areas=features.filter(f=>!['visit','anchor'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project)
}))
const anchors=select('anchor').map(({properties:p,geometry:g})=>{
 const [x,z]=project(g.coordinates),yaw=r+p.yaw*rad
 return {...p,x,z,r:yaw,u:k*p.scale,depthUnit:k*p.scale,dem:g.coordinates[2],cos:Math.cos(yaw),sin:Math.sin(yaw)}
})
const [[left,start],,[right,end]]=areas[0].points.map(p=>local(...p).map(Math.round))
export function withinMu(x,z){
 if(x>ox+3||x<ox-7||z>oz+3||z<oz-8)return false
 const [u,d]=local(x,z)
 return u>=left&&u<=right&&d>=start&&d<=end
}
export const atMu=(x,z)=>withinMu(x,z)||Math.hypot(x-layout.nodes['chua-thien-mu'][0],z-layout.nodes['chua-thien-mu'][1])<=.72
const clamp=t=>Math.max(0,Math.min(1,t))
// Flatten the coarse DEM over each masonry terrace. The two flights have a shared landing.
const level=id=>anchors.find(a=>a.asset===id).dem
const delta=id=>(level(id)-level('phuoc_duyen'))*.5
const profile=[[18,0],[42,0],[52,delta('tam_quan')],[60,delta('tam_quan')],[78,delta('dai_hung')],[104,delta('dai_hung')],[110,delta('dia_tang')],[130,delta('dia_tang')],[142,delta('quan_am')],[156,delta('quan_am')],[193,delta('phuoc_hau')],[end,delta('phuoc_hau')]]
function height(u,d){
 let h=3.3*(clamp((d-4)/6.5)+clamp((d-11.5)/6.5))
 for(let i=1;i<profile.length;i++){
   const [a,y]=profile[i-1],[b,v]=profile[i]
   if(d>=a&&d<=b){h+=y+(v-y)*(d-a)/(b-a);break}
 }
 return k*h*clamp(Math.min((right-Math.abs(u))/12,(end-d)/10))
}
export const hill=(x,z)=>height(...local(x,z))
export function hillMesh(material){
 const g=new PlaneGeometry(1,1,right-left,end-start),v=g.attributes.position
 for(let j=0,i=0;j<=end-start;j++)for(let u=left;u<=right;u++,i++){
   const d=end-j,[x,z]=point(u,d)
   v.setXYZ(i,x,height(u,d)-.0006,z)
 }
 g.computeVertexNormals()
 const mesh=new Mesh(g,material)
 mesh.receiveShadow=true
 return mesh
}
export function muSite(){
 const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
   const [ax,az]=points[i],dx=x-ax,dz=z-az
   return [ax,az,dx,dz,dx*dx+dz*dz]
 }))
 const objects=anchors.map(a=>({...a,y:a.asset==='bac_da'?0:hill(a.x,a.z)+.002}))
 function sample(x,z){
   if(!withinMu(x,z))return undefined
   const [u,d]=local(x,z),w=Math.abs(u)
   for(const [ax,az,dx,dz,length] of walls){
     const t=clamp(((x-ax)*dx+(z-az)*dz)/length)
     if(Math.hypot(x-ax-t*dx,z-az-t*dz)<.035)return null
   }
   if(d>=3.3&&d<18&&Math.abs(w-4.5)<.76||Math.abs(d-4)<1.1&&Math.abs(w-7.3)<1.15)return null
   if(w>4.5&&w<23.9&&(Math.abs(d-9.9)<1||Math.abs(d-17.4)<1))return null
   for(const a of objects){
     const i=((x-a.x)*a.cos-(z-a.z)*a.sin)/a.u,j=((x-a.x)*a.sin+(z-a.z)*a.cos)/a.u
     for(const [cx,cz,b,h] of a.blocks)
       if(Math.abs(i-cx)<b/2+.52&&Math.abs(j-cz)<h/2+.52)return null
   }
   return height(u,d)+.003
 }
 const trees=[]
 for(const sign of [-1,1]){
   for(let j=0;j<28;j++)for(const u of [34,40])trees.push([...point(sign*(u+1.6*Math.cos(8*j+u)),12+j*7.4),k*(9+3*Math.sin(j+u))])
   for(let j=0;j<12;j++)trees.push([...point(sign*(16+j%3*6),124+7*j),k*(8+3*Math.sin(j))])
   for(const d of [14,23,35,46])trees.push([...point(sign*24,d),k*10])
   for(const u of [11,17,21])trees.push([...point(sign*u,13),k*(u===17?6:8)])
   for(const d of [61,67,74])trees.push([...point(sign*14,d),k*5])
 }
 return {objects,sample,trees,areas:areas.slice(1),unit:k,folder:'thien_mu',radius:11,middle:point(0,108),lakes:[],ramps:[],cuts:[]}
}
export function paintMu(ctx){
 ctx.save()
 for(const a of areas){
   ctx.beginPath()
   for(const p of a.points)ctx.lineTo(...p)
   if(a.width||a.kind==='wall'){ctx.strokeStyle=a.width?'#dbc6a0':'#736555';ctx.lineWidth=k*(a.width??.85);ctx.stroke()}
   else{ctx.fillStyle=a.kind==='court'?'#bc916d':'#66814a';ctx.fill()}
 }
 for(const a of anchors){
   ctx.save()
   ctx.translate(a.x,a.z)
   ctx.rotate(-a.r)
   ctx.fillStyle=a.asset==='phuoc_duyen'?'#a34628':'#504941'
   for(const [u,v,w,h] of a.blocks)ctx.fillRect((u-w/2)*a.u,(v-h/2)*a.u,w*a.u,h*a.u)
   ctx.restore()
 }
 ctx.restore()
}
