import * as T from 'three'
import {courts,point,unit,angle,paths} from './ung-plan.js'

const urls=import.meta.glob('./models/ung_lang/*.glb',{query:'?url&packed',import:'default',eager:true})
// Court polygons form the solid terrace fill. The stair flights, carved
// parapets and every building use the independent Blender assets.
function terraces(parent,datum,hits,ground){
 for(const {width,points:[[x,z],[a,b]]} of paths){
   const geo=new T.PlaneGeometry(width*unit,Math.hypot(x-a,z-b),8,12)
   geo.rotateX(-Math.PI/2);geo.rotateY(Math.atan2(a-x,b-z))
   geo.translate((x+a)/2,0,(z+b)/2)
   const pos=geo.attributes.position
   for(let i=0;i<pos.count;i++)pos.setY(i,ground(pos.getX(i),pos.getZ(i))+.004)
   geo.computeVertexNormals()
   const path=new T.Mesh(geo,new T.MeshLambertMaterial({color:0xbba68c}))
   path.receiveShadow=true
   parent.add(path)
 }

 const material=new T.MeshLambertMaterial()
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 p;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\np=(modelMatrix * instanceMatrix * vec4(position,1.)).xyz;')
   shader.fragmentShader='varying vec3 p;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 n=abs(cross(dFdx(p),dFdy(p)));
     bool top=n.y>max(n.x,n.z);
     vec2 grid=top?p.xz/vec2(.041,.032):vec2(n.x>n.z?p.z:p.x,p.y)/vec2(.042,.023);
     if(!top)grid.x+=mod(floor(grid.y),2.)*.5;
     vec2 borders=abs(fract(grid)-.5)/max(fwidth(grid),vec2(.001));
     float seam=1.-smoothstep(.0,.68,min(borders.x,borders.y));
     float grain=fract(sin(dot(floor(grid+.5),vec2(27.5,53.7)))*1043.);
     diffuseColor.rgb=(top?vec3(.62,.50,.36):vec3(.25,.213,.194))*(.84+.24*grain)*(1.-.36*seam);
   `)
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,courts.length)
 const tmp=new T.Object3D()
 courts.forEach(({a,b,l,r,offsetM},i)=>{
   const [x,z]=point((a+b)/2,(l+r)/2)
   const h=(offsetM+4)*unit
   tmp.rotation.y=angle
   tmp.position.set(x,datum+offsetM*unit-h/2,z)
   tmp.scale.set((r-l)*unit,h,(b-a)*unit)
   tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix)
 })
 mesh.receiveShadow=true
 parent.add(mesh);hits.push(mesh)
}

export function ungPark(scene,site,hits,readModel,dirty,cutaway,ground){
 const park=new T.Group()
 park.name='ung_lang'
 scene.add(park)
 const [cx,cz]=point(62)
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
   cutaway(shader)
   // Muted stone patina and fine enamel grain, anchored in world space.
   shader.vertexShader='varying vec3 surfacePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nsurfacePos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
   shader.fragmentShader='varying vec3 surfacePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 stonePos=(surfacePos-vec3(10.,0.,30.))*180.;
     float grain=fract(sin(dot(floor(stonePos*3.),vec3(2.718,13.2,32.6)))*741.9);
     float stain=sin(stonePos.y*.31+cos(stonePos.z*.25))*sin(stonePos.x*.36+stonePos.z*.52);
     diffuseColor.rgb*=.97+.16*stain+.18*(grain-.5);
   `)
 }
 const batches=new Map()
 for(const a of site.objects){
   if(!batches.has(a.asset))batches.set(a.asset,[])
   const frames=batches.get(a.asset)
   // Repeat the same four-metre bay to follow varying lengths of wall.
   const count=a.asset==='lan_can'?Math.max(1,Math.round(a.scale[0])):1
   const [w,h,d]=a.scale
   for(let j=0;j<count;j++){
     const delta=((j+.5)/count-.5)*w*4*unit
     const pose=new T.Object3D()
     pose.position.set(a.x+a.cos*delta,a.y,a.z-a.sin*delta)
     pose.rotation.y=a.r
     pose.scale.set(unit*w/count,unit*h,unit*d)
     pose.updateMatrix()
     frames.push(pose.matrix)
   }
 }
 async function load(asset,poses){
   try{
     const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
     const gltf=await readModel(new GLTFLoader(),urls['./models/ung_lang/'+asset+'.glb'])
     gltf.scene.updateMatrixWorld(true)
     gltf.scene.traverse(part=>{
       if(!part.isMesh)return
       const group=new T.InstancedMesh(part.geometry,material,poses.length)
       group.name=asset+'_'+part.name
       poses.forEach((m,i)=>group.setMatrixAt(i,new T.Matrix4().multiplyMatrices(m,part.matrixWorld)))
       group.castShadow=group.receiveShadow=true
       park.add(group)
       if(part.name==='mat_bac')hits.push(group)
     })
     dirty()
   }catch(error){
     console.warn('Không tải được',asset,error)
     setTimeout(()=>{poses.loading=false;dirty()},15000)
   }
 }
 let ready=false
 return function update(x,z){
   park.visible=Math.hypot(x-cx,z-cz)<10
   if(!park.visible)return
   if(!ready){terraces(park,site.datum,hits,ground);ready=true}
   for(const [asset,poses] of batches){
     if(poses.loading||!poses.some(m=>Math.hypot(m.elements[12]-x,m.elements[14]-z)<6.8))continue
     poses.loading=true
     load(asset,poses)
   }
 }
}
