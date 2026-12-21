import raw from '../data/sites/kien-trung.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {palaceFrame} from './palace-frame.js'
const plot=layout.sites.dienkientrung
const {center,scale:k}=plot
const {point,local,project,get,stops,anchors}=palaceFrame(JSON.parse(raw),plot,'Điện Kiến Trung')
export {point,stops}
export function atKien(x,z){
 if(Math.hypot(x-center[0],z-center[1])>50*k)return false
 const [u,v]=local(x,z)
 return Math.abs(u)<=24.5&&v>=-14&&v<=42
}
export function kienSite(ground){
 const datum=ground(...center)+.028
 function sample(x,z){
   if(!atKien(x,z))return
   const [u,v]=local(x,z),a=Math.abs(u)
   if(v<11.1&&a<=22.6){
     if(v<1||a>2.95||v>9.15&&a>.85)return null
     return datum+2.29*k
   }
   if(v<9.3)return
   if(a>24)return null
   if(v<14.5){
     if([0,19.5].some(t=>Math.abs(Math.abs(a-t)-1.65)<.46&&Math.abs(v-(t?12.13:11.63))<.55))return null
     if(v>13.86&&a>2.2&&Math.abs(a-19.5)>1.65)return null
     return datum+2.22*k
   }
   if(v<18.5){
     if(a<2.2||Math.abs(a-19.5)<1.65)return datum+k*(.04+2.18*(18.5-v)/4)
     if(v<15.05||a<17.5&&v<16.1)return null
   }
   if(Math.hypot(a,v-31)<2.33||Math.hypot(a-18.8,v-31)<3.05)return null
   if([27,35].some(t=>Math.hypot(a-6.7,v-t)<2.9))return null
   if([21,38].some(t=>Math.hypot(a-20,v-t)<.77))return null
   return datum+k*(v>23&&v<39&&((a>2.15&&a<11.25)||a>14.7&&a<22.9)?.13:.04)
 }
 return {objects:anchors(datum),sample,unit:k,trees:[],cuts:[],lakes:[],areas:[],ramps:[],folder:'kien_trung',middle:center,radius:10}
}
export function paintKien(ctx){
 ctx.save()
 for(const kind of ['court','hall'])for(const f of get(kind)){
   ctx.beginPath()
   for(const p of f.geometry.coordinates[0])ctx.lineTo(...project(p))
   ctx.fillStyle=kind==='hall'?'#bc5535':'#c3ac89'
   ctx.fill()
 }
 for(const u of [-18.8,0,18.8]){
   ctx.beginPath()
   ctx.arc(...point(u,31),k*(u?3:2),0,Math.PI*2)
   ctx.fillStyle=u?'#bc5535':'#57a9ac'
   ctx.fill()
 }
 ctx.restore()
}
