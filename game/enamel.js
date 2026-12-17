export {pavilion} from "./landmarks.js"
import * as T from 'three'

// Gable roof with upturned corners and a fine raised rib on each tile.
export function palaceRoof(){
 const geo=new T.PlaneGeometry(1,1,50,12)
 const pos=geo.attributes.position, colors=[]
 for(let i=0;i<pos.count;i++){
   const column=i%51,row=Math.floor(i/51)
   const edge=column===0||column===50||row===0||row===12
   const x=T.MathUtils.clamp((column-25)/48,-.5,.5)
   const z=T.MathUtils.clamp((6-row)/10,-.5,.5), e=Math.abs(z)*2
   const rise=Math.pow(x*2,6)*e
   const corner=T.MathUtils.smoothstep(Math.abs(x),.41,.5)*T.MathUtils.smoothstep(e,.75,1)
   pos.setXYZ(i,x*(.66+.34*e-.034*corner),edge?-.1+rise*.23:Math.pow(1-e,1.55)+rise*.32,z*(1-.032*corner))
   const light=edge?.61:e===1||e===0?1.5:column%2?.83:1.16
   colors.push(light,light,light)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(Array.from(geo.index.array).reverse())
 geo.computeVertexNormals()
 return geo
}

export function landscape(water,weights){
 const mat=new T.MeshLambertMaterial()
 mat.onBeforeCompile=shader=>{
   shader.uniforms.seasons=weights
   shader.vertexShader='varying vec3 terrain;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nterrain = position;')
   shader.fragmentShader='uniform vec4 seasons; varying vec3 terrain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    vec2 p=terrain.xz;
    float t=.5+.19*sin(p.x*1.8+p.y)+.18*cos(p.y*2.7-p.x)+.12*sin(5.*p.x+3.*p.y);
    float grain=fract(sin(dot(floor(p*320.),vec2(12.9898,78.233)))*43758.5453);
    ${water?`
     diffuseColor.rgb=mix(vec3(.009,.051,.056),vec3(.09,.26,.21),t);
     vec2 q=vec2(p.x*.92-p.y*.39,p.y*.92+p.x*.39);
     float wave=sin(q.y*52.+sin(q.x*12.)*.95);
     vec2 rings=vec2(q.x*1.25,q.y*2.85);
     rings.y+=.16*sin(2.6*rings.x+.9*rings.y);
     float band=100.;
     for(int i=0;i<2;i++){
       vec2 p0=fract(rings+.5*float(i))-.5;
       band=min(band,length(p0));
     }
     float arc=1.-smoothstep(.012,.024,abs(fract(band*9.)-.5)*.11);
     diffuseColor.rgb+=vec3(.065,.06,.03)*arc*smoothstep(.15,.83,t);
     diffuseColor.rgb+=vec3(.57,.39,.15)*smoothstep(.95,1.,wave)*smoothstep(.56,.9,t);
    `:`
     diffuseColor.rgb=mix(vec3(.142,.217,.092),vec3(.51,.481,.21),t);
    `}
    diffuseColor.rgb=mix(diffuseColor.rgb,${water?'vec3(.087,.15,.166)':'vec3(.20,.24,.188)'},.62*seasons.w);
    diffuseColor.rgb*=vec3(1.+.18*seasons.z,1.+.08*seasons.x-.23*seasons.z,1.-.25*seasons.z);
    float stria=sin(p.x*380.+sin(p.y*18.+p.x*28.)*3.)*(1.-smoothstep(.002,.006,fwidth(p.x)));
    diffuseColor.rgb*=.886+.228*grain+.039*stria;
   `)
 }
 mat.customProgramCacheKey=()=>water?'river':'meadow'
 return mat
}

