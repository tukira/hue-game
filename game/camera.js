import * as T from 'three'

export function createCamera(renderer,{damStop,damHeading,dapda,tdCourt,muCourt,thaiCourt,kienCourt,cathedralShot,ngomon,kydai,cautruongtien,bridgeHeading,caunguyenhoang,craneHeading,craneProximity,hothuytien,aquariumStop,lakeStop,waterGateStop,westGateStop}){
 const front=Math.atan2(ngomon[0]-kydai[0],ngomon[1]-kydai[1])
 const eyesMode=2
 // Keep a slight three-quarter angle while leaving forward close to screen up.
 const offset=-Math.PI/12
 let boardYaw=front+offset,boardGoal=boardYaw,boardSpeed=0
 let autoTurn=true,steeringTime=0,framing=false,walkingTurn=false
 const manualLimit=T.MathUtils.degToRad(44),autoLimit=T.MathUtils.degToRad(24)
 const walkRate=T.MathUtils.degToRad(80),vehicleRate=T.MathUtils.degToRad(120)
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
 // Keep the response stable across frame rates, including a missed frame.
 function rotateBoard(dt){
   const controlled=steeringTime>0
   const limit=controlled?manualLimit:autoLimit
   const response=controlled?16:7
   const before=boardYaw
   for(let left=dt;left>0;left-=1/120){
     const step=Math.min(left,1/120)
     const gap=wrap(boardGoal-boardYaw)
     if(Math.abs(gap)<.0006){
       boardYaw+=gap
       boardSpeed=0
       break
     }
     const target=T.MathUtils.clamp(gap*response*.5,-limit,limit)
     boardSpeed+=(target-boardSpeed)*(1-Math.exp(-response*2*step))
     const travel=boardSpeed*step
     boardYaw+=Math.abs(travel)>Math.abs(gap)&&travel*gap>0?gap:travel
   }
   steeringTime=Math.max(0,steeringTime-dt)
   return boardYaw!==before
 }
 // Keep movement heading independent of the side view across the river.
 let craneView=0,craneSide=0,craneNear=false,craneDismissed=false
 const viewYaw=()=>mode===0?boardYaw+craneView*wrap(craneSide-boardYaw):yaw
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
 function steer(turn,dt,guide,swipe=0,driving=false){
   if(mode===0&&craneNear&&(turn||swipe))craneDismissed=true
   if(framing){
     // Take control from the current view, even halfway through an arrival.
     if(mode===0&&Math.abs(wrap(boardGoal-boardYaw))>.001){
       yaw=boardYaw
       boardGoal=boardYaw
       boardSpeed=0
     }
     framing=false
   }
   walkingTurn=!driving
   const keyRate=driving?vehicleRate:walkRate
   const rotation=turn*dt*(mode===0?keyRate:2.15)+swipe
   if(mode===0&&driving&&rotation){
     boardGoal+=rotation
     steeringTime=swipe?Math.abs(wrap(boardGoal-boardYaw))/manualLimit+.2:.42
   }
   let angle=yaw+rotation
   if(Math.abs(turn)<.01&&guide!==undefined){
     const delta=Math.atan2(Math.sin(guide-yaw),Math.cos(guide-yaw))
     angle+=delta*(1-Math.exp(-dt*5))
   }
   if(mode===0&&!driving){
     // Apply the same angular displacement to both, preserving the current framing.
     boardYaw+=autoTurn?angle-yaw:rotation
     boardGoal=boardYaw
     boardSpeed=steeringTime=0
   }
   heading=desired=yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
   dirty=true
   return yaw
 }
 let fov=64,bob=0,bounce=0
 function configure(prefs){
   if(autoTurn&&prefs.autoTurn===false){
     boardGoal=boardYaw
     boardSpeed=0
   }
   autoTurn=prefs.autoTurn!==false
   fov=prefs.fov
   bob=prefs.bob/100
   dirty=true
 }
 let afloat=false,towerView=0,bridgeView=0,lakeView=0
 let activeCourt=thaiCourt
 let damView=0,courtView=0,facadeView=0,lastRise=0,aquariumView=0
 function update(pos,following,dt,manual=false,focus,boat=false,tower,stride=0,rise=0,inTheatre=false,terrainY=0,eyeHeight){
   const [x,z]=pos
   if(Math.abs(rise-lastRise)>.0005){dirty=true;lastRise=rise}
   const lift=mode===0?0:Math.abs(Math.sin(stride))*.009*bob
   if(Math.abs(lift-bounce)>.00001){
     bounce+=(lift-bounce)*(1-Math.exp(-dt*30))
     dirty=true
   }
   if(manual||!following)framing=false
   if(afloat!==boat){afloat=boat;dirty=true}
   const dx=x-center.x,dz=z-center.y
   if(dx||dz){
     framing=false
     if(initialized&&!manual)heading=Math.atan2(dx,dz)
     center.set(x,z)
     dirty=true
   }
   if(focus){
     framing=autoTurn
     steeringTime=0
     heading=desired=Math.atan2(focus[0]-x,focus[1]-z)
     if(!initialized)yaw=heading
     dirty=true
   }
   // Ease road corrections separately and keep the facing when backing up.
   if(!initialized)boardYaw=boardGoal=heading+(focus?0:offset)
   else if(autoTurn&&(focus||((!manual||!walkingTurn)&&(dx||dz)))){
     // Ignore small road corrections and alternating headings at junctions.
     const correction=wrap(heading+offset-boardGoal)
     if(focus)boardGoal=heading
     else if(Math.abs(correction)>.13)boardGoal=heading+offset
   }
   // Show the six spans together at the guided stop, leaving manual steering alone.
   const atBridge=autoTurn&&bridgeHeading!==undefined&&following&&!manual&&mode===0&&
     Math.hypot(x-cautruongtien[0],z-cautruongtien[1])<.001
   // Guided trips end anywhere within the interaction zone, including either bank.
   // Hold the shot past its edge so small position corrections cannot retrigger it.
   if(craneProximity){
     craneNear=craneProximity(pos)<=(craneNear?1.25:1)
     if(!craneNear)craneDismissed=false
     const active=craneNear&&!craneDismissed&&autoTurn&&mode===0&&!boat
     if(active){
       const side=craneHeading+Math.min(1.07,camera.aspect*.92)
       const previous=craneView?craneSide:boardYaw
       craneSide=side+(Math.cos(previous-side)<0?Math.PI:0)
       if(craneView!==1){craneView=1;dirty=true}
     }else if(craneView){
       craneView*=Math.exp(-dt*6)
       if(craneView<.001||mode!==0||reduce.matches||!autoTurn)craneView=0
       dirty=true
     }
   }
   // Keep the spires below the title plaque at the street and forecourt stops.
   const church=cathedralShot
   const nearStop=p=>Math.hypot(x-p[0],z-p[1])<.055
   const frameDam=damStop&&autoTurn&&mode===0&&following&&!manual&&Math.hypot(x-damStop[0],z-damStop[1])<.7
   if(frameDam){
     boardGoal=damHeading
     if(!initialized||reduce.matches){boardYaw=boardGoal;boardSpeed=0}
   }
   const damGoal=frameDam?1:0
   if(damGoal!==damView){
     damView+=(damGoal-damView)*(!initialized||reduce.matches?1:1-Math.exp(-dt*4))
     if(Math.abs(damGoal-damView)<.001)damView=damGoal
     dirty=true
   }
   const nearby=[kienCourt,thaiCourt,muCourt,tdCourt].find(p=>p&&(nearStop(p.entry)||nearStop(p.court)))
   const frameCourt=nearby&&mode===0&&following&&autoTurn&&!manual
   if(frameCourt)activeCourt=nearby
   const courtGoal=frameCourt?1:0
   if(Math.abs(courtGoal-courtView)>.001){
     courtView+=(courtGoal-courtView)*(!initialized||reduce.matches?1:1-Math.exp(-dt*4))
     if(Math.abs(courtGoal-courtView)<.001)courtView=courtGoal
     dirty=true
   }
   const frameChurch=church&&mode===0&&following&&autoTurn&&!manual&&
     (nearStop(church.entry)||nearStop(church.court))
   if(frameChurch){
     const [a,b]=church.court,[u,v]=church.target
     boardGoal=Math.atan2(u-a,v-b)+(nearStop(church.entry)?.73:0)
     if(!initialized||reduce.matches){boardYaw=boardGoal;boardSpeed=0}
   }
   const goal=frameChurch?1:0
   if(Math.abs(goal-facadeView)>.001){
     facadeView+=(goal-facadeView)*(!initialized||reduce.matches?1:1-Math.exp(-dt*4))
     if(Math.abs(goal-facadeView)<.001)facadeView=goal
     dirty=true
   }
   const atAquarium=aquariumStop&&autoTurn&&mode===0&&following&&!manual&&
     Math.hypot(x-aquariumStop[0],z-aquariumStop[1])<.76
   if(atAquarium){
     boardGoal=Math.atan2(hothuytien[0]-aquariumStop[0],hothuytien[1]-aquariumStop[1])-Math.min(.46,camera.aspect*.72)
     if(!initialized)boardYaw=boardGoal
   }
   const target=atAquarium?1:0
   if(Math.abs(target-aquariumView)>.001){
     aquariumView+=(!initialized||reduce.matches?1:1-Math.exp(-dt*4))*(target-aquariumView)
     if(Math.abs(target-aquariumView)<.001)aquariumView=target
     dirty=true
   }
   const atLake=autoTurn&&lakeStop&&following&&!manual&&mode===0&&
     Math.hypot(x-lakeStop[0],z-lakeStop[1])<.001
   if(waterGateStop&&autoTurn&&following&&!manual&&mode===0&&
      Math.hypot(x-waterGateStop[0],z-waterGateStop[1])<.001){
     boardGoal=front-Math.PI/2+.28
     if(!initialized)boardYaw=boardGoal
   }
   if(westGateStop&&autoTurn&&following&&!manual&&mode===0&&
      Math.hypot(x-westGateStop[0],z-westGateStop[1])<.001){
     boardGoal=front+Math.PI/2+.31
     if(!initialized)boardYaw=boardGoal
   }
   if(atLake){
     boardGoal=-Math.PI/4
     if(!initialized)boardYaw=boardGoal
   }
   if(atBridge){
     const side=bridgeHeading+1.23
     boardGoal=side+(Math.cos(boardYaw-side)<0?Math.PI:0)
     if(!initialized)boardYaw=boardGoal
   }
   initialized=true
   if(following)desired=heading
   const turn=desired-yaw
   const delta=Math.atan2(Math.sin(turn),Math.cos(turn))
   const ease=reduce.matches?1:1-Math.exp(-dt*11)
   if(Math.abs(delta)>.0001||Math.abs(scale-zoomScale)>.0001){
     const cap=autoLimit*dt
     yaw+=framing&&mode!==0?T.MathUtils.clamp(delta*ease,-cap,cap):delta*ease
     scale+=(zoomScale-scale)*ease
     dirty=true
   }
   if(mode===0&&rotateBoard(dt))dirty=true
   // Raise and widen the view only when looking at the tall flagpole.
   const tx=tower[0]-x,tz=tower[1]-z
   const direction=viewYaw()
   const aim=tx*Math.sin(direction)+tz*Math.cos(direction)
   const lateral=Math.abs(tx*Math.cos(direction)-tz*Math.sin(direction))
   const smooth=T.MathUtils.smoothstep
   const frame=mode===0&&autoTurn?smooth(aim,.18,.65)*(1-smooth(aim,1.68,2.8))*(1-smooth(lateral,.55,1.55)):0
   if(Math.abs(frame-towerView)>.001){
     towerView+=(frame-towerView)*(1-Math.exp(-dt*2.6))
     dirty=true
   }
   const garden=atLake?1:0
   if(Math.abs(garden-lakeView)>.001){
     lakeView+=(garden-lakeView)*(1-Math.exp(-dt*2.6))
     dirty=true
   }
   const panorama=atBridge?1:0
   if(Math.abs(panorama-bridgeView)>.001){
     bridgeView+=(panorama-bridgeView)*(1-Math.exp(-dt*2.3))
     dirty=true
   }
   if(!dirty)return false
   const sx=Math.sin(direction),sz=Math.cos(direction)
   camera.far=20+4*craneView
   if(mode===0){
     // Frame roughly ten walker heights, with extra width on portrait screens.
     const normalSpan=(2.38+1.58*towerView)*scale*Math.min(1.61,Math.max(1,.86/camera.aspect))
     const panoramaView=Math.max(bridgeView,craneView)
     const panoramaSpan=craneView?Math.min(7.45,Math.max(3.1,7/camera.aspect)):Math.min(6.6,Math.max(3.1,6.45/camera.aspect))
     const landscapeSpan=T.MathUtils.lerp(normalSpan,panoramaSpan*scale,panoramaView)
     const baseSpan=T.MathUtils.lerp(landscapeSpan,Math.min(6.6,Math.max(3.42,4.7/camera.aspect))*scale,lakeView)
     const sceneSpan=T.MathUtils.lerp(baseSpan,Math.min(6.6,Math.max(3.54,2.72/camera.aspect))*scale,aquariumView)
     const churchSpan=T.MathUtils.lerp(sceneSpan,Math.max(2.56,1.9/camera.aspect)*scale,facadeView)
     const span=T.MathUtils.lerp(T.MathUtils.lerp(churchSpan,Math.max(3,2.5/camera.aspect)*scale,courtView),Math.max(2.42,5.95/camera.aspect)*scale,damView)
     const range=span/(2*Math.tan(T.MathUtils.degToRad(13.5)))
     const tilt=T.MathUtils.degToRad(34-13*panoramaView+20*lakeView-10*aquariumView-17*facadeView-5*courtView-12*damView)
     const ahead=T.MathUtils.lerp(span*.212*(1-panoramaView)*Math.max(.5,1-2.2*(rise-terrainY)),.46,lakeView)
     // Keep the walker in frame at the abutments while showing both arches.
     let tx=x+sx*ahead+(craneView?(caunguyenhoang[0]-x)*.86*craneView:0)
     let tz=z+sz*ahead+(craneView?(caunguyenhoang[1]-z)*.86*craneView:0)
     const back=range*Math.cos(tilt)
     let h=T.MathUtils.lerp(.236+.87*towerView+terrainY+(rise-terrainY)*.65,.36,craneView)
     if(damView){
       tx=T.MathUtils.lerp(tx,dapda[0],damView)
       tz=T.MathUtils.lerp(tz,dapda[1],damView)
       h=T.MathUtils.lerp(h,.21,damView)
     }
     if(courtView){
       tx=T.MathUtils.lerp(tx,activeCourt.target[0]*.63+x*.37,courtView)
       tz=T.MathUtils.lerp(tz,activeCourt.target[1]*.63+z*.37,courtView)
       h=T.MathUtils.lerp(h,activeCourt.height??.31,courtView)
     }
     if(facadeView){
       tx=T.MathUtils.lerp(tx,church.target[0],facadeView)
       tz=T.MathUtils.lerp(tz,church.target[1],facadeView)
       h=T.MathUtils.lerp(h,.79+terrainY,facadeView)
     }
     if(aquariumView){
       tx=T.MathUtils.lerp(tx,hothuytien[0]*.79+x*.21,aquariumView)
       tz=T.MathUtils.lerp(tz,hothuytien[1]*.79+z*.21,aquariumView)
       h=T.MathUtils.lerp(h,.37,aquariumView)
     }
     camera.fov=27
     camera.near=.12
     camera.position.set(tx-back*sx,h+range*Math.sin(tilt),tz-back*sz)
     camera.lookAt(tx,h,tz)
   }else{
     const eyes=mode===eyesMode
     const arm=eyes?0:(boat?.67:.46)*scale
     const height=(eyes?(eyeHeight??(inTheatre?.131:.187)):.265+.068*scale)+bounce+rise
     const tilt=eyes?pitch-.285:pitch+(boat?.108:0)
     camera.fov=eyes?T.MathUtils.clamp(fov*scale,40,100):60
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
   if(framing)desired=yaw
   framing=false
   desired+=(u-x)*.006
   pitch=T.MathUtils.clamp(pitch-(v-y)*.003,-.12,.6)
   dirty=true
 }
 function reset(recenter=true){
   if(recenter)craneDismissed=false
   pitch=.285
   desired=heading
   if(recenter)boardGoal=heading+offset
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
 function cycle(interiorHeading,overview=false,tilt=.079){
   const interior=Number.isFinite(interiorHeading)
   mode=overview?0:interior?eyesMode:(mode+1)%(eyesMode+1)
   if(interior)heading=desired=yaw=interiorHeading
   pitch=interior?.285-tilt:.285
   dirty=true
   boardSpeed=steeringTime=0
   if(mode===0)boardYaw=boardGoal=overview?yaw:yaw+offset
   return ['Sa bàn','Sau vai','Góc nhìn thứ nhất'][mode]
 }
 return {configure,camera,center,screen,groundPoint,pan,steer,update,cycle,zoom,reset,get viewYaw(){return viewYaw()},get yaw(){return yaw},get eyes(){return mode===eyesMode},get diorama(){return mode===0}}
}
