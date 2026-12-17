export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])

export function createRouter(nodes,edges,footAccess,profiles={}){
 const graph=new Map(Object.keys(nodes).map(id=>[id,[]]))
 const roads=[],paths=[]
 function connect(a,b,list,ride=false){
   const [x,z]=nodes[a],u=nodes[b][0]-x,v=nodes[b][1]-z
   const length=Math.hypot(u,v)
   graph.get(a).push({to:b,length})
   graph.get(b).push({to:a,length})
   if(length)list.push({a,b,x,z,u,v,length,length2:u*u+v*v,ride})
 }
 for(const {a,b,profile} of edges)connect(a,b,roads,profiles[profile]?.[0]==='road')
 for(const [to,from] of Object.entries(footAccess))connect(from,to,paths)
 const walkable=roads.concat(paths)

 function project([px,pz],walking=false,accept){
   let best=Infinity,segment,point,t
   for(const s of walking?walkable:roads){
     const f=Math.max(0,Math.min(1,((px-s.x)*s.u+(pz-s.z)*s.v)/s.length2))
     const x=s.x+f*s.u,z=s.z+f*s.v,d=(px-x)**2+(pz-z)**2
     if(d<best&&(!accept||accept([x,z],d))){best=d;segment=s;point=[x,z];t=f}
   }
   return {segment,point,t,offset:Math.sqrt(best)}
 }

 // Connect both ends to an accessible street on the correct side of walls.
 function access(pos,terrain){
   const nearest=project(pos,true)
   if(nearest.offset<1e-6)return {...nearest,steps:[]}
   if(terrain.line(pos,nearest.point))return {...nearest,steps:[nearest.point]}
   const radius2=(nearest.offset+1.5)**2
   const nearby=project(pos,true,(p,d)=>d<=radius2&&terrain.line(pos,p))
   if(nearby.segment)return {...nearby,steps:[nearby.point]}
   const steps=terrain.path(pos,nearest.point)
   return steps.length?{...nearest,steps}:null
 }

 // A* with temporary start and end connections. Neither changes the shared graph.
 function route(pos,destination,terrain,pickup=false){
   const custom=Array.isArray(destination)
   const goal=custom?destination:nodes[destination]
   if(distance(pos,goal)<1e-6)return []
   if(custom&&!pickup&&distance(pos,goal)<3&&terrain.line(pos,goal))return [goal]
   const start=access(pos,terrain),end=custom?access(goal,terrain):null
   if(!start||(custom&&!end))return null
   const target=end?end.point:goal
   const approach=start.steps
   // Reverse the destination connector to walk from the street to the exact pin.
   const tail=end?.steps.length?[...end.steps.slice(0,-1).reverse(),goal]:[]
   if(end&&distance(pos,target)<1e-6)return tail
   const finishes=end?[end.segment.a,end.segment.b]:[destination]
   const costs=new Map(),prev=new Map(),frontier=[]
   function offer(id,cost,parent){
     if(cost>=(costs.get(id)??Infinity))return
     costs.set(id,cost)
     prev.set(id,parent)
     const estimate=cost+distance(nodes[id],target)
     let lo=0,hi=frontier.length
     while(lo<hi){
       const mid=(lo+hi)>>1
       if(frontier[mid].estimate>estimate)lo=mid+1
       else hi=mid
     }
     frontier.splice(lo,0,{id,cost,estimate})
   }

   const direct=p=>(!pickup||start.offset<1e-6)&&start.offset<=.31&&terrain.line(pos,p)
   if(end?.segment===start.segment){
     if(!pickup&&terrain.line(pos,goal))return [goal]
     if(direct(target))return [target,...tail]
     if(distance(start.point,target)>1e-6)approach.push(target)
     return approach.concat(tail)
   }
   for(const id of [start.segment.a,start.segment.b]){
     const p=nodes[id]
     // The common approach costs the same for either direction.
     offer(id,distance(start.point,p),null)
   }
   while(frontier.length){
     const {id,cost}=frontier.pop()
     if(cost!==costs.get(id))continue
     if(finishes.includes(id)){
       const route=[]
       for(let at=id;at!=null;at=prev.get(at))route.push(at)
       route.reverse()
       const first=nodes[route[0]]
       if(distance(first,pos)<1e-6)route.shift()
       else if(!direct(first)){
         if(distance(first,start.point)<1e-6)approach.pop()
         route.unshift(...approach)
       }
       if(end&&distance(nodes[id],target)>1e-6)route.push(target)
       return route.concat(tail)
     }
     for(const edge of graph.get(id))offer(edge.to,cost+edge.length,id)
   }
   return null
 }
 // Both endpoints must lie on the same permitted edge. This also handles
 // partial streets at pickup and drop-off without snapping to a nearby road.
 function canRide(from,to){
   function onEdge(s,[x,z]){
     const dx=x-s.x,dz=z-s.z,t=(dx*s.u+dz*s.v)/s.length2
     return t>=-1e-6&&t<=1.000001&&Math.abs(dx*s.v-dz*s.u)<1e-6*s.length
   }
   return roads.some(s=>s.ride&&onEdge(s,from)&&onEdge(s,to))
 }
 return {roads,project,route,canRide}
}
