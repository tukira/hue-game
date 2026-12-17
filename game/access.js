// The last few metres across a lawn or courtyard are walkable, unpaved
// and kept free of generated houses, trees and street furniture.
export function reserveAccess(footAccess,nodes,occupied){
 for(const [to,from] of Object.entries(footAccess)){
   const [x,z]=nodes[from],[a,b]=nodes[to]
   const count=Math.ceil(Math.hypot(a-x,b-z)/.24)
   for(let i=0;i<=count;i++)occupied.push([x+(a-x)*i/count,z+(b-z)*i/count,.23])
 }
}
