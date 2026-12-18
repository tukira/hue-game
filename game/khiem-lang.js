import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {metres} from './city-gate.js'
import plan from '../viewer/public/layout.json' with {type:'json'}
import {surface,instances} from './khiem-materials.js'
import {origin,step,local} from './khiem-plan.js'
import {inlayGeometry} from './khiem-inlay.js'

const files=import.meta.glob('../viewer/public/*.{glb,webp}',{query:'?url',import:'default',eager:true})
const url=n=>files['../viewer/public/'+n]
export async function buildKhiem(parent){
const scene=new T.Group()
scene.name='khiem_lang'
scene.rotation.y=Math.PI/2
scene.scale.set(step,1/metres,step)
scene.position.set(origin[0],.011,origin[1])
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const layout=plan,kit=await loader.loadAsync(url('kit.glb'))
const {sin,cos,hypot,PI}=Math
function mesh(g,m,shadow=true,parent=scene){
 const o=new T.Mesh(g,m);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o
}
const world=surface(0xffffff,'building',true)
const geos={}
function unpack(gltf){
 gltf.scene.updateMatrixWorld(true)
 gltf.scene.traverse(o=>{
  if(!o.isMesh)return
  // Keep the quantization transform on each instance to preserve integer attributes.
  geos[o.name]=[o.geometry,o.matrixWorld.clone()]
 })
}
unpack(kit)
const loaded={},centers={entrance:[119,138],palace:[43,51],lake:[134,26],tomb:[-26,-25],empress:[44,-139]}
async function zone(n){
 if(!loaded[n])loaded[n]=loader.loadAsync(url('zone_'+n+'.glb')).then(file=>{
  unpack(file)
  const group=new T.Group()
  for(const [id,rows] of Object.entries(layout.zones[n])){
   const [geo,fix]=geos[id];instances(group,geo,world,rows,fix,id==='lacquer')
  }
  scene.add(group);return group
 })
 return loaded[n]
}
const atlas=await new T.TextureLoader().loadAsync(url('inlay.webp'))
atlas.colorSpace=T.SRGBColorSpace
const decor=new T.MeshStandardMaterial({map:atlas,alphaTest:.42,roughness:.85,side:T.DoubleSide})
mesh(inlayGeometry(layout),decor,false)

// Small interpretive label, separate from the architectural colour atlas.
const plaque=document.createElement('canvas');plaque.width=512;plaque.height=112
const pen=plaque.getContext('2d')
pen.fillStyle='#153f36';pen.fillRect(0,0,512,112);pen.strokeStyle='#e7c475';pen.lineWidth=5;pen.strokeRect(7,7,498,98)
pen.fillStyle='#ffdd86';pen.textAlign='center';pen.font='bold 43px Georgia, serif';pen.fillText('VỤ KHIÊM MÔN',256,73)
const signTex=new T.CanvasTexture(plaque);signTex.colorSpace=T.SRGBColorSpace
const sign=mesh(new T.PlaneGeometry(3/plan.siteScale,.84),new T.MeshBasicMaterial({map:signTex}),false)
const [sx,sz,sy,sa]=layout.zones.entrance.vu_khiem_mon[0]
sign.position.set(sx+1.38*cos(sa)/plan.siteScale,sy+4.57,sz-1.38*sin(sa)/plan.siteScale);sign.rotation.y=PI/2+sa
const groups=await Promise.all(Object.keys(centers).map(zone))
parent.add(scene)
return (x,z)=>{
 const [u,v]=local(x,z)
 for(const [i,[a,b]] of Object.values(centers).entries()){
  groups[i].visible=hypot(u-a,v-b)*step<10
 }
}
}
