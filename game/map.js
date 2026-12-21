import {palaceLakes} from './an-dinh.js'
import {tuWaters} from './tu-lang.js'
import {xuongWaters} from './xuong-lang.js'
import {thoWaters} from './thien-tho.js'
import {hieuWaters} from './hieu-plan.js'
import {khiemWaters} from './khiem-plan.js'
import {createRouter,distance} from './routing.js'
import {laneLimit} from './city-gate.js'
import {inPalace} from './citadel.js'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import tour from '../data/tour.json'
const files = import.meta.glob(['../data/facts/*.json','!../data/facts/doithienan*.json'], {eager:true, import:'default'})
export const {nodes,ways,spawn,sites,profiles,footAccess} = layout
export const waters=[...layout.waters,...khiemWaters,...hieuWaters,...thoWaters,...xuongWaters,...tuWaters,...palaceLakes]
export const places = Object.entries(sites).map(([id,s])=>{
  const f = files[`../data/facts/${id}.json`]
  return {...s,id,name:f.name.vi,body:f.body.vi,tag:f.tagline.vi,coords:f.coords}
}).concat(tour.places)
export const byId = Object.fromEntries(places.map(p=>[p.id,p]))
export const routes = tour.routes
export const pieces = ['ngomon','dienthaihoa','kydai','cautruongtien','chuathienmu','hothuytien']
export {distance}
export const edges=[]
for(const {via,name,profile} of ways)for(let i=1;i<via.length;i++){
 edges.push({a:via[i-1],b:via[i],name,profile})
}
const {roads:segments,project,route,canRide}=createRouter(nodes,edges,footAccess,profiles)
export {route,canRide}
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

// Road geometry is static. Reuse the last distance while the player stands still.
let lastX,lastZ,lastOffset
export function roadDistance(point){
 const [x,z]=point
 if(x!==lastX||z!==lastZ){
   lastOffset=project(point).offset
   lastX=x
   lastZ=z
 }
 return lastOffset
}

export function street([px,pz],limit=.146){
 const {segment,point:[cx,cz],offset,t}=project([px,pz])
 let anchor=t<.5?segment.a:segment.b
 // A garden or embankment can be closer to a street behind the wall.
 // Rejoin the graph on this side and let the route use Ngọ Môn.
 const inside=inPalace([px,pz])
 if(offset>.31&&inPalace(nodes[anchor])!==inside){
   let nearest=Infinity
   for(const [id,p] of Object.entries(nodes)){
     const d=(px-p[0])**2+(pz-p[1])**2
     if(d<nearest&&inPalace(p)===inside){nearest=d;anchor=id}
   }
 }
 const k=offset===0?1:Math.min(1,Math.min(limit,inPalace([cx,cz])?.025:laneLimit(cx,cz))/offset)
 return {point:[cx+(px-cx)*k,cz+(pz-cz)*k],anchor,offset}
}

export const waypoint=id=>Array.isArray(id)?id:nodes[id]
