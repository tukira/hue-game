const bindings=new Map([
 ['shift','run'],['w','up'],['arrowup','up'],['s','down'],['arrowdown','down'],
 ['a','left'],['arrowleft','left'],['d','right'],['arrowright','right']
])

export function movementControls(pad,dialog){
 const held=new Map(),taps=new Set()
 const buttons=[...pad.querySelectorAll('button')]
 function paint(){
   const active=new Set(held.values())
   for(const b of buttons)b.classList.toggle('pressed',active.has(b.dataset.dir))
 }
 function press(id,dir){
   held.set(id,dir)
   taps.add(dir)
   paint()
 }
 function release(id){
   if(held.delete(id))paint()
 }
 function clear(){
   held.clear()
   taps.clear()
   paint()
 }
 addEventListener('keydown',e=>{
   const dir=bindings.get(e.key.toLowerCase())
   if(!dir||dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable]'))return
   if(dir!=='run')e.preventDefault()
   if(!e.repeat)press(e.code||e.key,dir)
 })
 addEventListener('keyup',e=>release(e.code||e.key))
 addEventListener('blur',clear)
 document.addEventListener('visibilitychange',clear)
 for(const button of buttons){
   button.onpointerdown=e=>{
     if(e.button!==0)return
     e.preventDefault()
     button.setPointerCapture(e.pointerId)
     press(e.pointerId,button.dataset.dir)
   }
   button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId)
   button.oncontextmenu=e=>e.preventDefault()
   button.onclick=e=>{if(e.detail===0)taps.add(button.dataset.dir)}
 }
 function direction(){
   const active=new Set([...held.values(),...taps])
   taps.clear()
   const forward=Number(active.has('up'))-Number(active.has('down'))
   const turn=Number(active.has('left'))-Number(active.has('right'))
   return {forward,turn,run:active.has('run')}
 }
 return {direction,clear}
}
