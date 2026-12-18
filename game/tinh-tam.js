import {local,world} from './citadel.js'

// Citadel coordinates. Both footbridges meet the tree-lined causeway.
const axis=4.55,cross=-11.01,angle=Math.PI/4
export const gardens=[-12,-10.475]
export const decks=[[-11.65,-11.065],[-10.955,-10.72]]
const halfDeck=.066
export function lakeFloor(x,z){
 const [u,v]=local(x,z)
 if(Math.abs(u-axis)<=halfDeck&&decks.some(([a,b])=>v>=a&&v<=b))return .03
 if(u>=3.89&&u<=5.4&&Math.abs(v-cross)<.056)return .018
 if(Math.abs(u-axis)<.105&&gardens.some(c=>Math.abs(v-c)<.105))return .024
 return 0
}

export function reserveLake(occupied){
 for(const [u,v,r] of [[4.56,-12,.94],[4.56,-11.04,.89],[4.54,-10.39,.8],[3.1,-10.4,.74]]){
   occupied.push([...world(u,v),r])
 }
}

export function paintLake(ctx){
 ctx.save()
 ctx.translate(...world(axis,cross))
 ctx.rotate(-angle)
 ctx.fillStyle='#ddbd82'
 ctx.fillRect(-.65,-.06,1.8,.12)
 for(const [a,b] of decks)ctx.fillRect(-halfDeck,a-cross,2*halfDeck,b-a)
 for(const v of gardens){
   ctx.fillStyle='#a1b66a'
   ctx.fillRect(-.25,v-cross-.22,.5,.44)
   ctx.fillStyle='#f8e3b2'
   ctx.fillRect(-.24,v-cross-.025,.48,.05)
   ctx.fillRect(-.025,v-cross-.22,.05,.44)
   ctx.fillStyle='#ae482d'
   ctx.fillRect(-.096,v-cross-.096,.192,.192)
 }
 ctx.restore()
}

export function buildLake({begin,add,box,roof,disk,crown,plant,flower,features}){
 const at=(g,c,u,v,y,w,h,d,r=angle)=>{
   const [x,z]=world(u,v)
   add(g,c,x,y,z,w,h,d,r)
 }
 const slab=(c,u,v,y,w,h,d,r)=>at(box,c,u,v,y,w,h,d,r)
 const tree=(u,v,k,i)=>plant(...world(u,v),k,i*2.39,i%4)
 const sand=0xf5ddb1,wood=0x875332
 begin(...world(axis,cross),4.6)
 slab(0xacc575,4.61,cross,.006,1.43,.012,.154)
 slab(sand,4.65,cross,.015,1.50,.006,.094)
 for(const side of [-1,1]){
   for(let i=0;i<8;i++){
     const u=3.967+i*.171
     if(Math.abs(u-axis)>.12)tree(u,cross+side*.062,.152+.035*Math.sin(i+side),i+side+2)
   }
 }
 for(const [a,b] of decks){
   const length=b-a,mid=(a+b)/2
   slab(wood,axis,mid,.019,2*halfDeck,.014,length)
   const n=Math.ceil(length/.031)
   for(let j=0;j<n;j++)slab(0xd0a374,axis,a+length*(j+.5)/n,.028,.132,.004,length/n-.001)
   for(const side of [-1,1]){
     const u=axis+side*.064
     slab(0x674832,u,mid,.084,.009,.009,length)
     const posts=Math.ceil(length/.085)
     for(let j=0;j<=posts;j++){
       const v=a+j*length/posts
       at(disk,0xe4b975,u,v,.052,.012,.089,.012)
       if(j<posts)addBrace(u,v,length/posts,j%2?1:-1)
     }
   }
 }
 function addBrace(u,v,len,sign){
   const [x,z]=world(u,v+len/2)
   add(box,0xc79462,x,.056,z,.006,.006,Math.hypot(len,.047),angle,sign*Math.atan2(.047,len))
 }
 for(const v of gardens){
   begin(...world(axis,v),4.5)
   const north=v<cross,depth=north?.34:.24
   at(disk,0x96b064,axis,v,.004,.614,.008,2*depth)
   // Four planting beds, radial paths and a clipped garden walk.
   for(let i=0;i<32;i++){
     const t=i*Math.PI/16
     slab(sand,axis+.19*Math.cos(t),v+.19*Math.sin(t),.01,.026,.004,.041,angle-t)
   }
   for(const s of [-1,1])for(const t of [-1,1]){
     for(let i=1;i<=4;i++)for(let j=1;j<=4;j++){
       if(i*i+j*j>24)continue
       at(crown,(i+j)%2?0x698f37:0x729849,axis+s*(.023+i*.031),v+t*(.023+j*.031),.014,.028,.023,.028)
     }
   }
   slab(sand,axis,v,.012,.57,.005,.041)
   slab(sand,axis,v,.012,.048,.006,2*depth)
   for(let i=0;i<16;i++){
     const a=i*Math.PI/8
     if(i%4===0)continue
     tree(axis+.263*Math.cos(a),v+(depth-.038)*Math.sin(a),.16+.065*Math.sin(7*i),i)
   }
   slab(0xb67853,axis,v,.018,.203,.012,.203)
   for(const s of [-1,1])for(const t of [-1,1]){
     at(disk,0x933e29,axis+s*.075,v+t*.075,.115,.016,.184,.016)
   }
   slab(wood,axis,v,.209,.198,.018,.198)
   at(roof,0xd35836,axis,v,.22,.252,.071,.252)
   slab(0xf5a662,axis,v,.291,.244,.011,.014)
 }
 begin(...world(3.08,-10.4),4.5)
 for(let i=0;i<5;i++)tree(3.08+.053*Math.cos(i*1.25),-10.4+.052*Math.sin(i*1.25),.19+.04*Math.cos(i),i)
 const pools=features.filter(f=>f.id.startsWith('Hồ Tịnh Tâm'))
 for(let i=0;i<187;i++){
   const u=2.6+2.6*((i*.618034)%1)+.066*Math.cos(i*13),v=-12.96+2.98*((i*.414214)%1)+.062*Math.sin(i*17)
   if(Math.abs(u-axis)<.126||Math.abs(v-cross)<.14||!pools.some(f=>f.contains(...world(u,v))))continue
   at(disk,i%2?0x729b4f:0x597c42,u,v,.012,.054,.005,.052)
   at(disk,0x89a965,u+.026,v-.018,.015,.039,.005,.042)
   if(i%3===0)at(flower,i%2?0xffd5d9:0xfff7db,u,v,.016,.046,.048,.046,i)
 }
}
