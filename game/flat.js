import {createMinimap} from './minimap.js'
import {createTerrain} from './terrain.js'
import {waterFeatures} from './water.js'
import {inMoat} from './moat.js'
import {waters,nodes,spawn} from './map.js'

// Replace the element because a WebGL canvas cannot switch context types.
export function createFlatScene(original,button){
 const canvas=original.cloneNode(false)
 canvas.setAttribute('aria-label','Bản đồ Huế 2D')
 original.replaceWith(canvas)
 const rivers=waterFeatures(waters)
 const wet=(x,z)=>inMoat(x,z)||rivers.some(r=>r.contains(x,z))
 const houses=[]
 const {paintWorld}=createMinimap(button,houses)
 let center=nodes[spawn],scale=70,yaw=Math.PI,previous=''
 const screen=([x,z])=>[innerWidth/2+(x-center[0])*scale,innerHeight/2+(z-center[1])*scale]
 function paint(pos,queue,visited){
   const state=[innerWidth,innerHeight,scale,...pos,yaw,...queue,visited.size].join()
   if(previous===state)return
   previous=state
   if(canvas.width!==innerWidth*2||canvas.height!==innerHeight*2){
     canvas.width=innerWidth*2
     canvas.height=innerHeight*2
     canvas.style.width='100vw'
     canvas.style.height='100vh'
   }
   paintWorld(canvas,pos,yaw,queue,visited,scale)
 }
 return {
   terrain:createTerrain(new Map(),houses,wet),houses,anchors:{},gates:{},heights:{},
   screen,paint,diorama:true,get yaw(){return yaw},
   groundPoint:(x,y)=>[center[0]+(x-innerWidth/2)/scale,center[1]+(y-innerHeight/2)/scale],
   zoom(factor){scale=Math.max(15,Math.min(180,scale/factor))},
   reset(){},route(){},
   steer(turn,dt,guide){yaw=guide??(yaw+turn*dt*2.15);return yaw},
   draw(pos,walking,following){
     if(walking&&following)yaw=Math.atan2(pos[0]-center[0],pos[1]-center[1])
     center=pos
   }
 }
}
