import * as T from 'three'
import {triangleSampler} from './footing.js'
import {metres} from './city-gate.js'
import plan from './thuy-tien-plan.json' with {type:'json'}

// The +Y bridge in Blender points at the street stop. The other two follow
// its opposite direction and the axis behind the dragon respectively.
export function aquariumPlan(stop){
 const [x,z]=plan.center
 const r=Math.atan2(x-stop[0],z-stop[1]),c=Math.cos(r),s=Math.sin(r)
 const point=(u,v)=>[x+(u*c-v*s)/metres,z-(u*s+v*c)/metres]
 const walks=plan.bridges.map(([u,v,length])=>[plan.center,point(u*length,v*length)])
 walks[0].push(stop)
 const obstacles=[]
 for(let i=0;i<12;i++){
   if(i%3===0)continue
   const a=i*Math.PI/6
   obstacles.push([...point(7.2*Math.cos(a),7.2*Math.sin(a)),1.78/metres,1.51/metres,r+a])
 }
 for(let i=0;i<16;i++){
   const a=(i+.5)*Math.PI/8
   obstacles.push([...point(9.6*Math.cos(a),9.6*Math.sin(a)),.34/metres,.34/metres,r+a])
 }
 return {x,z,r,point,walks,obstacles,radius:plan.radius/metres,model:'hothuytien'}
}

// Vary the weathering across adjoining parts, including the streaks under
// the ribs and the darker damp band at the waterline. No image texture.
function ageStone(shader){
 shader.vertexShader='varying vec3 htLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   htLocal=(modelMatrix*vec4(position,1.)).xyz*${metres.toFixed(5)};`)
 shader.fragmentShader=`
 varying vec3 htLocal;
 float htHash(vec3 p){
   p=fract(p*vec3(.1031,.103,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }
 float htNoise(vec3 p){
   vec3 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   vec2 corners=vec2(0.,1.);
   return mix(
     mix(mix(htHash(i),htHash(i+corners.yxx),f.x),mix(htHash(i+corners.xyx),htHash(i+corners.yyx),f.x),f.y),
     mix(mix(htHash(i+corners.xxy),htHash(i+corners.yxy),f.x),mix(htHash(i+corners.xyy),htHash(i+corners.yyy),f.x),f.y),f.z);
 }
 `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float coarse=htNoise(htLocal*.64);
   float runoff=htNoise(htLocal*vec3(3.2,.53,3.2));
   float grain=htNoise(htLocal*9.);
   float damp=1.-smoothstep(.42,2.1,htLocal.y);
   float stain=.52*coarse+.29*runoff+.19*grain+.15*damp;
   float lichen=smoothstep(.555,.74,stain);
   diffuseColor.rgb*=1.24-.36*runoff-.38*damp+.26*(grain-.5);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.088,.122,.043)*(.46+grain),.8*lichen);
 `)
}

export function buildAquarium(model,stop,groundAt,cutaway){
 const site=aquariumPlan(stop)
 const {x,z,r,walks}=site
 model.position.set(x,.008,z)
 model.rotation.y=r
 // Fit the bridge span to the shoreline without distorting the dragon.
 model.scale.setScalar(1/(metres*plan.metresPerStep[0]))
 const stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 stone.onBeforeCompile=shader=>{cutaway(shader);ageStone(shader)}
 const floor=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 model.traverse(o=>{
   if(!o.isMesh)return
   o.material=o.name==='deck'?floor:stone
   o.castShadow=o.receiveShadow=true
 })
 model.updateMatrixWorld(true)
 const deck=model.getObjectByName('deck')
 // Run the apron up the sampled hillside from the north bridge to the road.
 const path=[],indices=[]
 const [a,b]=walks[0][1]
 for(let i=0;i<=12;i++){
   const t=i/12,u=a+(stop[0]-a)*t,v=b+(stop[1]-b)*t
   for(const side of [-1,1]){
     const w=side*(plan.width/2+.92*t)/metres
     const X=u+w*Math.cos(r),Z=v-w*Math.sin(r)
     path.push(X,Math.max(.0304,groundAt(X,Z)+.018),Z)
   }
   if(i){const k=i*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(path,3))
 g.setIndex(indices);g.computeVertexNormals()
 const apron=new T.Mesh(g,new T.MeshLambertMaterial({color:0xcfa586,side:T.DoubleSide}))
 apron.receiveShadow=true
 const parts=[deck,apron]
 const sample=triangleSampler(parts)
 const walk=(u,v)=>Math.abs(u-x)>3||Math.abs(v-z)>3?0:sample(u,v)
 const upper=['head','dragon','dome','ceiling'].map(name=>model.getObjectByName(name))
 function update(u,v,board){
   const d=Math.hypot(u-x,v-z)
   apron.visible=model.visible=d<9
   for(const part of upper)part.visible=!board||d>10.2/metres
 }
 return {site,parts,walk,model,apron,update}
}

// Scatter two uneven belts on the landward side of the surveyed game bank.
// Keep the road, bridge landings and the line of sight from the stop clear.
export function pineBank({site,ring,blocked,begin,add,disk,pine}){
 let seed=217
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 for(const [i,[x,z]] of ring.entries()){
   const [u,v]=ring[(i+1)%ring.length],l=Math.hypot(u-x,v-z)
   const count=Math.ceil(l/.33)
   for(let j=0;j<count;j++){
     const t=(j+.5)/count
     for(const row of [0,1]){
       const d=.23+row*.36+.2*random()
       const a=x+t*(u-x)+d*(v-z)/l,b=z+t*(v-z)-d*(u-x)/l
       if(b<site.z-1.08||blocked(a,b))continue
       const h=.42+.31*random()+row*.18
       begin(a,b,5.75)
       if(!row){
         const shade=i%2?0x69814c:0x567546
         add(pine,shade,a,.108,b,.36,.225,.37,i)
         add(pine,0x899546,a+.13,.064,b-.04,.25,.128,.26,i)
       }
       add(disk,0x684d39,a,h*.24,b,.056*h,h*.49,.056*h)
       for(let k=0;k<3;k++){
         const width=h*(.51-.087*k)
         add(pine,[0x20493c,0x315e47,0x517456][k],a,h*(.45+.165*k),b,width,h*(.49-.05*k),width,i)
       }
     }
   }
 }
}
