import * as T from 'three'

export const phaseSeconds=120
const day=3*phaseSeconds,season=3*day,year=4*season
const names=['Xuân','Hạ','Thu','Đông']
const key='hue-calendar-v1'

// One clock drives the light phases and the calendar. Manual lighting is a view override.
export function calendarAt(time){
 const elapsed=time%year,index=Math.floor(elapsed/season)
 const age=elapsed%season
 return {index,name:names[index],day:1+Math.floor(age/day),
   blend:T.MathUtils.smoothstep(age,season-30,season)}
}

export function seasons(){
 let elapsed=0
 try{
   const stored=Number(localStorage.getItem(key))
   if(Number.isFinite(stored)&&stored>=0)elapsed=stored%year
 }catch{}
 function save(){
   try{localStorage.setItem(key,String(elapsed))}catch{}
 }
 addEventListener('pagehide',save)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 const weights={value:new T.Vector4()}
 let previous=-1,previousBlend=-1
 function advance(dt){
   const before=Math.floor(elapsed/15)
   elapsed=(elapsed+dt)%year
   if(before!==Math.floor(elapsed/15))save()
   const state=calendarAt(elapsed)
   const {index,blend}=state
   const changed=previous!==index||previousBlend!==blend
   if(changed){
     weights.value.setScalar(0).setComponent(index,1-blend).setComponent((index+1)%4,blend)
     previous=index;previousBlend=blend
   }
   return {...state,changed,elapsed}
 }
 return {advance,weights,get elapsed(){return elapsed}}
}

// The two spring cultivars share a five-petal mesh. In summer the petals
// spread into red clusters. The entire batch rests during the cold months.
export function blossomShader(shader,weights){
 shader.uniforms.seasons=weights
 shader.vertexShader='uniform vec4 seasons;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed *= seasons.x + 1.24*seasons.y;
 `).replace('#include <color_vertex>',`
   #include <color_vertex>
   vec3 summer=mix(vec3(.94,.035,.012),vec3(1.,.15,.016),instanceColor.g);
   vColor.rgb=mix(instanceColor,summer,seasons.y/max(.001,seasons.x+seasons.y))*color.rgb;
 `)
}

// Keep a small, world-anchored patch of drifting petals, leaves or drizzle near the player.
export function weather(scene,calendar,reduce){
 const petal=new T.CircleGeometry(1,6)
 const material=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false})
 const motes=new T.InstancedMesh(petal,material,240)
 motes.frustumCulled=false
 motes.visible=false
 scene.add(motes)
 const stamp=new T.Object3D(),color=new T.Color()
 const palettes=[[0xffcc48,0xffa4b9],[0xf55930,0xff9348],[0xb05620,0xe29d3c],[0xdeeeee,0xb6d5e0]].map(pair=>pair.map(c=>new T.Color(c)))
 const counts=[44,19,58,240]
 // Integrate speed rather than multiplying a changing speed by the age of the year.
 const heights=new Float32Array(240)
 for(let i=0;i<heights.length;i++)heights[i]=(i*.618)%1
 let last=-1
 return (x,z,night,moved)=>{
   if(reduce.matches){
     const visible=motes.visible
     motes.visible=false
     return visible
   }
   const time=calendar.elapsed
   if(!moved&&time>=last&&time-last<1/18)return false
   const step=last<0?0:(time-last+year)%year
   last=time
   const {index,blend}=calendarAt(time)
   const next=(index+1)%4
   const rain=calendar.weights.value.w
   const lerp=(a,b)=>T.MathUtils.lerp(a,b,blend)
   const wrap=v=>v-6*Math.floor(v/6+.5)
   motes.visible=true
   motes.count=Math.round(lerp(counts[index],counts[next]))
   material.opacity=(.82-.55*rain)*(1-.54*night)
   for(let i=0;i<motes.count;i++){
     const a=i*2.39996,t=time+i
     const fall=heights[i]=(heights[i]+step*((.11+.045*Math.sin(a))*(1-rain)+1.15*rain))%1
     const h=1.96*(1-fall)
     const u=wrap(i*3.721-x+.22*Math.sin(t)*(1-rain)-.14*h)
     const v=wrap(i*1.351-z+.13*Math.cos(t)*(1-rain))
     stamp.position.set(x+u,h,z+v)
     const size=.009+.005*Math.sin(a)
     stamp.scale.set(T.MathUtils.lerp(size,.0016,rain),T.MathUtils.lerp(size*1.65,.042,rain),1)
     stamp.rotation.set((1-rain)*1.3*Math.sin(t),0,(1-rain)*(a%6.28+1.6*Math.sin(t*1.3))+rain*.14)
     stamp.updateMatrix()
     motes.setMatrixAt(i,stamp.matrix)
     color.lerpColors(palettes[index][i%2],palettes[next][i%2],blend)
     motes.setColorAt(i,color)
   }
   motes.instanceMatrix.needsUpdate=motes.instanceColor.needsUpdate=true
   return true
 }
}
