import * as T from 'three'

// North to south, following the photograph. Interpolate in linear light.
const palette=[0xff1844,0xffbb46,0x04ff91,0x42caff,0xff39da,0x5545ff].map(c=>new T.Color(c))
const stepSeconds=4
export function spanColor(out,seconds,index){
 const step=seconds/stepSeconds
 const i=(Math.floor(step)+index)%6
 return out.lerpColors(palette[i],palette[(i+1)%6],T.MathUtils.smootherstep(step%1,.28,1))
}

export function fitBridge(model,nodes){
 const [x,z]=nodes['cau-truong-tien-bac'],[a,b]=nodes['cau-truong-tien-nam']
 const length=Math.hypot(a-x,b-z)
 model.position.set((x+a)/2,.014,(z+b)/2)
 model.rotation.y=-Math.atan2(b-z,a-x)
 // The map shortens the river crossing. Preserve road width and headroom.
 model.scale.set(length/300,.04,.05)
 return new T.Vector4(x,z,(a-x)/length,(b-z)/length)
}

// Apply reflections to the water shader itself so the banks stay dry.
function reflections(river,axis,colors,time){
 const base=river.onBeforeCompile
 river.customProgramCacheKey=()=> 'river-truong-tien'
 river.onBeforeCompile=shader=>{
   base(shader)
   Object.assign(shader.uniforms,{bridgeAxis:{value:axis},spanGlow:{value:colors},showTime:time})
   shader.fragmentShader='uniform vec4 bridgeAxis; uniform vec3 spanGlow[6]; uniform float showTime;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     vec2 delta=terrain.xz-bridgeAxis.xy;
     float along=dot(delta,bridgeAxis.zw);
     float lateral=abs(dot(delta,vec2(-bridgeAxis.w,bridgeAxis.z)));
     if(lateral<1.6 && along>-.1 && along<5.1){
       float ripple=sin(lateral*94.+showTime*1.7+sin(along*21.))
                  +.55*sin(lateral*156.-showTime*2.1+along*16.);
       float s=clamp((along+.039*ripple)*1.2,0.,5.999);
       int k=int(floor(s));
       float edge=abs(fract(s)-.5);
       float glow=(.52+.16*ripple)*exp(-3.3*abs(lateral-.39));
       totalEmissiveRadiance+=spanGlow[k]*glow*(1.-smoothstep(.26,.51,edge));
     }
   `)
 }
}

// A small additive halo around each physical light on the outside of the deck.
function lightStrip(model,colors){
 const pixels=new Uint8Array(32*32*4)
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const r=Math.hypot(x-15.5,y-15.5)/16
   pixels.set([255,255,255,Math.round(255*Math.max(0,1-r)**3)],(y*32+x)*4)
 }
 const map=new T.DataTexture(pixels,32,32)
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 const points=[]
 for(const side of [-1,1])for(let i=0;i<16;i++){
   points.push(new T.Vector3(-25+i*3.125+1.41,.1,side*7.9))
 }
 const geometry=new T.BufferGeometry().setFromPoints(points)
 colors.forEach((color,index)=>{
   const mat=new T.PointsMaterial({map,size:.13,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending})
   mat.color=color
   const strip=new T.Points(geometry,mat)
   strip.position.x=index*50-125
   model.add(strip)
 })
}

export function truongTien(model,nodes,river,cutaway){
 const axis=fitBridge(model,nodes)
 const colors=palette.map(()=>new T.Color(0)),time={value:0}
 const lamps=[]
 model.traverse(o=>{
   if(!o.isMesh)return
   const match=/^Span([1-6])_(.+)$/.exec(o.name)
   o.castShadow=o.receiveShadow=true
   if(!match||match[2]==='Deck')return
   const index=Number(match[1])-1
   const strength={LED:3.2,Web:.48,Rail:.28,Arch:.88,Flange:1.13}[match[2]]
   o.material=new T.MeshLambertMaterial({color:o.material.color})
   o.material.userData.day=o.material.color.clone()
   o.material.onBeforeCompile=shader=>{
     cutaway(shader)
     shader.vertexShader='varying float bridgeHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n bridgeHeight=position.y;')
     shader.fragmentShader='varying float bridgeHeight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
       #include <emissivemap_fragment>
       float wash=1.-.53*smoothstep(1.,10.,bridgeHeight);
       totalEmissiveRadiance*=wash*(.46+.54*abs(normal.z));
     `)
   }
   lamps.push({material:o.material,index,strength})
 })
 lightStrip(model,colors)
 reflections(river,axis,colors,time)
 const button=document.createElement('button')
 button.id='bridge-light'
 button.hidden=true
 const modes=['Tự động','Đồng màu','Sáu màu']
 let mode=0,mix=0,active=false
 function label(){
   button.textContent='Đèn cầu · '+modes[mode]
   button.title='Cầu Trường Tiền · '+modes[mode]+' · Nhấn để đổi chế độ'
 }
 label()
 button.onclick=()=>{mode=(mode+1)%3;label()}
 document.body.append(button)
 const one=new T.Color(),next=new T.Color()
 return (dt,night,x,z)=>{
   const distance=Math.hypot(x-model.position.x,z-model.position.z)
   button.hidden=night<.05||distance>4.5
   model.visible=distance<11
   if(night===0){
     if(!active)return false
     active=false
     time.value=mix=0
   }else{
     active=true
     time.value+=dt
     const split=mode===2||(mode===0&&time.value%48>=24)
     mix=T.MathUtils.clamp(mix+(split?dt:-dt)/2.4,0,1)
   }
   spanColor(one,time.value,0)
   const blend=T.MathUtils.smootherstep(mix,0,1)
   colors.forEach((color,i)=>color.copy(one).lerp(spanColor(next,time.value,i),blend).multiplyScalar(night))
   for(const {material,index,strength} of lamps){
     material.emissive.copy(colors[index]).multiplyScalar(strength)
     material.color.setScalar(1-.8*night).multiply(material.userData.day)
   }
   return distance<8
 }
}
