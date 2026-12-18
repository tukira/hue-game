import * as T from 'three'
export function surface(color,style='',vertexColors=false){
 const mat=new T.MeshStandardMaterial({color,roughness:.89,vertexColors,side:T.DoubleSide})
 mat.customProgramCacheKey=()=>style
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <project_vertex>',`
  vec4 point=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    point=instanceMatrix*point;
  #endif
  wp=(modelMatrix*point).xyz*20.;
  #include <project_vertex>`)
  s.fragmentShader='varying vec3 wp;\n'+s.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  float grain=fract(sin(dot(floor(wp*16.),vec3(19.73,87.33,63.11)))*1367.91);
  float nearWeight=1.-smoothstep(15.,70.,distance(cameraPosition*20.,wp));
  diffuseColor.rgb*=.965+.07*grain*nearWeight;
  ${style==='paving'||style==='masonry'?`
   vec3 norm=abs(normalize(cross(dFdx(wp),dFdy(wp))));
   bool vertical=norm.y<.6;
   vec2 q=vertical?vec2(norm.x>norm.z?wp.z:wp.x,wp.y)*vec2(2.4,5.3):wp.xz*vec2(1.7,2.8);
   q.x+=.5*mod(floor(q.y),2.);
   vec2 cell=floor(q);
   float value=fract(sin(dot(cell,vec2(12.125,7.143)))*4981.);
   vec2 edge=abs(fract(q)-.5);
   float joint=smoothstep(.435,.49,max(edge.x,edge.y))*(1.-smoothstep(.15,.55,length(fwidth(q))));
   diffuseColor.rgb*=1.+nearWeight*((value-.5)*.24-.31*joint);
   if(vertical){
     diffuseColor.rgb*=vec3(.91,.8,.71);
     diffuseColor.rgb+=vec3(.068,.063,.056)*joint;
     float moss=sin(wp.x+sin(wp.z*1.6))+cos(wp.z*.65+wp.y*2.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.112,.046),.39*smoothstep(.74,1.9,moss));
   }`:''}
  ${style==='building'?`
   if(distance(vColor.rgb,vec3(.578,.402,.25))<.021){
    vec2 p=fract(wp.xz*1.86);
    diffuseColor.rgb*=.72+.28*smoothstep(.01,.038,min(p.x,p.y));
   }
   if(diffuseColor.r>diffuseColor.g*1.6 && diffuseColor.g>.07 && abs(normalize(cross(dFdx(wp),dFdy(wp))).y)>.3){
    vec3 n=abs(normalize(cross(dFdx(wp),dFdy(wp))));
    float rib=sin((n.x>n.z?wp.z:wp.x)*28.);
    diffuseColor.rgb*=1.+nearWeight*(.14*rib-.19*step(.89,fract(wp.y*6.)));
  }`:''}`)
  if(style==='building')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   if(distance(vColor.rgb,vec3(1.,.638,.147))<.035)totalEmissiveRadiance+=vec3(.8,.42,.085);
   if(distance(vColor.rgb,vec3(1.,.723,.305))<.035)totalEmissiveRadiance+=vec3(.52,.39,.2);`)
 }
 return mat
}
const helper=new T.Object3D()
export function instances(parent,geometry,mat,rows,fix=null,slanted=false){
 const obj=new T.InstancedMesh(geometry,mat,rows.length)
 rows.forEach(([x,z,y,a,w,h,d],i)=>{
  helper.position.set(x,y,z);helper.scale.set(w,h,d);helper.rotation.set(0,a,0);helper.updateMatrix()
  if(slanted)helper.matrix.elements[1]=-4.07
  if(fix)helper.matrix.multiply(fix)
  obj.setMatrixAt(i,helper.matrix)
 })
 obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);return obj
}
