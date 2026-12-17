import {hat} from './craft.js'
import * as T from 'three'

export const modes=[
 {name:'Đi bộ',speed:1},
 {name:'Xích lô',speed:1.75},
 {name:'Xe ôm',speed:3}
]

export function transportControls(panel,dialog,initial,onChange){
 const buttons=modes.map(({name,speed},i)=>{
   const button=document.createElement('button')
   button.textContent=name
   const rate=document.createElement('span')
   rate.textContent=String(speed).replace('.',',')+'×'
   button.append(rate)
   button.title=name+' · '+speed+'× (phím '+(i+1)+')'
   button.setAttribute('aria-keyshortcuts',String(i+1))
   button.onclick=()=>select(i)
   panel.append(button)
   return button
 })
 function select(index){
   if(buttons[index].disabled)return
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
   onChange(index)
 }
 addEventListener('keydown',e=>{
   if(dialog.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable]'))return
   if(/^[123]$/.test(e.key))select(Number(e.key)-1)
 })
 select(Number.isInteger(initial)&&modes[initial]?initial:0)
 const hint=document.createElement('small')
 hint.id='terrain-hint'
 hint.setAttribute('role','status')
 panel.append(hint)
 let previous
 function updateTransport(surface,running=false){
   const label=running?'1,25×':'1×'
   if(buttons[0].lastChild.textContent!==label)buttons[0].lastChild.textContent=label
   if(surface===previous)return
   previous=surface
   for(const button of buttons.slice(1))button.disabled=surface!=='road'
   const afloat=surface==='water'
   buttons[0].firstChild.textContent=afloat?'Đạp vịt':'Đi bộ'
   buttons[0].title=afloat?'Tự lên thuyền trên nước':'Đi bộ · 1× (phím 1) · Giữ Shift để chạy'
   hint.textContent=afloat?'Lên bờ để đi bộ':surface==='land'?'Ra đường để lên xe':''
 }
 return {updateTransport,dismount:()=>select(0)}
}

// Local +Z points forward. The passenger sits in front on the cyclo.
export function createRide(cyclo){
 const group=new T.Group(),wheels=[]
 const box=new T.BoxGeometry(),oval=new T.SphereGeometry(.5,14,10)
 const dark=0x30271e,metal=0xcaa066,red=0x9f3522,gold=0xe7b463,teal=0x24554c
 const materials=new Map()
 function part(shape,color,x,y,z,w,h,d,parent=group){
   if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.65}))
   const m=new T.Mesh(shape,materials.get(color))
   m.position.set(x,y,z)
   m.scale.set(w,h,d)
   m.castShadow=true
   parent.add(m)
   return m
 }
 function rod(color,a,b,width,parent){
   const start=new T.Vector3(...a),end=new T.Vector3(...b)
   const m=part(box,color,...start.clone().lerp(end,.5).toArray(),width,start.distanceTo(end),width,parent)
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
 }
 const radius=cyclo?.048:.04
 const tire=new T.TorusGeometry(radius*.86,radius*.14,8,24).rotateY(Math.PI/2)
 function wheel(x,z){
   const pivot=new T.Group()
   pivot.position.set(x,radius,z)
   group.add(pivot)
   wheels.push(pivot)
   part(tire,dark,0,0,0,1,1,1,pivot)
   part(oval,metal,0,0,0,.018,.022,.022,pivot)
   for(let j=0;j<5;j++){
     const y=Math.sin(j*Math.PI/5)*radius*.84,b=Math.cos(j*Math.PI/5)*radius*.84
     rod(metal,[0,y,b],[0,-y,-b],.003,pivot)
   }
 }
 function person(z,y,driver){
   const color=driver?teal:0xb63222
   part(oval,color,0,y+.031,z,.061,.084,.059)
   part(oval,0xffbc8e,0,y+.085,z,.052,.054,.052)
   if(cyclo&&!driver){
     const non=hat(.055,.037);non.position.set(0,y+.118,z);group.add(non)
   }else{
     part(oval,driver?gold:red,0,y+.101,z,.064,.046,.066)
     part(box,dark,0,y+.099,z+.029,.053,.005,.03)
   }
   for(const s of [-1,1]){
     const x=s*.03
     rod(color,[x,y+.054,z],[x,y+.029,z+(driver?.059:.031)],.014)
     rod(dark,[x*.7,y,z],[x,y-.006,z+.04],.017)
     rod(dark,[x,y-.006,z+.04],[x,y-.047,z+.046],.015)
   }
 }
 wheel(0,-.099)
 if(cyclo){
   for(const s of [-1,1]){
     wheel(s*.072,.066)
     rod(metal,[0,.048,-.099],[s*.06,.048,.066],.008)
     rod(gold,[s*.055,.064,.109],[s*.055,.116,.018],.006)
     rod(metal,[s*.054,.073,.017],[s*.054,.217,.024],.005)
   }
   part(box,red,0,.068,.064,.118,.023,.09)
   part(box,red,0,.104,.018,.116,.086,.016)
   part(box,gold,0,.033,.115,.116,.012,.059)
   const canopy=hat(.081,.037)
   canopy.scale.z=.82
   canopy.position.set(0,.232,.047)
   group.add(canopy)
   part(oval,red,0,.213,.047,.158,.014,.132)
   part(box,dark,0,.11,-.074,.042,.012,.047)
   rod(metal,[0,.048,-.099],[0,.112,-.071],.009)
   part(box,metal,0,.142,-.014,.104,.007,.008)
   person(-.074,.114,true)
   person(.063,.082,false)
 }else{
   wheel(0,.098)
   part(oval,red,0,.067,-.042,.078,.073,.185)
   part(oval,dark,0,.099,-.023,.074,.032,.17)
   part(box,red,0,.048,.042,.057,.024,.094)
   rod(metal,[0,.04,.098],[0,.14,.069],.014)
   part(oval,teal,0,.105,.079,.072,.089,.057)
   part(box,dark,0,.144,.082,.107,.008,.01)
   part(oval,0xffefb4,0,.135,.102,.042,.034,.023)
   part(box,0xff3737,0,.081,-.128,.041,.018,.012)
   person(.023,.112,true)
   person(-.056,.109,false)
 }
 return {group,roll(distance){
   for(const wheel of wheels)wheel.rotation.x+=distance/radius
 }}
}

// A small twin-pontoon pedal boat. Model coordinates use the waterline as Y=0.
export function createDuckBoat(){
 const group=new T.Group(),wake=new T.Group(),crank=new T.Group()
 group.add(wake,crank)
 const oval=new T.SphereGeometry(.5,20,12),box=new T.BoxGeometry()
 const yellow=0xedb33e,orange=0xff7716,white=0xfff6d5,blue=0x24534c,dark=0x221743
 const colors=new Map()
 function piece(color,x,y,z,w,h,d,parent=group,shape=oval){
   if(!colors.has(color))colors.set(color,new T.MeshStandardMaterial({color}))
   const m=new T.Mesh(shape,colors.get(color))
   m.position.set(x,y,z)
   m.scale.set(w,h,d)
   m.castShadow=parent!==wake
   parent.add(m)
   return m
 }
 for(const s of [-1,1]){
   piece(orange,s*.072,.014,0,.088,.058,.337)
   piece(yellow,s*.072,.04,0,.094,.069,.334)
   piece(white,s*.092,.072,-.021,.067,.053,.183).rotation.x=.17
   piece(white,s*.108,.008,-.199,.012,.006,.178,wake).rotation.y=-s*.32
   piece(white,s*.146,.008,-.298,.009,.006,.085,wake).rotation.y=-s*.32
 }
 piece(yellow,0,.041,0,.172,.051,.285)
 piece(blue,0,.073,-.044,.101,.034,.127)
 piece(blue,0,.103,-.098,.104,.091,.028)
 piece(yellow,0,.088,-.147,.11,.053,.093).rotation.x=.45
 // Raised neck and bill leave a clear view over the rider's shoulder.
 piece(yellow,0,.108,.115,.071,.165,.078).rotation.x=.15
 piece(yellow,0,.191,.127,.123,.119,.122)
 for(const s of [-1,1])piece(yellow,s*.012,.25,.114,.018,.036,.027).rotation.x=-.54
 piece(orange,0,.181,.19,.082,.031,.083)
 piece(0xe35616,0,.171,.189,.073,.018,.069)
 for(const s of [-1,1]){
   piece(dark,s*.044,.204,.166,.019,.024,.016)
   piece(white,s*.046,.209,.172,.007,.008,.006)
   piece(0xff9662,s*.053,.18,.148,.014,.017,.024)
 }
 piece(0xb63222,0,.122,-.048,.069,.092,.063)
 piece(0xffb68d,0,.181,-.048,.055,.057,.055)
 const non=hat(.056,.035);non.position.set(0,.214,-.048);group.add(non)
 crank.position.set(0,.086,.029)
 const legs=[]
 for(const s of [-1,1]){
   piece(0xa12b1e,s*.031,.135,-.016,.016,.018,.066).rotation.x=.32
   piece(dark,s*.022,0,s*.014,.031,.008,.016,crank,box)
   legs.push(piece(dark,s*.022,.095,.006,.018,.018,.052))
 }
 piece(blue,0,.121,.023,.099,.009,.012,group,box)
 return {group,roll(distance,moving){
   wake.visible=moving
   crank.rotation.x+=distance*12
   group.rotation.z=moving?.03*Math.sin(crank.rotation.x):0
   legs.forEach((leg,i)=>{
     leg.rotation.x=.25+(i?1:-1)*.32*Math.sin(crank.rotation.x)
   })
 }}
}
