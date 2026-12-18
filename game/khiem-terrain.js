import * as T from 'three'
import {metres} from './city-gate.js'
import plan from '../viewer/public/layout.json' with {type:'json'}
import {surface,instances} from './khiem-materials.js'
import {origin,step,local} from './khiem-plan.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Keep the rest of Huế planar. The dense part of the same mesh follows
// Khiêm Lăng and returns to street level just beyond its enclosing wall.
const N=84, pitch=480/N, datum=.011
export function buildKhiemTerrain(parent,canvas,features,bytes){
 const height=new Uint8Array(bytes)
 if(height.length!==201*201)throw Error('Invalid Khiêm Lăng height grid')
 const layout=plan
 const scene=new T.Group()
 scene.name='khiem_park'
 scene.rotation.y=Math.PI/2
 scene.scale.set(step,1/metres,step)
 scene.position.set(origin[0],datum,origin[1])
 parent.add(scene)
const {sin,cos,abs,min,max,hypot,floor,PI}=Math
const clamp=T.MathUtils.clamp
let seed=2026
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function source(x,z){
 const u=clamp((x+240)/2.4,0,199.999),v=clamp((z+240)/2.4,0,199.999),i=floor(v)*201+floor(u),a=u%1,b=v%1
 return ((height[i]*(1-a)+height[i+1]*a)*(1-b)+(height[i+201]*(1-a)+height[i+202]*a)*b)*11/255-1
}
function inside(x,z,p){
 let hit=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j]
  if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
 }
 return hit
}
function rect(x,z,[X,Z,y,w,d,a],extra=0){
 const u=x-X,v=z-Z
 return abs(u*cos(a)-v*sin(a))<=w/2+extra&&abs(u*sin(a)+v*cos(a))<=d/2+extra
}
function mesh(g,m,shadow=true,parent=scene){
 const o=new T.Mesh(g,m);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o
}
// Cut hillside under terraced courtyards, leaving the approach slopes intact.
for(let i=0;i<height.length;i++){
 const x=(i%201)*2.4-240,z=floor(i/201)*2.4-240
 for(const f of layout.yards)if(rect(x,z,f,2.7))height[i]=min(height[i],floor((f[2]+.83)*255/11))
}

const pools=features.filter(f=>f.level!=null)
const terrain=new T.PlaneGeometry(1,1,N+2,N+2).rotateX(-PI/2)
const pos=terrain.attributes.position
const axis=(i,c)=>i===0?-90:i===N+2?90:c+((i-1)*pitch-240)*step
const shore=new Map()
// Lower the corners of cells touched by a bank to avoid dry triangles
// cutting across narrow inlets, keeping the island as a true hole.
for(const pool of pools)for(const [[a,b],[c,d]] of pool.banks){
 const n=Math.ceil(hypot(a-c,b-d)/(pitch*step*.25))
 for(let i=0;i<=n;i++){
  const u=floor(((a+(c-a)*i/n-origin[0])/step+240)/pitch)+1
  const v=floor(((b+(d-b)*i/n-origin[1])/step+240)/pitch)+1
  const index=v*(N+3)+u
  for(const off of [0,1,N+3,N+4])shore.set(index+off,pool.level-.001)
 }
}
for(let i=0;i<pos.count;i++){
 const a=i%(N+3),b=floor(i/(N+3)),X=axis(a,origin[0]),Z=axis(b,origin[1])
 const [u,v]=local(X,Z)
 let y=0
 if(abs(u)<239.99&&abs(v)<239.99){
  const inner=inside(u,v,layout.wall)
  const blend=inner?1:1-T.MathUtils.smoothstep(edgeDistance(u,v,layout.wall),0,13)
  y=(source(u,v)/metres+datum)*blend
  if(shore.has(i))y=min(y,shore.get(i))
 }
 pos.setXYZ(i,X,y,Z)
}
terrain.computeVertexNormals()
function edgeDistance(x,z,line){
 let best=Infinity
 for(let i=0;i<line.length;i++){
  const [a,b]=line[i],[c,d]=line[(i+1)%line.length],dx=c-a,dz=d-b
  const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
  best=min(best,hypot(a+t*dx-x,b+t*dz-z))
 }
 return best
}
// Barycentric sample of the same diagonal used by PlaneGeometry.
function ground(x,z){
 const a=clamp((z+240)/pitch,0,N-.0001),b=clamp((240-x)/pitch,0,N-.0001)
 const i=(floor(b)+1)*(N+3)+floor(a)+1,u=a%1,v=b%1
 const l=pos.getY(i+1),r=pos.getY(i+N+3)
 const h=u+v<=1?pos.getY(i)*(1-u-v)+l*u+r*v:pos.getY(i+N+4)*(u+v-1)+l*(1-v)+r*(1-u)
 return (h-datum)*metres
}
const ray=new T.Raycaster(),tap={value:new T.Vector3(0,0,10)},hits=[]
let camera
canvas?.addEventListener('pointerdown',e=>{
 if(!camera||!scene.visible)return
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 const h=ray.intersectObjects(hits,false)[0]
 if(h&&h.distance<10&&pools.some(f=>f.contains(h.point.x,h.point.z)))tap.value.set(h.point.x,h.point.z,0)
})
const paving=surface(0xc69b72,'paving'),fenceMat=surface(0x986952,'masonry'),blocks=[],paths=[],walls=[]
function strip(line,width,wall=false,level=null){
 const verts=[],indices=[]
 for(let i=1;i<line.length;i++){
  const [x,z]=line[i-1],[X,Z]=line[i],dx=X-x,dz=Z-z,len=hypot(dx,dz),a=dx/len,b=dz/len
  const hasGate=wall&&level===null&&layout.gates.some(([gx,gz])=>hypot(gx-x,gz-z)+hypot(gx-X,gz-Z)<len+.1)
  const steps=Math.ceil(len/(hasGate?1.12:wall?3.5:1.9))
  for(let j=0;j<=steps;j++){
   const t=wall?j/steps:(j===0?-.2/len:j===steps?1+.2/len:j/steps)
   const u=x+dx*t,v=z+dz*t
   const gap=wall&&level===null&&layout.gates.some(([gx,gz])=>hypot(gx-u+dx/steps/2,gz-v+dz/steps/2)<2.78)
   const start=verts.length/3
   for(const k of (wall?[-1,1]:[-1,0,1])){
    const px=u-b*k*width/2,pz=v+a*k*width/2
    const h=ground(px,pz)
    if(wall)verts.push(px,h-1.6,pz,px,(level??h)+(level===null?2.45:2),pz)
    else verts.push(px,max(.29,h+.21),pz)
   }
   if(!j||gap)continue
   const pairs=wall?[[0,1],[1,3],[3,2]]:[[0,1],[1,2]]
   for(const [l,m] of pairs){
    const t=start-(wall?4:3)
    indices.push(t+l,t+m,start+m,t+l,start+m,start+l)
   }
   if(wall)blocks.push([u-dx/steps/2,v-dz/steps/2,0,len/steps+.15,width,-Math.atan2(dz,dx)])
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals()
 ;(wall?walls:paths).push(g)
}
const roads=[...layout.roads,[5.5,[[125.85,160.4],[141.68,186.65]]]]
for(const [w,pts] of roads)strip(pts,w)
for(const [pts,z] of layout.fences)strip(pts,1.1,true,z)
strip([...layout.wall,layout.wall[0]],1.35,true)
mesh(mergeGeometries(walls),fenceMat)
mesh(mergeGeometries(paths),paving,false)
instances(scene,new T.BoxGeometry(),surface(0xb78a69,'paving'),layout.yards.map(([x,z,h,w,d,a])=>[x,z,h-1.55,a,w,3.1,d]))
// The pale processional walk is flush with the tiled forecourt.
const stoneWalk=new T.PlaneGeometry(24.8,5.1).rotateX(-PI/2).rotateY(.08).translate(60.88,5.579,47.75)
mesh(stoneWalk,surface(0xbdb6a3,'paving'),false)
const floors=[...layout.yards,...layout.floors],solid=[...layout.solid,...blocks]
function heightAt(x,z){
 let h=ground(x,z),deck=false
 for(const f of floors)if(rect(x,z,f,.08)){h=f[2];deck=true}
 return !deck&&((inside(x,z,layout.lake)&&!inside(x,z,layout.island))||inside(x,z,layout.pond))?null:h
}
function nearPath(x,z){
 for(const [w,line] of roads)for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],[c,d]=line[i],dx=c-a,dz=d-b
  const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
  if(hypot(a+dx*t-x,b+dz*t-z)<w/2+1.6)return true
 }
 return false
}
const plants=[],shrubs=[],grass=[]
for(let i=0;i<4200;i++){
 const x=random()*462-231,z=random()*390-195,h=ground(x,z)
 if((x>-69&&x<-7&&z< -104&&z> -179)||h<.4||heightAt(x,z)===null||!inside(x,z,layout.wall)||floors.some(f=>rect(x,z,f,2.5))||nearPath(x,z))continue
 if((x>70&&x<136&&abs(z-45)<16)||(x>-74&&x<43&&abs(z+27)<20))continue
 const s=.62+random()*.66,low=inside(x,z,layout.island)||random()<.33
 if(plants.length<330&&!low)plants.push([x,z,h-.28,random()*6,s,s,s])
 else if(shrubs.length<180)shrubs.push([x,z,h-.2,random()*6,s,s,s])
 else grass.push([x,z,h-.08,random()*6,s,s,s])
}
// A small grove on the island, set back from the landing and footpath.
for(const [x,z,r] of [[152,79,.64],[156,82,.85],[161,74,.68],[167,77,.61],[172,68,1],[174,62,.85],[172,56,.68],[165,58,.81],[162,66,.94],[156,67,.77],[168,47,.75]]){
 if(!inside(x,z,layout.island))continue
 plants.push([x,z,ground(x,z)-.13,z,r*1.6,r,r*1.5])
 shrubs.push([x+1,z+2,ground(x+1,z+2)-.13,z,1.42,.84,1.6])
}
// Vary crown spread and avoid regular rows in the woodland.
for(const v of plants){v[4]*=1.16;v[6]*=1.16;v[5]*=.95}
for(const j of [-1,1]){
 for(const i of [0,1,2,3,4]){
  const x=82+i*4,z=45+j*(12+random()*5)
  shrubs.push([x,z,heightAt(x,z)-.13,i,.56,.47,.59])
 }
 for(const i of [0,1,2,3]){
  const x=126+j*(9+random()*3)+i*2,z=161-j*5+i*4
  plants.push([x,z,ground(x,z)-.1,0,1.22,1.2,1.2])
 }
}
const trunk=new T.CylinderGeometry(.13,.33,7,5,1,true).translate(0,3.5,0)
const crown=mergeGeometries([new T.ConeGeometry(3.2,6.8,6,1,true).translate(0,8,0),new T.ConeGeometry(2.56,6.6,6,1,true).translate(0,10.7,0)])
instances(scene,trunk,surface(0x664630),plants)
const greens=instances(scene,crown,surface(0xffffff),plants)
plants.forEach((v,i)=>greens.setColorAt(i,new T.Color([0x315e44,0x446838,0x285843,0x507845][i%4])))
instances(scene,new T.IcosahedronGeometry(2.5).translate(0,1.86,0),surface(0x739336),shrubs)
const garden=[]
for(const [x,z,y,w,d,a] of layout.yards){
 if(z>0||d<14)continue
 for(const i of [-1,1])for(const j of [-1,1]){
  const u=(w/2-2)*i,v=(d/2-2)*j
  garden.push([x+u*cos(a)+v*sin(a),z-u*sin(a)+v*cos(a),y+.76,a,.98,.89,.98])
 }
}
// Paired potted trees either side of the processional path, A05.
for(const u of [53])for(const j of [-1,1]){
 const v=49-(u-45)*.08+j*13.55
 garden.push([u,v,6.39,.08,1.24,1.08,1.24])
}
instances(scene,new T.IcosahedronGeometry(1.25),surface(0x5d843c),garden)
instances(scene,new T.CylinderGeometry(.8,.57,.61,6),surface(0x6a675c),garden.map(v=>[v[0],v[1],v[2]-.51,...v.slice(3)]))
const blades=new T.BufferGeometry()
blades.setAttribute('position',new T.Float32BufferAttribute([-.3,0,0,.12,.76,.14,.3,0,0],3));blades.computeVertexNormals()
const grassObj=instances(scene,blades,surface(0x739745),grass);grassObj.castShadow=false

const [,tx,tz,,tw,td,,ta]=plan.buildings.find(([id])=>id==='kct_minh_khiem_duong')
const theatre=[tx,tz,0,tw,td,ta]
const cells=new Map()
for(const b of solid){
 const [x,z,,w,d]=b,r=Math.hypot(w,d)/2+.35
 for(let i=floor((x-r)/8);i<=floor((x+r)/8);i++)for(let j=floor((z-r)/8);j<=floor((z+r)/8);j++){
   const k=i*128+j
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(b)
 }
}
function sample(X,Z,check=false){
 const [x,z]=local(X,Z)
 if(abs(x)>240||abs(z)>240)return
 if(check){
  if(cells.get(floor(x/8)*128+floor(z/8))?.some(b=>rect(x,z,b,.35)))return null
  if(!pools.some(f=>f.contains(X,Z)))return
  return floors.some(f=>rect(x,z,f,.08))?true:null
 }
 if(!inside(x,z,layout.wall)&&edgeDistance(x,z,layout.wall)>13)return
 const h=heightAt(x,z)
 if(h===null)return null
 return .011+(h+.12)/metres
}
return {sample,terrain,hits,tap,
 inTheatre:(X,Z)=>rect(...local(X,Z),theatre),
 project(x,y){
  if(!camera||!scene.visible)return
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
  const hit=ray.intersectObjects(hits,false)[0]
  if(hit&&hit.distance<camera.far&&sample(hit.point.x,hit.point.z)!==undefined)return [hit.point.x,hit.point.z]
 },
 update(x,z,dt,view){
  camera=view
  tap.value.z=min(10,tap.value.z+dt)
  scene.visible=hypot(x-origin[0],z-origin[1])<15
  return scene.visible&&tap.value.z<4
 }}
}
