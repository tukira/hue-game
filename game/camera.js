import * as T from 'three'

export function createCamera(renderer,{ngomon,kydai}){
 const front=Math.atan2(ngomon[0]-kydai[0],ngomon[1]-kydai[1])
 const eyesMode=2
 // Keep a slight three-quarter angle while leaving forward close to screen up.
 const offset=-Math.PI/12
 let boardYaw=front+offset,boardGoal=boardYaw
 const viewYaw=()=>mode===0?boardYaw:yaw
 const camera=new T.PerspectiveCamera(27,1,.025,20)
 const center=new T.Vector2()
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let heading=front,yaw=heading,desired=heading,pitch=.285
 let initialized=false,mode=0,zoomScale=1,scale=1,dirty=true
 function resize(){
   camera.aspect=innerWidth/innerHeight
   camera.updateProjectionMatrix()
   renderer.setSize(innerWidth,innerHeight)
   dirty=true
 }
 resize()
 addEventListener('resize',resize)
 function zoom(factor){
   zoomScale=T.MathUtils.clamp(zoomScale*factor,.78,1.22)
 }
 // Manual steering sets the facing directly, including while backing up.
 function steer(turn,dt,guide){
   let angle=yaw+turn*dt*2.15
   if(!turn&&guide!==undefined){
     const delta=Math.atan2(Math.sin(guide-yaw),Math.cos(guide-yaw))
     angle+=delta*(1-Math.exp(-dt*5))
   }
   heading=desired=yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
   dirty=true
   return yaw
 }
 let afloat=false,towerView=0
 function update([x,z],following,dt,manual=false,focus,boat=false,tower){
   if(afloat!==boat){afloat=boat;dirty=true}
   const dx=x-center.x,dz=z-center.y
   if(dx||dz){
     if(initialized&&!manual)heading=Math.atan2(dx,dz)
     center.set(x,z)
     dirty=true
   }
   if(focus){
     heading=desired=Math.atan2(focus[0]-x,focus[1]-z)
     if(!initialized)yaw=heading
     dirty=true
   }
   // Turning on the spot and reversing leave the map steady.
   if(!initialized)boardYaw=boardGoal=heading+offset
   else if(focus||((dx||dz)&&(!manual||dx*Math.sin(yaw)+dz*Math.cos(yaw)>0))){
     boardGoal=heading+offset
   }
   initialized=true
   if(following)desired=heading
   const turn=desired-yaw
   const delta=Math.atan2(Math.sin(turn),Math.cos(turn))
   const ease=reduce.matches?1:1-Math.exp(-dt*11)
   if(Math.abs(delta)>.0001||Math.abs(scale-zoomScale)>.0001){
     yaw+=delta*ease
     scale+=(zoomScale-scale)*ease
     dirty=true
   }
   if(mode===0){
     const diff=boardGoal-boardYaw
     const gap=Math.atan2(Math.sin(diff),Math.cos(diff))
     if(Math.abs(gap)>.001){
       // Ease through bends and take the short way around the ±π boundary.
       boardYaw+=reduce.matches?gap:T.MathUtils.clamp(gap*(1-Math.exp(-dt*4)), -dt*2,dt*2)
       dirty=true
     }
   }
   // Raise and widen the view only when looking at the tall flagpole.
   const tx=tower[0]-x,tz=tower[1]-z
   const direction=viewYaw()
   const aim=tx*Math.sin(direction)+tz*Math.cos(direction)
   const lateral=Math.abs(tx*Math.cos(direction)-tz*Math.sin(direction))
   const smooth=T.MathUtils.smoothstep
   const frame=mode===0?smooth(aim,.18,.65)*(1-smooth(aim,1.68,2.8))*(1-smooth(lateral,.55,1.55)):0
   if(Math.abs(frame-towerView)>.001){
     towerView+=(frame-towerView)*ease
     dirty=true
   }
   if(!dirty)return false
   const sx=Math.sin(direction),sz=Math.cos(direction)
   if(mode===0){
     // Frame roughly ten walker heights, with extra width on portrait screens.
     const span=(2.38+1.58*towerView)*scale*Math.min(1.61,Math.max(1,.86/camera.aspect))
     const range=span/(2*Math.tan(T.MathUtils.degToRad(13.5)))
     const tilt=T.MathUtils.degToRad(34)
     const ahead=span*.212
     const tx=x+sx*ahead,tz=z+sz*ahead
     const h=.236+.87*towerView,back=range*Math.cos(tilt)
     camera.fov=27
     camera.near=.12
     camera.position.set(tx-back*sx,h+range*Math.sin(tilt),tz-back*sz)
     camera.lookAt(tx,h,tz)
   }else{
     const eyes=mode===eyesMode
     const arm=eyes?0:(boat?.67:.46)*scale
     const height=eyes?.187:.265+.068*scale
     const tilt=eyes?pitch-.285:pitch+(boat?.108:0)
     camera.fov=eyes?64*scale:60
     camera.near=eyes?.014:arm*(boat?.52:.69)
     camera.position.set(x-arm*sx,height,z-arm*sz)
     camera.lookAt(x+sx,height-(1+arm)*Math.tan(tilt),z+sz)
   }
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   dirty=false
   return true
 }
 function pan(x,y,u,v){
   if(mode===0)return
   desired+=(u-x)*.006
   pitch=T.MathUtils.clamp(pitch-(v-y)*.003,-.12,.6)
   dirty=true
 }
 function reset(){
   pitch=.285
   desired=heading
   boardGoal=heading+offset
   zoomScale=1
   dirty=true
 }
 const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),-.015)
 function groundPoint(x,y){
   ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
   const hit=ray.ray.intersectPlane(ground,new T.Vector3())
   if(hit&&hit.distanceTo(camera.position)<camera.far)return [hit.x,hit.z]
 }
 function screen([x,z],h=0){
   const p=new T.Vector3(x,h,z).project(camera)
   if(p.z>1||p.z< -1)return [-1e6,-1e6]
   return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]
 }
 function cycle(){
   mode=(mode+1)%(eyesMode+1)
   pitch=.285
   dirty=true
   if(mode===0)boardYaw=boardGoal=yaw+offset
   return ['Sa bàn','Sau vai','Góc nhìn thứ nhất'][mode]
 }
 return {camera,center,screen,groundPoint,pan,steer,update,cycle,zoom,reset,get viewYaw(){return viewYaw()},get yaw(){return yaw},get eyes(){return mode===eyesMode},get diorama(){return mode===0}}
}
