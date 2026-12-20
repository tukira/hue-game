// Normalised distance to the entrance or the actual rotated footprint.
// A score of one is the outer edge of the interaction zone.
export function siteDistance([px,pz],site,nodes,plot){
 const [x,z]=nodes[site.arrival]
 let score=Math.hypot(px-x,pz-z)/.72
 if(plot?.model==='hothuytien'){
   // Arrivals on the shore and visitors inside the rotunda can open the same card.
   return Math.min(score,Math.hypot(px-plot.x,pz-plot.z)/(plot.radius+.36))
 }
 if(site.kind==='bridge'){
   const north=nodes[site.arrival+'-bac'],south=nodes[site.arrival+'-nam']
   if(north&&south){
     const u=south[0]-north[0],v=south[1]-north[1]
     const dx=px-north[0],dz=pz-north[1]
     const t=Math.max(0,Math.min(1,(dx*u+dz*v)/(u*u+v*v)))
     score=Math.min(score,Math.hypot(dx-t*u,dz-t*v)/.648)
   }
 }else if(plot){
   const dx=px-plot.x,dz=pz-plot.z,c=Math.cos(plot.r),s=Math.sin(plot.r)
   const u=Math.max(0,Math.abs(dx*c-dz*s)-plot.w)
   const v=Math.max(0,Math.abs(dx*s+dz*c)-plot.d)
   score=Math.min(score,Math.hypot(u,v)/.585)
 }
 return score
}
