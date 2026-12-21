import raw from '../data/sites/thai-hoa.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {palaceFrame} from './palace-frame.js'
const {center,scale:k,rotation}=layout.sites.dienthaihoa
const [X,Z]=center,r=rotation*Math.PI/180
const {point,local,project,get,stops,anchors}=palaceFrame(JSON.parse(raw),layout.sites.dienthaihoa,'Điện Thái Hòa')
export {point,stops}
export function atThaiHoa(x,z){
 if(Math.abs(x-X)>2.24||Math.abs(z-Z)>2.24)return false
 const [u,v]=local(x,z)
 return Math.abs(u)<=25&&v>=-18&&v<=45
}
const ramp=t=>Math.max(0,Math.min(1,t))
// The lower Phẩm Sơn rows used to cross the centre of both side stairs.
// Redistribute the same stones on either side of the transverse walkway.
const lowerRow=i=>i<4?28.4+i*.65:34.16+(i-4)*.85
function fitCourt(mesh){
 if(mesh.name!=='pham_son')return
 const g=mesh.geometry,p=g.attributes.position
 for(let i=0;i<p.count;i++){
   const z=p.getZ(i)
   if(z<28)continue
   const row=Math.round((z-28.84)/1.02)
   p.setZ(i,z+lowerRow(row)-(28.84+row*1.02))
 }
 p.needsUpdate=true
 g.computeBoundingBox()
 g.computeBoundingSphere()
}
export function thaiHoaSite(ground){
 // Align the bottom riser with the existing ceremonial path.
 const datum=ground(X,Z)+.028
 const objects=anchors(datum)
 // Heights are relative to the foot of the ceremonial steps, in model metres.
 // The existing pedestrian crossing runs across the lower court.
 function sample(x,z){
   if(!atThaiHoa(x,z))return
   const [u,v]=local(x,z),a=Math.abs(u),base=datum
   if(v<15.25){
     if(v>=-15.25&&a<=22.2){
       if(v<-4.42||a>1.91)return null
       return base+k*2.39
     }
     if(a<22.3&&v>=-17.5&&Math.abs(a-12)<2.54)return null
     if(a<2.6&&v>=-17.5)return null
     return
   }
   if(a>23.5)return Math.abs(v-32.3)<3.9?base+k*.6*ramp((24.9-a)/1.4):undefined
   if(v<17.45&&(a<2.2||Math.abs(a-12)<2.2))return base+k*(1.35+ramp((17.45-v)/2.2))
   if(Math.abs(a-18.7)<1.36&&(Math.abs(v-19.5)<1.33||Math.abs(v-24.3)<1.33))return null
   if(a>4.45&&a<7.36){
     for(let j=0;j<18;j++){
       if(Math.abs(v-(j<6?18.2+j*1.26:lowerRow(j-6)))<.64&&Math.abs(a-(j%2?6.61:5.18))<.79)return null
     }
   }
   const stair=a<=2.55||Math.abs(a-16)<=2.55
   const high=stair?ramp((28.25-v)/2.25):Number(v<26)
   const low=stair?ramp((42.8-v)/1.8):Number(v<41)
   return base+k*(.6*low+.75*high+.03)
 }
 return {objects,sample,prepareMesh:fitCourt,unit:k,trees:[],cuts:[],lakes:[],areas:[],ramps:[],folder:'thai_hoa',middle:center,radius:10}
}
export function paintThaiHoa(ctx){
 ctx.save()
 for(const kind of ['court','hall'])for(const f of get(kind)){
   ctx.beginPath()
   for(const p of f.geometry.coordinates[0])ctx.lineTo(...project(p))
   ctx.fillStyle=kind==='hall'?'#d18a24':'#c3ac89'
   ctx.fill()
 }
 ctx.translate(X,Z)
 ctx.rotate(-r)
 ctx.scale(k,k)
 ctx.fillStyle='#87432c'
 for(const z of [-6.47,6.47])ctx.fillRect(-15,z-.64,30,1.28)
 ctx.restore()
}
