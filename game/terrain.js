import {blockedMoat,inMoat,crossingAt} from './moat.js'
import {metres,gateModel,openingWidth,gateDepth} from './city-gate.js'
import {houseScale} from './streets.js'
import {walls,towerOutline} from './citadel.js'
import {roadRadius,gateOpening,insideWater} from './placement.js'

export const bounds={left:-35,right:31,top:-23,bottom:38}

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
   if(x<bounds.left||x>bounds.right||z<bounds.top||z>bounds.bottom)return false
   if(blockedMoat(x,z))return false
   return !cells.get(Math.floor(x)*256+Math.floor(z))?.some(test=>test(x,z))
 }
 // A tap on a roof, rampart or moat lands on its nearest open perimeter.
 function landing([x,z]){
   const a=Math.max(bounds.left,Math.min(bounds.right,x))
   const b=Math.max(bounds.top,Math.min(bounds.bottom,z))
   if(clear([a,b]))return [a,b]
   for(let ring=1;ring<=50;ring++){
     const radius=ring*.04,count=8*ring
     for(let i=0;i<count;i++){
       const angle=2*Math.PI*i/count
       const p=[a+radius*Math.cos(angle),b+radius*Math.sin(angle)]
       if(clear(p))return p
     }
   }
 }
 function step([x,z],[dx,dz],amount){
   const a=x+dx*amount,b=z+dz*amount
   if(clear([a,b]))return [a,b]
   if(clear([a,z])&&dx)return [a,z]
   if(clear([x,b]))return [x,b]
   return [x,z]
 }
 function line(a,b){
   if(!clear(b))return false
   const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.035)
   for(let i=1;i<n;i++)if(!clear([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false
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
   const coarse=gridPath(start,end,.08)
   // Resolve narrow strips between the ramparts and moat on a finer grid.
   return coarse.length?coarse:gridPath(start,end,.04)
 }
 function gridPath(start,end,grid){
   // A* for open ground. A heap keeps long approaches from exhausting
   // the search budget exploring the entire area behind the destination.
   const open=[],best=new Map()
   const remaining=p=>Math.hypot(p[0]-end[0],p[1]-end[1])
   function offer(node){
     node.rank=node.cost+remaining(node.p)
     best.set(node.key,node.cost)
     let i=open.length
     while(i>0){
       const parent=(i-1)>>1
       if(open[parent].rank<=node.rank)break
       open[i]=open[parent]
       i=parent
     }
     open[i]=node
   }
   function pop(){
     const first=open[0],last=open.pop()
     if(open.length){
       let i=0
       while(i*2+1<open.length){
         let child=i*2+1
         if(child+1<open.length&&open[child+1].rank<open[child].rank)child++
         if(last.rank<=open[child].rank)break
         open[i]=open[child]
         i=child
       }
       open[i]=last
     }
     return first
   }
   offer({p:start,i:0,j:0,key:0,cost:0})
   const steps=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
   while(open.length&&best.size<90000){
     const node=pop()
     if(node.cost!==best.get(node.key))continue
     if(remaining(node.p)<.24&&line(node.p,end)){
       const result=[end]
       for(let n=node;n.prev;n=n.prev)if(!line(n.prev.p,result[0]))result.unshift(n.p)
       return result
     }
     for(const [di,dj] of steps){
       const i=node.i+di,j=node.j+dj,key=i*2048+j
       const cost=node.cost+grid*(di&&dj?Math.SQRT2:1)
       if(cost+1e-9>=(best.get(key)??Infinity))continue
       const p=[start[0]+i*grid,start[1]+j*grid]
       if(line(node.p,p))offer({p,i,j,key,cost,prev:node})
     }
   }
   return []
 }
 function surface([x,z],roadDistance){
   if(inMoat(x,z))return blockedMoat(x,z)?'blocked':'road'
   if(roadDistance<=roadRadius)return 'road'
   return wet(x,z)?'water':'land'
 }
 return {clear,landing,step,path,line,surface}
}
