import {blockedMoat} from './moat.js'
import {modes,transportControls} from './transport.js'
import {movementControls} from './controls.js'
import {createMinimap} from './minimap.js'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/source-sans-3'
import './style.css'
import {places,byId,routes,pieces,nodes,spawn,path,distance,street,roadHeading,waypoint,footAccess} from './map.js'
import {createScene} from './scene.js'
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
let current=Object.hasOwn(nodes,saved.node)?saved.node:spawn
let pos=[...nodes[current]],queue=[],following=true,goal,near
const pad=$('#pad')
const controls=movementControls(pad,dialog)
let manual=false
if(saved.layout==='huong-wide'&&Array.isArray(saved.position)&&saved.position.length===2&&saved.position.every(Number.isFinite)){
 if(scene.terrain.clear(saved.position)){
   pos=saved.position
   current=street(pos).anchor
 }
}
// Only frame the facade on load or at the end of a guided walk.
function arrivalView(){
 const site=places.find(p=>p.arrival===current&&scene.heights[p.id])
 return site&&distance(pos,scene.anchors[site.id])>.01&&distance(pos,nodes[current])<.001?scene.anchors[site.id]:undefined
}
let focus=arrivalView()
let transport=0
const surfaceAt=point=>scene.terrain.surface(point,street(point).offset)
const {updateTransport,dismount}=transportControls($('#transport'),dialog,surfaceAt(pos)==='road'?saved.transport:0,index=>{
 if(index){
   // A tapped cross-country path is only valid on foot.
   if(queue.some(Array.isArray))stopRoute()
   pos=street(pos).point
 }
 transport=index
 save()
})
updateTransport(surfaceAt(pos))
function save(){
 $('#count').textContent=`Đã ghé ${visited.size} / ${places.length} điểm`
 $('#art b').textContent=pieces.filter(id=>visited.has(id)).length+'/6'
 try{localStorage.setItem(key,JSON.stringify({layout:'huong-wide',node:current,position:pos,transport,visited:[...visited]}))}catch{}
}
function modal(content){
 controls.clear()
 section.innerHTML=content
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function dismiss(){
 if(!section.querySelector('.atlas'))itinerary=[]
}
$('#close').onclick=()=>{dismiss();dialog.close()}
dialog.oncancel=dismiss
function go(stops){
 controls.clear()
 manual=false
 dialog.close()
 following=true
 scene.reset()
 queue=[]
 let start=current
 if(distance(pos,nodes[start])){
   if(!transport){
     const approach=scene.terrain.path(pos,nodes[start])
     if(!approach.length){stopRoute();return}
     queue.push(...approach.slice(0,-1))
   }else{
     // Rejoin the centre line before routing through a narrow bridge or arch.
     const center=street(pos,0).point
     if(distance(pos,center)>.00001)queue.push(center)
   }
   queue.push(start)
 }
 for(const n of stops){
   queue.push(...path(start,n).slice(1))
   start=n
 }
 scene.route([pos,...queue.map(waypoint)])
}
let itinerary=[]
function nextStop(){
 goal=itinerary.shift()
 go([goal.arrival])
}
function visit(p){
 if(queue.length||distance(pos,nodes[p.arrival])>.62){
   itinerary=[];goal=p
   go([p.arrival])
   return
 }
 modal(`<small>${pieces.includes(p.id)?'❖ Mảnh trúc chỉ '+(pieces.indexOf(p.id)+1):'Nhật ký khám phá'}</small><h2></h2><strong></strong><p></p><button class="primary">${visited.has(p.id)?'Đã ghé thăm ✓':pieces.includes(p.id)?'Nhận mảnh trúc chỉ':'Ghi vào nhật ký'}</button>`)
 $('h2').textContent=p.name
 $('strong').textContent=p.tag||''
 $('section p').textContent=p.body
 if(itinerary.length)$('.primary').textContent=(pieces.includes(p.id)&&!visited.has(p.id)?'Nhận mảnh · ':'Ghi nhận · ')+'Đi tiếp đến '+itinerary[0].name
 $('.primary').onclick=()=>{
   const reward=!visited.has(p.id)&&pieces.includes(p.id)
   visited.add(p.id);save();dialog.close()
   if(itinerary.length)nextStop()
   else if(reward)art()
 }
}
function art(){
 const complete=pieces.every(id=>visited.has(id))
 modal(`<small>Bộ sưu tập · ${$('#art b').textContent}</small><h2>Sen trên sông Hương</h2>
 <div class="picture">${pieces.map((id,i)=>`<button class="${visited.has(id)?'found':''}" style="background-position:${i%3*50}% ${Math.floor(i/3)*100}%" aria-label="${byId[id].name}">${visited.has(id)?'':i+1}</button>`).join('')}</div>
 <p>${complete?'Bạn đã ghép trọn bức tranh trúc chỉ!':'Chọn địa danh để đi tìm từng mảnh tranh.'}</p><div class="list"></div>`)
 pieces.forEach((id,i)=>{
   const b=document.createElement('button')
   b.textContent=(visited.has(id)?'✓ ':i+1+'. ')+byId[id].name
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
 b.value=pieces.find(id=>!visited.has(id))||'ngomon'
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
 button.onclick=()=>visit(p)
 $('#labels').append(button)
 return {p,button}
})
const angle=$('#angle')
let tipTimer
angle.onclick=()=>{
 if(!scene.cycle){location.assign('./');return}
 const name=scene.cycle()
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
let drag
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,moved:false}
}
canvas.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.moved&&Math.hypot(dx,dy)<5)return
 if(!scene.diorama){
   following=false
   scene.pan(drag.x,drag.y,e.clientX,e.clientY)
 }
 drag={x:e.clientX,y:e.clientY,moved:true}
}
canvas.onpointercancel=()=>drag=null
canvas.onpointerup=e=>{
 if(drag&&!drag.moved){
   const click=[e.clientX,e.clientY]
   const target=scene.groundPoint(...click)
   if(target&&blockedMoat(...target)){drag=null;return}
   if(!transport&&target&&(surfaceAt(target)!=='road'||surfaceAt(pos)!=='road')){
     const points=scene.terrain.path(pos,target)
     if(points.length){
       stopRoute()
       queue=points
       manual=false
       following=true
       scene.route([pos,...points])
       drag=null
       return
     }
   }
   const closest=Object.keys(nodes).map(n=>[n,distance(scene.screen(nodes[n]),click)]).sort((a,b)=>a[1]-b[1])[0]
   itinerary=[];goal=null;go([closest[0]])
 }
 drag=null
}
function stopRoute(){
 itinerary=[];goal=null;queue=[];scene.route([])
}
// Only face a nearby facade when stopping after approaching it on foot.
function nearbyFacade(){
 if(!near||transport||distance(pos,nodes[near.arrival])>.34)return
 const target=scene.anchors[near.id]
 if(!target||distance(pos,target)<.08)return
 const bearing=Math.atan2(target[0]-pos[0],target[1]-pos[1])
 if(Math.cos(bearing-scene.yaw)>.7)return target
}
let approaching=false
function move(dt){
 const {forward,turn}=controls.direction()
 const speed=modes[transport].speed
 if(forward||turn){
   if(!manual){
     if(queue.length||goal)stopRoute()
     manual=true
   }
   following=false
   const assist=scene.diorama&&!turn&&forward>0&&surfaceAt(pos)==='road'
   const yaw=scene.steer(turn,dt,assist?roadHeading(pos,scene.yaw):undefined)
   approaching=false
   if(!forward)return false
   const direction=[Math.sin(yaw)*forward,Math.cos(yaw)*forward]
   const amount=.49*dt*speed
   const point=transport
     ?street([pos[0]+direction[0]*amount,pos[1]+direction[1]*amount]).point
     :scene.terrain.step(pos,direction,amount)
   if(transport&&!scene.terrain.clear(point))return false
   const moved=distance(pos,point)>.000001
   if(moved){
     pos=point
     current=street(point).anchor
     approaching=scene.diorama&&forward>0&&!turn
   }
   return moved
 }
 if(manual){
   if(approaching&&scene.diorama){
     focus=nearbyFacade()
     if(focus)following=true
   }
   manual=false
   save()
 }
 let step=dt*speed*(queue.length>4?.85:.46)
 while(queue.length){
   // Keep the ride on the street and finish a courtyard visit on foot.
   if(transport&&Object.hasOwn(footAccess,queue[0])){
     dismount()
     return false
   }
   const target=waypoint(queue[0]),d=distance(pos,target)
   if(d>step){
     pos=pos.map((v,i)=>v+(target[i]-v)*step/d)
     if(Array.isArray(queue[0]))current=street(pos).anchor
     break
   }
   pos=[...target];step-=d
   const reached=queue.shift()
   current=Array.isArray(reached)?street(pos).anchor:reached
   if(!queue.length){scene.route([]);focus=arrivalView();save()}
 }
}
const minimap=$('#minimap'),drawMinimap=createMinimap(minimap,scene.houses)
minimap.onclick=()=>{
 drawMinimap.open({modal,pos,current,visited,queue,yaw:scene.yaw,choose:p=>{
   itinerary=[]
   visit(p)
 }})
}
addEventListener('keydown',e=>{
 if(e.key.toLowerCase()!=='m'||e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input,select,textarea'))return
 if(!dialog.open)minimap.click()
 else if(section.querySelector('.atlas'))dialog.close()
})
let mapBox,padBox,transportBox
function layoutControls(){
 transportBox=$('#transport').getBoundingClientRect()
 mapBox=minimap.getBoundingClientRect()
 padBox=pad.getBoundingClientRect()
}
layoutControls()
addEventListener('resize',layoutControls)
addEventListener('pagehide',()=>{if(manual)save()})
const status=$('#status')
let last=performance.now(),message='',previousView=''
function frame(now){
 requestAnimationFrame(frame)
 const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now
 if(dialog.open)return
 const walking=move(dt)
 const surface=transport?'road':surfaceAt(pos)
 updateTransport(surface)
 const cameraChanged=scene.draw(pos,walking||queue.length,following,dt,manual,following?focus:undefined,surface==='water'?3:transport)
 focus=undefined
 scene.paint?.(pos,queue,visited)
 drawMinimap(pos,scene.yaw,queue,visited)
 if(startup.isConnected)startup.remove()
 const view=[...scene.screen(pos,.15),...scene.screen([pos[0]+.05,pos[1]+.05],.15),...pos,queue.length,visited.size,innerWidth,innerHeight].join()
 if(!cameraChanged&&view===previousView&&!goal)return
 previousView=view
 near=null
 const rects=[]
 const [heroX,heroY]=scene.screen(pos,.12)
 for(const item of labels){
   const {p,button}=item
   const at=nodes[p.arrival],d=distance(at,pos)
   if(d<=.62&&(!near||d<distance(nodes[near.arrival],pos)))near=p
   const top=scene.heights[p.id]??(p.kind==='river'?.12:p.id==='caunguyenhoang'?.59:.38)
   const [x,y]=scene.screen(scene.anchors[p.id]||at,scene.diorama?top:Math.min(.22+d*.31,top))
   const mark=visited.has(p.id)?'✓':pieces.includes(p.id)?'❖':'•'
   const title=mark+' '+p.name+(p.id.endsWith('-left')?' · Trái':p.id.endsWith('-right')?' · Phải':'')
   if(button.textContent!==title)button.textContent=title
   button.className=pieces.includes(p.id)?'special':''
   const width=title.length*3.8+14
   button.hidden=(x+width>transportBox.left&&y>transportBox.top&&y-35<transportBox.bottom)||scene.gates[p.id]?.lift<.8||(x-width<padBox.right&&x+width>padBox.left&&y>padBox.top&&y-35<padBox.bottom)||(x-width<mapBox.right+5&&y>mapBox.top&&y-35<mapBox.bottom)||d>3.75||(Math.abs(x-heroX)<width+18&&Math.abs(y-heroY)<55)||x<width||x>innerWidth-width||y<(innerWidth<681?101:x-width>250&&x+width<innerWidth-340?55:130)||(x+width>innerWidth-160&&y<180)||y>innerHeight-80||(x+width>innerWidth-80&&y>innerHeight-260)||rects.some(([a,b,w])=>Math.abs(a-x)<w+width&&Math.abs(b-y)<38)
   if(!button.hidden){
     rects.push([x,y,width]);button.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`
   }
 }
 const text=queue.length?'Dừng lại'+(goal?' · Đang đến '+goal.name:''):near?'Khám phá '+near.name+'  →':scene.diorama?'Giữ ↑ để đi theo đường · Chạm địa danh để đi':'Kéo để nhìn quanh · Chạm địa danh để đi'
 if(message!==text){
   message=text
   status.replaceChildren()
   const el=document.createElement(queue.length||near?'button':'div')
   el.textContent=text
   el.onclick=()=>{
     if(queue.length)stopRoute()
     else if(near)visit(near)
   }
   status.append(el)
 }
 if(!queue.length&&goal){
   const p=goal;goal=null;visit(p)
 }
}
requestAnimationFrame(frame)
