import * as T from 'three'
import {triangleSampler} from './footing.js'

export function bridgeFrame(nodes){
 const [x,z]=nodes['cau-nguyen-hoang-bac'],[u,v]=nodes['cau-nguyen-hoang-nam']
 const length=Math.hypot(u-x,v-z)
 const c=(u-x)/length,s=(v-z)/length,a=(x+u)/2,b=(z+v)/2
 return {a,b,c,s,length,point:(t,w)=>[a+c*t-s*w,b+s*t+c*w]}
}

// The park follows the oblique riverbank, outside the road intersections.
export function reserveNguyenHoang(plots,nodes){
 const {point,length}=bridgeFrame(nodes)
 for(const end of [-1,1])for(const side of [-1,1]){
  for(let i=0;i<5;i++){
   const w=side*(.4+i*.34)
   plots.push([...point(end*(length/2+.18)-w*(end<0?.59:.44),w),.46])
  }
 }
}

// The palette entries are arch, suspenders, parapet and ceremonial parasols.
const scenes=[
 [0xffae29,0xffdb86,0xffbd63,0xffb123],
 [0xe723fc,0xffb9ed,0xff315c,0xff257c],
 [0xff3211,0xff7127,0xff284f,0xff4216],
 [0x12f28e,0x259aff,0xe739c4,0x16e7a5],
 [0x397dff,0x10f6ed,0xff38ae,0x735aff]
].map(row=>row.map(c=>new T.Color(c)))

export function bridgeColors(out,time,blend,night){
 const phase=time/6,i=Math.floor(phase)%4+1,j=i%4+1
 const t=T.MathUtils.smootherstep(phase%1,.25,1)
 out.forEach((v,k)=>v.lerpColors(scenes[i][k],scenes[j][k],t).lerp(scenes[0][k],1-blend).multiplyScalar(night))
}

function riverLight(mat,frame,glow,clock){
 const previous=mat.onBeforeCompile
 const axis={value:new T.Vector4(frame.a,frame.b,frame.c,frame.s)}
 mat.customProgramCacheKey=()=> 'river-nguyen-hoang'
 mat.onBeforeCompile=shader=>{
  previous(shader)
  Object.assign(shader.uniforms,{nhAxis:axis,nhGlow:{value:glow},nhTime:clock})
  shader.fragmentShader='uniform vec4 nhAxis; uniform vec3 nhGlow[4]; uniform float nhTime;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec2 nhDelta=terrain.xz-nhAxis.xy;
   float tNH=dot(nhDelta,nhAxis.zw);
   float wNH=abs(dot(nhDelta,vec2(-nhAxis.w,nhAxis.z)));
   if(abs(tNH)<2.65 && wNH<2.1){
    float rip=sin(wNH*108.+nhTime*1.6+sin(tNH*26.))+.55*sin(wNH*179.-nhTime*2.7+tNH*11.);
    float d=wNH+.032*rip;
    float arch=1.-tNH*tNH/(1.334*1.334);
    float band=exp(-6.5*abs(d-.54-.62*max(arch,0.)));
    float halo=exp(-3.2*abs(d-.49));
    vec3 shine=nhGlow[2]*.24*halo;
    shine+=nhGlow[0]*band*.59*smoothstep(-.05,.08,arch);
    shine+=nhGlow[1]*.19*halo*step(0.,arch)*(.5+.5*cos(tNH*70.+rip));
    shine+=nhGlow[3]*.27*halo*step(1.37,abs(tNH))*(.5+.5*sin(tNH*93.+rip));
    totalEmissiveRadiance+=shine*(.68+.21*rip)*(1.-smoothstep(2.2,2.65,abs(tNH)));
   }`)
 }
 mat.needsUpdate=true
}

// Consolidate the linked Blender objects without replicating the geometry.
function batch(model){
 const groups=new Map()
 model.updateMatrixWorld(true)
 model.traverse(o=>{
  if(!o.isMesh||!/_\d+$/.test(o.name))return
  const key=o.name.split('_')[0]
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 })
 for(const [key,items] of groups){
  const first=items[0],mesh=new T.InstancedMesh(first.geometry,first.material,items.length)
  mesh.name=key
  items.forEach((o,i)=>{mesh.setMatrixAt(i,o.matrixWorld);o.removeFromParent()})
  model.add(mesh)
 }
}

// Keep all 64 diffuse pools in one draw, aligned with the actual lamp stems.
function parasolLight(crowns,color){
 const centers=[],matrix=new T.Matrix4()
 for(let i=0;i<crowns.count;i++){
  crowns.getMatrixAt(i,matrix)
  const p=new T.Vector3().setFromMatrixPosition(matrix)
  p.y-=.34
  centers.push(p)
 }
 const material=new T.PointsMaterial({size:.21,transparent:true,opacity:.66,depthWrite:false,blending:T.AdditiveBlending})
 material.color=color
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_particle_fragment>',`
   float radius=2.*length(gl_PointCoord-.5);
   diffuseColor.a*=pow(max(0.,1.-radius),2.4);
  `)
 }
 const points=new T.Points(new T.BufferGeometry().setFromPoints(centers),material)
 points.name='parasol_light'
 points.visible=false
 return points
}
export function fitNguyenHoang(model,nodes){
 // The two rows of palms are separate meshes in this GLB. Keep the park,
 // benches, arch lighting and all walkable surfaces intact.
 for(const name of ['Trunk','Leaf'])model.getObjectByName(name)?.removeFromParent()
 batch(model)
 const frame=bridgeFrame(nodes)
 model.position.set(frame.a,.029,frame.b)
 model.rotation.y=-Math.atan2(frame.s,frame.c)
 model.scale.set(frame.length/360,.024,.023)
 model.updateMatrixWorld(true)
 const parts=['Deck','Walk','Ramp','Landing','Turf','Seat'].map(name=>model.getObjectByName(name))
 const paths=JSON.parse(model.getObjectByName('Ramp').userData.walks??'[]')
 const walks=paths.map(path=>path.map(([x,z])=>frame.point(x*model.scale.x,z*model.scale.z)))
 const sample=triangleSampler(parts)
 const deck=(x,z)=>Math.abs(x-frame.a)>4||Math.abs(z-frame.b)>5?0:sample(x,z)
 return {frame,deck,parts,walks}
}
export function nguyenHoang(model,nodes,river,cutaway){
 const {frame,deck,parts,walks}=fitNguyenHoang(model,nodes)
 const glow=scenes[0].map(()=>new T.Color(0)),time={value:0}
 const strength={Arch:[0,.95],Edge:[0,1.9],Web:[1,1.8],Keel:[1,.53],Pier:[1,.15],
  Guard:[2,.32],Ribbon:[2,2],Crown:[3,1.55],Tassel:[3,2],Post:[3,.46],
  Medallion:[3,.71],Lantern:[3,1.72],Soffit:[1,.15],Walk:[2,.13],Ramp:[2,.13]}
 const lights=[]
 model.traverse(o=>{
  if(!o.isMesh)return
  const m=new T.MeshLambertMaterial({color:o.material.color,side:T.DoubleSide})
  o.castShadow=!['Web','Ribbon','Guard','Medallion','Line','Tassel'].includes(o.name)
  o.receiveShadow=true
  o.material=m
  if(!parts.includes(o)&&o.name!=='Line')m.onBeforeCompile=cutaway
  if(o.name==='Arch')m.onBeforeCompile=shader=>{
   cutaway(shader)
   // The LED strip stays bright while the steel box darkens on its underside.
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float up=dot(normal,viewMatrix[1].xyz);
    totalEmissiveRadiance*=.84+.32*up;
   `)
  }
  const spec=strength[o.name]
  if(spec)lights.push([m,m.color.clone(),...spec])
 })
 const halos=parasolLight(model.getObjectByName('Crown'),glow[3])
 model.add(halos)
 riverLight(river,frame,glow,time)
 const button=document.createElement('button')
 const modes=['Tự động','Vàng hoàng gia','Lễ hội']
 let mode=0,blend=0,lastNight=0
 button.id='nguyen-light'
 button.hidden=true
 function label(){
  button.textContent='Đèn cầu · '+modes[mode]
  button.title='Cầu Nguyễn Hoàng · Nhấn để đổi chế độ chiếu sáng'
 }
 label()
 button.onclick=()=>{mode=(mode+1)%3;label()}
 document.body.append(button)
 const weekend=[0,6].includes(new Date().getDay())
 function update(dt,night,x,z){
  const dist=Math.hypot(x-frame.a,z-frame.b)
  model.visible=dist<10
  button.hidden=night<.08||dist>4.4
  if(!model.visible||(!lastNight&&!night))return false
  lastNight=night
  halos.visible=night>.01
  halos.material.opacity=night*.66
  time.value+=dt
  const festival=mode===2||(mode===0&&weekend)
  blend=T.MathUtils.clamp(blend+(festival?dt:-dt)/2,0,1)
  bridgeColors(glow,time.value,T.MathUtils.smootherstep(blend,0,1),night)
  for(const [m,base,k,power] of lights){
   m.color.copy(base).multiplyScalar(1-.8*night)
   m.emissive.copy(glow[k]).multiplyScalar(power)
  }
  return dist<7
 }
 return {deck,parts,frame,walks,update}
}
