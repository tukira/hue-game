import * as T from 'three'
import {palace,world} from './citadel.js'

// Use the same inner walls for the ground, minimap and flat map.
function palaceLawn(){
 const {half,front,back}=palace
 const path=new Path2D()
 path.moveTo(...world(-half,back))
 path.lineTo(...world(half,back))
 path.lineTo(...world(half,front))
 path.lineTo(...world(-half,front))
 path.closePath()
 return path
}

// Shared water edges are omitted by waterFeatures. The water surface covers
// the inner half of each stroke, leaving a continuous strip on dry land.
export function lawnPaths(features){
 const shore=new Path2D()
 for(const [a,b] of features.find(f=>f.id==='Sông Hương').banks){
   shore.moveTo(...a)
   shore.lineTo(...b)
 }
 return {palace:palaceLawn(),shore}
}

const bankWidth=1.45
export function paintLawns(ctx,{palace,shore},color,edge){
 ctx.save()
 ctx.fillStyle=ctx.strokeStyle=color
 ctx.fill(palace)
 ctx.lineCap='round'
 ctx.lineWidth=2*bankWidth
 ctx.stroke(shore)
 ctx.strokeStyle=edge
 ctx.lineWidth=.32
 ctx.stroke(shore)
 ctx.restore()
}

// A seeded field shared by all views. Broad patches of soil break into
// smaller tufts at the margins, without recalculating noise each frame.
let field
function groundField(){
 if(field)return field
 field=document.createElement('canvas')
 const size=768
 field.width=field.height=size
 const ctx=field.getContext('2d')
 const image=ctx.createImageData(size,size)
 let seed=8147
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const layers=[28,61,137,311].map(n=>({
   n,values:Float32Array.from({length:(n+1)**2},rand)
 }))
 const smooth=t=>t*t*(3-2*t)
 function sample({n,values},x,y){
   const u=x*n/size,v=y*n/size
   const i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j)
   const k=i+j*(n+1)
   return (1-b)*((1-a)*values[k]+a*values[k+1])+b*((1-a)*values[k+n+1]+a*values[k+n+2])
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const k=(y*size+x)*4
   image.data[k+2]=255*(.45*sample(layers[0],x,y)+.28*sample(layers[1],x,y)+
     .18*sample(layers[2],x,y)+.09*sample(layers[3],x,y))
   image.data[k+3]=255
 }
 ctx.putImageData(image,0,0)
 return field
}

export function mapGround(){
 const source=groundField(),canvas=document.createElement('canvas')
 canvas.width=canvas.height=source.width
 const ctx=canvas.getContext('2d')
 ctx.drawImage(source,0,0)
 const image=ctx.getImageData(0,0,canvas.width,canvas.height)
 const pixels=image.data
 for(let i=0;i<pixels.length;i+=4){
   const density=pixels[i+2]/255
   const cover=T.MathUtils.smoothstep(density,.278,.455)
   pixels[i]=234-37*cover-26*density
   pixels[i+1]=211-12*density
   pixels[i+2]=172-25*cover-12*density
 }
 ctx.putImageData(image,0,0)
 return canvas
}

export function grassMask(features){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.translate(1024,1024)
 ctx.scale(2048/96,2048/96)
 const paths=lawnPaths(features)
 // Red controls coverage and green darkens the moist fringe at the waterline.
 ctx.lineCap='round'
 for(let i=10;i>0;i--){
   ctx.lineWidth=2*(bankWidth+i*.068)
   ctx.strokeStyle='rgb('+(255-i*24)+',0,0)'
   ctx.stroke(paths.shore)
 }
 paintLawns(ctx,paths,'#ff0000','#ffba00')
 // Store the independent density field in the unused blue channel.
 ctx.globalCompositeOperation='lighter'
 ctx.drawImage(groundField(),-48,-48,96,96)
 const map=new T.CanvasTexture(canvas)
 map.flipY=false
 return map
}
