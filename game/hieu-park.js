import {visible,layers,zones} from './imperial.js'
import * as T from 'three'
import {areas as defaultAreas,hieuWaters as defaultLakes,within,sitePoint,detailUnit as k} from './hieu-plan.js'
import {insideWater} from './placement.js'

const urls=import.meta.glob('./models/{hieu_lang,thien_tho,xuong_lang,thien_mu,tu_dam,nam_giao,tu_lang,phu_cam,an_dinh,thai_hoa,kien_trung,hoang_thanh}/*.glb',{query:'?url&packed',import:'default',eager:true})
const {hypot,ceil}=Math

// A runtime coverage mask hides the DEM exactly under the two lake polygons.
// No lowering the land at the nearest raster cell (notably Hoằng Trạch Môn).
export function maskLakeBeds(material,cuts,hieuWaters=defaultLakes,key="bed"){
 const points=hieuWaters.flatMap(w=>w.outline)
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
 const x=Math.min(...xs)-.05,z=Math.min(...zs)-.05
 const w=Math.max(...xs)-x+.05,h=Math.max(...zs)-z+.05
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')
 ctx.scale(1024/w,1024/h)
 ctx.translate(-x,-z)
 ctx.fillStyle=ctx.strokeStyle='#fff'
 ctx.lineWidth=.0001
 for(const lake of [...hieuWaters,...cuts]){
   ctx.beginPath()
   for(const p of lake.outline)ctx.lineTo(...p)
   ctx.closePath()
   ctx.fill()
   ctx.stroke()
 }
 const mask=new T.CanvasTexture(canvas)
 mask.flipY=false
 mask.minFilter=T.LinearFilter
 mask.generateMipmaps=false
 const compile=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
   compile(shader)
   shader.uniforms[key+"Mask"]={value:mask}
   shader.uniforms[key+"Rect"]={value:new T.Vector4(x,z,w,h)}
   shader.fragmentShader=`uniform sampler2D ${key}Mask; uniform vec4 ${key}Rect;\n`+shader.fragmentShader.replace(
     'vec2 p=terrain.xz;',`vec2 p=terrain.xz;
     {vec2 lakeUV=(p-${key}Rect.xy)/${key}Rect.zw;
     if(all(greaterThan(lakeUV,vec2(0.))) && all(lessThan(lakeUV,vec2(1.))) && texture2D(${key}Mask,lakeUV).a>.5)discard;}`)
 }
}

// Only landscape surfaces and planting are generated here. Each building lives
// in its own local frame, including any glTF decode transform below that frame.
export function hieuPark(scene,site,ground,hits,readModel,dirty,cutaway){
 const park=new T.Group()
 park.name=site.folder??'hieu_lang'
 scene.add(park)
 const {objects}=site
 const gate=objects.find(a=>a.asset==='dai_hong_mon')??objects[0]
 const tomb=objects.find(a=>a.radius)
 const middle=site.middle??[(gate.x+tomb.x)/2,(gate.z+tomb.z)/2]
 const radius=site.radius??hypot(tomb.x-gate.x,tomb.z-gate.z)/2+7
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=cutaway
 const zone=park.name==='kien_trung'?'royal':park.name==='thai_hoa'?'court':null
 const colors=new Map()
 function shade(id){
   if(!colors.has(id)){
     const m=material.clone()
     m.onBeforeCompile=cutaway
     m.vertexColors=false
     m.color.set(zones[id][1])
     colors.set(id,m)
   }
   return colors.get(id)
 }
 const frames=objects.map(a=>{
   const frame=new T.Group()
   frame.name=a.name
   frame.position.set(a.x,a.y,a.z)
   frame.rotation.y=a.r
   frame.scale.set(a.u,a.vertical??a.u,a.depthUnit)
   // Shear the deck in its longitudinal direction to keep the piers vertical.
   if(a.grade){
     frame.updateMatrix()
     frame.matrixAutoUpdate=false
     frame.matrix.multiply(new T.Matrix4().makeShear(0,0,0,0,0,-a.grade*a.depthUnit/a.u))
   }
   park.add(frame)
   return {frame,a}
 })
 const cache=new Map()
 async function fetchAsset(asset){
   const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
   const gltf=await readModel(new GLTFLoader(),urls['./models/'+park.name+'/'+asset+'.glb'])
   gltf.scene.traverse(mesh=>{
     if(!mesh.isMesh)return
     site.prepareMesh?.(mesh)
     mesh.material=material
     mesh.castShadow=mesh.receiveShadow=true
   })
   return gltf.scene
 }
 function load(item){
   const {asset}=item.a
   if(!cache.has(asset))cache.set(asset,fetchAsset(asset))
   item.loading=true
   cache.get(asset).then(model=>{
     const root=model.clone()
     item.frame.add(root)
     root.traverse(o=>{if(o.isMesh&&(park.name==='kien_trung'&&['nen_dien','tien_vien'].includes(o.name)||park.name==='thai_hoa'&&['nen_dien','san_da_thanh'].includes(o.name)||park.name==='tu_lang'&&['nen_da','thap_cap'].includes(o.name)||o.name==='mat_dan'||o.name==='mat_cau'||o.name==='bay_cap_san_te'))hits.push(o)})
     dirty()
   }).catch(error=>{
     console.warn('Không tải được',asset,error)
     cache.delete(asset)
     setTimeout(()=>{item.loading=false},15000)
   })
 }
 let planted=false
 function update(x,z){
   const distance=hypot(x-middle[0],z-middle[1])
   park.visible=distance<radius
   if(!park.visible)return
   if(!planted){
     landscape(park,site,ground,gate)
     planted=true
   }
   for(const item of frames){
     const d=hypot(x-item.a.x,z-item.a.z)
     if(!item.loading&&d<6.2)load(item)
     const group=item.a.zone??zone
     item.frame.visible=d<(item.a.radius?7:5)&&(!group||(zone?layers[zone]:visible(item.a)))
     if(group&&item.frame.children.length&&item.tinted!==layers.tint){
       item.tinted=layers.tint
       item.frame.traverse(m=>{if(m.isMesh)m.material=layers.tint?shade(group):material})
     }
   }
 }
 return {update}
}

function landscape(parent,site,ground,gate){
 const points=[],colors=[],index=[]
 const color=new T.Color()
 function strip(a,b,width,col,height,side=false){
   const [x,z]=a,[u,v]=b,dx=u-x,dz=v-z,len=hypot(dx,dz)
   if(len<.00001)return
   const rows=ceil(len/(side?.027:.033)),cols=side?1:ceil(width/.035)
   color.set(col)
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const w=side?0:width*(i/cols-.5)/len
     const X=x+dx*j/rows-dz*w,Z=z+dz*j/rows+dx*w
     const y=height(X,Z,i,j/rows)
     if(i&&j){
       const n=points.length/3,m=n-cols-1
       index.push(m-1,m,n,n,n-1,m-1)
     }
     points.push(X,y,Z)
     colors.push(color.r,color.g,color.b)
   }
 }
 // Stepped stone plinth and coping based on Gia Long's Bửu Thành.
 function giaoWall([x,z],[u,v],height,width){
   const dx=u-x,dz=v-z,len=hypot(dx,dz),unit=site.unit
   const rows=ceil(len/.035),half=width/2
   const base=Math.min(.48,height*.25)
   const profile=[
     [half,-1,0x514f49],[half,base,0x766f61],[.39,base,0x928d80],
     [.39,height,0xbcb39b],[half,height,0xd5c8ab],[half,height+.23,0xe2d6bc],
     [.425,height+.23,0x706c64],[.425,height+.45,0x888379]
   ]
   const section=[...profile,...profile.slice().reverse().map(([w,h],i)=>[-w,h,profile[6-i]?.[2]])]
   for(let j=0;j<=rows;j++){
     const t=(j/rows*(len+width*unit)-half*unit)/len
     const X=x+dx*t,Z=z+dz*t,y=ground(X,Z)
     for(let i=0;i<section.length-1;i++){
       color.set(section[i][2])
       const n=points.length/3,m=n-2*(section.length-1)
       for(const [w,h] of [section[i],section[i+1]]){
         points.push(X-dz*w*unit/len,y+h*unit,Z+dx*w*unit/len)
         colors.push(color.r,color.g,color.b)
       }
       if(j)index.push(m,m+1,n,n,m+1,n+1)
     }
   }
 }
 const hieuWaters=site.lakes??defaultLakes,areas=site.areas??defaultAreas
 const wet=hieuWaters.map(w=>w.outline)
 for(const lake of hieuWaters)lake.outline.forEach((p,i)=>{
   strip(p,lake.outline[(i+1)%lake.outline.length],0,0x806c51,
     (x,z,j)=>j?lake.level:(site.cuts.some(c=>insideWater([c.outline],x,z))?lake.level:ground(x,z)+.001),true)
 })
 // Join the cut faces to the existing bank, including the last stone flight.
 for(const {outline:p} of site.cuts){
   for(const [a,b] of [[p[0],p[3]],[p[1],p[2]]]){
     strip(a,b,0,0x897561,(x,z,j)=>j&&!insideWater(wet,x,z)?ground(x,z):ground(x,z)-.20,true)
   }
 }
 const shrubs=[],bankPlants=[]
 // Break up the high DEM banks with low vegetation, keeping bridge mouths open.
 for(const {outline,level} of hieuWaters){
   outline.forEach(([a,b],i)=>{
     const [u,v]=outline[(i+1)%outline.length]
     const count=ceil(hypot(a-u,b-v)/.047)
     for(let j=0;j<count;j++){
       const x=a+(u-a)*j/count,z=b+(v-b)*j/count
       if(site.objects.some(o=>o.deck&&Math.abs((x-o.x)*o.cos-(z-o.z)*o.sin)<.105))continue
       const h=ground(x,z)
       if(h>level+.028)bankPlants.push([x,z,h,.029+.013*Math.sin(x*63+z*28)])
     }
   })
 }
 for(const {kind,points:p,width,heightM,lift=.002,color:tint} of areas){
   if(kind==='court'||kind==='garden'){
     const middle=(a,b)=>a.map((v,i)=>(v+b[i])/2)
     strip(middle(p[0],p[3]),middle(p[1],p[2]),hypot(p[0][0]-p[3][0],p[0][1]-p[3][1]),
       kind==='court'?(tint??0xb87e59):0x70863d,(x,z)=>ground(x,z)+lift)
     if(kind==='garden')for(let i=1;i<p.length;i++){
       const [a,b]=p[i-1],[u,v]=p[i],n=ceil(hypot(a-u,b-v)/.032)
       for(let j=0;j<n;j++)shrubs.push([a+(u-a)*j/n,b+(v-b)*j/n])
     }
   }else for(let i=1;i<p.length;i++){
     if(kind==='wall'&&site.folder==='nam_giao'){
       giaoWall(p[i-1],p[i],heightM,width)
     }else if(kind==='wall'){
       strip(p[i-1],p[i],0,0x948170,(x,z,j)=>ground(x,z)+(j?heightM*(site.unit??k):-.012),true)
       strip(p[i-1],p[i],.023,0x5c5349,(x,z)=>ground(x,z)+heightM*(site.unit??k))
     }else if(kind==='boundary'){
       const [a,b]=p[i-1],[u,v]=p[i],n=ceil(hypot(a-u,b-v)/.03)
       const point=t=>[a+(u-a)*t,b+(v-b)*t]
       for(let j=0;j<n;j++){
         const [x,z]=point((j+.5)/n)
         if(hypot(x-gate.x,z-gate.z)<.35)continue
         strip(point(j/n),point((j+1)/n),0,0x887661,(x,z,h)=>ground(x,z)+(h?.115:-.035),true)
         strip(point(j/n),point((j+1)/n),.018,0x524b47,(x,z)=>ground(x,z)+.115)
       }
     }else strip(p[i-1],p[i],width*(site.unit??k),0xd4b68d,(x,z)=>ground(x,z)+.004)
   }
 }
 for(const ramp of site.ramps){
   strip(ramp.start,ramp.end,ramp.width,0xc0ad93,(x,z,j,t)=>ramp.landing?ramp.h:ramp.h+(ground(x,z)+.005-ramp.h)*t)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(index)
 geometry.computeVertexNormals()
 const paving=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 paving.onBeforeCompile=shader=>{
   shader.uniforms.pavingAxis={value:new T.Vector2(gate.cos,gate.sin)}
   shader.vertexShader='varying vec3 sitePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsitePos=position;')
   shader.fragmentShader='varying vec3 sitePos; uniform vec2 pavingAxis;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     if(diffuseColor.r>.4 && diffuseColor.g<.55){
       vec2 grid=mat2(pavingAxis.x,pavingAxis.y,-pavingAxis.y,pavingAxis.x)*sitePos.xz / ${k};
       grid/=diffuseColor.g<.32?vec2(.55):vec2(.85,.65);
       vec2 edges=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
       float seam=1.-smoothstep(.0,.68,min(edges.x,edges.y));
       float patina=fract(sin(dot(floor(grid),vec2(12.487,35.81)))*3857.);
       diffuseColor.rgb*=(.89+.19*patina)*(1.-.26*seam);
     }else if(diffuseColor.g<.25){
       vec2 course=vec2(dot(sitePos.xz,vec2(.83,.56)),sitePos.y)/vec2(.022,.010);
       course.x+=.5*mod(floor(course.y),2.);
       vec2 lines=abs(fract(course+.5)-.5)/max(fwidth(course),vec2(.001));
       float shade=fract(sin(dot(floor(course),vec2(12.487,35.81)))*3857.);
       diffuseColor.rgb*=(.84+.37*shade)*(.67+.33*smoothstep(0.,.77,min(lines.x,lines.y)));
     }`)
 }
 const mesh=new T.Mesh(geometry,paving)
 mesh.receiveShadow=true
 parent.add(mesh)
 // Repeatable woodland outside the processional path, and clipped parterres.
 let seed=678012
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const trees=site.trees??[]
 if(!site.trees){
   for(let i=0;i<4400;i++){
     const d=rand()*635,n=rand()*430-215
     if(d<397&&Math.abs(n)<(d<212?35:25)||d<8)continue
     const [x,z]=sitePoint(d,n)
     if(!within(x,z)||insideWater(wet,x,z)||site.objects.some(a=>hypot(a.x-x,a.z-z)<.23))continue
     trees.push([x,z,.25+rand()*.34])
   }
   for(const sign of [-1,1]){
     for(const d of [14,29,44,61,73,86,99,112,248,255,269,280,293,376,386]){
       const n=sign*(d>350?10:d>235?23:26)
       const [x,z]=sitePoint(d,n)
       if(!insideWater(wet,x,z))trees.push([x,z,.26+rand()*.16])
     }
   }
 }
 const dummy=new T.Object3D()
 function batch(g,list,transform,shadow=false){
   if(!list.length){g.dispose();return}
   const m=new T.InstancedMesh(g,new T.MeshLambertMaterial(),list.length)
   list.forEach((item,i)=>{
     const col=transform(...item)
     dummy.updateMatrix()
     m.setMatrixAt(i,dummy.matrix)
     m.setColorAt(i,color.set(col))
   })
   m.receiveShadow=true
   m.castShadow=shadow
   parent.add(m)
 }
 if(site.pads){
   batch(new T.CylinderGeometry(1,.91,1,8),site.pads,(x,z,h,r)=>{
     dummy.position.set(x,h,z)
     dummy.scale.set(r,.003,r*.84)
     return rand()<.5?0x56834b:0x849f48
   })
   batch(new T.IcosahedronGeometry(1),site.pads.filter((_,i)=>i%13===0),(x,z,h)=>{
     dummy.position.set(x,h+.013,z)
     dummy.scale.set(.011,.016,.011)
     return rand()<.5?0xf9a39d:0xf9dcce
   })
 }
 if(site.pines){
   batch(new T.CylinderGeometry(.012,.024,1,7),site.pines,(x,z,y,h)=>{
     dummy.position.set(x,y+.34*h,z)
     dummy.scale.set(h,h*.76,h)
     return 0x674737
   },true)
   for(let i=0;i<3;i++)batch(new T.DodecahedronGeometry(1),site.pines,(x,z,y,h)=>{
     const a=h*230+i*2.39
     dummy.position.set(x+h*.117*Math.cos(a),y+(.62+i*.115)*h,z+h*.117*Math.sin(a))
     dummy.rotation.y=a
     dummy.scale.set(.205*h,.15*h,.186*h)
     return [0x345139,0x44633b,0x54753f,0x648345][i+Number(rand()>.58)]
   },true)
 }
 batch(new T.CylinderGeometry(.02,.04,1,5),trees,(x,z,h)=>{
   dummy.position.set(x,ground(x,z)+.26*h,z)
   dummy.scale.set(h,h*.61,h)
   return 0x684a35
 })
 batch(new T.DodecahedronGeometry(1),trees,(x,z,h)=>{
   dummy.position.set(x,ground(x,z)+.68*h,z)
   dummy.scale.set(.36*h,.45*h,.33*h)
   dummy.rotation.y=rand()*6.28
   return [0x385d39,0x49713a,0x608441,0x536e37,0x778c45][Math.floor(rand()*5)]
 })
 batch(new T.IcosahedronGeometry(1),bankPlants,(x,z,h,r)=>{
   dummy.position.set(x,h-.011,z)
   dummy.scale.set(.046,r*1.58,.051)
   return rand()<.52?0x587437:0x68823e
 })
 batch(new T.IcosahedronGeometry(1),shrubs,(x,z)=>{
   dummy.position.set(x,ground(x,z)+.013,z)
   dummy.scale.set(.022,.017,.022)
   return 0x597332
 })
}
