import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One bay in the YZ plane, 180 wide by 90 high. Share the mesh along both banks.
export function phuXuanPanel(){
 const bars=[]
 function bar(a,b,y,z,r=.84){
   const length=Math.hypot(y-a,z-b)
   const g=new T.CylinderGeometry(r,r,length+.72*r,6,1,true)
   g.rotateX(Math.atan2(z-b,y-a)).translate(0,(a+y)/2,(b+z)/2)
   bars.push(g)
 }
 const across=(h,w,r)=>bar(h,-w,h,w,r)
 const upright=(x,lo,hi,r)=>bar(lo,x,hi,x,r)
 for(const h of [2.4,87.6])across(h,90,2.25)

 // Six closed loops on each side, shortest next to the post.
 for(const side of [-1,1]){
   for(let j=0;j<6;j++){
     const x=side*(40+7.8*j),half=33-j*4.65,r=2.15
     for(const sign of [-1,1]){
       upright(x+sign*r,45-half,45+half,.75)
       const h=45+sign*half
       upright(x,h+sign*r,45+sign*42,.78)
       const point=t=>[h+sign*r*Math.sin(t),x+r*Math.cos(t)]
       for(let i=0;i<5;i++)bar(...point(i*Math.PI/5),...point((i+1)*Math.PI/5),.75)
     }
   }
   // Bowed top and bottom rails enclose the central pavilion.
   const arch=t=>[45+side*(41-8*t*t),35*t]
   for(let i=0;i<12;i++)bar(...arch(i/6-1),...arch((i+1)/6-1),.95)
   upright(35*side,12,78)
 }
 for(const h of [12,78])across(h,35)
 upright(0,68,78)
 upright(0,12,20)
 across(20,19)
 // Two projecting roofs, upper window and paired lower doorways.
 for(const [eave,span,wall,top] of [[61,16,12,68],[39,22,17,46]]){
   across(eave,span,1)
   across(eave+3,wall)
   across(top,wall)
   for(const s of [-1,1]){
     bar(eave,s*span,eave+3,s*wall)
     upright(s*wall,eave+3,top)
   }
 }
 across(49,12)
 for(const h of [52,58])across(h,4)
 for(const s of [-1,1]){
   upright(s*12,46,61)
   upright(s*4,52,58)
   bar(55,s*4,55,s*12)
   upright(s*17,20,39)
   upright(s*5,20,33)
   bar(33,s*5,33,s*17)
 }
 return mergeGeometries(bars).scale(1/5,1/90,1/180).translate(0,-.5,0)
}
