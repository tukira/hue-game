import{O as u,f as w,m as x,I as h}from"./three.core-Bg49Jr5d.js";function C(t,r="",n=!1){const a=new w({color:t,roughness:.89,vertexColors:n,side:x});return a.customProgramCacheKey=()=>r,a.onBeforeCompile=e=>{e.vertexShader=`varying vec3 wp;
`+e.vertexShader.replace("#include <project_vertex>",`
  vec4 point=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    point=instanceMatrix*point;
  #endif
  wp=(modelMatrix*point).xyz*20.;
  #include <project_vertex>`),e.fragmentShader=`varying vec3 wp;
`+e.fragmentShader.replace("#include <color_fragment>",`
  #include <color_fragment>
  float grain=fract(sin(dot(floor(wp*16.),vec3(19.73,87.33,63.11)))*1367.91);
  float nearWeight=1.-smoothstep(15.,70.,distance(cameraPosition*20.,wp));
  diffuseColor.rgb*=.965+.07*grain*nearWeight;
  ${r==="paving"||r==="masonry"?`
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
   }`:""}
  ${r==="building"?`
   if(distance(vColor.rgb,vec3(.578,.402,.25))<.021){
    vec2 p=fract(wp.xz*1.86);
    diffuseColor.rgb*=.72+.28*smoothstep(.01,.038,min(p.x,p.y));
   }
   if(diffuseColor.r>diffuseColor.g*1.6 && diffuseColor.g>.07 && abs(normalize(cross(dFdx(wp),dFdy(wp))).y)>.3){
    vec3 n=abs(normalize(cross(dFdx(wp),dFdy(wp))));
    float rib=sin((n.x>n.z?wp.z:wp.x)*28.);
    diffuseColor.rgb*=1.+nearWeight*(.14*rib-.19*step(.89,fract(wp.y*6.)));
  }`:""}`),r==="building"&&(e.fragmentShader=e.fragmentShader.replace("#include <emissivemap_fragment>",`
   #include <emissivemap_fragment>
   if(distance(vColor.rgb,vec3(1.,.638,.147))<.035)totalEmissiveRadiance+=vec3(.8,.42,.085);
   if(distance(vColor.rgb,vec3(1.,.723,.305))<.035)totalEmissiveRadiance+=vec3(.52,.39,.2);`))},a}const o=new u;function y(t,r,n,a,e=null,s=!1){const i=new h(r,n,a.length);return a.forEach(([c,f,d,l,p,m,v],g)=>{o.position.set(c,d,f),o.scale.set(p,m,v),o.rotation.set(0,l,0),o.updateMatrix(),s&&(o.matrix.elements[1]=-4.07),e&&o.matrix.multiply(e),i.setMatrixAt(g,o.matrix)}),i.castShadow=!0,i.receiveShadow=!0,t.add(i),i}export{y as i,C as s};
