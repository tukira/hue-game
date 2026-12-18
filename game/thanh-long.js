import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {waterGate,waterGates} from './citadel.js'

// Local X runs across the channel. Both bridges use the same ramp profile.
const decks=waterGates.map(gate=>{
 const angle=gate.rotation*Math.PI/180
 return {gate,c:Math.cos(angle),s:Math.sin(angle)}
})
function profile(x,gate){
 const t=Math.abs(x)/(gate.width/2)
 const rise=gate===waterGate?.394:.324
 return .019+rise*(t<.77?1-t*t/.77:(1-t)**2/.23)
}
export function deckHeight(x,z){
 for(const {gate,c,s} of decks){
   const dx=x-gate.center[0],dz=z-gate.center[1]
   const u=dx*c-dz*s
   if(Math.abs(u)<=gate.width/2&&Math.abs(dx*s+dz*c)<=.28)return profile(u,gate)+.009
 }
 return 0
}

export function thanhLong(gate=waterGate){
 const halfSpan=gate.width/2,archRadius=.247,spring=gate===waterGate?.062:.035
 const crest=x=>profile(x,gate)
 const parts=[]
 const cube=new T.BoxGeometry(),leaf=new T.IcosahedronGeometry(.5,0)
 let seed=68
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function put(shape,color,x,y,z,w=1,h=1,d=1,angle=0){
   const g=shape.index?shape.toNonIndexed():shape.clone()
   g.deleteAttribute('uv')
   g.scale(w,h,d).rotateZ(angle).translate(x,y,z)
   const paint=new T.Color(color)
   const colors=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<colors.length;i+=3)paint.toArray(colors,i)
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   parts.push(g)
 }
 function slab(path,color,z,depth){
   const g=new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:32})
   put(g,color,0,0,z-depth/2)
 }
 // One open waterway, including the curved soffit under the whole deck.
 const body=new T.Shape()
 body.moveTo(-halfSpan,0)
 body.lineTo(-archRadius,0)
 body.lineTo(-archRadius,spring)
 body.absarc(0,spring,archRadius,Math.PI,0,true)
 body.lineTo(archRadius,0)
 body.lineTo(halfSpan,0)
 for(let i=32;i>=0;i--){
   const x=halfSpan*(i/16-1)
   body.lineTo(x,crest(x))
 }
 body.closePath()
 slab(body,0x57463f,0,.36)
 function ribbon(color,z,depth,base,h){
   const path=new T.Shape()
   path.moveTo(-halfSpan,crest(-halfSpan)+base)
   for(let i=1;i<=32;i++){
     const x=halfSpan*(i/16-1)
     path.lineTo(x,crest(x)+base)
   }
   for(let i=32;i>=0;i--){
     const x=halfSpan*(i/16-1)
     path.lineTo(x,crest(x)+base+h)
   }
   path.closePath()
   slab(path,color,z,depth)
 }
 ribbon(0xe9bc85,0,.377,-.005,.014)
 for(let j=1;j<16;j++){
   const x=halfSpan*(j/8-1)
   put(cube,0xc79969,x,crest(x)+.009,0,.004,.003,.276)
 }
 for(const side of [-1,1]){
   const z=side*.18
   // Stagger the fired brick courses, darkening the damp lower ones.
   for(let row=0;row<14;row++){
     const y=.017+row*.029
     for(let i=0;i<30;i++){
       const x=-1.24+(i+(row%2)*.5)*.087
       if(Math.abs(x)>halfSpan-.043||y+.017>crest(Math.abs(x)+.043))continue
       if(Math.hypot(Math.max(0,Math.abs(x)-.044),Math.max(0,y-spring-.015))<archRadius)continue
       const c=new T.Color([0x79564a,0x735147,0x865e4c,0x664a43,0x805241][Math.floor(rand()*5)])
       if(row<3)c.multiplyScalar(.56+.11*row)
       put(cube,c,x,y,z,.084,.026,.008)
     }
   }
   // Individually tapered arch stones and a taller central keystone.
   for(let j=0;j<21;j++){
     const a=j*Math.PI/21+.004,b=(j+1)*Math.PI/21-.004
     const radius=j===10?.327:.306
     const p=new T.Shape()
     p.absarc(0,spring,archRadius,a,b,false)
     p.absarc(0,spring,radius,b,a,true)
     p.closePath()
     slab(p,j===10?0xd4c19b:[0x99958a,0xb0a899,0x948e83][j%3],side*.19,.035)
   }
   ribbon(0xa19780,side*.173,.055,-.035,.013)
   ribbon(0x584b45,side*.161,.048,.009,.069)
   ribbon(0x948779,side*.161,.059,.074,.011)
   ribbon(0x494745,side*.161,.066,.085,.014)
   for(let i=-5;i<=5;i++){
     const x=i*.215*gate.width/waterGate.width
     put(leaf,0xc0ad8e,x,crest(x)+.043,side*.187,.033,.033,.016)
   }
   for(const sign of [-1,1]){
     put(cube,0x99958a,sign*.277,spring/2,side*.19,.06,spring,.035)
     const x=sign*.361,h=crest(x)+.115
     put(cube,0x756d62,x,h/2,side*.199,.071,h,.057)
     for(const y of [.037,.246,h-.11,h-.012])put(cube,0xa69b85,x,y,side*.20,.09,.024,.073)
     // Clumps of moss at the waterline and trailing vines by the parapet.
     for(let i=0;i<52;i++){
       const u=Math.min(halfSpan-.03,i<32?.47+rand()*.43:.54+rand()*.18)
       const y=i<32?.02+rand()**2*.085:crest(u)-rand()**2*.15
       put(leaf,[0x485832,0x68763b,0x809047,0x344c35][i%4],sign*u,y,side*.197,
         .025+rand()*.052,.022+rand()*.045,.038,rand()*3)
     }
   }
 }
 const geometry=mergeGeometries(parts)
 geometry.scale(1,1,gate.depth/.468)
 geometry.userData.waterGate=true
 geometry.computeBoundingBox()
 return geometry
}
