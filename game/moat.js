import {roundBank} from './water.js'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {city,local,world} from './citadel.js'
import {insideWater} from './placement.js'

// Hộ Thành Hào follows the outer rampart. Both banks use the same local
// frame as the flag tower, with extra room on the north and east sides.
const {half,front,back}=city
function bank(outer){
 const west=-half-(outer?.74:.29),east=half+(outer?1.08:.43)
 const north=back-(outer?1.04:.33),south=front+(outer?.76:.27)
 const points=[[west,north+.51],[west+.51,north]]
 for(const u of [-7.55,-3.3,0,3.3,7.55]){
   points.push([u-.86,north],[u-.44,north-.24],[u+.44,north-.24],[u+.86,north])
 }
 points.push([east-.58,north],[east,north+.58])
 for(const v of [-17.65,-14.5,-10.5,-6.5,-3.75,.45]){
   points.push([east,v-.75],[east+.22,v-.35],[east+.22,v+.35],[east,v+.75])
 }
 points.push([east,south-.58],[east-.58,south],
   [7.6,south],[7.25,south+.14],[6.88,south+.14],[6.55,south],
   [1.55,south],[1.22,south+(outer?.15:.25)],[0,front+(outer?1.12:.615)],
   [-1.22,south+(outer?.15:.25)],[-1.55,south],[-6.55,south],[-6.88,south+.14],
   [-7.25,south+.14],[-7.6,south],[west+.48,south],[west,south-.48])
 for(const v of [-4.3,-8.6,-12.7,-17.5]){
   points.push([west,v+.69],[west-.1,v+.38],[west-.1,v-.38],[west,v-.69])
 }
 return roundBank(points.map(p=>world(...p)),.16,3)
}
export const outerBank=bank(true),innerBank=bank(false)
const outer=[outerBank],inner=[innerBank]
export function inMoat(x,z){
 const [u,v]=local(x,z)
 if(Math.abs(u)<half&&v>back&&v<front)return false
 if(Math.abs(u)>half+1.4||v<back-1.4||v>front+1.2)return false
 return insideWater(outer,x,z)&&!insideWater(inner,x,z)
}

// Every outer gate has one crossing, perpendicular to its façade.
export const crossings=Object.entries(layout.sites)
 .filter(([id,p])=>p.kind==='gate'&&id!=='ngomon')
 .map(([id,p])=>{
   const [x,z]=p.center,r=p.rotation*Math.PI/180
   const c=Math.cos(r),s=Math.sin(r)
   const start=id==='tranbinhmon'?.32:.245
   const end=({45:.85,135:1.16,225:1.12,315:.82})[p.rotation]
   const width=id==='tranbinhmon'?.66:.48
   return {id,x,z,r,c,s,start,end,width}
 })

export function crossingAt(x,z){
 return crossings.find(b=>{
   const dx=x-b.x,dz=z-b.z,t=dx*b.s+dz*b.c
   return t>=b.start-.04&&t<=b.end&&Math.abs(dx*b.c-dz*b.s)<=b.width/2-.078
 })
}
export const blockedMoat=(x,z)=>inMoat(x,z)&&!crossingAt(x,z)

export function buildBridges({add,box,disk}){
 for(const {x,z,c,s,r,start,end,width} of crossings){
   const part=(g,color,u,y,v,w,h,d)=>add(g,color,x+u*c+v*s,y,z-u*s+v*c,w,h,d,r)
   const mid=(end+start)/2,len=end-start
   part(box,0xd4ad76,0,.019,mid,width,.028,len)
   part(box,0xf2d49d,0,.034,mid,width-.09,.004,len)
   const spans=Math.ceil(len/.21)
   for(let j=1;j<spans*2;j++){
     part(box,0xdaba86,0,.036,start+len*j/(2*spans),width-.09,.001,.006)
   }
   for(const side of [-1,1]){
     const u=side*(width/2-.022)
     part(box,0x856044,u,.046,mid,.052,.049,len)
     part(box,0xf4deb0,u,.112,mid,.032,.029,len)
     part(box,0xc79962,u,.132,mid,.038,.012,len)
     for(let j=0;j<=spans;j++){
       const v=start+len*j/spans
       part(box,0xe8c898,u,.085,v,.043,.125,.043)
       part(disk,0xa06c42,u,.153,v,.057,.018,.057)
       part(disk,0xeccf91,u,.169,v,.034,.014,.034)
       if(j<spans)part(box,0xcbae80,u,.08,v+len/(2*spans),.019,.051,.023)
     }
   }
 }
}
