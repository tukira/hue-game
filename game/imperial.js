import {waterFeatures} from './water.js'
import plan from '../data/sites/hoang-thanh.json' with {type:'json'}
import {palaceOuter,palaceInner} from './moat.js'
import {local,world,walls} from './citadel.js'

export const zones={
 court:['Triều chính','#bc5232'],royal:['Hoàng gia','#805696'],
 mothers:['Diên Thọ · Trường Sanh','#38765c'],temple:['Miếu thờ','#cd8929'],
 records:['Hành chính · Lưu trữ','#495d8d'],water:['Thủy hệ','#328999'],
 walls:['Cổng và tường nội cung','#876754']
}
export const layers={destroyed:true,tint:false,...Object.fromEntries(Object.keys(zones).map(k=>[k,true]))}
export const visible=a=>layers[a.zone]&&(a.status!=='destroyed'||layers.destroyed)
export const entries=plan.objects.map(p=>{
 const [x,z]=world(p.u,-p.d),r=(45+p.yaw)*Math.PI/180
 const w=p.length??p.scale*p.w,d=p.depth??p.scale*p.h
 return {...p,x,z,r,width:w,depth:d,cos:Math.cos(r),sin:Math.sin(r)}
})
export const replacements=new Map(entries.filter(a=>a.id).map(a=>[a.id,a]))
export const watersInCourt=new Set([...plan.ponds.map(p=>p.id),'Hồ Thái Dịch Tây','Hồ Thái Dịch Đông','Sông Ngự Hà','Hồ Tàng Thư'])
export function imperialSite(ground){
 const objects=entries.map(a=>({...a,y:a.asset==='cau'?.04:ground(a.x,a.z)+a.elevation,
    u:a.width/a.w,depthUnit:a.depth/a.h,vertical:a.scale}))
 const trees=plan.groves.map(({u,d,height})=>[...world(u,-d),height])
 const ramps=plan.paths.flatMap(({points,width})=>points.slice(1).map(([u,d],i)=>{
   const [a,b]=points[i]
   return {start:world(a,-b),end:world(u,-d),width,landing:true,h:.013}
 }))
 return {objects,unit:.03,folder:'hoang_thanh',trees,cuts:[],areas:[],lakes:[],ramps,middle:world(0,-5),radius:18}
}
const pools=waterFeatures(plan.ponds)
export function imperialFloor(x,z){
 const [east,v]=local(x,z)
 if(v>-.4||v< -12.9||east< -4.1||east>6.9)return
 for(const a of entries){
   if(!visible(a))continue
   const u=Math.abs((x-a.x)*a.cos-(z-a.z)*a.sin)
   const d=Math.abs((x-a.x)*a.sin+(z-a.z)*a.cos)
   if(u>a.width/2+.019||d>a.depth/2+.019)continue
   if(a.asset==='cau'||a.asset==='trung_dao'||a.asset==='san_gach')return a.elevation
   if(['cong','cua_noi','dai_cung_mon'].includes(a.asset)){
     if(u<1.53*a.scale)return a.asset==='dai_cung_mon'?.046:.028
   }
   return null
 }
 if(layers.water&&pools.some(p=>p.contains(x,z)))return null
}
export function paintImperial(ctx){
 for(const a of entries){
   if(!visible(a)||a.asset==='san_gach')continue
   ctx.save();ctx.translate(a.x,a.z);ctx.rotate(-a.r)
   ctx.fillStyle=zones[a.zone][1]
   ctx.fillRect(-a.width/2,-a.depth/2,a.width,a.depth)
   ctx.restore()
 }
}
export function layerPanel(modal,section,visit){
 modal('<small>Huế du ký · Đại Nội</small><h2>Hoàng Thành</h2><p>Màu trên sơ đồ phân biệt công năng. Chọn từng lớp để xem vị trí các công trình.</p><div id="imperial-plan"><svg viewBox="-4.8 -9.1 9.6 10.4" aria-label="Sơ đồ Hoàng Thành nhìn từ Ngọ Môn"></svg><div></div></div><p id="imperial-key"></p>')
 const svg=section.querySelector('#imperial-plan svg'),key=section.querySelector('#imperial-key')
 const select=document.createElement('select')
 select.setAttribute('aria-label','Điểm tham quan Hoàng Thành')
 select.onchange=()=>{
   const a=entries[Number(select.value)]
   if(select.value==='')return
   if(!visit(a))key.textContent='Chưa tìm được đường đi. Hãy thử từ sân Thái Hòa.'
 }
 section.querySelector('#imperial-plan').after(select)
 function draw(){
   select.replaceChildren(new Option('Đi bộ đến công trình…',''))
   entries.forEach((a,i)=>{
     if(visible(a)&&a.status!=='estimated'&&!['san_gach','tuong'].includes(a.asset)&&a.name!=='Dãy nhà phụ')select.add(new Option(a.name+(a.status==='destroyed'?' · khối giả định':''),i))
   })
   svg.innerHTML=imperialDiagram()
 }
 for(const [id,[name,color]] of Object.entries({...zones,destroyed:['Khối đã mất','#95674c'],tint:['Tô màu mô hình','#456448']})){
   const row=document.createElement('label')
   row.innerHTML='<input type="checkbox" '+(layers[id]?'checked':'')+'><i style="background:'+color+'"></i>'+name
   row.firstChild.onchange=e=>{
     layers[id]=e.target.checked
     key.textContent=[...new Set(entries.filter(a=>a.zone===id&&!['tuong','san_gach'].includes(a.asset)).map(a=>a.name))].join(' · ')
     draw()
     window.dispatchEvent(new Event('imperial-change'))
   }
   section.querySelector('#imperial-plan div').append(row)
 }
 draw()
 key.textContent='Trục chính từ Ngọ Môn qua Thái Hòa, Đại Cung Môn, Cần Chánh, Càn Thành và Khôn Thái đến Kiến Trung. Cơ Hạ nằm về phía đông bắc. Các vị trí phục dựng là ước lượng.'
}
export function imperialDiagram(){
 const out=[]
 const polygon=points=>points.map(p=>local(...p).map(n=>n.toFixed(4)).join(',')).join(' ')
 function box(u,d,w,h,color,yaw=0,title='',lost=false){
   out.push(`<rect transform="translate(${u} ${-d}) rotate(${-yaw})" x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="${color}" ${lost?'fill-opacity=".55" stroke="'+color+'" stroke-width=".017" stroke-dasharray=".04 .025"':''}><title>${title}</title></rect>`)
 }
 if(layers.water)out.push(`<path fill-rule="evenodd" fill="#70babb" d="M${polygon(palaceOuter)}Z M${polygon(palaceInner)}Z"/>`)
 box(0,4.075,7.5,8.15,'#d7dfb4')
 for(const w of walls.filter(w=>w.inner)){
   const [u,v]=local(w.x,w.z)
   box(u,-v,w.w*2,.09,'#63574a',w.r*180/Math.PI-45)
 }
 for(const p of plan.paths)out.push(`<polyline points="${p.points.map(([x,d])=>x+','+(-d)).join(' ')}" fill="none" stroke="#fff1d2" stroke-width="${p.width}"/>`)
 for(const s of [-1,1])box(s*2.14,4.09,.135,7.65,'#fff1d2')
 for(const d of [1.3571,5.99])box(0,d,4.29,.115,'#fff1d2')
 if(layers.water)for(const p of plan.ponds)out.push(`<polygon points="${polygon(p.outline)}" fill="#70babb"><title>${p.id}</title></polygon>`)
 for(const a of plan.groves)out.push(`<circle cx="${a.u}" cy="${-a.d}" r="${a.height*.32}" fill="#769756"/>`)
 for(const a of entries.filter(visible))if(a.asset==='san_gach')box(a.u,a.d,a.width,a.depth,'#ebc4a4')
 if(layers.court){
   box(0,0,1.55,.47,zones.court[1],0,'Ngọ Môn')
   box(0,1.48,1.08,.72,'#f5e1c4')
 }
 for(const a of plan.existing){
   const court=a.id==='dienthaihoa',zone=court?'court':'royal'
   if(layers[zone])box(a.u,a.d,a.w*a.scale,a.h*a.scale,zones[zone][1],0,court?'Thái Hòa':'Kiến Trung')
 }
 for(const a of entries.filter(visible))if(a.u<4&&a.asset!=='san_gach')box(a.u,a.d,a.width,a.depth,zones[a.zone][1],a.yaw,a.name,a.status==='destroyed')
 return out.join('')
}
