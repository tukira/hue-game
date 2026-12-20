import raw from '../data/sites/thien-tho.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {waterFeatures} from './water.js'
import {metres} from './city-gate.js'

const {frame,features}=JSON.parse(raw)
const {origin:[lon,lat],along,across,east,north}=frame
const [ox,oz]=layout.sites.langgialong.courtCenter
const k=1/metres
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const point=(d,n)=>[ox-n*k,oz+d*k]
export const geographic=(x,z)=>[lon+(ox-x)*metres*across/east,lat+(z-oz)*metres*along/north]
const project=([x,y])=>point((y-lat)*north/along,(x-lon)*east/across)
export const stops=select('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Thiên Thọ Lăng',point:project(g.coordinates),look:project(p.look)
}))
const areas=features.filter(f=>['court','path','garden','wall'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project)
}))
const boundary=select('boundary')[0].geometry.coordinates[0].map(project)
const [[right,top],,[left,bottom]]=boundary
const edge=(x,z)=>Math.max(left-x,x-right,top-z,z-bottom,0)
export const withinTho=(x,z)=>edge(x,z)===0
export const atTho=(x,z)=>withinTho(x,z)||Math.hypot(x-left,z-top)<1.17
export const thoWaters=select('lake').map(({geometry:g,properties:p})=>({
 id:p.name,outline:g.coordinates[0].slice(0,-1).map(project),level:.036
}))
const [lake]=waterFeatures(thoWaters)
const anchors=select('anchor').map(({geometry:g,properties:p})=>{
 const [x,z]=project(g.coordinates),r=Math.PI+p.yaw*Math.PI/180,u=k*p.scale
 return {...p,x,z,r,u,depthUnit:u*(p.depthScale??1),dem:g.coordinates[2],cos:Math.cos(r),sin:Math.sin(r)}
})
const stairs=anchors.find(a=>a.count)
const span=stairs.pitch*stairs.count
const courtY=(stairs.dem-5)*.018
const summit=courtY+stairs.count*stairs.rise*k
const landings=anchors.filter(a=>a.asset!=='san_te').map(a=>{
 const [w,d]=a.deck??({
   tuong_chau:[35,20],buu_thanh:[35,40],thien_tho_huu:[34,40],bi_dinh:[19,17],nghi_mon:[17,7],
   dien_minh_thanh:[26,31],dien_gia_thanh:[26,31],phoi_dien:[13,18],nha_phu:[9,12]
 }[a.asset]??[5,5])
 const y=a.asset==='tuong_chau'?courtY:a.asset==='buu_thanh'?summit:a.deck?.098:Math.max(.085,(a.dem-5)*.018)
 return {...a,w:w*k/2,d:d*k/2,y}
})
const clamp=t=>Math.max(0,Math.min(t,1))
export function thoRelief(x,z,base,elevation){
 const fade=edge(x,z)/.58
 if(fade>=1)return base
 let y=Math.max(.078,(elevation(...geographic(x,z))-5)*.018)
 for(const a of landings){
   const delta=Math.max(Math.abs(x-a.x)-a.w,Math.abs(z-a.z)-a.d)
   const f=clamp((delta-.042)/.3)
   y=a.y+(y-a.y)*f
 }
 const d=(z-stairs.z)*metres
 const f=clamp((Math.max(Math.abs(x-stairs.x)-.87,-d*k,(d-span)*k)-.045)/.33)
 // Keep the coarse DEM below the stone treads even along triangle diagonals.
 const grade=courtY+stairs.count*stairs.rise*k*clamp((d-7)/span)-.016*clamp((d+2)/2)+.016*clamp((d-span)/2)
 y=grade+(y-grade)*f
 return y+(base-y)*fade*fade*(3-2*fade)
}
export function thoSite(ground,hasDem){
 const objects=anchors.map(a=>({...a,y:a===stairs?(hasDem?courtY:0):a.deck?.098:ground(a.x,a.z)+a.offsetM*k}))
 const bridge=objects.find(a=>a.deck)
 const start=objects.find(a=>a.count)
 const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
   const [u,v]=points[i],dx=x-u,dz=z-v
   return {u,v,dx,dz,len:Math.hypot(dx,dz)}
 }))
 function sample(x,z){
   if(!withinTho(x,z))return
   if(Math.abs(x-bridge.x)<.12&&Math.abs(z-bridge.z)<.602)return Math.abs(x-bridge.x)<.087?bridge.y:null
   if(lake.contains(x,z))return null
   const d=(z-start.z)*metres,n=Math.abs(x-start.x)*metres
   if(d>=0&&d<=span&&n<17.6){
     const t=d%start.pitch
     if(n>16||t>start.pitch-start.run-.5&&n>2.42)return null
     return start.y+start.rise*k*(Math.floor(d/start.pitch)+clamp((t-start.pitch+start.run)/start.run))
   }
   for(const {u,v,dx,dz,len} of walls){
     const t=clamp(((x-u)*dx+(z-v)*dz)/(len*len))
     if(Math.hypot(x-u-t*dx,z-v-t*dz)<.038)return null
   }
   for(const a of objects){
     const u=((x-a.x)*a.cos-(z-a.z)*a.sin)/a.u
     const v=-((x-a.x)*a.sin+(z-a.z)*a.cos)/a.depthUnit
     for(const [px,py,w,h] of a.blocks){
       if(Math.abs(u-px)<w/2+.5&&Math.abs(v-py)<h/2+.5)return null
     }
   }
   return ground(x,z)
 }
 const trees=[]
 for(let i=0;i<740;i++){
   const [x,z]=point(-31+(i*53.47)%209,-163+(i*89.41)%244)
   if(lake.contains(x,z)||objects.some(a=>Math.hypot(x-a.x,z-a.z)<1.15))continue
   if(areas.some(a=>a.kind==='path'&&a.points.slice(1).some(([p,q],j)=>{
     const [u,v]=a.points[j],dx=p-u,dz=q-v,t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz))
     return Math.hypot(x-u-t*dx,z-v-t*dz)<.36
   })))continue
   if(Math.abs(x-start.x)<1.03&&z>start.z&&z<start.z+span*k)continue
   trees.push([x,z,.33+(i%13)*.022])
 }
 const pads=[]
 for(let j=0;j<175;j++){
   const [x,z]=point(-31+(j*31.71)%164,-162+(j*71.97)%220)
   if(!lake.contains(x,z)||Math.abs(x-bridge.x)<.22)continue
   for(let i=0;i<18;i++){
     const a=x+.043*Math.sqrt(i)*Math.cos(i*2.4),b=z+.043*Math.sqrt(i)*Math.sin(i*2.4)
     if(lake.contains(a,b))pads.push([a,b,lake.level+.003+(i%3)*.0004,.018+(i%5)*.004])
   }
 }
 return {objects,sample,areas,pads,lakes:thoWaters,trees,ramps:[],cuts:[],folder:'thien_tho',middle:point(73,-41),radius:16}
}
export function paintTho(ctx){
 ctx.save()
 for(const a of areas){
   ctx.beginPath()
   for(const p of a.points)ctx.lineTo(...p)
   if(a.width){ctx.lineWidth=a.width*k;ctx.strokeStyle=a.kind==='wall'?'#736455':'#d7c6a4';ctx.stroke()}
   else{ctx.fillStyle=a.kind==='garden'?'#61784c':'#b68a6b';ctx.fill()}
 }
 for(const a of landings){
   ctx.fillStyle=a.asset.includes('dien')?'#963e28':'#74665c'
   ctx.fillRect(a.x-a.w*.78,a.z-a.d*.78,1.56*a.w,1.56*a.d)
 }
 ctx.fillStyle='#ab8b6a';ctx.fillRect(stairs.x-.83,stairs.z,1.66,span*k)
 ctx.restore()
}
