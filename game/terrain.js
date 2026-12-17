import {blockedMoat,inMoat,crossingAt} from './moat.js'
import {metres,gateModel,openingWidth,gateDepth} from './city-gate.js'
import {houseScale} from './streets.js'
import {walls,towerOutline} from './citadel.js'
import {roadRadius,gateOpening,insideWater} from './placement.js'

// Keep the walkable area inside the planted part of the world.
export function createTerrain(layout,houses,wet){
 const cells=new Map()
 const body=.025 // Horizontal cross section of the walker cylinder.
 function obstacle(x,z,w,d,r,opening=0,outline=null){
   const c=Math.cos(r),s=Math.sin(r),radius=Math.hypot(w,d)+body
   const test=(a,b)=>{
     if(outline)return insideWater(outline,a,b)
     const u=Math.abs((a-x)*c-(b-z)*s),v=Math.abs((a-x)*s+(b-z)*c)
     // Distance to the nearest solid pier, with round clearance at corners.
     const du=Math.max(0,u-w,opening-u),dv=Math.max(0,v-d)
     return du*du+dv*dv<body*body
   }
   for(let i=Math.floor(x-radius);i<=x+radius;i++)for(let j=Math.floor(z-radius);j<=z+radius;j++){
     const key=i*256+j
     if(!cells.has(key))cells.set(key,[])
     cells.get(key).push(test)
   }
 }
 for(const {x,z,w,d,r} of walls)obstacle(x,z,w,d,r)
 for(const [id,{x,z,w,d,r,passage,size,model}] of layout){
   if(model===gateModel){
     obstacle(x,z,8.9/metres,gateDepth/2,r,openingWidth/2-.039)
     obstacle(x,z,14.7/metres,2.65/metres,r,openingWidth/2-.039)
     continue
   }
   obstacle(x,z,w,d,r,passage?gateOpening*size/2:0,id==='kydai'?[towerOutline]:null)
 }
 for(const [x,z,r] of houses)obstacle(x,z,.265*houseScale,.236*houseScale,r)
 function clear([x,z]){
   if(x< -35||x>31||z< -23||z>38)return false
   if(blockedMoat(x,z))return false
   return !cells.get(Math.floor(x)*256+Math.floor(z))?.some(test=>test(x,z))
 }
 function step([x,z],[dx,dz],amount){
   const a=x+dx*amount,b=z+dz*amount
   if(clear([a,b]))return [a,b]
   if(clear([a,z])&&dx)return [a,z]
   if(clear([x,b]))return [x,b]
   return [x,z]
 }
 function line(a,b){
   const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.045)
   for(let i=1;i<=n;i++)if(!clear([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false
   return true
 }
 // Short local paths for taps and for rejoining the street graph from the bank.
 function path(start,end){
   if(!clear(end))return []
   if(line(start,end))return [end]
   // At the rail a direct diagonal can hit a pier. Route via the centre
   // of the deck and the arch before falling back to the walking grid.
   const bridge=crossingAt(...start)??crossingAt(...end)
   if(bridge){
     const {x,z,c,s}=bridge
     const project=([a,b])=>{
       const depth=(a-x)*s+(b-z)*c
       return [x+s*depth,z+c*depth]
     }
     const a=project(start),b=project(end)
     if(line(start,a)&&line(a,b)&&line(b,end)){
       return [a,b,end].filter((p,i,list)=>{
         const q=i?list[i-1]:start
         return Math.hypot(p[0]-q[0],p[1]-q[1])>1e-7
       })
     }
   }
   const grid=.08,queue=[{p:start,i:0,j:0}],seen=new Set([0])
   for(let k=0;k<queue.length&&k<54000;k++){
     const node=queue[k]
     if(Math.hypot(node.p[0]-end[0],node.p[1]-end[1])<.24&&line(node.p,end)){
       const result=[end]
       for(let n=node;n.prev;n=n.prev)if(!line(n.prev.p,result[0]))result.unshift(n.p)
       return result
     }
     for(const [di,dj] of [[1,0],[0,1],[-1,0],[0,-1]]){
       const i=node.i+di,j=node.j+dj,key=i*2048+j
       if(seen.has(key))continue
       seen.add(key)
       const p=[start[0]+i*grid,start[1]+j*grid]
       if(clear(p))queue.push({p,i,j,prev:node})
     }
   }
   return []
 }
 function surface([x,z],roadDistance){
   if(inMoat(x,z))return blockedMoat(x,z)?'blocked':'road'
   if(roadDistance<=roadRadius)return 'road'
   return wet(x,z)?'water':'land'
 }
 return {clear,step,path,surface}
}
