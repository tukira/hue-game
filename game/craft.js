import * as T from 'three'

const pi=Math.PI,tau=2*pi
// Folded sheets with a central crease. Colour is baked once for instancing.
export function sheets(){
 const xyz=[],rgb=[],color=new T.Color()
 function tri(c,a,b,d){
   xyz.push(...a,...b,...d)
   color.setHex(c)
   for(let j=0;j<3;j++)rgb.push(color.r,color.g,color.b)
 }
 function strip(c,a,b,d,e){tri(c,a,b,d);tri(c,d,e,a)}
 function finish(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   g.computeVertexNormals()
   return g
 }
 return {tri,strip,finish}
}
export function bamboo(){
 const {tri,strip,finish}=sheets()
 for(let s=0;s<5;s++){
   const a=s*2.4,h=[1.54,1.08,1.27,1.43,.88][s]
   const axis=(t,r=0,u=0)=>[(.058+.14*t*t)*Math.sin(a)+r*Math.sin(u),t*h,(.058+.14*t*t)*Math.cos(a)+r*Math.cos(u)]
   for(let j=0;j<7;j++){
     const t=j/7
     for(let k=0;k<6;k++){
       const b=k*tau/6,c=(k+1)*tau/6
       strip(0xdac385,axis(t,.018,b),axis(t,.018,c),axis(t+.012,.018,c),axis(t+.012,.018,b))
       strip(s%2?0x70783e:0x526540,axis(t+.012,.014,b),axis(t+.012,.014,c),axis(t+1/7,.014,c),axis(t+1/7,.014,b))
     }
     if(j<3)continue
     const u=a+j*2.5
     const at=(d,v,w)=>axis(t+v+(j===6?.075:0),d,u+w)
     tri(0x5b6638,at(0,0,0),at(.23,.092,0),at(0,.01,0))
     for(let k=0;k<7;k++){
       const b=k*.49-1.45,L=.18+.029*(k%3)
       const p=at(.08+k*.018,.034+.008*k,0)
       const tip=[p[0]+L*Math.sin(u+b),p[1]+.125*Math.sin(k*1.63+j)-.045,p[2]+L*Math.cos(u+b)]
       const mid=p.map((v,i)=>(v+tip[i])/2+(i===1?.036:0))
       for(const side of [-1,1]){
         const edge=[mid[0]+side*.023*Math.cos(u+b),mid[1]-.016,mid[2]-side*.023*Math.sin(u+b)]
         strip(side===1?0x9ca85a:0x627c45,p,edge,tip,mid)
       }
     }
   }
 }
 return finish()
}
export function lotus(){
 const {strip,finish}=sheets()
 for(let j=0;j<3;j++)for(let i=0;i<8;i++){
   const a=(i+j*.5)*tau/8
   function point(t,s){
     const r=t*(.54-.12*j),w=Math.sin(pi*t)*s*.158
     return [Math.sin(a)*r+Math.cos(a)*w,.04+t*t*(.27+j*.23)+s*s*.039*Math.sin(pi*t),Math.cos(a)*r-Math.sin(a)*w]
   }
   for(let k=0;k<4;k++)for(let s=-1;s<1;s++){
     const t=k/4,u=t+.25
     strip(k===3?0xffead0:j===2?0xf9cd8c:s?0xf5c1a8:0xe79889,point(t,s),point(u,s),point(u,s+1),point(t,s+1))
   }
 }
 return finish()
}
// Each paper tier has a continuous dome and a rolled rim. Share vertices
// within a tier so the light flows across it without faceted seams.
export function canopy(){
 const positions=[],colors=[],indices=[]
 const segments=48
 for(let layer=0;layer<3;layer++){
   const height=.15+.16*layer,radius=.49-.086*layer
   const base=positions.length/3
   const shade=[.57,.82,1][layer]
   positions.push(0,height,0)
   colors.push(shade,shade,shade)
   const rings=[[.32,.014],[.61,.058],[.84,.132],[.965,.217],[1,.28],[.98,.302]]
   for(const [row,[scale,drop]] of rings.entries()){
     for(let i=0;i<segments;i++){
       const a=i*tau/segments,phase=layer*.72
       const ripple=.032*Math.sin(6*a+phase)+.019*Math.cos(3*a-phase)
       const r=radius*scale*(1+scale*ripple)
       const y=height-drop+.029*scale*scale*Math.sin(6*a+phase+.4)
       positions.push(r*Math.sin(a),y,r*Math.cos(a))
       const light=shade*(1-.12*scale)
       if(row===rings.length-1)colors.push(.96,.84,.59)
       else colors.push(light,light,light)
       const k=base+1+row*segments+i,next=base+1+row*segments+(i+1)%segments
       if(!row)indices.push(base,k,next)
       else indices.push(k-segments,k,next,k-segments,next,next-segments)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}

function drawn(size,paint){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d')
 ctx.scale(size/512,size/512)
 paint(ctx)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 return texture
}
function inkFlower(ctx,x,y,r){
 ctx.save();ctx.translate(x,y);ctx.scale(r,r)
 ctx.lineWidth=.035
 for(let j=0;j<8;j++){
   ctx.rotate(pi/4)
   const leaf=new Path2D('M0 0 Q-.48 -.52 0 -1 Q.48 -.52 0 0 M0 0V-.87')
   ctx.stroke(leaf)
 }
 ctx.restore()
}
let straw
export function hat(radius,height){
 straw??=drawn(512,ctx=>{
   ctx.fillStyle='#ffe2a4';ctx.fillRect(0,0,512,512)
   ctx.translate(256,256)
   for(let i=0;i<152;i++){
     ctx.rotate(tau/152)
     ctx.fillStyle=i%3?'#ac713019':'#95532130'
     ctx.fill(new Path2D('M0 0L-3 -255H2Z'))
   }
   for(let i=1;i<=16;i++){
     ctx.strokeStyle=i===16?'#8c5224':'#98542288'
     ctx.lineWidth=i===16?10:1.55
     ctx.beginPath();ctx.arc(0,0,i*15.8,0,tau);ctx.stroke()
   }
   ctx.strokeStyle='#97542cd9'
   for(let i=0;i<6;i++){ctx.rotate(pi/3);inkFlower(ctx,0,168,61)}
 })
 const g=new T.ConeGeometry(radius,height,48,1,false)
 const {position,uv}=g.attributes
 for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/(2*radius),.5+position.getZ(i)/(2*radius))
 return new T.Mesh(g,new T.MeshLambertMaterial({map:straw,emissive:0x442705}))
}
export function lanternPaper(){
 return drawn(256,ctx=>{
   ctx.fillStyle='#ffeca7';ctx.fillRect(0,0,512,512)
   ctx.strokeStyle='#a95d26'
   for(let i=0;i<4;i++){
     ctx.fillStyle='#793c1b';ctx.fillRect(128*i,0,7,512)
     inkFlower(ctx,i*128+66,250,57)
   }
   for(let y of [26,54,451,479])ctx.fillRect(0,y,512,7)
   for(let y of [153,355])for(let i=0;i<8;i++){
     ctx.lineWidth=4
     ctx.stroke(new Path2D('M'+i*64+' '+y+'h36v-28h-20v12h48'))
   }
 })
}

// Tint the Blender vertex colours without changing the source file.
export function patina(g){
 const c=g.attributes.color,v=new T.Color()
 for(let i=0;i<c.count;i++){
   v.fromBufferAttribute(c,i)
   const lum=v.r*.29+v.g*.58+v.b*.13
   if(v.g>v.r*1.35)v.setRGB(.032,.119,.099)
   else if(v.r>.64&&v.b<.07)v.setRGB(.68,.338,.076)
   else if(v.r>v.g*4&&v.g<.055)v.setRGB(.25,.032,.016)
   else v.setRGB(lum*1.26+.034,lum*.95+.018,lum*.61+.008)
   c.setXYZ(i,v.r,v.g,v.b)
 }
 g.userData.palace=true
}

// Object-space grain stays attached to each model during the unfolding.
export function fibreShader(shader,geometry,night,floodlit=false){
 if(floodlit)exteriorLights(shader)
 shader.uniforms.dusk=night
 shader.vertexShader='varying vec3 fibrePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nfibrePos=position;'+(geometry.userData.edging?'fibrePos.z*=length(instanceMatrix[2].xyz);':''))
 shader.fragmentShader='varying vec3 fibrePos; uniform float dusk;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 f=fibrePos.xy+fibrePos.z*vec2(.65,1.31);
   float thread=sin(f.y*315.+3.*sin(f.x*13.+f.y*23.))*(1.-smoothstep(.003,.012,fwidth(f.y)));
   float grain=fract(52.982*fract(dot(floor(f*398.),vec2(.06711,.00584))));
   diffuseColor.rgb*=1.+.14*(grain-.5)*(1.-smoothstep(.003,.019,fwidth(f.x)))+.041*thread;
   ${geometry.userData.edging?`
     float band=abs(fibrePos.x);
     vec2 tile=vec2((band-.438)*11.,fract(fibrePos.z*16.)-.5);
     float diamond=abs(tile.x)+abs(tile.y);
     float pattern=(1.-smoothstep(.045,.09,abs(diamond-.335)))*(1.-smoothstep(.003,.01,fwidth(fibrePos.z)));
     float border=1.-smoothstep(.003,.007,abs(abs(band-.438)-.042));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.74,.36),.62*max(pattern,border));
   `:''}
   ${geometry.userData.palace?`
     float window=step(.01,fibrePos.y)*step(.04,vColor.r)*(1.-smoothstep(.06,.085,vColor.r));
     float trim=step(.41,vColor.r)*step(.23,vColor.g)*(1.-step(.16,vColor.b));
     totalEmissiveRadiance+=vec3(.18,.069,.009)*trim*dusk;
     totalEmissiveRadiance+=vec3(1.13,.45,.089)*window*dusk;
   `:''}
   ${geometry.userData.light==='lamp'?'totalEmissiveRadiance*=diffuseColor.rgb;':''}
 `)
}

// Creased paper petals with a small folded centre.
export function blossom(){
 const {tri,strip,finish}=sheets()
 for(let i=0;i<5;i++){
   const a=i*tau/5
   function point(r,w,h){
     return [Math.sin(a)*r+Math.cos(a)*w,h,Math.cos(a)*r-Math.sin(a)*w]
   }
   for(const side of [-1,1]){
     const edge=point(.32,.186*side,.14),lip=point(.465,.11*side,.202)
     strip(side===1?0xffffff:0xffe6d9,[0,0,0],edge,lip,point(.48,0,.148))
     tri(0xa65223,[0,.02,0],point(.115,.058*side,.07),[0,.175,0])
   }
 }
 return finish()
}

// Work in plot radii so the same soft beams fit a small pavilion and a city gate.
function exteriorLights(shader){
 const varyings='varying vec3 plotPos; varying vec2 plotAxis;\n'
 shader.vertexShader=varyings+'attribute vec4 flood;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   float radius=length(flood.zw);
   plotAxis=flood.zw/max(radius,.001);
   vec3 delta=(instanceMatrix*vec4(transformed,1.)).xyz-vec3(flood.x,0.,flood.y);
   plotPos=vec3(dot(delta.xz,plotAxis),delta.y,dot(delta.xz,vec2(-plotAxis.y,plotAxis.x)))/max(radius,.001);
 `)
 shader.fragmentShader=varyings+`
   float beam(vec3 lamp,vec3 aim,vec3 n){
     vec3 toLamp=lamp-plotPos;
     vec3 dir=normalize(toLamp);
     float cone=smoothstep(.72,.97,dot(dir,normalize(lamp-aim)));
     return cone*max(dot(n,dir),0.)/(.55+dot(toLamp,toLamp));
   }
 `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(dusk>0. && dot(plotAxis,plotAxis)>.5){
     vec3 wn=inverseTransformDirection(normal,viewMatrix);
     vec3 n=vec3(dot(wn.xz,plotAxis),wn.y,dot(wn.xz,vec2(-plotAxis.y,plotAxis.x)));
     // Low paired uplights on each facade, with higher side lights for the roof.
     float wash=0.;
     for(int i=0;i<2;i++){
       float s=float(i)*2.-1.;
       vec3 target=vec3(.46*s,.42,0.);
       wash+=beam(vec3(.78*s,.07,1.35),target,n);
       wash+=beam(vec3(.78*s,.07,-1.35),target,n);
       wash+=1.55*beam(vec3(1.48*s,1.72,0.),vec3(0.,.65,0.),n);
     }
     outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.42)*dusk*(1.55*wash/(1.+.65*wash));
   }
   #include <opaque_fragment>
 `)
}
