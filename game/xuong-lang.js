import raw from '../data/sites/xuong-lang.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {waterFeatures} from './water.js'
import {metres} from './city-gate.js'

const {frame,features}=JSON.parse(raw)
const {origin:[lon,lat],along,across,east,north}=frame
const [ox,oz]=layout.sites.langthieutri.courtCenter
const k=1/metres
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const point=(d,n)=>[ox-d*k,oz-n*k]
export function geographic(x,z){
 const a=(ox-x)*metres*along/Math.SQRT2,b=(oz-z)*metres*across/Math.SQRT2
 return [lon+(a-b)/east,lat-(a+b)/north]
}
function project([x,y]){
 const a=(x-lon)*east/Math.SQRT2,b=(lat-y)*north/Math.SQRT2
 return point((a+b)/along,(b-a)/across)
}
export const stops=select('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Xương Lăng',point:project(g.coordinates),look:project(p.look)
}))
const areas=features.filter(f=>['court','path','garden','wall'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project)
}))
const boundary=select('boundary')[0].geometry.coordinates[0].map(project)
const [[right,bottom],,[left,top]]=boundary
const edge=(x,z)=>Math.max(left-x,x-right,top-z,z-bottom,0)
export const withinXuong=(x,z)=>edge(x,z)===0
export const atXuong=(x,z)=>withinXuong(x,z)||Math.hypot(x-right,z-(oz-1.42))<1.6
export const xuongWaters=select('lake').map(({geometry:g,properties:p})=>({
 id:p.name,outline:g.coordinates[0].slice(0,-1).map(project),level:p.level
}))
const lakes=waterFeatures(xuongWaters)
const anchors=select('anchor').map(({geometry:g,properties:p})=>{
 const [x,z]=project(g.coordinates),r=Math.PI/2+p.yaw*Math.PI/180,u=k*p.scale
 return {...p,x,z,r,u,depthUnit:u*(p.depthScale??1),dem:g.coordinates[2],cos:Math.cos(r),sin:Math.sin(r)}
})
const clamp=t=>Math.max(0,Math.min(t,1))
const deckY=.176
const pads=anchors.map(a=>{
 const [w,d]=a.deck??({
   tuong_chau:[33,17],buu_thanh:[26,26],bi_dinh:[13,15],duc_hinh:[13,15],
   hong_trach_mon:[13,11],dien_bieu_duc:[22,24],phoi_dien:[8,13],tung_vien:[17,10]
 }[a.asset]??[5,5])
 const y=a.deck?deckY:a.radius?deckY+1.38*k:Math.max(.09,(a.dem-5)*.018)
 return {...a,w:w*k/2,d:d*k/2,y}
})
export function xuongRelief(x,z,base,elevation){
 // Feather the north-east corner before the existing street, including
 // the neighbouring samples used by the terrain triangles.
 const fade=Math.max(edge(x,z)/.18,1-((z-23.96)*.63-(x+4.0)*.78-.32)/.35)
 if(fade>=1)return base
 let y=Math.max(.086,(elevation(...geographic(x,z))-5)*.018)
 for(const a of pads){
   const delta=Math.max(Math.abs(x-a.x)-a.d,Math.abs(z-a.z)-a.w)
   y=a.y+(y-a.y)*clamp((delta-.03)/.21)
 }
 const d=(ox-x)*metres,n=(oz-z)*metres
 const banks=clamp(Math.max(50-d,d-72,Math.abs(n)-24)/5)
 y=deckY+(y-deckY)*banks
 return y+(base-y)*fade*fade*(3-2*fade)
}
export function xuongSite(ground,hasDem){
 const objects=pads.map(a=>({...a,y:(a.deck||a.radius&&hasDem?a.y:ground(a.x,a.z))+a.offsetM*k}))
 const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
   const [u,v]=points[i],dx=x-u,dz=z-v
   return {u,v,dx,dz,len:Math.hypot(dx,dz)}
 }))
 const bridges=objects.filter(a=>a.deck)
 const wet=(x,z)=>lakes.some(lake=>lake.contains(x,z))
 function sample(x,z){
   if(!withinXuong(x,z))return
   for(const a of bridges){
     if(Math.abs(x-a.x)<=a.d+.001&&Math.abs(z-a.z)<a.w)return Math.abs(z-a.z)<a.w-.029?a.y:null
   }
   if(wet(x,z))return null
   for(const {u,v,dx,dz,len} of walls){
     const t=clamp(((x-u)*dx+(z-v)*dz)/(len*len))
     if(Math.hypot(x-u-t*dx,z-v-t*dz)<.038)return null
   }
   for(const a of objects){
     const u=((x-a.x)*a.cos-(z-a.z)*a.sin)/a.u
     const v=-((x-a.x)*a.sin+(z-a.z)*a.cos)/a.depthUnit
     if(a.radius){
       if(Math.hypot(u,v)<a.radius)return null
       if(Math.abs(u)<2&&v>=-16&&v<-13)return a.y+1.38*k*(v+13)/3
     }
     for(const [px,py,w,h] of a.blocks){
       if(Math.abs(u-px)<w/2+.5&&Math.abs(v-py)<h/2+.5)return null
     }
   }
   let y=ground(x,z)
   for(const a of objects){
     if(!['hong_trach_mon','bi_dinh','duc_hinh','dien_bieu_duc'].includes(a.asset))continue
     const u=Math.abs(z-a.z)/a.u,v=Math.abs(x-a.x)/a.u
     const [half,run,h]=a.asset==='hong_trach_mon'?[5,2,.75]:a.asset==='dien_bieu_duc'?[12.5,3,1.15]:[5.5,2.7,a.asset==='bi_dinh'?1.94:1.28]
     if(u<2.32&&v<half+run)y=Math.max(y,a.y+h*a.u*clamp((half+run-v)/run))
   }
   return y
 }
 const trees=[],lotus=[]
 for(let i=0;i<380;i++){
   const d=-9+i*31.71%108,n=-27+i*49.97%90
   const [x,z]=point(d,n)
   if(wet(x,z)){
     if(d<48||Math.abs(n)>13)for(let j=0;j<13;j++){
       const u=x+.029*Math.sqrt(j)*Math.cos(j*2.4),v=z+.029*Math.sqrt(j)*Math.sin(j*2.4)
       const lake=lakes.find(l=>l.contains(u,v))
       if(lake)lotus.push([u,v,lake.level+.003+(j%3)*.0004,.018+(j%5)*.003])
     }
     continue
   }
   if((d>80&&Math.hypot(d-86.5,n)<11)||(n<-19||d>78&&Math.abs(n)>15||n>18&&n<23&&d>43||d<5&&n>33))
     trees.push([x,z,.31+i%13*.021])
 }
 const models=objects.flatMap(a=>a.detail?[a,{...a,asset:a.detail}]:[a])
 return {objects:models,sample,areas,pads:lotus,lakes:xuongWaters,trees,ramps:[],cuts:[],folder:'xuong_lang',middle:point(40,20),radius:12}
}
export function paintXuong(ctx){
 ctx.save()
 for(const a of areas){
   ctx.beginPath()
   for(const p of a.points)ctx.lineTo(...p)
   if(a.width){ctx.lineWidth=a.width*k;ctx.strokeStyle=a.kind==='wall'?'#736455':'#d7c6a4';ctx.stroke()}
   else{ctx.fillStyle=a.kind==='garden'?'#61784c':'#b68a6b';ctx.fill()}
 }
 for(const a of pads){
   ctx.fillStyle=a.asset.includes('dien')?'#963e28':'#74665c'
   ctx.fillRect(a.x-a.d*.78,a.z-a.w*.78,1.56*a.d,1.56*a.w)
 }
 ctx.restore()
}
