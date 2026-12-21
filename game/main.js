import {layerPanel} from './imperial.js'
import {stops as kienStops} from './kien-trung.js'
import {stops as thaiStops} from './thai-hoa.js'
import {stops as palaceStops} from './an-dinh.js'
import {stops as camStops} from './phu-cam.js'
import {stops as tuStops} from './tu-lang.js'
import {stops as templeStops} from './tu-dam.js'
import {stops as muStops} from './thien-mu.js'
import {stops as giaoStops} from './nam-giao.js'
import {stops as xuongStops} from './xuong-lang.js'
import {stops as thoStops} from './thien-tho.js'
import {stops as ungStops} from './ung-plan.js'
import {hieuStops} from './hieu-plan.js'
import {khiemStops} from './khiem-plan.js'
import {crossingAt} from './moat.js'
import {modes,transportControls} from './transport-controls.js'
import {createMotion,walkingOptions} from './motion.js'
import {movementControls} from './controls.js'
import {createMinimap} from './minimap.js'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/source-sans-3'
import './style.css'
import {places,byId,routes,pieces,nodes,spawn,route,distance,street,roadDistance,roadHeading,waypoint,canRide} from './map.js'
import {siteDistance} from './proximity.js'
const $=s=>document.querySelector(s), dialog=$('dialog'), section=$('section')
const realPoint=p=>{
 const coords=p.coords
 if(coords && (coords.verified || !places.some(q=>q!==p && q.coords?.lat===coords.lat && q.coords?.lon===coords.lon)))
   return coords.lat+','+coords.lon
 return (p.search||p.name)+', Huế, Việt Nam'
}
const startup=$('#startup')
const flat=new URLSearchParams(location.search).has('2d')
let scene
if(!flat){
 try{
   const {createScene}=await import('./scene.js')
   scene=await createScene($('#world'),startup.querySelector('[role=status]'))
   $('#world').addEventListener('webglcontextlost',()=>location.replace('?2d'),{once:true})
 }catch(error){console.warn('Chuyển sang bản đồ 2D',error)}
}
if(!scene){
 const {createFlatScene}=await import('./flat.js')
 scene=createFlatScene($('#world'),$('#minimap'))
 $('#daylight').style.display='none'
 $('#angle').textContent='3D'
 $('#angle').title=flat?'Mở bản 3D':'Không khởi tạo được 3D · Thử lại'
 $('#angle').setAttribute('aria-label',$('#angle').title)
}
const key='hue-v0-journey'
let saved={}
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
const visited=new Set(places.filter(p=>saved.visited?.includes(p.id)).map(p=>p.id))
// Keep previously earned artwork without recording a visit to a different site.
const collected=new Set(pieces.filter(id=>visited.has(id)||saved.pieces?.includes(id)))
if(saved.visited?.includes('doithienan'))collected.add('hothuytien')
let current=Object.hasOwn(nodes,saved.node)?saved.node:spawn
let pos=[...nodes[current]],queue=[],following=true,goal
const pad=$('#pad')
const controls=movementControls(pad,dialog)
const motion=createMotion()
const footstep=walkingOptions($('#walking'),modal,section,scene)
let manual=false,checkArrival=false
if(saved.layout==='huong-wide'&&Array.isArray(saved.position)&&saved.position.length===2&&saved.position.every(Number.isFinite)){
 if(scene.terrain.clear(saved.position)){
   checkArrival=true
   pos=saved.position
   current=street(pos).anchor
 }
}
// Legacy shared links arrive at the actual gate, without replacing the saved journey.
const sharedPlace=new URLSearchParams(location.search).get('place')
if(['chuatudam','chuathienmu','dapda','langtuduc','caunguyenhoang','hothuytien','langminhmang','langkhaidinh','langgialong','langthieutri','dannamgiao','langdongkhanh','nhathophucam','cungandinh','dienthaihoa','dienkientrung'].includes(sharedPlace)){
 current=byId[sharedPlace].arrival
 pos=[...nodes[current]]
 checkArrival=true
 history.replaceState(null,'',location.pathname)
}
const plaque=$('#arrival')
let arrival,focus,localStop
const proximity=p=>siteDistance(pos,p,nodes,scene.plots?.get(p.id))
function clearArrival(){
 localStop=null
 arrival=undefined
 focus=undefined
 checkArrival=false
 if(!plaque.hidden){
   plaque.hidden=true
   layoutControls()
 }
}
function arrive(site){
 clearArrival()
 if(!site)return
 arrival=site
 const target=scene.anchors[site.id]??nodes[site.arrival]
 if(distance(pos,target)>.015){
   focus=target
   following=true
 }
 $('#arrival-name').textContent=site.name
 plaque.hidden=false
 layoutControls()
}
function nearestSite(){
 let closest,range=1
 for(const p of places){
   const d=proximity(p)
   if(d<=range){closest=p;range=d}
 }
 return closest
}
$('#arrival-open').onclick=()=>{
 if(!arrival?.look)return visit(arrival,true)
 modal('<small>'+(arrival.site??'Khiêm Lăng')+'</small><h2></h2><p></p><button class="primary">Chọn công trình khác</button>')
 $('section h2').textContent=arrival.name
 $('section p').textContent=arrival.body
 $('.primary').onclick=explore.onclick
}
$('#arrival-close').onclick=clearArrival
let booked=0,rideLegs=[]
const surfaceAt=point=>crossingAt(...point)?.footOnly?'land':scene.terrain.surface(point,roadDistance(point))
function legsFor(points){
 return points.map((point,i)=>{
   const a=i?waypoint(points[i-1]):pos,b=waypoint(point)
   return canRide(a,b)&&!crossingAt((a[0]+b[0])/2,(a[1]+b[1])/2)?.footOnly
 })
}
function book(index){
 rideLegs=index?legsFor(queue):[]
 booked=rideLegs.some(Boolean)?index:0
 if(!booked)rideLegs=[]
 controls.clear()
 swipeAngle=0
 motion.reset()
 manual=false
 pad.hidden=!!booked
}
const updateTransport=transportControls($('#transport'),dialog,index=>{
 if(!index||queue.length){
   book(index)
   return
 }
 openMap(index)
})
updateTransport(surfaceAt(pos),false,0,0)
save()
function save(){
 $('#count').textContent=`Đã ghé ${visited.size} / ${places.length} điểm`
 $('#art b').textContent=collected.size+'/'+pieces.length
 try{localStorage.setItem(key,JSON.stringify({layout:'huong-wide',node:current,position:pos,visited:[...visited],pieces:[...collected]}))}catch{}
}
function modal(content){
 controls.clear()
 motion.reset()
 section.innerHTML=content
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function dismiss(){
 if(!section.querySelector('.atlas,.walking'))itinerary=[]
}
$('#close').onclick=()=>{dismiss();dialog.close()}
dialog.oncancel=dismiss
function plan(destination,request=booked){
 if(Array.isArray(destination)&&!request&&(distance(pos,destination)<3||scene.atKhiem?.(...pos)&&scene.atKhiem?.(...destination)||scene.atTho?.(...pos)&&scene.atTho?.(...destination)||scene.atUng?.(...pos)&&scene.atUng?.(...destination)||scene.atHieu?.(...pos)&&scene.atHieu?.(...destination))){
   const local=scene.terrain.path(pos,destination)
   if(local.length)return local
 }
 const points=route(pos,destination,scene.terrain,!!request)
 if(points)return points
 const walk=scene.terrain.path(pos,waypoint(destination))
 return walk.length?walk:null
}
function go(destination,request=booked,points=plan(destination,request)){
 if(!points){stopRoute();return}
 clearArrival()
 dialog.close()
 following=true
 scene.reset(false)
 queue=points
 book(points.length?request:0)
 scene.route([pos,...queue.map(waypoint)])
}
let itinerary=[]
function nextStop(){
 goal=itinerary.shift()
 go(goal.arrival)
}
function visit(p,read=false,request=booked){
 if(proximity(p)>1){
   itinerary=[];goal=p
   go(p.arrival,request)
   return
 }
 if(!read){
   if(queue.length||goal)stopRoute()
   dialog.close()
   controls.clear()
   motion.reset()
   manual=false
   arrive(p)
   return
 }
 const reward=pieces.includes(p.id)&&!collected.has(p.id)
 modal(`<small>${pieces.includes(p.id)?'❖ Mảnh trúc chỉ '+(pieces.indexOf(p.id)+1):'Nhật ký khám phá'}</small><h2></h2><strong></strong><p></p><button class="primary">${visited.has(p.id)?'Đã ghé thăm ✓':reward?'Nhận mảnh trúc chỉ':'Ghi vào nhật ký'}</button>`)
 $('h2').textContent=p.name
 $('strong').textContent=p.tag||''
 $('section p').textContent=p.body
 if(itinerary.length)$('.primary').textContent=(reward?'Nhận mảnh · ':'Ghi nhận · ')+'Đi tiếp đến '+itinerary[0].name
 $('.primary').onclick=()=>{
   if(reward)collected.add(p.id)
   visited.add(p.id);save();dialog.close()
   if(itinerary.length)nextStop()
   else if(reward)art()
 }
}
function art(){
 const complete=pieces.every(id=>collected.has(id))
 modal(`<small>Bộ sưu tập · ${$('#art b').textContent}</small><h2>Sen trên sông Hương</h2>
 <div class="picture">${pieces.map((id,i)=>`<button class="${collected.has(id)?'found':''}" style="background-position:${i%3*50}% ${Math.floor(i/3)*100}%" aria-label="${byId[id].name}">${collected.has(id)?'':i+1}</button>`).join('')}</div>
 <p>${complete?'Bạn đã ghép trọn bức tranh trúc chỉ!':'Chọn địa danh để đi tìm từng mảnh tranh.'}</p><div class="list"></div>`)
 pieces.forEach((id,i)=>{
   const b=document.createElement('button')
   b.textContent=(collected.has(id)?'✓ ':i+1+'. ')+byId[id].name
   b.onclick=$('.picture').children[i].onclick=()=>visit(byId[id])
   $('.list').append(b)
 })
}
$('#art').onclick=art
function guide(){
 modal(`<small>Khám phá Huế</small><h2>Lộ trình</h2>
 <label>Tuyến gợi ý<select id="preset"><option value="">Tự chọn</option></select></label>
 <label>A · Điểm đi<select id="origin"><option value="">Vị trí trong game</option></select></label>
 <label>B · Điểm đến<select id="dest"></select></label>
 <p id="summary"></p><button class="primary">Đi trong game</button>
 <a target="_blank" rel="noopener">Xem đường thực tế trên Google Maps ↗</a>
 <p class="note">Bản đồ game đã thu gọn. Google Maps tìm theo tên nếu tọa độ bị trùng hoặc còn thiếu. Hãy kiểm tra điểm ghim trước khi đi. Chọn điểm A cụ thể để xem đường thực tế.</p>`)
 const preset=$('#preset'),a=$('#origin'),b=$('#dest')
 routes.forEach((r,i)=>preset.add(new Option(r.name,i)))
 for(const p of [...places].sort((a,b)=>a.name.localeCompare(b.name,'vi'))){
   for(const el of [a,b])el.add(new Option((visited.has(p.id)?'✓ ':'')+p.name,p.id))
 }
 b.value=pieces.find(id=>!collected.has(id))||'ngomon'
 function update(){
   const ids=preset.value?routes[preset.value].stops:[a.value,b.value].filter(Boolean)
   a.disabled=b.disabled=!!preset.value
   a.parentElement.hidden=b.parentElement.hidden=!!preset.value
   const list=ids.map(id=>byId[id])
   $('#summary').textContent=(a.value||preset.value?'':'Bạn → ')+list.map(p=>p.name).join(' → ')
   const link=$('section a')
   link.hidden=list.length<2||ids[0]===ids.at(-1)
   const coords=list.map(realPoint)
   const params=new URLSearchParams({api:1,origin:coords[0],destination:coords.at(-1),travelmode:'walking'})
   if(coords.length>2)params.set('waypoints',coords.slice(1,-1).join('|'))
   link.href='https://www.google.com/maps/dir/?'+params
   $('.primary').onclick=()=>{
     itinerary=[...list]
     nextStop()
   }
 }
 preset.onchange=a.onchange=b.onchange=update
 update()
}
$('#guide').onclick=guide
const labels=[...places].sort((a,b)=>Number(pieces.includes(b.id))-Number(pieces.includes(a.id))).map(p=>{
 const button=document.createElement('button')
 const special=pieces.includes(p.id)
 if(special)button.className='special'
 button.hidden=true
 button.onclick=()=>visit(p)
 $('#labels').append(button)
 return {p,button,mark:special?'❖':'•'}
})
const explore=document.createElement('button')
explore.id='khiem-tour'
explore.textContent='Khám phá Khiêm Lăng'
explore.hidden=true
document.body.append(explore)
explore.onclick=()=>{
 const kien=scene.atKien?.(...pos)
 const thai=scene.atThaiHoa?.(...pos)
 const dinh=scene.atPalace?.(...pos)
 const cam=scene.atCam?.(...pos)
 const tu=scene.atTu?.(...pos)
 const temple=scene.atDamTemple?.(...pos)
 const mu=scene.atMu?.(...pos)
 const giao=scene.atGiao?.(...pos)
 const xuong=scene.atXuong?.(...pos)
 const tho=scene.atTho?.(...pos)
 const ung=scene.atUng?.(...pos)
 const hieu=scene.atHieu?.(...pos)
 modal('<small>Huế du ký · Đi bộ</small><h2>'+(kien?'Điện Kiến Trung':thai?'Điện Thái Hòa':dinh?'Cung An Định':cam?'Nhà thờ Phủ Cam':tu?'Tư Lăng':temple?'Chùa Từ Đàm':mu?'Chùa Thiên Mụ':giao?'Đàn Nam Giao':xuong?'Xương Lăng':tho?'Thiên Thọ Lăng':ung?'Ứng Lăng':hieu?'Hiếu Lăng':'Khiêm Lăng')+'</h2><p>Chọn công trình để đi tới trong bản đồ.</p><div class="khiem-list"></div>')
 for(const stop of kien?kienStops:thai?thaiStops:dinh?palaceStops:cam?camStops:tu?tuStops:temple?templeStops:mu?muStops:giao?giaoStops:xuong?xuongStops:tho?thoStops:ung?ungStops:hieu?hieuStops:khiemStops){
   const b=document.createElement('button')
   b.textContent=stop.name
   b.onclick=()=>{
     const point=scene.terrain.landing(stop.point)
     const path=point&&scene.terrain.path(pos,point)
     if(!path?.length){$('section p').textContent='Chưa tìm được lối đi. Hãy thử lại từ lối vào.';return}
     stopRoute()
     manual=false
     go(point,0,path)
     localStop=stop
   }
   $('.khiem-list').append(b)
 }
}
$('#layers').onclick=()=>layerPanel(modal,section,a=>{
 const dist=a.depth/2+.18
 const point=scene.terrain.landing([a.x+a.sin*dist,a.z+a.cos*dist])
 const path=point&&scene.terrain.path(pos,point)
 if(!path?.length)return false
 stopRoute()
 manual=false
 go(point,0,path)
 localStop={name:a.name,site:'Hoàng Thành',body:(a.status==='destroyed'?'Khối giả định công trình đã mất. ':'')+a.notes,point,look:[a.x,a.z],overview:true}
 return true
})
const angle=$('#angle')
let tipTimer
angle.onclick=()=>{
 if(!scene.cycle){location.assign('./');return}
 clearArrival()
 showAngle(scene.cycle())
}
function showAngle(name){
 angle.title='Đổi góc nhìn (V) · '+name
 angle.setAttribute('aria-label',angle.title)
 $('#angle-name').textContent=name
 clearTimeout(tipTimer)
 tipTimer=setTimeout(()=>$('#angle-name').textContent='',1600)
}
addEventListener('keydown',e=>{
 if(e.key.toLowerCase()==='v'&&!e.repeat&&!dialog.open&&!e.metaKey&&!e.ctrlKey&&!e.altKey)angle.click()
})
$('#plus').onclick=()=>scene.zoom(.8)
$('#minus').onclick=()=>scene.zoom(1.25)
$('#center').onclick=()=>{following=true;scene.reset()}
const canvas=$('#world')
canvas.onwheel=e=>scene.zoom(e.deltaY>0?1.12:.89)
let drag,swipeAngle=0
canvas.onpointerdown=e=>{
 if(drag)return
 canvas.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,touch:e.pointerType==='touch'}
}
function dragWorld(e){
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.moved){
   if(Math.hypot(dx,dy)<(drag.touch?9:5))return
   drag.moved=true
   drag.steering=!booked&&drag.touch&&scene.diorama&&scene.cycle&&Math.abs(dx)>=Math.abs(dy)
 }
 if(drag.steering&&scene.diorama){
   // A swipe across half the short edge turns roughly 90 degrees.
   swipeAngle-=dx*Math.PI/Math.max(320,Math.min(innerWidth,innerHeight))
 }else if(!scene.diorama){
   clearArrival()
   following=false
   scene.pan(drag.x,drag.y,e.clientX,e.clientY)
 }
 drag.x=e.clientX
 drag.y=e.clientY
}
canvas.onpointermove=dragWorld
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(drag?.id===e.pointerId)drag=null
}
canvas.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 dragWorld(e)
 if(drag&&!drag.moved){
   const click=[e.clientX,e.clientY]
   const target=scene.groundPoint(...click)
   const point=target&&scene.terrain.landing(target)
   if(point){
     const points=plan(point)
     if(points){
       itinerary=[]
       goal=null
       go(point,booked,points)
     }
   }
 }
 drag=null
}
function stopRoute(){
 if(booked)book(0)
 clearArrival()
 itinerary=[];goal=null;queue=[];scene.route([])
}
let travelled=false
function move(dt,{forward,turn},speed){
 const swipe=!booked&&scene.diorama?swipeAngle:0
 swipeAngle=0
 const steering=!booked&&(turn||swipe||drag?.steering)
 if(forward||steering){
   if(!manual){
     clearArrival()
     travelled=false
     if(queue.length||goal)stopRoute()
     motion.reset()
     manual=true
   }
   following=false
 }
 let targetSpeed=manual?forward*speed:queue.length?speed:0
 if(!manual&&queue.length===1){
   // Ease into the final stop without slowing down at intermediate waypoints.
   targetSpeed=Math.min(speed,Math.max(.06,distance(pos,waypoint(queue[0]))*10))
 }
 const drive=motion.advance(dt,targetSpeed,turn)
 if(manual&&(forward||steering||drive.active)){
   const assist=scene.diorama&&!steering&&forward>0&&surfaceAt(pos)==='road'
   const yaw=scene.steer(drive.turn,dt,assist?roadHeading(pos,scene.yaw):undefined,swipe)
   if(Math.abs(drive.distance)<1e-6)return false
   const direction=[Math.sin(yaw),Math.cos(yaw)]
   const start=pos
   // Bound collision travel even at 3× and after a missed frame.
   const count=Math.ceil(Math.abs(drive.distance)/.018)
   const amount=drive.distance/count
   for(let i=0;i<count;i++){
     pos=scene.terrain.step(pos,direction,amount)
   }
   const moved=distance(start,pos)>.000001
   if(moved){
     current=street(pos).anchor
     travelled=true
   }
   return moved
 }
 if(manual){
   checkArrival=travelled
   manual=false
   save()
 }
 let step=Math.max(0,drive.distance)
 while(queue.length){
   const target=waypoint(queue[0]),d=distance(pos,target)
   if(d>step){
     pos=pos.map((v,i)=>v+(target[i]-v)*step/d)
     if(Array.isArray(queue[0]))current=street(pos).anchor
     break
   }
   pos=[...target];step-=d
   const reached=queue.shift()
   current=Array.isArray(reached)?street(pos).anchor:reached
   if(booked){
     const riding=rideLegs.shift()
     // Never spend a vehicle frame's remaining distance on a pedestrian leg.
     if(queue.length&&riding!==rideLegs[0]){motion.reset();break}
   }
   if(!queue.length){book(0);scene.route([]);checkArrival=true;save()}
 }
}
const minimap=$('#minimap'),drawMinimap=scene.drawMinimap??createMinimap(minimap,scene.houses,scene.bridgeWalks)
function openMap(request=booked){
 drawMinimap.open({modal,pos,visited,queue,plan:id=>plan(id,request),proximity,yaw:scene.yaw,
   landing:scene.terrain.landing,choosePoint:(point,points)=>{
     itinerary=[]
     goal=null
     go(point,request,points)
   },
   vehicle:request?modes[request].name:'',legsFor,choose:p=>{
     itinerary=[]
     visit(p,false,request)
   }})
}
minimap.onclick=()=>openMap()
addEventListener('keydown',e=>{
 if(e.key.toLowerCase()!=='m'||e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input,select,textarea'))return
 if(!dialog.open)minimap.click()
 else if(section.querySelector('.atlas'))dialog.close()
})
let mapBox,padBox,transportBox
function layoutControls(){
 if(!plaque.hidden)document.body.style.setProperty('--arrival-bottom',Math.ceil(plaque.getBoundingClientRect().bottom+12)+'px')
 transportBox=$('#transport').getBoundingClientRect()
 mapBox=minimap.getBoundingClientRect()
 padBox=pad.getBoundingClientRect()
}
layoutControls()
addEventListener('resize',layoutControls)
addEventListener('pagehide',()=>{if(manual)save()})
const status=$('#status')
const boardHint=navigator.maxTouchPoints&&scene.cycle?'Vuốt ngang để xoay · Giữ ↑ để đi':'Giữ ↑ để đi theo đường · Chạm địa danh để đi'
let stride=0
let last=performance.now(),message='',previousView=''
function frame(now){
 requestAnimationFrame(frame)
 const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now
 if(dialog.open)return
 // A passenger can stop or change the booking, but cannot steer the driver.
 const input=booked?{forward:0,turn:0,run:false}:controls.direction()
 const running=input.run&&!booked&&surfaceAt(pos)!=='water'&&(input.forward||queue.length)
 const start=pos
 move(dt,input,running?1.25:modes[rideLegs[0]?booked:0].speed)
 const travel=distance(start,pos)
 const walking=travel>1e-6
 // Stop a guided walk as soon as its selected site is within reach.
 // Continue to the foot of the stairs so the pagoda view and tour open together.
 if(goal&&goal.id!=='chuatudam'&&goal.id!=='chuathienmu'&&queue.length&&proximity(goal)<=1){
   queue=[]
   scene.route([])
   book(0)
   current=street(pos).anchor
   save()
 }
 if(!manual&&!queue.length&&(goal||checkArrival)){
   if(localStop){
     const stop=localStop
     clearArrival()
     if((stop.interior||stop.overview)&&scene.cycle){
       const bearing=Math.atan2(stop.look[0]-pos[0],stop.look[1]-pos[1])
       showAngle(scene.cycle(bearing,stop.overview,stop.tilt))
     }
     arrival=stop
     following=true
     focus=stop.look
     $('#arrival-name').textContent=stop.name
     plaque.hidden=false
     layoutControls()
   }else arrive(goal??nearestSite())
   goal=null
 }
 const transport=rideLegs[0]?booked:0
 const surface=transport?'road':surfaceAt(pos)
 updateTransport(surface,running,booked,transport)
 const ride=surface==='water'?3:transport
 if(walking&&!ride){
   const before=Math.floor(stride/Math.PI)
   stride+=travel*16
   if(Math.floor(stride/Math.PI)!==before)footstep(surface==='road')
 }else stride=0
 const kien=scene.atKien?.(...pos)
 const thai=scene.atThaiHoa?.(...pos)
 const dinh=scene.atPalace?.(...pos)
 const cam=scene.atCam?.(...pos)
 const tu=scene.atTu?.(...pos)
 const temple=scene.atDamTemple?.(...pos)
 const mu=scene.atMu?.(...pos)
 const giao=scene.atGiao?.(...pos)
 const xuong=scene.atXuong?.(...pos)
 const tho=scene.atTho?.(...pos)
 const ung=scene.atUng?.(...pos)
 const hieu=scene.atHieu?.(...pos)
 explore.hidden=(!kien&&!thai&&!dinh&&!cam&&!tu&&!temple&&!mu&&!giao&&!xuong&&!tho&&!ung&&!hieu&&!scene.atKhiem?.(...pos))||queue.length>0
 const title=kien?'Khám phá Điện Kiến Trung':thai?'Khám phá Điện Thái Hòa':dinh?'Khám phá Cung An Định':cam?'Khám phá Phủ Cam':tu?'Khám phá Tư Lăng':temple?'Khám phá Chùa Từ Đàm':mu?'Khám phá Chùa Thiên Mụ':giao?'Khám phá Đàn Nam Giao':xuong?'Khám phá Xương Lăng':tho?'Khám phá Thiên Thọ Lăng':ung?'Khám phá Ứng Lăng':hieu?'Khám phá Hiếu Lăng':'Khám phá Khiêm Lăng'
 if(explore.textContent!==title)explore.textContent=title
 const cameraChanged=scene.draw(pos,walking,following,dt,manual,following?focus:undefined,ride,stride)
 focus=undefined
 scene.paint?.(pos,queue,visited)
 drawMinimap(pos,scene.yaw,queue,visited)
 if(startup.isConnected)startup.remove()
 const view=[arrival?.id,...scene.screen(pos,.15),...scene.screen([pos[0]+.05,pos[1]+.05],.15),...pos,queue.length,visited.size,innerWidth,innerHeight].join()
 status.hidden=!!arrival
 if(!cameraChanged&&view===previousView&&!goal)return
 previousView=view
 const rects=[]
 const [heroX,heroY]=scene.screen(pos,.12)
 for(const item of labels){
   const {p,button}=item
   const at=nodes[p.arrival],d=distance(at,pos)
   if(d>3.75||(kien||thai)&&arrival?.look||dinh&&p.id==='cungandinh'&&arrival?.look||cam&&p.id==='nhathophucam'&&arrival?.look||tu&&p.id==='langdongkhanh'&&arrival?.look||temple&&p.id==='chuatudam'&&arrival?.look||mu&&p.id==='chuathienmu'&&arrival?.look||giao&&p.id==='dannamgiao'&&arrival?.look||xuong&&p.id==='langthieutri'&&arrival?.look||tho&&p.id==='langgialong'&&arrival?.look||ung&&p.id==='langkhaidinh'&&arrival?.look||hieu&&p.id==='langminhmang'&&arrival?.look||p===arrival||scene.gates[p.id]?.lift<.8){
     if(!button.hidden)button.hidden=true
     continue
   }
   const top=scene.heights[p.id]??(p.kind==='river'?.12:p.id==='caunguyenhoang'?.59:.38)
   // Leave the school inscription readable in the street-level view.
   const labelBase=p.id==='langtuduc'?.49:p.id==='gahue'?.56:p.id==='quochoc'?.34:.22
   const [x,y]=scene.screen(scene.anchors[p.id]||at,scene.diorama?top:Math.min(labelBase+d*.31,top))
   const mark=visited.has(p.id)?'✓':item.mark
   const title=mark+' '+p.name+(p.id.endsWith('-left')?' · Trái':p.id.endsWith('-right')?' · Phải':'')
   if(button.textContent!==title)button.textContent=title
   const width=title.length*3.8+14
   const hidden=(x+width>transportBox.left&&y>transportBox.top&&y-35<transportBox.bottom)||(x-width<padBox.right&&x+width>padBox.left&&y>padBox.top&&y-35<padBox.bottom)||(x-width<mapBox.right+5&&y>mapBox.top&&y-35<mapBox.bottom)||(Math.abs(x-heroX)<width+18&&Math.abs(y-heroY)<55)||x<width||x>innerWidth-width||y<(innerWidth<681?101:x-width>250&&x+width<innerWidth-340?55:130)||(x+width>innerWidth-160&&y<180)||y>innerHeight-80||(x+width>innerWidth-80&&y>innerHeight-260)||rects.some(([a,b,w])=>Math.abs(a-x)<w+width&&Math.abs(b-y)<38)
   if(button.hidden!==hidden)button.hidden=hidden
   if(!hidden){
     rects.push([x,y,width]);button.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`
   }
 }
 const text=queue.length?'Dừng lại'+(goal?' · Đang đến '+goal.name:''):scene.diorama?boardHint:'Kéo để nhìn quanh · Chạm địa danh để đi'
 if(message!==text){
   message=text
   status.replaceChildren()
   const el=document.createElement(queue.length?'button':'div')
   el.textContent=text
   el.onclick=()=>{
     if(queue.length)stopRoute()
   }
   status.append(el)
 }
}
requestAnimationFrame(frame)
