export const modes=[
 {name:'Đi bộ',speed:1},
 {name:'Xích lô',speed:1.75},
 {name:'Xe ôm',speed:3}
]

export function transportControls(panel,dialog,onChange){
 const buttons=modes.map(({name,speed},i)=>{
   const button=document.createElement('button')
   button.textContent=name
   const rate=document.createElement('span')
   rate.textContent=String(speed).replace('.',',')+'×'
   button.append(rate)
   button.title=i?'Gọi '+name.toLowerCase()+' (phím '+(i+1)+')':'Đi bộ (phím 1) · Giữ Shift để chạy'
   button.setAttribute('aria-keyshortcuts',String(i+1))
   button.onclick=()=>onChange(i)
   panel.append(button)
   return button
 })
 addEventListener('keydown',e=>{
   if(dialog.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable]'))return
   if(/^[123]$/.test(e.key))onChange(Number(e.key)-1)
 })
 const hint=document.createElement('small')
 hint.id='terrain-hint'
 hint.setAttribute('role','status')
 panel.append(hint)
 let previous
 return function updateTransport(surface,running,booked,ride){
   const state=[surface,!!running,booked,ride].join()
   if(state===previous)return
   previous=state
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===ride)))
   buttons[0].lastChild.textContent=running?'1,25×':'1×'
   const afloat=surface==='water'
   buttons[0].firstChild.textContent=afloat?'Đạp vịt':'Đi bộ'
   hint.textContent=afloat?'Lên bờ để đi bộ':booked?(ride?'Đang đi '+modes[ride].name.toLowerCase():'Đi bộ theo lộ trình'):''
 }
}
