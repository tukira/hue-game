import {character} from './street-character.js'
import {paintImperial} from './imperial.js'
import {paintKien} from './kien-trung.js'
import {paintThaiHoa} from './thai-hoa.js'
import {paintPalace} from './an-dinh.js'
import {paintCam} from './phu-cam.js'
import {paintTu} from './tu-lang.js'
import {paintDamTemple} from './tu-dam.js'
import {paintMu} from './thien-mu.js'
import {paintGiao} from './nam-giao.js'
import {paintXuong} from './xuong-lang.js'
import {paintTho} from './thien-tho.js'
import {paintUng} from './ung-plan.js'
import haiBaTrungBlocks from './hai-ba-trung-blocks.json' with {type:'json'}
import campusBlocks from './quoc-hoc-blocks.json' with {type:'json'}
import {metres} from './city-gate.js'
import aquarium from './thuy-tien-plan.json' with {type:'json'}
import {paintLake} from './tinh-tam.js'
import {bounds} from './terrain.js'
import {lawnPaths,paintLawns,mapGround} from './grass.js'
import {waterFeatures} from './water.js'
import {bankEdges,moatRings,allBridges,landing} from './moat.js'
import {houseScale} from './streets.js'
import {walls,towerOutline,forecourt,waterGates} from './citadel.js'
import {paintHieu} from './hieu-plan.js'
import {paintKhiem} from './khiem-plan.js'
import {waypoint,sites,nodes,edges,waters,places,pieces} from './map.js'

export function createMinimap(button,houses,bridgeWalks=[]){
 const atlasCenter=[(bounds.left+bounds.right)/2,(bounds.top+bounds.bottom)/2]
 const atlasScale=7.5
 const mini=button.querySelector('canvas')
 const ground=mapGround()
 const moat=new Path2D(),rim=new Path2D()
 for(const bank of moatRings.flat()){
   moat.moveTo(...bank[0])
   for(const p of bank.slice(1))moat.lineTo(...p)
   moat.closePath()
   for(const [a,b] of bankEdges(bank)){rim.moveTo(...a);rim.lineTo(...b)}
 }
 const roads=new Path2D(),walks=new Path2D()
 for(const path of bridgeWalks){
   walks.moveTo(...path[0])
   for(const p of path.slice(1))walks.lineTo(...p)
 }
 const features=waterFeatures(waters),lawns=lawnPaths(features)
 const rivers=features.map(({rings,banks})=>{
   const shape=new Path2D(),shore=new Path2D()
   for(const ring of rings){
     shape.moveTo(...ring[0])
     for(const p of ring.slice(1))shape.lineTo(...p)
     shape.closePath()
   }
   for(const [a,b] of banks){shore.moveTo(...a);shore.lineTo(...b)}
   return {shape,shore}
 })
 const accents=new Map()
 const colors={market:'#f6b985',rice:'#dece8e',tea:'#efaf93',food:'#ffca85',
   city:'#d9c9b9',highway:'#beb9ae',campus:'#f9cdad',river:'#cce1cf',
   concrete:'#c9c7bc',steel:'#b6cbd1',arch:'#f9ce79',lookout:'#dac9a8',crest:'#b9b8af',
   gate:'#e1b78a',imperialGate:'#ffd99b',pond:'#bfd9cc',court:'#d4d0c0',
   west:'#e0d6b1',east:'#f3bf98',mosaic:'#f2c4ae',tomb:'#dac49e',brick:'#e59f74',
   field:'#e0da91',stone:'#c6c5be',canal:'#c0d0bf',junction:'#d3c7b1',park:'#d7e3b6',
   school:'#ecc6a6',avenue:'#e6d7bf',residential:'#ead3ad',wall:'#ebbf99',
   garden:'#dce4af',pine:'#c4d1aa',craft:'#ffae78',temple:'#d6dbc0'}
 for(const edge of edges){
   const {a,b}=edge
   if(edge.profile==='le_hoi'&&!['Ngọ Môn','Cầu Trung Đạo'].includes(edge.name)){
     walks.moveTo(...nodes[a])
     walks.lineTo(...nodes[b])
     continue
   }
   const kind=character(edge)
   const color=kind==='residential'&&['Hoài Thanh','Đường Sử Hy Nhan'].includes(edge.name)?null:colors[kind]
   if(color){
     if(!accents.has(color))accents.set(color,new Path2D())
     const path=accents.get(color)
     path.moveTo(...nodes[a])
     path.lineTo(...nodes[b])
   }
   roads.moveTo(...nodes[a])
   roads.lineTo(...nodes[b])
 }
 const arrow=new Path2D('M0 -10 L7 7 L0 4 L-7 7 Z')
 const axisSites=new Set(['quochoc','haibatrung','biaquochoc','chodongba','thuongbac','taythanhthuyquan','dongthanhthuyquan','ngomon','kydai','phuvanlau','nghenhluongdinh'])
 const freePoint=Symbol()
 const ordered=[...places].sort((a,b)=>Number(axisSites.has(b.id))-Number(axisSites.has(a.id))||Number(pieces.includes(b.id))-Number(pieces.includes(a.id)))
 function stroke(ctx,shape,color,width){
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(shape)
 }
 function paintBase(ctx){
   ctx.drawImage(ground,-48,-48,96,96)
   // Continue the same mirrored southern strip as the world grass mask.
   ctx.save();ctx.translate(0,96);ctx.scale(1,-1)
   ctx.drawImage(ground,-48,-48,96,96)
   ctx.restore()
   paintLawns(ctx,lawns,'#afc385','#668859')
   paintKhiem(ctx)
   for(const river of rivers){
     ctx.fillStyle='#83a18b'
     stroke(ctx,river.shore,'#506e5f',.12);ctx.fill(river.shape,'evenodd')
   }
   paintHieu(ctx)
   paintUng(ctx)
   paintTho(ctx)
   paintXuong(ctx)
   paintDamTemple(ctx)
   paintMu(ctx)
   paintGiao(ctx)
   paintTu(ctx)
   paintCam(ctx)
   paintPalace(ctx)
   paintKien(ctx)
   paintThaiHoa(ctx)
   paintLake(ctx)
   paintImperial(ctx)
   ctx.fillStyle='#639b94'
   ctx.fill(moat,'evenodd');stroke(ctx,rim,'#456e61',.065)
   ctx.fillStyle='#87513a'
   for(const {x,z,w,d,r} of walls){
     ctx.save();ctx.translate(x,z);ctx.rotate(-r)
     ctx.fillRect(-w,-d,2*w,2*d);ctx.restore()
   }
   ctx.beginPath()
   for(const p of towerOutline)ctx.lineTo(...p)
   ctx.closePath();ctx.fill()
   ctx.fillStyle='#d9bf96'
   for(const [x,z] of houses)ctx.fillRect(x-.23*houseScale,z-.21*houseScale,.46*houseScale,.42*houseScale)
   ctx.save()
   for(const p of places)if(p.kind==='school'){
     ctx.save()
     ctx.translate(...p.center)
     ctx.rotate(-p.rotation*Math.PI/180)
     ctx.fillStyle='#a5bd7f'
     ctx.fillRect(-p.width/2,-p.depth/2,p.width,p.depth)
     if(p.id==='haibatrung'){
       ctx.scale(1/metres,-1/metres)
       ctx.fillStyle='#85817a'
       ctx.fillRect(-2.1,-20,4.2,18.85)
       ctx.fillRect(-10,-3.18,20,3.98)
       ctx.fillStyle='#b23129'
       ctx.beginPath();ctx.arc(0,-2.25,.68,0,Math.PI*2);ctx.fill()
       ctx.fillStyle='#5e9452'
       ctx.fillRect(-7,14.555,14,4.55)
       ctx.fillStyle='#ad5856'
       for(const [u,v,w,d] of haiBaTrungBlocks)if(w>3&&d>3)ctx.fillRect(u-w/2,v-d/2,w,d)
     }
     if(p.id==='quochoc'){
       ctx.scale(1/metres,-1/metres)
       ctx.fillStyle='#787b6f'
       for(const s of [-1,1])ctx.fillRect(s*8-1.5,-17.5,3,33.2)
       ctx.fillRect(-.65,-20,1.3,22)
       ctx.fillRect(-8,-6.22,16,1.2)
       ctx.beginPath();ctx.arc(0,-5.62,3.8,0,Math.PI*2);ctx.fill()
       ctx.fillStyle='#5e9452'
       ctx.fillRect(-7,12.62,14,6.1)
       ctx.fillStyle='#a34735'
       ctx.fillRect(-13,2.67,26,2.14)
       for(const [u,v,w,d] of campusBlocks)if(w>3&&d>3)ctx.fillRect(u-w/2,v-d/2,w,d)
     }
     ctx.restore()
   }
   ctx.translate(...forecourt.center)
   ctx.rotate(-forecourt.angle)
   ctx.fillStyle='#cc996f'
   ctx.fillRect(-forecourt.width/2,-forecourt.depth/2,forecourt.width,forecourt.depth)
   ctx.restore()
   ctx.save()
   ctx.translate(...landing.center)
   ctx.rotate(-landing.r)
   ctx.fillStyle='#e0bb83'
   ctx.fillRect(-landing.width/2,-landing.depth/2,landing.width,landing.depth)
   ctx.restore()
   const dam=sites.dapda
   ctx.save()
   ctx.translate(...dam.center)
   ctx.rotate(-dam.rotation*Math.PI/180)
   ctx.fillStyle='#c7aa78'
   // Follow the stone shoulders down to the normal map stroke at each end.
   const half=dam.width/2,bank=dam.depth/2
   ctx.beginPath()
   ctx.moveTo(-half,-bank)
   for(const side of [1,-1]){
     const [x,z]=nodes[dam.crossing[side===1?1:0]]
     const end=side*Math.hypot(x-dam.center[0],z-dam.center[1])
     ctx.lineTo(side*half,-side*bank)
     ctx.bezierCurveTo(end,-side*bank,side*half,-side*.255,end,-side*.255)
     ctx.lineTo(end,side*.255)
     ctx.bezierCurveTo(side*half,side*.255,end,side*bank,side*half,side*bank)
   }
   ctx.fill()
   ctx.restore()
   stroke(ctx,roads,'#aa8050',.51)
   stroke(ctx,roads,'#fff3cd',.32)
   for(const [color,path] of accents)stroke(ctx,path,color,.29)
   stroke(ctx,walks,'#965938',.125)
   stroke(ctx,walks,'#ffd9ad',.078)
   if(bridgeWalks.some(path=>path[0]===aquarium.center)){
     ctx.beginPath()
     ctx.arc(...aquarium.center,aquarium.radius/metres,0,Math.PI*2)
     ctx.fillStyle='#d3ab82';ctx.fill()
     ctx.beginPath()
     ctx.arc(...aquarium.center,10/metres,0,Math.PI*2)
     ctx.fillStyle='#466960';ctx.fill()
   }
   for(const waterGate of waterGates){
     ctx.save()
     ctx.translate(...waterGate.center)
     ctx.rotate(-waterGate.rotation*Math.PI/180)
     ctx.fillStyle='#59463b'
     ctx.fillRect(-waterGate.width/2,-.34,waterGate.width,.68)
     ctx.fillStyle='#e9bc85'
     ctx.fillRect(-waterGate.width/2,-.235,waterGate.width,.47)
     ctx.restore()
   }
   for(const {x,z,r,start,end,width} of allBridges){
     ctx.save();ctx.translate(x,z);ctx.rotate(-r)
     ctx.fillStyle='#805b3b';ctx.fillRect(-width/2,start,width,end-start)
     ctx.fillStyle='#ffe2a6';ctx.fillRect(-width/2+.065,start,width-.13,end-start)
     ctx.restore()
   }
 }
 // Keep a margin around the minimap so turns and short walks reuse the same terrain.
 const pad=96
 let layer,originX,originY
 function paintMiniBase(ctx,ox,oy,scale){
   const dx=Math.round(ox*2),dy=Math.round(oy*2)
   if(!layer){
     layer=document.createElement('canvas')
     layer.width=mini.width+2*pad
     layer.height=mini.height+2*pad
   }
   if(originX===undefined||Math.abs(dx-originX)>pad||Math.abs(dy-originY)>pad){
     originX=dx;originY=dy
     const base=layer.getContext('2d')
     base.setTransform(1,0,0,1,0,0)
     base.fillStyle='#c2ce91';base.fillRect(0,0,layer.width,layer.height)
     base.lineJoin=base.lineCap='round'
     base.setTransform(2*scale,0,0,2*scale,dx+pad,dy+pad)
     paintBase(base)
   }
   ctx.drawImage(layer,(dx-originX-pad)/2,(dy-originY-pad)/2,layer.width/2,layer.height/2)
 }
 function paint(canvas,pos,yaw,route,visited,center,selected,worldScale){
   const small=canvas===mini
   const ctx=canvas.getContext('2d')
   const w=canvas.width/2,h=canvas.height/2
   const scale=worldScale??(small?12:atlasScale)
   const xy=([x,z])=>[w/2+(x-center[0])*scale,h/2+(z-center[1])*scale]
   function dot(x,y,r,color){
     ctx.fillStyle=color
     ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
   }
   ctx.setTransform(2,0,0,2,0,0)
   ctx.lineJoin=ctx.lineCap='round'
   const [ox,oy]=xy([0,0])
   if(small)paintMiniBase(ctx,ox,oy,scale)
   else{
     ctx.fillStyle='#c2ce91';ctx.fillRect(0,0,w,h)
   }
   ctx.save()
   ctx.translate(ox,oy);ctx.scale(scale,scale)
   if(!small)paintBase(ctx)
   if(route.length){
     const line=new Path2D()
     line.moveTo(...pos)
     for(const id of route)line.lineTo(...waypoint(id))
     ctx.setLineDash(small?[3/scale,3/scale]:[5/scale,4/scale])
     stroke(ctx,line,'rgba(138,66,47,.56)',(small?1.6:1.9)/scale)
   }
   ctx.restore()
   const [px,py]=xy(pos)
   const pins=[]
   for(const place of selected===freePoint?[]:ordered){
     const [a,b]=xy(axisSites.has(place.id)?place.center:nodes[place.arrival])
     if(a<0||b<0||a>w||b>h)continue
     let x=a,y=b
     if(small||worldScale){
       if(Math.hypot(a-px,b-py)<11||pins.some(p=>Math.hypot(x-p.x,y-p.y)<9))continue
     }else{
       // Keep a leader from displaced pins to their original anchors.
       for(let i=1;i<240&&pins.some(p=>Math.hypot(x-p.x,y-p.y)<17);i++){
         x=a+5*Math.sqrt(i)*Math.cos(i*2.4)
         y=b+5*Math.sqrt(i)*Math.sin(i*2.4)
       }
       if(x!==a||y!==b){
         ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y)
         ctx.strokeStyle='#957744';ctx.lineWidth=1;ctx.stroke()
       }
     }
     pins.push({place,x,y})
   }
   for(const {place,x,y} of pins){
     const active=place===selected,done=visited.has(place.id)
     const r=small?4.7:active?9:7
     dot(x,y,r+1.4,'#fffae5')
     dot(x,y,r,active?'#a43d27':done?'#487342':'#203f39')
     if(pieces.includes(place.id)||done){
       ctx.fillStyle=done?'white':'#ffda67'
       ctx.font=small?'bold 8px sans-serif':'bold 11px sans-serif'
       ctx.textAlign='center';ctx.textBaseline='middle'
       ctx.fillText(done?'✓':'◆',x,y)
     }else dot(x,y,r*.36,'#fff4d2')
   }
   if(route.length){
     const [a,b]=xy(waypoint(route.at(-1)))
     const k=small||worldScale?Math.min(1,(w/2-9)/Math.abs(a-px),(h/2-9)/Math.abs(b-py)):1
     if(small||!selected||selected===freePoint){
       dot(px+(a-px)*k,py+(b-py)*k,6,'#fff5d9')
       dot(px+(a-px)*k,py+(b-py)*k,4,'#ae3d23')
     }
   }
   ctx.save()
   ctx.translate(px,py);ctx.rotate(Math.PI-yaw)
   ctx.fillStyle='#203f3933'
   ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,26,-2.14,-1);ctx.fill()
   stroke(ctx,arrow,'#412913',5);stroke(ctx,arrow,'#fff',3)
   ctx.fillStyle='#b7311f';ctx.fill(arrow)
   ctx.restore()
   if(worldScale)return pins
   dot(13,13,10,'#1d4037')
   ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.fillStyle='#ffdc7f';ctx.fillText('B',13,13)
   return pins
 }
 let previous=''
 function draw(pos,yaw,queue,visited){
   const state=[...pos,yaw,visited.size,...queue].join()
   if(previous===state)return
   previous=state
   paint(mini,pos,yaw,queue,visited,pos)
 }
 draw.paintWorld=(canvas,pos,yaw,route,visited,scale)=>paint(canvas,pos,yaw,route,visited,pos,null,scale)
 draw.open=({modal,pos,visited,queue,plan,proximity,yaw,vehicle,legsFor,choose,landing,choosePoint})=>{
   modal(`<div class="atlas"><small>Huế du ký · Đã ghé ${visited.size}/${places.length}</small>
   <h2>${vehicle?'Chọn điểm đến · '+vehicle:'Bản đồ Huế'}</h2>
   <div class="atlas-grid">
    <div><canvas width="${(bounds.right-bounds.left)*atlasScale*2}" height="${(bounds.bottom-bounds.top)*atlasScale*2}" aria-label="Bản đồ các điểm đến ở Huế"></canvas>
    <div class="atlas-key"><span>▲ Bạn</span><span>◆ Trúc chỉ</span><label><input type="checkbox" class="free-point"> Chọn điểm tự do</label></div></div>
    <div class="directory"><input type="search" aria-label="Tìm địa danh" placeholder="Tìm địa danh…"><div class="stops"></div></div>
   </div>
   <div class="atlas-footer"><strong>Chạm bản đồ hoặc chọn địa danh</strong><button class="primary" disabled>Đi tới</button></div></div>`)
   const root=document.querySelector('.atlas')
   const canvas=root.querySelector('canvas'),list=root.querySelector('.stops')
   const start=root.querySelector('.primary'),title=root.querySelector('strong')
   const free=root.querySelector('.free-point')
   let pins=paint(canvas,pos,yaw,queue,visited,atlasCenter)
   free.onchange=()=>{
     pins=paint(canvas,pos,yaw,queue,visited,atlasCenter,free.checked?freePoint:null)
     title.textContent=free.checked?'Chạm vào nơi bạn muốn đến':'Chạm bản đồ hoặc chọn địa danh'
     start.disabled=true
     start.textContent='Đi tới'
     for(const el of list.children)el.setAttribute('aria-pressed','false')
   }
   const names=p=>p.name+(p.id.endsWith('-left')?' · Trái':p.id.endsWith('-right')?' · Phải':'')
   const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d')
   function select(p,fromMap,point){
     if(p)free.checked=false
     const nearby=p&&proximity(p)<=1
     const route=nearby?[]:plan(p?p.arrival:point)
     pins=paint(canvas,pos,yaw,route??[],visited,atlasCenter,p??(free.checked?freePoint:null))
     title.textContent=p?names(p):'Điểm đã chọn'
     start.disabled=!route
     const legs=vehicle&&route?legsFor(route):[]
     const pickup=legs.some(Boolean)
     if(vehicle&&route?.length){
       title.textContent+=' · '+(!pickup?'Chỉ đi bộ':legs.every(Boolean)?vehicle:vehicle+' và đi bộ')
     }
     start.textContent=!route?'Không có đường':nearby?'Khám phá':pickup?'Gọi '+vehicle.toLowerCase():vehicle?'Đi bộ':'Đi tới'
     start.onclick=()=>p?choose(p):choosePoint(point,route)
     if(fromMap){search.value='';filter()}
     for(const el of list.children){
       const active=el.dataset.id===p?.id
       el.setAttribute('aria-pressed',String(active))
       if(active&&fromMap)list.scrollTop=el.offsetTop-list.clientHeight/2
     }
   }
   const search=root.querySelector('.directory input')
   function filter(){
     const q=fold(search.value.trim())
     for(const el of list.children)el.hidden=!fold(el.textContent).includes(q)
     list.classList.toggle('empty',!list.querySelector('button:not([hidden])'))
   }
   search.oninput=filter
   for(const p of [...places].sort((a,b)=>a.name.localeCompare(b.name,'vi'))){
     const el=document.createElement('button')
     el.textContent=(visited.has(p.id)?'✓ ':pieces.includes(p.id)?'◆ ':'')+names(p)
     el.dataset.id=p.id
     el.onclick=()=>select(p,false)
     list.append(el)
   }
   canvas.onclick=e=>{
     const box=canvas.getBoundingClientRect()
     const x=(e.clientX-box.left)*canvas.width/2/box.width
     const y=(e.clientY-box.top)*canvas.height/2/box.height
     const dist=p=>Math.hypot(x-p.x,y-p.y)
     if(!free.checked&&pins.length){
       const pin=pins.reduce((a,b)=>dist(a)<dist(b)?a:b)
       if(dist(pin)<Math.max(10,4600/box.width))return select(pin.place,true)
     }
     const point=landing([bounds.left+x/atlasScale,bounds.top+y/atlasScale])
     if(point)select(null,true,point)
   }
 }
 return draw
}
