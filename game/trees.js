import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {sheets,blossom} from './craft.js'

// Width, crown height, leaf width, spring/summer bloom, petals and autumn tint.
const species=[
 [ .36,1.05,.033,0,0xffcb22,0xe89c34 ], // Mai vàng
 [ .39,1.12,.029,0,0xff91b7,0xcd6334 ], // Đào
 [ .49,1.00,.024,1,0xff4423,0xe7a637 ], // Phượng
 [ .38,1.18,.042,1,0xc283ff,0xd66b42 ]  // Bằng lăng
]

function grow(index){
 const [spread,height,width,season,petals,fall]=species[index]
 const wood=sheets(),foliage=sheets(),tips=[]
 let seed=807+index*151
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const step=(p,a,r,h)=>[p[0]+r*Math.sin(a),p[1]+h,p[2]+r*Math.cos(a)]
 function limb(p,q,r,t,facets=5){
   const axis=new T.Vector3().subVectors(new T.Vector3(...q),new T.Vector3(...p)).normalize()
   const u=new T.Vector3(-axis.y,axis.x,0).normalize()
   const v=new T.Vector3().crossVectors(axis,u)
   function ring(center,k,radius){
     const a=k*2*Math.PI/facets
     return new T.Vector3(...center).addScaledVector(u,radius*Math.cos(a)).addScaledVector(v,radius*Math.sin(a)).toArray()
   }
   for(let j=0;j<facets;j++){
     wood.strip([0x654738,0x76513b,0x493733,0x574037][j%4],
       ring(p,j,r),ring(p,j+1,r),ring(q,j+1,t),ring(q,j,t))
   }
 }
 const base=[0,0,0],bend=[-.027,.24,.036],fork=[.012,.46,.106]
 limb(base,bend,.064,.043,8)
 limb(bend,fork,.046,.039,8)
 for(let i=0;i<5;i++)limb([0,.105,.014],step(base,i*2.4,.11,.008),.033,.006)
 for(let i=0;i<8;i++){
   const a=i*2.4+index,level=i/7
   const reach=spread*(1-.79*level**2)
   const elbow=step(fork,a+.34,reach*.48,.105+.22*level)
   const end=step([0,height-.32+.23*level,.17],a,.82*reach,.05*random())
   limb(fork,elbow,.027,.017)
   limb(elbow,end,.018,.01)
   for(let j=-1;j<=1;j++){
     const tip=step(end,a+j*1.14,.085+random()*.065,.035+.105*random())
     limb(end,tip,.01,.003,4)
     tips.push(tip)
   }
 }
 // Interleave leaves across the crown so thinning never removes a whole side.
 for(let layer=0;layer<20;layer++)for(const p of tips){
   const a=random()*Math.PI*2
   const root=step(p,a,random()*.091,random()*.094-.044)
   const mid=step(root,a,.068,.025+random()*.036)
   const point=step(root,a,.105+.063*random(),random()*.18-.077)
   const w=width*(.72+random()*.65)
   const shade=[0xc9d19a,0x9ca670,0xe3e6bc,0xffffff,0x909674][Math.floor(random()*5)]
   for(const side of [-1,1])foliage.strip(shade,root,step(mid,a+side*1.571,w,-.026),point,mid)
 }
 // One flower batch per species, with a single instance per tree.
 const leaves=foliage.finish(),flower=blossom()
 const flowers=mergeGeometries(tips.map(([x,y,z],i)=>{
   const r=.082+.014*(i%4)
   return flower.clone().scale(r,r,r).rotateX(.28+.23*(i%5)).rotateY(i*2.4).translate(x,y+.084,z)
 }))
 flowers.userData.bloom=true
 return {trunk:wood.finish(),leaves,flowers,season,petals,fall:new T.Color(fall),flowersPerTree:tips.length}
}

export function createTrees(add){
 const trees=species.map((_,i)=>grow(i))
 function plant(x,z,size,yaw,kind){
   const {trunk,leaves,flowers,petals}=trees[kind]
   const tint=[0xa1c576,0x92be68,0x76ad67,0x83b872][kind]
   add(trunk,0xffffff,x,0,z,size,size,size,yaw)
   add(leaves,tint,x,0,z,size,size,size,yaw)
   add(flowers,petals,x,0,z,size,size,size,yaw)
 }
 function update(meshes,{x:spring,y:summer,z:autumn,w:winter}){
   for(const {leaves,flowers,season,fall,flowersPerTree} of trees){
     const mesh=meshes.get(leaves)
     if(!mesh)continue
     const density=.82*spring+summer+.63*autumn+.09*winter
     leaves.setDrawRange(0,12*Math.round(leaves.attributes.position.count*density/12))
     mesh.material.color.setRGB(1+.26*spring-.36*summer,1+.12*spring-.14*summer,1)
       .lerp(fall,autumn).multiplyScalar(1+2*autumn-.42*winter)
     const count=Math.round(flowersPerTree*(season?summer:spring))
     flowers.setDrawRange(0,count*flowers.attributes.position.count/flowersPerTree)
     meshes.get(flowers).visible=count>0
   }
 }
 return {plant,update}
}
