import {inRiverPark,plantBank} from './river-park.js'
import {nearWall} from './citadel.js'
import {inMoat} from './moat.js'
import {nearRoad,roadRadius} from './placement.js'

export function roadside({roads,edges,profiles,links,occupied,wet,begin,add,box,disk,cone,crown,grove,flower,leaves,roof,blooms,pine}){
 const counts={}
 for(const [index,[x,z,u,v,l2]] of roads.entries()){
   const {profile:key,a,b}=edges[index]
   const length=Math.sqrt(l2),dx=u/length,dz=v/length
   const density=profiles[key][2]
   const spacing=['lang_nghe','lang_co','sen','thien_mon'].includes(key)?.74:2.65-density
   const count=Math.max(1,Math.round(length/spacing))
   for(let j=0;j<count;j++){
     // Group avenue trees on one verge, leaving room for continuous shop fronts.
     const avenue=key==='imperial'||key==='boulevard'||key==='song_huong'
     const side=avenue?(index%4<2?1:-1):((index+j)%2?1:-1)
     const along=length*(j+.5)/count
     const end=along<length/2?a:b
     const shared=links.get(end).some(arm=>arm.profile!==key)
     const transition=shared&&Math.min(along,length-along)<.8&&count>2
     const radius=transition?.14:.214
     for(const offset of [.61,.82,-.61,-.82]){
       const X=x+along*dx+side*offset*dz,Z=z+along*dz-side*offset*dx
       if(inRiverPark(X,Z)||nearWall(X,Z,radius)||inMoat(X,Z)||nearRoad(roads,X,Z,roadRadius+radius))continue
       const water=wet(X,Z)
       if(water&&key!=='sen')continue
       if(occupied.some(([p,q,r])=>Math.hypot(X-p,Z-q)<r+radius))continue
       occupied.push([X,Z,radius])
       begin(X,Z,3.35)
       const yaw=Math.atan2(-dz,dx)
       const put=(g,c,s,y,t,w,h,d,r=0,tilt=0)=>add(g,c,X+dx*s-dz*t,y,Z+dz*s+dx*t,w,h,d,yaw+r,tilt)
       if(transition&&!water){
         put(leaves,0x829156,0,.095,0,.26,.23,.22)
         put(flower,0xffefb8,.04,.16,.03,.098,.1,.098)
         break
       }
       counts[key]=(counts[key]||0)+1
       switch(key){
         case 'imperial':
         case 'boulevard':{
           const red=key==='boulevard'
           put(disk,0x77513d,0,.29,0,.062,.58,.062)
           put(leaves,red?0x498059:0x566e3d,0,.58,0,.68,.52,.67)
           const petals=(j+index)%2?0xff86ac:0xffcd12
           for(let i=0;i<17;i++){
             const angle=i*2.4,radius=.07+.21*Math.sqrt(i/16)
             const y=.836-.147*(i/16)
             put(blooms,petals,radius*Math.sin(angle),y,radius*Math.cos(angle),.103,.098,.103,angle,.24+.63*i/16)
           }
           break
         }
         case 'song_huong':
           for(const s of [-.135,.135]){
             put(box,0x414f43,s,.06,0,.027,.12,.128)
             put(box,0x414f43,s,.166,Math.sign(side*offset)*-.071,.024,.166,.024)
           }
           for(const t of [-.056,0,.056])put(box,0xa35b35,0,.125,t,.38,.023,.049)
           for(const y of [.178,.236])put(box,0x894627,0,y,Math.sign(side*offset)*-.072,.38,.05,.024)
           break
         case 'nha_vuon':
           for(const s of [-.12,.12])put(box,0x97663a,s,.174,0,.035,.35,.035)
           put(roof,0x376355,0,.34,0,.4,.105,.23)
           put(box,0x5d823e,0,.085,0,.38,.17,.15)
           break
         case 'thien_mon':
           put(grove,0xffffff,.07,0,0,.41,.58,.41)
           put(disk,0x717767,-.113,.09,0,.074,.18,.074)
           put(box,0xf53b46,-.113,.218,0,.082,.083,.082)
           put(cone,0x475749,-.113,.294,0,.151,.078,.151)
           break
         case 'lang_tam':
           put(disk,0x745039,0,.32,0,.05,.64,.05)
           for(let i=0;i<3;i++)put(pine,[0x234f47,0x366351,0x527959][i],0,.44+.16*i,0,.42-i*.073,.44-i*.055,.42-i*.073)
           break
         case 'lang_nghe':
           put(box,0x84462e,0,.082,0,.39,.042,.17)
           for(const s of [-.14,.14])put(box,0x67412a,s,.035,0,.03,.07,.14)
           for(const s of [-.12,0,.12]){
             put(disk,0xdeac55,s,.126,0,.067,.067,.067)
             const color=s<0?0xc22b43:s>0?0xd74575:0xff9f21
             for(let i=0;i<24;i++){
               const azimuth=i*Math.PI/12
               const tilt=i%2?.54:.32,reach=.099*Math.sin(tilt)
               put(disk,color,s+reach*Math.sin(azimuth),.13+.099*Math.cos(tilt),reach*Math.cos(azimuth),.013,.198,.013,azimuth,tilt)
             }
           }
           break
         case 'lang_co':
           put(box,0x506c34,0,.065,0,.38,.13,.145)
           for(let i=-2;i<=2;i++)put(leaves,0x829342,i*.072,.139,0,.126,.112,.166,i)
           put(disk,0x927752,0,.36,0,.033,.72,.033)
           for(let i=0;i<8;i++)put(crown,0x417045,0,.69,0,.059,.054,.4,i*Math.PI/4,.34)
           break
         case 'sen':{
           const y=water?.021:.116
           if(!water)put(disk,0x43736f,0,.054,0,.34,.108,.34)
           for(const s of [-.092,0,.092]){
             put(disk,0x798f4e,s,y,s*.45,.174,.015,.118)
             put(flower,0xffefed,s,y+.011,s*.45,.106,.161,.106)
           }
           break
         }
         case 'le_hoi':
           put(disk,0x953630,0,.301,0,.027,.602,.027)
           put(box,0xd18c3a,0,.556,0,.38,.025,.031)
           for(const s of [-.146,0,.146]){
             put(disk,0xd4a149,s,.526,0,.009,.06,.009)
             put(crown,0xf53b46,s,.435,0,.096,.135,.096)
             put(disk,0xffc442,s,.345,0,.014,.055,.014)
           }
           put(cone,0xe4b765,0,.612,0,.4,.124,.4)
       }
       break
     }
   }
 }
 plantBank({roads,occupied,wet,begin,add,disk,leaves,blooms})
 return counts
}
