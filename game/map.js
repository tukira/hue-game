import {laneLimit} from './city-gate.js'
import {inPalace} from './citadel.js'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import tour from '../data/tour.json'
const files = import.meta.glob('../data/facts/*.json', {eager:true, import:'default'})
export const {nodes,ways,waters,spawn,sites,profiles,footAccess} = layout
export const places = Object.entries(sites).map(([id,s])=>{
  const f = files[`../data/facts/${id}.json`]
  return {...s,id,name:f.name.vi,body:f.body.vi,tag:f.tagline.vi,coords:f.coords}
}).concat(tour.places)
export const byId = Object.fromEntries(places.map(p=>[p.id,p]))
export const routes = tour.routes
export const pieces = ['ngomon','dienthaihoa','kydai','cautruongtien','chuathienmu','doithienan']
export const distance = (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const edges = []
const graph = new Map(Object.keys(nodes).map(n=>[n,[]]))
function connect(a,b){
  const cost=distance(nodes[a],nodes[b])
  graph.get(a).push({to:b,cost})
  graph.get(b).push({to:a,cost})
}
for(const {via,name,profile} of ways) for(let i=1;i<via.length;i++){
  const a=via[i-1], b=via[i]
  connect(a,b)
  edges.push({a,b,name,profile})
}
// Only the routing graph includes the final walk to an off-street site.
for(const [to,from] of Object.entries(footAccess))connect(from,to)
export function path(from,to){
  const remaining=new Set(graph.keys()), dist={[from]:0}, prev={}
  while(remaining.size){
    let u
    for(const n of remaining) if(dist[n] < (dist[u]??Infinity)) u=n
    if(!u) throw Error('Không có đường đến '+to)
    if(u===to){
      const result=[u]
      while(u!==from) result.push(u=prev[u])
      return result.reverse()
    }
    remaining.delete(u)
    for(const {to:v,cost} of graph.get(u)){
      if(dist[u]+cost<(dist[v]??Infinity)){
        dist[v]=dist[u]+cost
        prev[v]=u
      }
    }
  }
}

// Project onto the nearest street, including bridge decks.
const segments=edges.map(({a,b})=>{
 const [x,z]=nodes[a],u=nodes[b][0]-x,v=nodes[b][1]-z
 return {a,b,x,z,u,v,length2:u*u+v*v,length:Math.hypot(u,v)}
}).filter(s=>s.length2>0)
// Prefer the branch already in front at junctions. Ignore roads behind us.
export function roadHeading([px,pz],yaw){
 const fx=Math.sin(yaw),fz=Math.cos(yaw)
 let best=Infinity,guide
 for(const s of segments){
   const dot=(fx*s.u+fz*s.v)/s.length
   if(Math.abs(dot)<.85)continue
   const sign=Math.sign(dot),ux=sign*s.u/s.length,uz=sign*s.v/s.length
   const dx=px-s.x,dz=pz-s.z
   const along=dx*ux+dz*uz+(sign<0?s.length:0)
   if(along<-.07||along>s.length-.015)continue
   const side=dx*uz-dz*ux
   if(Math.abs(side)>.18)continue
   const score=Math.abs(side)+.6*(1-Math.abs(dot))+Math.max(0,-along)
   if(score>=best)continue
   best=score
   // Look ahead along the centre line so correction fades near the middle.
   guide=Math.atan2(.58*ux-side*uz,.58*uz+side*ux)
 }
 return guide
}

export function street([px,pz],limit=.146){
 let best=Infinity,anchor,cx,cz
 for(const s of segments){
   const t=Math.max(0,Math.min(1,((px-s.x)*s.u+(pz-s.z)*s.v)/s.length2))
   const a=s.x+t*s.u,b=s.z+t*s.v,d=(px-a)**2+(pz-b)**2
   if(d<best){
     best=d;cx=a;cz=b;anchor=t<.5?s.a:s.b
   }
 }
 // A garden or embankment can be closer to a street behind the wall.
 // Rejoin the graph on this side and let the route use Ngọ Môn.
 const inside=inPalace([px,pz])
 if(best>.31**2&&inPalace(nodes[anchor])!==inside){
   let nearest=Infinity
   for(const [id,p] of Object.entries(nodes)){
     const d=(px-p[0])**2+(pz-p[1])**2
     if(d<nearest&&inPalace(p)===inside){nearest=d;anchor=id}
   }
 }
 const k=best===0?1:Math.min(1,Math.min(limit,laneLimit(cx,cz))/Math.sqrt(best))
 return {point:[cx+(px-cx)*k,cz+(pz-cz)*k],anchor,offset:Math.sqrt(best)}
}

export const waypoint=id=>Array.isArray(id)?id:nodes[id]
