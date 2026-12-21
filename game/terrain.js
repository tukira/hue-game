import {canalRails} from './canal-bridges.js'
import haiBaTrungBlocks from './hai-ba-trung-blocks.json' with {type:'json'}
import campusBlocks from './quoc-hoc-blocks.json' with {type:'json'}
import {lakeFloor} from './tinh-tam.js'
import {blockedMoat,inMoat,crossingAt} from './moat.js'
import {metres,gateModel,openingWidth,gateDepth} from './city-gate.js'
import {houseScale} from './streets.js'
import layoutData from '../data/play-layout-hue-v0.json' with {type:'json'}
import {walls,towerOutline,waterGates,westWaterGate} from './citadel.js'
import {roadRadius,gateOpening,insideWater} from './placement.js'

// Include the round ends at Hàn Mặc Tử and Nguyễn Sinh Cung.
export const bounds={left:-35,right:31.4,top:-23.4,bottom:51}

// Keep the stone slopes and lamp bases solid. The asphalt strip is a through road.
const dam=layoutData.sites.dapda
const damAngle=dam.rotation*Math.PI/180
const damCos=Math.cos(damAngle),damSin=Math.sin(damAngle)
export function onDam(x,z,pad=0){
 const dx=x-dam.center[0],dz=z-dam.center[1]
 return Math.abs(dx*damCos-dz*damSin)<=dam.width/2+pad&&
   Math.abs(dx*damSin+dz*damCos)<=dam.depth/2+pad
}

function onDamRoad(x,z,pad){
 return Math.abs((x-dam.center[0])*damSin+(z-dam.center[1])*damCos)<=dam.deckWidth/2-pad
}

// Keep the walkable area inside the planted part of the world.
export function createTerrain(layout,houses,wet,khiem,bridgeFloor){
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
 for(const {x,z,r,span} of canalRails)obstacle(x,z,span/2,.017,r)
 // Follow the road over the arch. The two parapets keep walkers on deck.
 for(const gate of waterGates){
   const angle=gate.rotation*Math.PI/180,[x,z]=gate.center
   for(const sign of [-1,1]){
     obstacle(x+sign*.302*Math.sin(angle),z+sign*.302*Math.cos(angle),
       gate.width/2-.04,.05,angle)
   }
   if(gate===westWaterGate)obstacle(x-.56*Math.sin(angle),z-.56*Math.cos(angle),.59,.23,angle)
 }
 for(const [id,{x,z,w,d,r,passage,size,model,solid}] of layout){
   if(id==='dapda')continue
   if(id==='dongthanhthuyquan'||id==='taythanhthuyquan')continue
   if(model==='hothuytien'){
     for(const block of layout.get(id).obstacles)obstacle(...block)
     continue
   }
   if(id==='langtuduc')continue
   if(id==='hotinhtam')continue // open-sided shelters
   if(model==='gahue'){
     const block=(u,v,w,d)=>obstacle(x+(u*Math.cos(r)+v*Math.sin(r))/metres,
       z+(v*Math.cos(r)-u*Math.sin(r))/metres,w/(2*metres),d/(2*metres),r)
     block(0,0,14.6,6.32)
     for(const s of [-1,1]){
       block(s*11.94,0,9.54,5.55)
       for(const u of [1.34,4.13,7.87])block(s*u,5.55,.33,.33)
       for(const u of [10.47,14.93])block(s*u,5.48,1.31,1.14)
       for(const u of [7.49,11.94,16.39])block(s*u,4,.14,.14)
     }
     continue
   }
   if(model==='quochoc'||model==='haibatrung'){
     // Local Blender footprints leave the gate, covered walks and pitch open.
     const blocks=model==='quochoc'?campusBlocks:haiBaTrungBlocks
     for(const [u,v,width,depth] of blocks){
       obstacle(x+(u*Math.cos(r)-v*Math.sin(r))/metres,
         z-(u*Math.sin(r)+v*Math.cos(r))/metres,width/(2*metres),depth/(2*metres),r)
     }
     continue
   }
   if(model==='biaquochoc'){
     // Front and rear stairs open onto a narrow walk around the stele.
     const solid=(u,v,width,depth)=>obstacle(x+(u*Math.cos(r)-v*Math.sin(r))/metres,
       z-(u*Math.sin(r)+v*Math.cos(r))/metres,width/(2*metres),depth/(2*metres),r)
     solid(0,0,14.9,3.55)
     for(const side of [-1,1]){
       solid(11.3*side,0,.4,6)
       solid(14.25*side,-4.15,2.1,2.1)
       for(const end of [-1,1]){
         solid(7.5*side,3.47*end,8.2,.82)
         solid(3.52*side,4.2*end,.43,2)
       }
     }
     continue
   }
   if(model==='chodongba'){
     // Two banks of stalls under the awnings, with a 3.6 m through aisle.
     for(const side of [-1,1]){
       const u=side*9/metres
       obstacle(x+u*Math.cos(r),z-u*Math.sin(r),7.3/metres,7.24/metres,r)
     }
     continue
   }
   if(model==='thuongbac'){
     // Use the Blender ground plan so the central walk and the pavilion stay open.
     const solid=(u,v,w,d)=>obstacle(x+(u*Math.cos(r)-v*Math.sin(r))/metres,
       z-(u*Math.sin(r)+v*Math.cos(r))/metres,w/(2*metres),d/(2*metres),r)
     for(const i of [-1,1]){
       for(const u of [3.94,8.15])solid(i*u,-10.25,1.34,1.34)
       solid(i*5.6,-2.95,2.52,3.32)
       for(const j of [-1,1]){
         solid(i*3.85,5.52+j*5.62,3.58,.19)
         solid(i*5.62,5.52+j*3.85,.19,3.58)
         for(const [a,b] of [[1.84,4.05],[4.05,1.84],[1.84,1.84]])solid(i*a,5.52+j*b,.64,.64)
       }
     }
     continue
   }
   if(model==='chotayloc'){
     // Distances in Blender metres. Positive v points towards Nguyễn Trãi.
     const stall=(u,v,width,depth)=>obstacle(x+(u*Math.cos(r)+v*Math.sin(r))/metres,
       z+(v*Math.cos(r)-u*Math.sin(r))/metres,width/(2*metres),depth/(2*metres),r)
     for(const side of [-1,1]){
       stall(side*3.35,13.5,1.28,1.28)
       stall(side*8.76,9.37,13.74,9.4)
       stall(side*8.76,-2.85,13.74,11.8)
     }
     stall(0,-11.9,30.2,5.25)
     continue
   }
   if(solid){
     obstacle(x,z,...solid,r)
     continue
   }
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
   if(onDam(x,z,body)&&!onDamRoad(x,z,body))return false
   if(blockedMoat(x,z)||khiem?.(x,z)===null)return false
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
   if(onDam(x,z,body))return onDamRoad(x,z,body)?'road':'blocked'
   if(inMoat(x,z))return blockedMoat(x,z)?'blocked':'road'
   if(roadDistance<=roadRadius)return 'road'
   if(bridgeFloor?.(x,z))return 'land'
   return wet(x,z)&&!lakeFloor(x,z)&&khiem?.(x,z)==null?'water':'land'
 }
 return {clear,landing,step,path,line,surface}
}
