import raw from '../data/sites/nam-giao.geojson?raw'
import tiers from '../data/sites/giao-tiers.json' with {type:'json'}
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}

const {frame,features}=JSON.parse(raw)
const {unit:k,origin:[lon,lat],east,north}=frame
const [ox,oz]=layout.sites.dannamgiao.courtCenter
export const point=(u,v)=>[ox+u*k,oz+v*k]
const project=([x,y])=>point((x-lon)*east,(lat-y)*north)
const select=kind=>features.filter(f=>f.properties.kind===kind)
export const stops=select('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Đàn Nam Giao',point:project(g.coordinates),look:project(p.look)
}))
const boundary=select('boundary')[0].geometry.coordinates[0].map(project)
const [[left,top],,[right,bottom]]=boundary
const edge=(x,z)=>Math.max(left-x,x-right,top-z,z-bottom,0)
const onSteps=(x,z)=>Math.abs(x-entrance.x)<8*entrance.u&&Math.abs(z-entrance.z)<3.3*entrance.u
export const withinGiao=(x,z)=>edge(x,z)<.06||onSteps(x,z)
export const atGiao=(x,z)=>withinGiao(x,z)||Math.hypot(x-ox,z-top)<.87||Math.hypot(x-layout.nodes['dan-nam-giao'][0],z-layout.nodes['dan-nam-giao'][1])<1.17
const areas=features.filter(f=>['court','path','garden','wall'].includes(f.properties.kind)).map(({properties:p,geometry:g})=>({
 ...p,points:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(project)
}))
const anchors=select('anchor').map(({geometry:g,properties:p})=>{
 const [x,z]=project(g.coordinates),r=p.yaw*Math.PI/180,u=k*p.scale
 return {...p,x,z,r,u,depthUnit:u,dem:g.coordinates[2],cos:Math.cos(r),sin:Math.sin(r)}
})
const clamp=t=>Math.max(0,Math.min(t,1))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const level=h=>(h-5)*1.5/110
const central=anchors.find(a=>a.asset==='nhan_dan')
const entrance=anchors.find(a=>a.asset==='cung_mon')
const palace=anchors.find(a=>a.asset==='trai_cung')
// The north edge was feathered into the road. Only the inner terrace
// constrains the regional grade, so the climb can start well before the wall.
export const giaoFoundation=(x,z)=>onSteps(x,z)||(edge(x,z)===0&&z>=top+.23)
// Carry the central terrace out to the road, tapering into both side slopes.
// The temple stays on its own level pad. Its east corner meets the climb
// slightly later than the open ground along Điện Biên Phủ.
const [templeX,templeZ]=layout.nodes['chua-tu-dam']
export function giaoApproach(x,z,y,finish){
 if(z<=templeZ||z>=top+.23||x<=left||x>=right)return y
 const start=templeZ+1.24*smooth((templeX+.78-x)/1.05)
 const along=smooth((z-start)/(top+.23-start))
 const across=smooth((x-left)/1.78)*smooth((right-x)/1.8)
 const ramp=level(central.dem)*along
 // Ease away from the flat temple pad, then meet the level terrace with
 // a horizontal tangent. Retain the diffused slope on either flank.
 if(finish){
   const foot=1-(1-smooth((x-templeX)/.35))*(1-smooth((z-templeZ-1)/1.1))
   return y+((y*.65+ramp*.35)*foot-y)*across
 }
 return y+(ramp-y)*across
}
export function giaoRelief(x,z,base,elevation){
 // Blend inside the north wall so the road layers share the original grade.
 const apron=smooth((.6-Math.abs(x-palace.x))/.26)*smooth((z-bottom+.2)/.2)
 const northRamp=smooth((x-layout.nodes['dan-nam-giao'][0])/1.6)
 const fade=smooth(Math.max(edge(x,z)/(.14+.08*apron),(top+.23-z-.21*northRamp)/.23))
 if(fade>=1)return base
 const u=(x-ox)/k,v=(z-oz)/k
 const natural=level(elevation(lon+u/east,lat-v/north))
 const f=smooth((Math.max(Math.abs(u),Math.abs(v))-91)/14)
 let y=level(central.dem)*(1-f)+natural*f
 const flat=smooth((Math.max(Math.abs(u+129)-30,Math.abs(v-61)-44)-1)/9)
 y=level(palace.dem)*(1-flat)+y*flat
 return y+(base-y)*fade
}
const walls=areas.filter(a=>a.kind==='wall').flatMap(({points})=>points.slice(1).map(([x,z],i)=>{
 const [u,v]=points[i]
 const dx=x-u,dz=z-v
 return {u,v,dx,dz,len2:dx*dx+dz*dz}
}))
export function giaoSite(ground){
 const objects=anchors.map(a=>({...a,y:ground(a.x,a.z)+a.offsetM*a.u}))
 const base=ground(ox,oz)
 const gateway=objects.find(a=>a.asset==='cung_mon')
 function sample(x,z){
   if(!withinGiao(x,z))return
   const u=Math.abs(x-ox)/k,v=Math.abs(z-oz)/k
   if(Math.max(u,v)<86){
     let y=base
     for(const t of tiers){
       const r=t.span/2,dist=t.round?Math.hypot(u,v):Math.max(u,v)
       const lane=Math.min(u,v)<t.width/2-.65
       if(lane&&dist>=r)return y+t.rise*k*clamp(1-(Math.max(u,v)-r)/t.run)
       if(!lane&&Math.abs(dist-r)<1.15)return null
       if(dist>r)break
       y+=t.rise*k
     }
     return y+.001
   }
   for(const wall of walls){
     const {u,v,dx,dz,len2}=wall
     const t=clamp(((x-u)*dx+(z-v)*dz)/len2)
     if(Math.hypot(x-u-t*dx,z-v-t*dz)<.024)return null
   }
   for(const a of objects){
     const dx=((x-a.x)*a.cos-(z-a.z)*a.sin)/a.u
     const dz=((x-a.x)*a.sin+(z-a.z)*a.cos)/a.u
     for(const [px,pz,w,h] of a.blocks)
       if(Math.abs(dx-px)<w/2+.46&&Math.abs(dz-pz)<h/2+.46)return null
   }
   if(onSteps(x,z))
     return gateway.y+.72*gateway.u*clamp(2-Math.abs(z-gateway.z)/(1.65*gateway.u))
   return ground(x,z)
 }
 const pines=[]
 let seed=1806
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function tree(u,v){
   const [x,z]=point(u,v)
   pines.push([x,z,sample(x,z)??ground(x,z),.31+.23*rand()])
 }
 for(const s of [-1,1]){
   for(let i=-9;i<=9;i++){
     if(Math.abs(i)<2)continue
     for(const r of [37,78]){
       const t=i*r/10
       tree(s*r,t);tree(t,s*r)
     }
   }
   for(let i=-11;i<=11;i++){
     if(Math.abs(i)<2)continue
     tree(i*7.9,s*96)
     if(s>0?i>0:i<-4)tree(s*92,i*8)
   }
 }
 for(let i=0;i<83;i++)tree(-155+rand()*53,-93+rand()*55)
 return {unit:k,objects,sample,areas,trees:[],pines,lakes:[],ramps:[],cuts:[],folder:'nam_giao',middle:point(-16,0),radius:12}
}
export function paintGiao(ctx){
 ctx.save()
 ctx.fillStyle='#61804d'
 ctx.beginPath()
 for(const p of boundary)ctx.lineTo(...p)
 ctx.fill()
 for(const a of areas){
   ctx.beginPath()
   for(const p of a.points)ctx.lineTo(...p)
   if(a.width){ctx.lineWidth=a.width*k;ctx.strokeStyle=a.kind==='wall'?'#736455':'#d7c6a4';ctx.stroke()}
   else{ctx.fillStyle=a.kind==='garden'?'#61784c':'#b68a6b';ctx.fill()}
 }
 for(const t of tiers){
   const r=t.span*k/2
   ctx.beginPath()
   if(t.round)ctx.arc(ox,oz,r,0,Math.PI*2)
   else ctx.rect(ox-r,oz-r,r*2,r*2)
   ctx.fillStyle=t.round?'#c9c1aa':'#879453';ctx.fill()
   ctx.lineWidth=.04;ctx.strokeStyle='#e3d8b5';ctx.stroke()
 }
 for(const a of anchors)if(a.blocks.length){
   ctx.fillStyle=a===palace?'#b86435':'#675948'
   ctx.fillRect(a.x-.105,a.z-.13,.21,.26)
 }
 ctx.restore()
}
