import {world} from './citadel.js'
import {insideWater,nearRoad,roadRadius} from './placement.js'

// From Lê Duẩn to Thương Bạc. The outer edge runs through the channel
// so the water mask can trim planting to the actual curve of the bank.
const park=[[[-7.7,3.37],[-5.7,3.42],[-2.5,4.22],[2.5,4.42],
 [5.4,4.97],[6.3,5.61],[8.4,5.08],[9.6,4.95],[9.6,7.5],
 [5.7,8.2],[-2.6,8.2],[-4.5,7.23],[-6,6.12],[-7.7,5]].map(p=>world(...p))]
export const inRiverPark=(x,z)=>insideWater(park,x,z)

export function plantBank({roads,occupied,wet,begin,add,disk,leaves,blooms}){
 // A low pair frames the steps without covering the entrance.
 for(const side of [-1,1])plant(side*1.12,7.26,.46,side<0?4:8)
 // Stagger the trees and keep the pavilion and its steps in full view.
 for(let row=0;row<7;row++)for(let col=0;col<24;col++){
   const phase=row*37+col*13
   const u=-7.55+col*.73+(row%2)*.36+.09*Math.sin(phase)
   const v=3.72+row*.61+.09*Math.cos(phase)
   const size=.49+.13*Math.sin(phase*1.7)
   if(Math.abs(u)>=1.55)plant(u,v,size,phase)
 }
 function plant(u,v,size,phase){
   const [x,z]=world(u,v)
   const radius=size*.53
   if(!inRiverPark(x,z)||wet(x,z)||wet(...world(u,v+.17)))return
   if(nearRoad(roads,x,z,roadRadius+radius)||occupied.some(([a,b,r])=>Math.hypot(x-a,z-b)<radius+r))return
   occupied.push([x,z,radius])
   begin(x,z,2.85)
   add(disk,0x775135,x,.32*size,z,.045,.64*size,.045)
   add(leaves,[0x326052,0x578052,0x839554][phase%3],x,.78*size,z,size,.91*size,size,phase)
   if(phase%4===0)for(let i=0;i<8;i++){
     const a=i*2.4,r=size*(i%2?.34:.2)
     add(blooms,phase%8?0xffcb38:0xff91ad,x+r*Math.cos(a),size*(i%2?1.09:1.2),z+r*Math.sin(a),.09,.09,.09,a,.8)
   }
 }
}
