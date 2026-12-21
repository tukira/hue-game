import {imperialFloor} from './imperial.js'
import {atKien,kienSite} from './kien-trung.js'
import {atThaiHoa,thaiHoaSite} from './thai-hoa.js'
import {atPalace,palaceSite} from './an-dinh.js'
import {atCam,camSite} from './phu-cam.js'
import {atTu,tuSite} from './tu-lang.js'
import {atDamTemple,withinDamTemple,damTempleSite} from './tu-dam.js'
import {atMu,withinMu,muSite} from './thien-mu.js'
import {atGiao,giaoSite} from './nam-giao.js'
import {atXuong,xuongSite} from './xuong-lang.js'
import {atTho,thoSite} from './thien-tho.js'
import {atUng,ungSurface} from './ung-plan.js'
import {siteSurface,atHieu} from './hieu-plan.js'
import {createMinimap} from './minimap.js'
import {createTerrain} from './terrain.js'
import {waterFeatures} from './water.js'
import {inMoat} from './moat.js'
import {waters,nodes,spawn} from './map.js'

// Replace the element because a WebGL canvas cannot switch context types.
export function createFlatScene(original,button){
 const canvas=original.cloneNode(false)
 canvas.setAttribute('aria-label','Bản đồ Huế 2D')
 original.replaceWith(canvas)
 const rivers=waterFeatures(waters)
 const wet=(x,z)=>inMoat(x,z)||rivers.some(r=>r.contains(x,z))
 const houses=[]
 const kien=kienSite(()=>0)
 const thai=thaiHoaSite(()=>0)
 const dinh=palaceSite(()=>0)
 const cam=camSite(()=>0)
 const tu=tuSite(()=>0)
 const temple=damTempleSite(()=>0)
 const mu=muSite()
 const giao=giaoSite(()=>0)
 const xuong=xuongSite(()=>0,false)
 const tho=thoSite(()=>0,false),ung=ungSurface(false),hieu=siteSurface(()=>0,false)
 const drawMinimap=createMinimap(button,houses)
 let center=nodes[spawn],scale=70,yaw=Math.PI,previous=''
 const screen=([x,z])=>[innerWidth/2+(x-center[0])*scale,innerHeight/2+(z-center[1])*scale]
 function paint(pos,queue,visited){
   const state=[innerWidth,innerHeight,scale,...pos,yaw,...queue,visited.size].join()
   if(previous===state)return
   previous=state
   if(canvas.width!==innerWidth*2||canvas.height!==innerHeight*2){
     canvas.width=innerWidth*2
     canvas.height=innerHeight*2
     canvas.style.width='100vw'
     canvas.style.height='100vh'
   }
   drawMinimap.paintWorld(canvas,pos,yaw,queue,visited,scale)
 }
 return {
   atKien,atThaiHoa,atPalace,atCam,atTu,atDamTemple,atMu,atGiao,atXuong,atTho,atUng,atHieu,terrain:createTerrain(new Map(),houses,wet,(x,z)=>withinDamTemple(x,z)?temple.sample(x,z):withinMu(x,z)?mu.sample(x,z):imperialFloor(x,z)!==undefined?imperialFloor(x,z):atKien(x,z)?kien.sample(x,z):atThaiHoa(x,z)?thai.sample(x,z):atPalace(x,z)?dinh.sample(x,z):atCam(x,z)?cam.sample(x,z):atTu(x,z)?tu.sample(x,z):atGiao(x,z)?giao.sample(x,z):atXuong(x,z)?xuong.sample(x,z):atTho(x,z)?tho.sample(x,z):atUng(x,z)?ung.sample(x,z):hieu.sample(x,z)),houses,anchors:{},gates:{},heights:{},
   screen,paint,drawMinimap,diorama:true,get yaw(){return yaw},
   groundPoint:(x,y)=>[center[0]+(x-innerWidth/2)/scale,center[1]+(y-innerHeight/2)/scale],
   zoom(factor){scale=Math.max(15,Math.min(180,scale/factor))},
   reset(){},route(){},
   steer(turn,dt,guide){yaw=guide??(yaw+turn*dt*2.15);return yaw},
   draw(pos,walking,following){
     if(walking&&following)yaw=Math.atan2(pos[0]-center[0],pos[1]-center[1])
     center=pos
   }
 }
}
