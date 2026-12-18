// Local +v faces the river. Both enclosures use the same frame as Ngọ Môn.
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
const {center:[X,Z],rotation}=layout.sites.ngomon
const angle=rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
export const world=(u,v)=>[X+u*c+v*s,Z-u*s+v*c]
export const local=(x,z)=>[(x-X)*c-(z-Z)*s,(x-X)*s+(z-Z)*c]
export const palace={half:3.75,back:-8.15,front:0}
export const city={half:9.5,back:-19,front:2.3}
export function inPalace([x,z],pad=0){
 const [u,v]=local(x,z)
 return Math.abs(u)<palace.half+pad&&v>palace.back-pad&&v<pad
}

// Carve the actual gate locations out of each wall. The remaining lengths
// drive rendering, minimap, collision and setbacks for street furniture.
export const walls=[]
export const waterGate=layout.sites.dongthanhthuyquan
export const westWaterGate=layout.sites.taythanhthuyquan
export const waterGates=[waterGate,westWaterGate]
const gates=Object.values(layout.sites).filter(p=>p.kind==='gate')
 .map(p=>[...local(...p.center),p===layout.sites.ngomon?.77:.71])
// The two wings replace the middle stretch of rampart.
const [axis,front]=local(...layout.sites.kydai.center)
const unit=layout.sites.kydai.scale*.85/46
gates.push([axis,front,22.2*unit])
export const towerOutline=[[-23,-2],[-23,4],[0,10],[23,4],[23,-2],[14,-2],[14,-10],[-14,-10],[-14,-2]]
 .map(([u,v])=>world(axis+unit*u,front+unit*v))
function side(vertical,fixed,from,to,inner){
 const openings=gates.map(([u,v,gap])=>vertical?[v,u,gap]:[u,v,gap])
   .filter(([a,b])=>Math.abs(b-fixed)<.001&&a>from&&a<to)
   .sort((a,b)=>a[0]-b[0])
 function span(a,b,vault=false){
   // The Blender vault replaces this section visually. Keep the collision line intact.
   if(vertical&&fixed===-city.half&&!vault){
     const [,mid]=local(...westWaterGate.center)
     if(a<mid-.55&&b>mid+.55){
       span(a,mid-.55)
       span(mid-.55,mid+.55,true)
       span(mid+.55,b)
       return
     }
   }
   const mid=(a+b)/2
   const [x,z]=vertical?world(fixed,mid):world(mid,fixed)
   walls.push({x,z,r:angle+(vertical?Math.PI/2:0),w:(b-a)/2,d:.095,inner,vault})
 }
 for(const [a,,gap] of openings){span(from,a-gap);from=a+gap}
 span(from,to)
}
for(const ring of [palace,city]){
 const {half,back,front}=ring
 for(const v of [front,back])side(false,v,-half,half,ring===palace)
 for(const u of [-half,half])side(true,u,back,front,ring===palace)
}
export function nearWall(x,z,pad){
 return walls.some(w=>{
   const dx=x-w.x,dz=z-w.z,c=Math.cos(w.r),s=Math.sin(w.r)
   return Math.abs(dx*c-dz*s)<w.w+pad&&Math.abs(dx*s+dz*c)<w.d+pad
 })
}

export function buildCitadel({begin,add,box,disk,westVault}){
 for(const {x,z,r,w,d,inner,vault} of walls){
   if(vault&&westVault)continue
   const count=Math.ceil(2*w),length=2*w/count,h=inner?.34:.29
   for(let i=0;i<count;i++){
     const off=(i+.5)*length-w,a=x+off*Math.cos(r),b=z-off*Math.sin(r)
     begin(a,b,4.2)
     add(box,inner?0xaa6245:0x88715a,a,h/2,b,length,h,2*d,r)
     add(box,0x635444,a,.039,b,length,.078,.216,r)
     add(box,0xdec38b,a,h,b,length,.033,.212,r)
     add(box,0x445848,a,h+.024,b,length,.018,.219,r)
     for(let j=-2;j<=2;j++){
       const t=j*length/5
       add(box,0x905941,a+t*Math.cos(r),h+.066,b-t*Math.sin(r),length*.13,.066,.15,r)
     }
   }
 }
 // The deck stays flush with the road between the two basins.
 const [x,z]=world(0,-1.525)
 begin(x,z,3.8)
 add(box,0xe6c896,x,.026,z,.68,.01,1.53,angle)
 for(const sign of [-1,1]){
   const [a,b]=world(sign*.35,-1.525)
   for(const y of [.054,.138])add(box,0xab5735,a,y,b,.038,.032,1.51,angle)
   for(let j=0;j<=6;j++){
     const [u,v]=world(sign*.35,-.79-j*.245)
     add(box,0xe5cc98,u,.098,v,.052,.17,.052,angle)
     add(disk,0x946636,u,.186,v,.068,.025,.068)
   }
 }
}

// Lê Duẩn crosses the northern end of the paved forecourt.
const [,pavilionV]=local(...layout.sites.phuvanlau.center)
const courtDepth=46.8/layout.metersPerUnit
export const forecourt={
 center:world(0,pavilionV+6.12/layout.metersPerUnit+courtDepth/2),
 width:56.8/layout.metersPerUnit,depth:courtDepth,angle
}
