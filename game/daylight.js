import {seasons,phaseSeconds} from './seasons.js'
import * as T from 'three'

const phases={
 afternoon:[0xffe6c0,0x789794,0xffddaa,0xfff0d7,0xbb9678,1.95,2.01,6,6,3,0],
 night:[0x344946,0x091e20,0xa0bfce,0xbdcfd6,0xb47c55,.74,.94,-4,8,-3,1],
 morning:[0xf8edcf,0x83aeb1,0xfff4da,0xf5f6ea,0xb8ac89,1.94,2.14,-6,10,4,0]
}
const labels={auto:'Tự động',night:'Đêm',morning:'Sáng',afternoon:'Chiều'}
const order=Object.keys(labels)
const cycle=Object.keys(phases)
export function phaseAt(seconds){return cycle[Math.floor(seconds/phaseSeconds)%cycle.length]}

function haloTexture(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const ctx=canvas.getContext('2d')
 const g=ctx.createRadialGradient(48,48,0,48,48,48)
 for(const [stop,alpha] of [[0,1],[.18,.68],[.38,.22],[.72,.05],[1,0]])g.addColorStop(stop,'rgba(255,255,255,'+alpha+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
 return new T.CanvasTexture(canvas)
}

export function daylight(scene,sun){
 const button=document.querySelector('#daylight')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const calendar=seasons()
 const label=button.querySelector('span')
 const seasonLabel=document.createElement('small')
 label.after(seasonLabel)
 let mode='auto',phase,blend=1,dayLabel=''
 try{
   const stored=localStorage.getItem('hue-light')
   if(order.includes(stored))mode=stored
 }catch{}
 const fill=new T.HemisphereLight(),lantern=new T.PointLight(0xffc383,0,.72,1.5)
 const offset=new T.Vector3(),zenith=new T.Color(),night={value:0}
 scene.fog=new T.Fog(0xffefd7,1.52,4.72)
 const sky=new T.Mesh(new T.SphereGeometry(9,48,32),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{horizon:{value:scene.fog.color},zenith:{value:zenith},night},
   vertexShader:`varying vec3 direction;
   void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 direction;
   uniform vec3 horizon,zenith;
   uniform float night;
   float random(vec2 p){return fract(sin(dot(p,vec2(12.231,37.13)))*15254.37);}
   void main(){
     vec3 d=normalize(direction);
     vec3 sky=mix(horizon,zenith,smoothstep(-.02,.52,d.y));
     float angle=atan(d.x,d.z);
     for(int i=0;i<3;i++){
       float k=float(i);
       float ridge=.078-.024*k+.029*sin(angle*11.+k*3.)+.014*cos(angle*29.+k)+.006*sin(angle*53.+k);
       sky=mix(sky,zenith*(.76-.12*k),(.24+.09*k)*(1.-smoothstep(ridge-.003,ridge,d.y))*smoothstep(-.05,.05,d.y));
     }
     vec2 grid=vec2(atan(d.x,d.z),asin(d.y))*43.;
     vec2 cell=floor(grid);
     float seed=random(cell);
     float dist=length(fract(grid)-.2-.6*vec2(random(cell+1.),random(cell-1.)));
     float stars=step(.79,seed)*(1.-smoothstep(.012,.085,dist))*smoothstep(.02,.23,d.y);
     float moon=distance(d,normalize(vec3(-.72,.38,-.72)));
     sky+=night*(stars*vec3(.94,.88,.72)+vec3(1.,.89,.57)*(1.-smoothstep(.056,.059,moon)+.24*exp(-12.*moon)));
     gl_FragColor=vec4(sky,1.);
     #include <colorspace_fragment>
   }`
 }))
 scene.add(sky,fill,lantern,sun,sun.target)
 const bulbs=[],windows=[],stationSigns=[]
 const lights=Array.from({length:3},()=>{
   const light=new T.PointLight(0xff9a36,0,.89,1.4)
   scene.add(light)
   return light
 })
 const glow=new T.SpriteMaterial({map:haloTexture(),color:0xff9a39,blending:T.AdditiveBlending,depthWrite:false})
 const streetGlow=glow.clone()
 streetGlow.color.setHex(0xffe6af)
 const halos=[]
 const locations=[]
 const lampColors=new Set([0xf53b46,0xff3754,0xff394a])
 const glassColors=new Set([0x285472,0x356171,0x325766])
 const variants=new Map()
 function geometry(g,c){
   const kind=c===0xffd18c?'streetLamp':lampColors.has(c)?'lamp':glassColors.has(c)?'glass':null
   if(!kind)return g
   const id=g.id+kind
   if(!variants.has(id)){
     const copy=g.clone()
     copy.userData={light:kind}
     variants.set(id,copy)
   }
   return variants.get(id)
 }
 function register(mesh){
   if(['lamp','streetLamp'].includes(mesh.geometry.userData.light))bulbs.push(mesh)
   if(mesh.geometry.userData.light==='glass')windows.push(mesh)
   if(['stationSign','neonRim'].includes(mesh.geometry.userData.light))stationSigns.push(mesh)
 }
 function illuminate(x,z,groundY){
   const n=night.value
   lantern.position.set(x,groundY+.26,z)
   lantern.intensity=.047*n
   glow.opacity=.78*n
   streetGlow.opacity=.68*n
   let count=0
   if(n>0)for(const mesh of bulbs){
     const m=mesh.instanceMatrix.array
     for(let i=0;i<mesh.count;i++){
       const k=i*16,dx=m[k+12]-x,dz=m[k+14]-z
       if(dx*dx+dz*dz>10)continue
       const spot=locations[count]??={point:new T.Vector3()}
       spot.point.fromArray(m,k+12)
       spot.modern=mesh.geometry.userData.light==='streetLamp'
       spot.distance=dx*dx+dz*dz
       count++
     }
   }
   locations.length=count
   locations.sort((a,b)=>a.distance-b.distance)
   for(let i=0;i<Math.max(halos.length,count);i++){
     if(!halos[i]){
       const sprite=new T.Sprite(glow)
       sprite.scale.setScalar(.32)
       halos.push(sprite);scene.add(sprite)
     }
     halos[i].visible=i<count
     if(i<count){
       const {point,modern}=locations[i]
       halos[i].material=modern?streetGlow:glow
       halos[i].position.copy(point)
     }
   }
   lights.forEach((light,i)=>{
     if(i>=count){light.intensity=0;return}
     const {point,modern}=locations[i]
     light.position.copy(point)
     if(modern)light.position.y-=.036
     light.color.setHex(modern?0xffe6af:0xff9a36)
     light.distance=modern?1.12:.89
     light.intensity=(modern?.19:.115)*n
   })
 }
 // Keep phase colours separate so seasonal tints never accumulate.
 const output=[scene.fog.color,zenith,sun.color,fill.color,fill.groundColor]
 const colors=output.map(c=>c.clone())
 const haze=[0xffeadb,0xfff1cd,0xb7af9f,0x899ca1].map(hex=>new T.Color(hex))
 const blue=[0x88b6b0,0x529cb3,0x788780,0x536874].map(hex=>new T.Color(hex))
 const skyTint=new T.Color(),mist=new T.Color()
 let direct=0,ambient=0
 let source,target
 function select(next){
   const values=phases[next]
   const initial=!phase
   source=[...colors.map(c=>c.clone()),direct,ambient,...offset.toArray(),night.value]
   target=values.map((v,i)=>i<5?new T.Color(v):v)
   phase=next
   blend=initial||reduce.matches?1:0
   button.dataset.phase=phase
   label.textContent=(mode==='auto'?'↻ ':'')+labels[phase]
   dayLabel=''
 }
 button.onclick=()=>{
   mode=order[(order.indexOf(mode)+1)%order.length]
   try{localStorage.setItem('hue-light',mode)}catch{}
   select(mode==='auto'?phaseAt(calendar.elapsed):mode)
   pending=true
 }
 addEventListener('keydown',e=>{
   if(e.key.toLowerCase()==='n'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog').open)button.click()
 })
 select(mode==='auto'?phaseAt(calendar.elapsed):mode)
 let pending=true
 function update(dt){
   const state=calendar.advance(dt)
   const next=mode==='auto'?phaseAt(calendar.elapsed):mode
   if(phase!==next){select(next);pending=true}
   const caption=state.name+' '+state.day+'/3'
   if(dayLabel!==caption){
     dayLabel=caption
     seasonLabel.textContent=caption
     button.title='Mùa '+state.name+' · Ngày '+state.day+' trong 3 · '+(mode==='auto'?'Tự động · ':'')+labels[phase]+' · Đổi buổi (N)'
     button.setAttribute('aria-label',button.title)
   }
   if(!pending&&blend===1&&!state.changed)return false
   pending=false
   blend=Math.min(1,blend+dt/2.2)
   const t=blend*blend*(3-2*blend)
   const value=i=>T.MathUtils.lerp(source[i],target[i],t)
   colors.forEach((c,i)=>c.lerpColors(source[i],target[i],t))
   direct=value(5);ambient=value(6)
   offset.set(value(7),value(8),value(9))
   night.value=value(10)
   const {index,blend:mix}=state,nextSeason=(index+1)%4
   const {x:spring,y:summer,z:autumn,w:winter}=calendar.weights.value
   const day=1-night.value
   mist.lerpColors(haze[index],haze[nextSeason],mix)
   skyTint.lerpColors(blue[index],blue[nextSeason],mix)
   output.forEach((c,i)=>c.copy(colors[i]))
   scene.fog.color.lerp(mist,day*(.32+.41*autumn+.55*winter))
   zenith.lerp(skyTint,.75*day)
   sun.color.lerp(mist,day*(.34*autumn+.58*winter))
   fill.color.lerp(skyTint,day*(.09*autumn+.19*winter))
   sun.intensity=direct*(1+day*(.12*summer-.32*autumn-.62*winter))
   fill.intensity=ambient*(1+day*(.04*spring+.09*winter))
   for(const mesh of bulbs){
     const modern=mesh.geometry.userData.light==='streetLamp'
     mesh.material.emissive.setHex(modern?0xffeac2:0xffce84).multiplyScalar(2.6*night.value)
   }
   for(const mesh of stationSigns){
     const rim=mesh.geometry.userData.light==='neonRim'
     mesh.material.emissive.setHex(rim?0xff1520:0xffc7ba).multiplyScalar((rim?1.5:2.5)*night.value)
   }
   for(const mesh of windows)mesh.material.emissive.setHex(0xffac45).multiplyScalar(.67*night.value)
   return true
 }
 function position(camera,x,z,groundY=0){
   sky.position.copy(camera.position)
   sun.target.position.set(x,groundY,z)
   sun.position.copy(sun.target.position).add(offset)
   illuminate(x,z,groundY)
 }
 return {geometry,register,update,position,night,calendar}
}
