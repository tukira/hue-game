// Map a surveyed palace into the compressed, rotated Imperial City.
export function palaceFrame({features,frame},{center,rotation,scale:k},name){
 const [X,Z]=center,rad=Math.PI/180
 const r=rotation*rad,c=Math.cos(r),s=Math.sin(r)
 const point=(u,v)=>[X+k*(u*c+v*s),Z+k*(v*c-u*s)]
 function local(x,z){
  return [((x-X)*c-(z-Z)*s)/k,((z-Z)*c+(x-X)*s)/k]
 }
 function project([lon,lat]){
  const x=(lon-frame.origin[0])*106800,z=(frame.origin[1]-lat)*110680
  const a=frame.angle*rad
  return point(x*Math.cos(a)-z*Math.sin(a),z*Math.cos(a)+x*Math.sin(a))
 }
 const get=kind=>features.filter(f=>f.properties.kind===kind)
 const stops=get('visit').map(({geometry:g,properties:p})=>({
  ...p,site:name,point:project(g.coordinates),look:project(p.look)
 }))
 function anchors(datum){
   return get('anchor').map(({properties:p,geometry:{coordinates:q}})=>{
     const [x,z]=project(q),angle=r+p.yaw*rad
     return {...p,x,z,r:angle,y:datum+p.offsetM*k,u:k*p.scale,depthUnit:k*p.scale,dem:q[2],cos:Math.cos(angle),sin:Math.sin(angle)}
   })
 }
 return {point,local,project,get,stops,anchors}
}
