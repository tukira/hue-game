import {metres} from './city-gate.js'

// +X in the GLB points out of the muzzle. Local +Z runs along the row.
export function cannonRow(id,{x,z,r}){
 const count=id==='cuuvithancong-right'?4:id==='cuuvithancong-left'?5:0
 if(!count)return null
 const spacing=2.65/metres
 const yaw=count===4?r+Math.PI:r
 const guns=Array.from({length:count},(_,i)=>{
   const offset=(i-(count-1)/2)*spacing
   return [x+offset*Math.sin(r),z+offset*Math.cos(r)]
 })
 return {guns,yaw,width:6/metres,depth:count*spacing}
}
