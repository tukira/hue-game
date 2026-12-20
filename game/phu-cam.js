import raw from '../data/sites/phu-cam.geojson?raw'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
const {features,frame}=JSON.parse(raw)
const {center,rotation,scale:k,arrival}=layout.sites.nhathophucam
const [X,Z]=center,entry=layout.nodes[arrival],rad=Math.PI/180
const r=rotation*rad,c=Math.cos(r),s=Math.sin(r)
export const point=(u,v)=>[X+k*(u*c+v*s),Z+k*(v*c-u*s)]
function local(x,z){
 return [((x-X)*c-(z-Z)*s)/k,((z-Z)*c+(x-X)*s)/k]
}
function project([lon,lat]){
 const x=(lon-frame.origin[0])*106800,z=(frame.origin[1]-lat)*110680
 const a=frame.angle*rad
 return point(x*Math.cos(a)-z*Math.sin(a),z*Math.cos(a)+x*Math.sin(a))
}
const get=kind=>features.filter(f=>f.properties.kind===kind)
export const stops=get('visit').map(({geometry:g,properties:p})=>({
 ...p,site:'Phủ Cam',point:project(g.coordinates),look:project(p.look)
}))
const areas=features.filter(f=>['court','garden'].includes(f.properties.kind)).map(f=>({
 kind:f.properties.kind,points:f.geometry.coordinates[0].map(project),color:0xb1a599
}))
areas.push({kind:'path',points:[entry,point(12,54),point(0,54)],width:3.2})
export function atCam(x,z){
 if(Math.abs(x-X)>2||Math.abs(z-Z)>2.44)return false
 const [u,v]=local(x,z)
 return (Math.abs(u)<25&&v>=-43&&v<62)||Math.hypot(x-entry[0],z-entry[1])<.84
}
export function camSite(ground){
 const objects=get('anchor').map(({properties:p,geometry:{coordinates:q}})=>{
   const [x,z]=project(q),angle=r+p.yaw*rad
   return {...p,x,z,r:angle,y:ground(x,z)+p.offsetM*k,u:k*p.scale,depthUnit:k*p.scale,dem:q[2],cos:Math.cos(angle),sin:Math.sin(angle)}
 })
 function sample(x,z){
   if(!atCam(x,z))return
   const [u,v]=local(x,z),a=Math.abs(u),base=ground(x,z)
   if(Math.abs(a-12)<1.86&&Math.abs(v-43)<1.86)return null
   if(a<9.5&&v>=39&&v<=46.5)return base+k*.32*(46.5-v)
   if(a<1.6&&v<39&&v>-14)return base+k*2.47
   if((a<12.5&&v>=-34&&v<34)||(a<21.8&&v>=-22.6&&v<=-1.6)||
      (a<9.6&&v>=-40.5&&v<-34)||(a<15.95&&v>=33&&v<39)||
      (Math.abs(a-11)+Math.abs(v-35)<5.55))return null
   return base
 }
 const pines=get('tree').map(({geometry:g},i)=>{
   const [x,z]=project(g.coordinates)
   return [x,z,ground(x,z),.32+.035*(i%3)]
 })
 return {objects,sample,areas,pines,trees:[],cuts:[],lakes:[],ramps:[],folder:'phu_cam',middle:center,radius:9}
}
export function paintCam(ctx){
 ctx.save()
 ctx.translate(X,Z)
 ctx.rotate(-r)
 ctx.scale(k,k)
 ctx.fillStyle='#cbbca4'
 ctx.fillRect(-15,36,30,16)
 ctx.fillRect(-15,52,23,6)
 ctx.fillStyle='#a55135'
 ctx.fillRect(-12,-34,24,68)
 ctx.fillRect(-21,-22,42,20)
 ctx.fillRect(-9,-40,18,6)
 ctx.fillStyle='#675a50'
 for(const i of [-1,1])ctx.fillRect(11*i-4,31,8,8)
 ctx.restore()
}
