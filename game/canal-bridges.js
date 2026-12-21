import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {waterFeatures} from './water.js'
import {waterGates} from './citadel.js'
import {roadRadius} from './placement.js'

// Intersect each kerb separately. At Nhật Lệ the banks cut the road diagonally.
const [channel]=waterFeatures(layout.waters.filter(w=>w.id==='Sông Ngự Hà'))
export const canalRails=[]
for(const {via} of layout.ways)for(let i=1;i<via.length;i++){
 const a=via[i-1],b=via[i]
 if(waterGates.some(g=>g.arrival===a||g.arrival===b))continue
 const [x,z]=layout.nodes[a],[u,v]=layout.nodes[b]
 const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
 for(const side of [-1,1]){
   const X=x+side*dz*(roadRadius-.018),Z=z-side*dx*(roadRadius-.018)
   const cuts=[0,length]
   for(const [[p,q],[s,t]] of channel.banks){
     const h=s-p,k=t-q,det=dx*k-dz*h
     if(Math.abs(det)<1e-9)continue
     const along=((p-X)*k-(q-Z)*h)/det
     const bank=((p-X)*dz-(q-Z)*dx)/det
     if(along>0&&along<length&&bank>=0&&bank<1)cuts.push(along)
   }
   cuts.sort((a,b)=>a-b)
   for(let j=1;j<cuts.length;j++){
     const lo=cuts[j-1],hi=cuts[j],mid=(lo+hi)/2
     if(!channel.contains(X+dx*mid,Z+dz*mid))continue
     // Keep the solid parapet out of the junction at either end.
     const start=Math.max(.36,lo-.05),end=Math.min(length-.36,hi+.05)
     if(end-start<.05)continue
     canalRails.push({a,b,x:X+dx*(start+end)/2,z:Z+dz*(start+end)/2,
       r:Math.atan2(-dz,dx),span:end-start,base:[X+dx*mid,Z+dz*mid,hi-lo+.04]})
   }
 }
}

export function buildCanalBridges(add,box){
 for(const {x,z,r,span,base:[u,v,length]} of canalRails){
   add(box,0x776451,u,-.01,v,length,.051,.041,r)
   add(box,0x96816a,x,.031,z,span,.037,.034,r)
   add(box,0xe2c69a,x,.089,z,span,.017,.026,r)
   const n=Math.ceil(span/.16)
   for(let j=0;j<=n;j++){
     const d=(span-.03)*(j/n-.5)
     add(box,0xc0a482,x+d*Math.cos(r),.073,z-d*Math.sin(r),.03,.068,.03,r)
   }
 }
}
