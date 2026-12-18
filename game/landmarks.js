import * as T from 'three'
import {westWaterGate} from './citadel.js'
import {thanhLong} from './thanh-long.js'
import {gateOpening} from './placement.js'

const ball=new T.SphereGeometry(.5,12,8)
const oct=new T.CylinderGeometry(.5,.5,1,8,1,false,Math.PI/8)
const eave=new T.CylinderGeometry(.32,.5,1,8,1,false,Math.PI/8)
const arch=new T.Shape()
arch.moveTo(-.5,0)
arch.absellipse(0,0,.5,.92,Math.PI,0,true)
arch.lineTo(.5,1)
arch.lineTo(-.5,1)
arch.closePath()
const vault=new T.ExtrudeGeometry(arch,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
const cream=0xecd2a1,gold=0xdba14c,red=0x953824,jade=0x305b50,slate=0x444945,
 stone=0x89745a,clay=0x995435,wood=0x582e20,ink=0x285472,water=0x487169
const sides=[-1,1]
const gates={
 tranbinhmon:[0x937765,0],cuahau:[0x977260,1],cuaketrai:[0xa57250,1],
 cuaanhoa:[0x986952,2],cuadongba:[0xb87048,2],cuachanhtay:[0x967565,1],
 cuathuongtu:[0xb56843,2],cuangan:[0xb66444,2],cuahuu:[0x97766a,1],
 cuaquangduc:[0xb37754,2],cuanhado:[0x97644c,1]
}

// Dimensions are fractions of the reserved plot scale. Local +Z faces the street.
export function pavilion(part,{box,disk,cone,roof},{id}){
 const block=(...args)=>part(box,...args)
 function steps(y,z,w,n,x=0,c=cream){
   for(let i=0;i<n;i++){
     const h=y*(i+1)/n
     block(c,x,h/2,z-i*.022,w,h,.024)
   }
 }
 function opening(x,y,z,w,h){
   for(const [color,f,d] of [[cream,1,0],[ink,.78,.009]]){
     block(color,x,y+h*.33,z+d,w*f,h*.66,.014)
     part(ball,color,x,y+h*.66,z+d,w*f,h*.66*f,.017)
   }
   block(wood,x,y+h*.41,z+.019,.008,.82*h,.009)
 }
 function cap(x,y,z,w,d,c,pitch=Math.min(.135,w*.22)){
   block(wood,x,y,z,w*.94,.027,d*.94)
   block(cream,x,y+.015,z,w,.011,d)
   part(roof,c,x,y+.022,z,w,pitch,d)
   block(gold,x,y+.024+pitch,z,w*.71,.016,.026)
   for(const s of sides){
     part(cone,gold,x+s*w*.338,y+.042+pitch,z,.026,.045,.026)
     if(w>.45)for(let i=0;i<6;i++){
       const a=i/5
       part(ball,gold,x+s*w*(.245+.119*a),y+pitch+.032+.029*a*a,z,.024,.021,.022)
     }
   }
 }
 function hall(x,y,z,w,d,h,c,bays=5,open=false){
   block(stone,x,y+.012,z,w*.96,.024,d*.96)
   if(!open){
     block(wood,x,y+h/2,z,w*.79,h,d*.56)
     for(let i=0;i<bays;i++){
       const a=x+w*.76*((i+.5)/bays-.5)
       block(ink,a,y+h*.49,z+d*.29,w*.57/bays,h*.72,.012)
       block(gold,a,y+h*.49,z+d*.31,.006,h*.72,.008)
       block(red,a,y+h*.68,z+d*.31,w*.62/bays,.012,.01)
     }
   }
   for(let i=0;i<=bays;i++)for(const s of sides){
     const a=x+w*.82*(i/bays-.5),b=z+s*d*.39
     part(disk,open?0xaa753d:red,a,y+h/2,b,.022,h,.022)
     if(open){
       for(const t of [.32,.68])part(disk,0xe3bd78,a,y+h*t,b,.026,.008,.026)
     }
     part(disk,cream,a,y+.03,b,.03,.026,.03)
     block(gold,a,y+h-.024,b,.038,.018,.036)
   }
   cap(x,y+h,z,w,d,c)
   if(w>.45)for(const s of sides)part(ball,0xff3754,x+s*w*.35,y+h-.044,z+d*.45,.041,.064,.041)
 }
 function tree(x,z,h,y=0){
   part(disk,wood,x,y+h*.35,z,.028,h*.7,.028)
   for(let i=0;i<3;i++)part(cone,i===2?0x879256:jade,x,y+h*(.53+i*.17),z,.17-i*.03,h*.48,.17-i*.03)
 }
 function pond(){
   part(disk,water,0,.013,0,1.1,.026,.57)
   for(let i=0;i<16;i++){
     const a=i*2.4,x=.45*Math.cos(a),z=.22*Math.sin(a)
     part(disk,0x85924f,x,.033,z,.09,.009,.06)
     if(i%3===0)part(ball,0xeda688,x,.054,z,.04,.045,.04)
   }
 }
 function tower(x,z,y,w,h,n){
   for(let i=0;i<n;i++){
     const a=w*(1-.07*i),b=y+h*i
     part(oct,0xc17c59,x,b+h*.4,z,a*.8,h*.8,a*.8)
     opening(x,b+.02,z+a*.37,a*.24,h*.53)
     part(oct,cream,x,b+h*.73,z,a,.017,a)
     part(eave,slate,x,b+h*.88,z,a,h*.24,a)
   }
   part(cone,gold,x,y+h*n+.059,z,.048,.125,.048)
 }

   if(id==='kydai'){
     // Keep the fallback on the same broad, low footprint as the Blender model.
     const emit=part
     part=(g,c,x,y,z,w,h,d)=>emit(g,c,x*1.43,y*.39,z*.74,w*1.43,h*.39,d*.74)
     for(let i=0;i<3;i++){
       part(box,0x625455,0,.07+i*.14,0,.67-i*.12,.14,.56-i*.1)
       part(box,0xb49875,0,.14+i*.14,0,.69-i*.12,.019,.58-i*.1)
     }
     part(disk,0x26227b,0,.86,0,.035,.94,.035)
     part(box,0xe60e30,.17,1.2,0,.34,.21,.012)
     const star=new T.Shape()
     for(let j=0;j<10;j++){
       const t=j*Math.PI/5,l=j%2?.025:.063
       star[j?'lineTo':'moveTo'](l*Math.sin(t),l*Math.cos(t))
     }
     const emblem=new T.ShapeGeometry(star)
     part(emblem,gold,.17,1.2,.009,.32,1,1)
     part(emblem.clone().rotateY(Math.PI),gold,.17,1.2,-.009,.32,1,1)
     return
   }
 if(id==='ngomon'){
   const pier=(1.24-gateOpening)/2
   for(const s of sides){
     const x=s*(gateOpening+pier)/2
     block(0xa36747,x,.125,0,pier,.25,.5)
     block(stone,x,.022,0,pier,.044,.53)
     for(const t of sides)opening(x,.003,t*.256,.148,.176)
     block(cream,s*(gateOpening/2+.011),.11,.255,.022,.22,.022)
   }
   block(0xa36747,0,.231,0,1.24,.052,.5)
   block(cream,0,.265,0,1.29,.025,.55)
   for(const s of sides){
     for(let i=-16;i<=16;i++)block(cream,i*.039,.301,s*.267,.009,.054,.011)
     block(cream,0,.33,s*.267,1.26,.009,.013)
     block(gold,0,.239,s*.254,.134,.032,.011)
   }
   hall(0,.277,0,.695,.57,.17,gold,5,true)
   hall(0,.538,0,.52,.409,.126,gold,5,true)
   for(const s of sides){
     hall(s*.51,.277,.035,.337,.47,.136,jade,3,true)
     hall(s*.51,.47,.035,.265,.33,.09,jade,3,true)
   }
   return
 }
 if(id==='dongthanhthuyquan'||id==='taythanhthuyquan'){
   part(thanhLong(id==='taythanhthuyquan'?westWaterGate:undefined),0xffffff,0,-.03,0,1,1,1)
   return
 }
 if(gates[id]){
   const canal=id.endsWith('thuyquan'),[brick,levels]=gates[id]??[stone,0]
   const span=canal?.49:gateOpening+.04,wall=(1.1-span)/2
   if(canal)block(water,0,.012,0,span,.024,.61)
   for(const s of sides){
     const x=s*(span+wall)/2
     block(brick,x,.166,0,wall,.332,.422)
     block(slate,x,.026,0,wall,.052,.446)
     for(let j=0;j<5;j++)block(0x754c45,x,.065+j*.05,.212,wall,.005,.006)
     block(cream,s*(span/2+.014),.082,.219,.028,.164,.024)
   }
   part(vault,cream,0,canal?.164:.215,0,span,canal?.126:.075,.44)
   block(brick,0,.311,0,span,.042,.422)
   block(slate,0,.34,0,1.126,.023,.47)
   for(let i=-8;i<=8;i++)block(brick,i*.065,.373,.196,.045,.052,.038)
   if(levels){
     block(brick,0,.433,0,.52,.17,.328)
     for(let i=-1;i<=1;i++)opening(.146*i,.359,.17,.084,.127)
     cap(0,.522,0,.63,.417,slate,.075)
     if(levels===2)hall(0,.578,0,.418,.32,.115,clay,3,true)
   }
   return
 }
 if(id==='chuathienmu'){
   part(oct,stone,0,.046,0,.54,.092,.54)
   tower(0,-.035,.092,.45,.178,7)
   steps(.092,.268,.185,5)
   for(const s of sides){
     part(disk,stone,s*.186,.18,.18,.038,.36,.038)
     part(ball,cream,s*.186,.369,.18,.049,.049,.049)
   }
   return
 }
 if(id==='dannamgiao'){
   for(let i=0;i<3;i++){
     const g=i===2?disk:box,w=[1.06,.73,.407][i],d=.55-i*.07
     part(g,[stone,0xe5bc62,slate][i],0,.045+i*.09,0,w,.09,d)
     part(g,cream,0,.09+i*.09,0,w+.022,.014,d+.02)
   }
   steps(.27,.296,.14,7)
   return
 }
 if(id==='doithienan'){
   part(ball,0x548c55,0,.01,0,1.96,.58,1.83)
   hall(0,.265,-.14,.65,.38,.24,clay)
   for(let i=0;i<22;i++)tree(.82*Math.cos(i*2.4),.65*Math.sin(i*2.4),.34+.09*(i%4),.14)
   return
 }
 if(id==='hothuytien'){
   part(disk,stone,0,.026,0,.71,.052,.485)
   part(ball,0x527a81,0,.167,0,.555,.443,.48)
   for(let i=0;i<40;i++){
     const t=i/39,a=t*8.6
     part(ball,0x928879,.294*Math.sin(a),.106+.477*t,.187*Math.cos(a),.143,.136,.14)
     part(cone,cream,.32*Math.sin(a),.185+.477*t,.2*Math.cos(a),.053,.104,.049)
   }
   part(ball,stone,.19,.624,-.09,.26,.187,.21)
   for(const s of sides){
     part(cone,cream,.23,.74,-.094+s*.067,.05,.19,.048)
     part(ball,gold,.12,.65,-.09+s*.087,.041,.041,.041)
   }
   for(const h of [.535,.62])part(ball,stone,.046,h,-.09,.224,.056,.142)
   return
 }
 function facade(x,y,z,w,h,rows,bays,color){
   block(color,x,y+h/2,z,w,h,.29)
   for(let j=0;j<rows;j++){
     const a=y+j*h/rows
     block(cream,x,a+h/rows,z,w+.022,.021,.319)
     for(let i=0;i<bays;i++){
       const b=x+w*((i+.5)/bays-.5)
       opening(b,a+.021,z+.15,w*.59/bays,h*.78/rows)
       block(cream,b-w*.45/bays,a+h*.5/rows,z+.153,.014,h/rows,.026)
     }
   }
 }
 function clock(y,z){
   part(ball,cream,0,y,z,.114,.114,.018)
   block(wood,0,y+.016,z+.012,.007,.039,.005)
   block(wood,.013,y,z+.012,.03,.007,.005)
 }
 if(id==='dienkientrung'||id==='cungandinh'){
   const imperial=id==='dienkientrung',h=imperial?.436:.625
   block(stone,0,.043,0,1.08,.086,.413)
   facade(0,.086,-.054,1,h,imperial?2:3,11,0xe9a64d)
   for(const i of [-1,0,1]){
     const x=i*.38,w=i?.203:.304
     facade(x,.086,.014,w,h+.069,imperial?2:3,i?2:3,0xf6c776)
     steps(.086,.286,w*.85,5,x)
     if(imperial)cap(x,h+.162,.014,w+.038,.352,i?jade:gold,.068)
     else{
       part(ball,cream,x,h+.161,.016,w,.146,.299)
       part(cone,gold,x,h+.255,.016,.037,.103,.037)
     }
   }
   for(let i=-16;i<=16;i++)block(cream,i*.031,h+.119,.089,.012,.06,.018)
   block(cream,0,h+.15,.089,1.014,.016,.028)
   return
 }
 if(['quochoc','haibatrung','gahue'].includes(id)){
   const school=id==='quochoc',station=id==='gahue'
   const color=school?0xb63028:station?0xee947a:0xe9ad54
   const h=station?.225:.39
   facade(0,0,-.106,1.023,h,station?1:2,11,color)
   cap(0,h,-.106,1.11,.366,clay,.104)
   if(school){
     for(const s of sides)block(color,s*.15,.137,.16,.084,.274,.158)
     part(vault,color,0,.155,.16,.216,.119,.158)
     block(color,0,.335,.16,.385,.126,.158)
     block(gold,0,.341,.244,.268,.056,.014)
     cap(0,.396,.16,.46,.244,clay,.082)
   }else{
     facade(0,0,.041,.341,h+.15,2,3,color)
     cap(0,h+.15,.041,.423,.361,clay,.1)
     if(station){
       block(color,0,.416,.13,.159,.157,.18)
       clock(.426,.225)
       cap(0,.5,.13,.2,.202,slate)
     }
   }
   return
 }
 if(id==='nhathophucam'){
   block(stone,0,.244,-.073,.72,.488,.38)
   for(let i=-6;i<=6;i++){
     const h=.68-.031*Math.abs(i)
     block(cream,i*.047,h/2,.132,.036,h,.057)
     block(ink,i*.047,h*.59,.164,.017,h*.64,.014)
   }
   for(const s of sides){
     const x=s*.367
     block(0xf1dfbd,x,.502,.087,.132,1.004,.225)
     for(let j=-1;j<=1;j++)block(slate,x+j*.029,.836,.204,.016,.301,.02)
     block(wood,x,1.063,.09,.015,.135,.015)
     block(wood,x,1.078,.09,.08,.012,.015)
   }
   block(wood,0,.102,.181,.261,.204,.03)
   steps(.054,.288,.59,5)
   return
 }
 if(id.startsWith('cho')){
   const east=id==='chodongba'
   facade(0,0,-.09,1,.215,1,9,east?0xd4a652:0xefcc92)
   cap(0,.215,-.09,1.09,.376,east?clay:slate,.086)
   for(let i=-5;i<=5;i++){
     const x=i*.095
     block(i%2?red:cream,x,.161,.143,.095,.028,.157)
     block(wood,x,.047,.18,.091,.09,.084)
     for(let j=-1;j<=1;j++)part(ball,[gold,jade,clay][j+1],x+j*.026,.101,.18,.035,.041,.047)
   }
   if(east){
     block(0xf5c873,0,.35,.038,.203,.441,.204)
     clock(.484,.146)
     cap(0,.563,.038,.254,.243,clay)
   }
   return
 }
 if(id==='biaquochoc'){
   steps(.107,.284,.85,6)
   block(stone,0,.055,0,1,.11,.343)
   block(0xd88653,0,.308,0,.535,.41,.122)
   block(cream,0,.304,.066,.329,.319,.02)
   block(slate,0,.302,.084,.277,.272,.02)
   cap(0,.515,0,.637,.213,clay,.095)
   for(const s of sides){
     block(0xdf885b,s*.362,.223,0,.19,.228,.106)
     block(cream,s*.455,.354,0,.061,.51,.099)
     part(cone,gold,s*.455,.652,0,.072,.118,.074)
   }
   return
 }
 if(id==='dapda'){
   block(water,0,.023,0,1.1,.046,.56)
   block(stone,0,.077,0,1.1,.087,.194)
   for(let i=-8;i<=8;i++){
     block(cream,i*.063,.17,.082,.021,.096,.022)
     part(ball,0xacebdf,i*.063,.054,.135,.074,.068,.142)
   }
   block(cream,0,.219,.082,1.062,.019,.02)
   return
 }
 if(id==='thuongbac'){
   for(const side of sides){
     tree(side*.45,-.17,.43)
     tree(side*.29,.12,.32)
   }
   tree(0,-.08,.56)
   return
 }
 if(['vuoncoha','langtuduc'].includes(id)){
   const tomb=id==='langtuduc',garden=id==='vuoncoha'
   pond()
   const x=garden?.186:-.15
   hall(x,.052,-.057,tomb?.72:.446,.332,tomb?.211:.169,tomb?clay:jade,tomb?5:3,true)
   block(wood,x,.049,.19,.115,.029,.22)
   if(tomb)cap(x,.337,-.057,.51,.23,clay,.083)
   if(garden)for(let i=0;i<5;i++)part(ball,stone,-.29+.048*i,.085,.09-.043*i,.196,i===2?.494:.29,.156)
   for(const s of sides)tree(.45*s,-.183,s===1?.438:.35)
   return
 }
 function pylon(x,z,y,h){
   block(stone,x,y+h*.5,z,.052,h,.052)
   for(const a of [0,.16,.89,1])block(cream,x,y+h*a,z,.081,.027,.081)
   part(cone,stone,x,y+h+.053,z,.069,.086,.069)
 }
 if(id==='langkhaidinh'){
   for(let i=0;i<3;i++){
     const z=.178-i*.156
     block(slate,0,.058+i*.116,-.053-i*.078,1.04-i*.105,.116,.462-i*.156)
     block(stone,0,.116+i*.116,z,.994-i*.105,.023,.024)
     for(let j=0;j<5;j++)block(0xc3b7ab,0,.116*i+.023*j+.012,z+.103-.023*j,.204,.025,.025)
     for(const s of sides)for(let j=0;j<5;j++)block(cream,s*(.13+j*.062),.14+i*.116,z,.017,.067,.017)
   }
   facade(0,.348,-.146,.699,.209,1,7,stone)
   cap(0,.556,-.146,.766,.315,slate,.083)
   for(const s of sides){
     pylon(s*.406,.027,.232,.389)
     for(let j=0;j<4;j++){
       const x=s*(.198+j*.067)
       part(eave,stone,x,.172,.122,.052,.11,.05)
       part(ball,stone,x,.247,.122,.045,.052,.045)
     }
   }
   return
 }
 if(id==='langgialong'||id==='langthieutri'||id==='langminhmang'){
   const gia=id==='langgialong',minh=id==='langminhmang'
   if(minh)pond()
   for(let i=0;i<3;i++)block(i%2?cream:stone,0,.032+i*.064,-.09,.799-i*.078,.064,.412-i*.044)
   steps(.192,.272,.207,10)
   for(const s of sides)pylon(s*.462,-.082,0,minh?.447:.556)
   if(gia){
     for(const s of sides){
       block(stone,s*.132,.257,-.083,.22,.134,.238)
       block(cream,s*.132,.332,-.083,.237,.018,.261)
     }
   }else{
     hall(0,.192,-.09,.579,.352,.164,minh?gold:slate,3,!minh)
     if(minh)hall(0,.442,-.09,.401,.289,.147,clay,3)
     else block(stone,0,.282,-.095,.141,.184,.076)
   }
   return
 }
 if(id==='chuatudam'||id==='chuaquangminh'){
   const dam=id==='chuatudam'
   hall(.101,.043,-.055,.759,.446,.238,clay)
   cap(.101,.388,-.055,.552,.319,clay)
   steps(.064,.27,.325,5,.101)
   if(dam)tower(-.399,0,0,.225,.124,7)
   else{
     tree(-.392,-.099,.461)
     for(let i=-1;i<=1;i++)cap(.104+i*.188,i?.161:.238,.225,.191,.144,jade)
     for(let i=-2;i<=1;i++)block(cream,.198+i*.188,.112,.225,.033,.224,.042)
   }
   return
 }
 // Main roof width, column height, tile, bays, open colonnade, upper width.
 const halls={
   duyetthiduong:[.885,.303,clay,5,false,.733],
   cungtruongsanh:[.816,.181,jade,5,false,0],
   dienthaihoa:[1.103,.249,gold,9,false,.91],
   cungdientho:[.948,.207,clay,7,false,.69],
   phuvanlau:[.666,.272,gold,3,true,.488],
   nghenhluongdinh:[.775,.203,gold,5,true,0],
   langducduc:[.693,.192,slate,3,false,.451],
   langdongkhanh:[.976,.219,clay,7,false,.78],
   'cuuvithancong-left':[1.096,.154,clay,7,true,0],
   'cuuvithancong-right':[1.096,.154,clay,7,true,0]
 }
 if(!halls[id])throw new Error('Thiếu mô hình '+id)
 const [w,h,c,bays,open,upper]=halls[id]
 const y=.081+h
 hall(0,.081,-.047,w,.457,h,c,bays,open)
 block(stone,0,.04,-.047,w*.961,.08,.452)
 steps(.083,.271,.286,5)
 if(upper){
   if(id==='phuvanlau'||id==='duyetthiduong')hall(0,y+.098,-.047,upper,.346,.154,c,3,open)
   else cap(0,y+.092,-.047,upper,.333,c,.114)
 }
 if(id==='nghenhluongdinh'||id==='cungtruongsanh')for(const s of sides)hall(s*.437,.044,.058,.239,.293,.156,c,2,true)
 if(id==='langducduc')for(const s of sides)pylon(.451*s,.086,0,.316)
 if(id==='langdongkhanh')for(const s of sides)part(ball,jade,.39*s,y+.161,-.047,.062,.074,.062)
}
