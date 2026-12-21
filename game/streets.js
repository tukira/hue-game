import {character} from './street-character.js'
import {inRiverPark} from './river-park.js'
import {nearWall,inPalace} from './citadel.js'
import {clearRoads,nearRoad,dryPlot,roadRadius,setback} from './placement.js'
// Lay out frontages parallel to each street, keeping junctions and landmark entrances open.
export const houseScale=.74
export function streets({edges,profiles,begin,add,roads,wet,occupied,box,disk,roof,crown}){
 const walls=[0xe0b978,0xf0d6a6,0xc88956,0xcfb681,0xf1cf8c]
 const tiles=[0x8a4430,0x314e49,0xad6f39,0x5e633c]
 const plots=[],lots=[],lamps=[]
 const lampOffset=roadRadius+setback+.036
 // Street-facing awnings project .377 units from the house centre.
 const houseOffset=.65
 for(const [index,edge] of roads.entries()){
   const [x,z,u,v,len2]=edge,len=Math.sqrt(len2)
   const key=edges[index].profile,[kind,,density]=profiles[key]
   const district=character(edges[index])
   // Existing landmark meshes define the sightlines on bridge decks and in court.
   if(['arch','steel','concrete','lookout','crest','imperialGate','pond','court','east','west'].includes(district)
     && !edges[index].name.startsWith('Lối') && edges[index].name!=='Đường không tên 43')continue
   const shops=['market','tea','rice','food','craft'].includes(district)
   const garden=district==='garden'||district==='temple'
   const boulevard=['avenue','city','campus','highway','school','junction','canal'].includes(district)
   const dx=u/len,dz=v/len
   for(const side of [-1,1]){
     const angle=Math.atan2(-side*dz,side*dx)
     let scale=1,center=0
     const put=(g,c,s,y,t,w,h,d)=>{
       const offset=scale===1?t:houseOffset+(t-.565)*scale
       const along=center+(s-center)*scale
       add(g,c,x+along*dx+offset*dz*side,y*scale,z+along*dz-offset*dx*side,w*scale,h*scale,d*scale,angle)
     }
     for(let s=.51;s<len-.42;s+=district==="highway"?3.6:kind==="walk"?2.45:1.55){
       const a=x+s*dx+lampOffset*dz*side,b=z+s*dz-lampOffset*dx*side
       if(boulevard&&!clearRoads(roads,a,b,.059,.02,angle))continue
       if(inRiverPark(a,b)||nearWall(a,b,.065)||inPalace([a,b])||!dryPlot(wet,a,b,.035,.035,angle)||nearRoad(roads,a,b,roadRadius+.035)||occupied.some(([p,q,r])=>Math.hypot(a-p,b-q)<r+.04))continue
       // Two adjacent streets can nominate the same rounded corner.
       if(lamps.some(([p,q])=>(p-a)**2+(q-b)**2<.46**2))continue
       lamps.push([a,b])
       const lamp=begin(a,b,2.65)
       if(lamp?.base>0)put(disk,0x493227,s,.006,lampOffset,.041,.045,.041)
       if(boulevard){
         put(disk,0x37484a,s,.252,lampOffset,.023,.504,.023)
         put(box,0x37484a,s,.505,lampOffset,.117,.025,.039)
         put(box,0xffd18c,s,.478,lampOffset,.097,.03,.032)
         continue
       }
       put(disk,0x654120,s,.163,lampOffset,.017,.302,.017)
       for(let j=1;j<=3;j++)put(disk,0xb38b48,s,.074*j,lampOffset,.022,.009,.022)
       put(disk,0x493227,s,.065,lampOffset,.041,.09,.041)
       put(crown,0xf53b46,s,.35,lampOffset,.068,.107,.068)
       put(disk,0x713620,s,.295,lampOffset,.067,.012,.067)
       put(disk,0x713620,s,.405,lampOffset,.067,.012,.067)
       put(disk,0xd19c48,s,.416,lampOffset,.042,.012,.042)
     }
     if(["highway","field","stone","gate","park","tomb","brick","junction"].includes(district)||(!shops&&(index+side+3)%4===0))continue
     scale=houseScale
     for(let i=0,s=.42;s<len-.31;s+=shops?.47:garden?.94:.52+(.77-density)*.36,i++){
       const a=x+s*dx+houseOffset*dz*side,b=z+s*dz-houseOffset*dx*side
       if(inRiverPark(a,b)||nearWall(a,b,.48)||inPalace([a,b],.48))continue
       if(Math.hypot(a,b)<2.95||Math.hypot(a,b)>19)continue
       if(!clearRoads(roads,a,b,.29*scale,.38*scale,angle)||!dryPlot(wet,a,b,.29*scale,.38*scale,angle))continue
       if(occupied.some(([p,q,r])=>(a-p)**2+(b-q)**2<(r+.48)**2))continue
       if(lots.some(([p,q,street,bank])=>street!==index||bank!==side?
          (a-p)**2+(b-q)**2<.96**2:false))continue
       center=s
       lots.push([a,b,index,side])
       const house=begin(a,b,3.12)
       plots.push([a,b,angle])
       const style=i+index*3+side+1
       const h=district==='city'?.84:garden||district==='residential'?.34:kind==='walk'||key==='lang_tam'||style%3===0?.34:.59
       if(house?.base>0)put(box,0x896947,s,-.048,.565,.53,.11,.446)
       // A sphere wholly inside the solid walls can safely hide small distant details.
       if(house)house.solid=Math.min(.215,h/2)*scale
       const tile=garden?0x494639:district==='wall'?0x723e31:key==='lang_co'?0x76452f:key==='nha_vuon'?0x37534a:tiles[style%tiles.length]
       const paint=district==='campus'?0xa74632:garden?0xd4a468:district==='city'?0xe1d7be:walls[style%walls.length]
       put(box,paint,s,h/2,.565,.53,h,.446)
       put(box,0x3e3224,s,.126,.337,.39,.236,.015)
       for(const off of [-.126,0,.126])put(box,0xd78d53,s+off,.126,.324,.016,.236,.015)
       for(let i=-5;i<=5;i++)put(box,0xb47b42,s+i*.036,.178,.326,.008,.123,.012)
       const awning=shops?[0xb94132,0x266962,0xdf902f][style%3]:garden?tile:0xd8ae6e
       put(roof,awning,s,.26,.28,.52,.067,.18)
       if(shops){
         for(let j=-2;j<=2;j++)put(box,awning,s+j*.101,.217,.198,.064,.043,.018)
       }
       if(garden){
         for(const off of [-.186,.186]){
           put(box,0x4e733a,s+off,.06,.23,.157,.12,.068)
           put(box,0x844a32,s+off,.17,.265,.022,.34,.026)
         }
       }
       if(h>.7){
         put(box,0x305a62,s,.666,.337,.465,.143,.024)
         for(let j=-2;j<=2;j++)put(box,0xf6eccd,s+j*.091,.667,.321,.015,.15,.018)
         put(box,0xffe6bc,s,.563,.31,.535,.035,.109)
       }
       put(box,0xffe6a3,s,.24,.197,.52,.021,.018)
       if(h>.4){
         for(const off of [-.117,.117]){
           put(box,0x285472,s+off,.424,.339,.142,.171,.021)
           put(box,0xfff0cc,s+off,.424,.322,.012,.171,.016)
         }
         put(box,0xffe1b5,s,.326,.316,.535,.035,.114)
         put(box,0x345349,s,.372,.26,.52,.026,.015)
       }
       // Windows and sill courses on the garden side and exposed end walls.
       put(box,0xd78d53,s,.058,.565,.54,.086,.455)
       for(const y of h>.4?[.18,.456]:[.18]){
         for(const offset of [-.128,.128]){
           put(box,0x356171,s+offset,y,.791,.115,.126,.014)
           put(box,0xffe6b6,s+offset,y-.068,.797,.149,.019,.027)
         }
         for(const end of [-1,1]){
           put(box,0x325766,s+end*.267,y,.56,.014,.121,.137)
           put(box,0xffedc4,s+end*.27,y-.066,.56,.025,.02,.168)
         }
       }
       if(district==='city'){
         put(box,0xede0c5,s,h,.565,.57,.047,.492)
         put(box,0x647778,s,h+.034,.565,.48,.034,.418)
       }else put(roof,tile,s,h,.565,.577,.112,.515)
     }
   }
 }
 occupied.push(...plots.map(([x,z])=>[x,z,.48]))
 return plots
}
