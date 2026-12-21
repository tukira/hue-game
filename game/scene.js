import {buildCanalBridges} from './canal-bridges.js'
import {imperialSite,imperialFloor,replacements,entries,layers,watersInCourt,zones} from './imperial.js'
import {kienSite,atKien,point as kienPoint} from './kien-trung.js'
import {thaiHoaSite,atThaiHoa,point as thaiPoint} from './thai-hoa.js'
import {palaceSite,atPalace,point as palacePoint} from './an-dinh.js'
import {camSite,atCam,point as camPoint} from './phu-cam.js'
import {tuSite,atTu,withinTu} from './tu-lang.js'
import {atDamTemple,withinDamTemple,damTempleSite,point as templePoint} from './tu-dam.js'
import {atMu,withinMu,muSite,point as muPoint,hill,hillMesh} from './thien-mu.js'
import {giaoSite,atGiao,withinGiao,point as giaoPoint} from './nam-giao.js'
import {xuongSite,atXuong,withinXuong,point as xuongPoint} from './xuong-lang.js'
import {thoSite,atTho,withinTho,point as thoPoint} from './thien-tho.js'
import {atUng,withinUng,ungSurface,point as ungPoint} from './ung-plan.js'
import {ungPark} from './ung-park.js'
import {siteRelief} from './site-relief.js'
import {atHieu,within,siteSurface} from './hieu-plan.js'
import {hieuPark,maskLakeBeds} from './hieu-park.js'
import {readHue} from '../terrain/hueDem.ts'
import {buildGameRelief} from '../terrain/gameRelief.ts'
import {phuXuanPanel} from './phu-xuan.js'
import {buildLake,reserveLake} from './tinh-tam.js'
import {truongTien} from './truong-tien.js'
import {reserveAccess} from './access.js'
import {grassMask} from './grass.js'
import {inRiverPark} from './river-park.js'
import {cannonRow} from './cannons.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {weather} from './seasons.js'
import {roadside} from './roadside.js'
import {buildRoads,junctions} from './road-profiles.js'
import {waterFeatures} from './water.js'
import {bankEdges,moatRings,inMoat,buildBridges} from './moat.js'
import {buildCitadel,nearWall,forecourt,world} from './citadel.js'
import {createTrees} from './trees.js'
import {bamboo,lotus,canopy,hat,lanternPaper,patina,fibreShader} from './craft.js'
import sealURL from './seal.svg?url'
import {metres,gateModel,openingWidth} from './city-gate.js'
import {cityGate,flagTower,singleMesh} from './ky-dai.js'
import {gateParts,terraceHeight} from './ngo-mon.js'
import {deckHeight as canalDeck} from './thanh-long.js'
import {nguyenHoang,reserveNguyenHoang} from './nguyen-hoang.js'
import {buildAquarium,pineBank} from './thuy-tien.js'
import {siteDistance} from './proximity.js'
import {floorSampler,fitLegs} from './footing.js'
import {createTerrain,onDam} from './terrain.js'
import {createDuckBoat,createRide} from './transport.js'
import {bridgeLamp,bridgeRails,roadRadius,roadSegments,placeLandmarks,clearRoads,nearRoad} from './placement.js'
import {daylight} from './daylight.js'
import {createUnfolding} from './unfold.js'
import {streets} from './streets.js'
import elevation from '../viewer/public/height.bin?url'
import {buildKhiemTerrain} from './khiem-terrain.js'
import {origin} from './khiem-plan.js'
import {createCamera} from './camera.js'
import {landscape,palaceRoof,pavilion} from './enamel.js'
import * as T from 'three'
import {nodes,edges,waters,places,distance,profiles,footAccess} from './map.js'

const models=import.meta.glob('./models/*.glb',{query:'?url&packed',import:'default',eager:true})

async function readModel(loader,url,signal){
 const response=await fetch(url,{signal})
 if(!response.ok)throw Error(String(response.status))
 // Vite serves the original GLB in development.
 let data
 if(import.meta.env.DEV)data=await response.arrayBuffer()
 else if(typeof DecompressionStream==='function'){
   const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
   data=await new Response(stream).arrayBuffer()
 }else{
   const {gunzipSync}=await import('three/addons/libs/fflate.module.js')
   data=gunzipSync(new Uint8Array(await response.arrayBuffer())).buffer
 }
 if(!import.meta.env.DEV){
   const {MeshoptDecoder}=await import('meshoptimizer/decoder')
   loader.setMeshoptDecoder(MeshoptDecoder)
 }
 return loader.parseAsync(data,'')
}

// Reserve mapped footprints immediately, but fetch distant static landmarks
// only while approaching their unfolding radius.
const streamed=new Set(['quochoc','haibatrung','biaquochoc','phuvanlau','nghenhluongdinh','chotayloc','chodongba','thuongbac'])
async function loadModels(status){
 const custom=new Map()
 const entries=Object.entries(models).filter(([file])=>file!=='./models/cautruongtien.glb')
 if(!entries.length||new URLSearchParams(location.search).has('lite'))return custom
 for(const id of streamed){
   const url=models['./models/'+id+'.glb']
   if(url)custom.set(id,{url})
 }
 const controller=new AbortController()
 let finished=0
 const progress=()=>status.textContent='Đang tải công trình · '+finished+' / '+entries.length
 progress()
 let timer
 const timeout=new Promise(resolve=>{
   timer=setTimeout(()=>{controller.abort();resolve()},15000)
 })
 async function download(){
   const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
   if(controller.signal.aborted)return
   const loader=new GLTFLoader()
   await Promise.all(entries.map(async ([file,url])=>{
     if(custom.has(file.split('/').pop().slice(0,-4))){finished++;progress();return}
     try{
       const {scene:model}=await readModel(loader,url,controller.signal)
       if(!controller.signal.aborted)custom.set(file.split('/').pop().slice(0,-4),model)
     }catch(error){console.warn('Không tải được mô hình',file,error)}
     if(!controller.signal.aborted){finished++;progress()}
   }))
 }
 try{await Promise.race([download(),timeout])}
 catch(error){console.warn('Dùng công trình đơn giản',error)}
 finally{clearTimeout(timer)}
 return custom
}

export async function createScene(canvas,status){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 const [custom,dem,height]=await Promise.all([loadModels(status),readHue().catch(error=>{
   console.warn('Không tải được địa hình Huế, giữ nền dự phòng',error)
   return null
 }),fetch(elevation).then(res=>{
   if(!res.ok)throw Error('Khiêm Lăng height '+res.status)
   return res.arrayBuffer()
 })])
 status.textContent='Đang dựng cảnh Huế…'
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene()
 let groundAt=()=>0
 const unfold=createUnfolding((x,z)=>groundAt(x,z))
 const sun=new T.DirectionalLight(0xfff2d9,1.95)
 sun.castShadow=true
 sun.shadow.autoUpdate=false
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:40})
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.radius=2.2
 sun.shadow.bias=-.0002
 sun.shadow.normalBias=.006
 const lighting=daylight(scene,sun)
 const box=new T.BoxGeometry(),beveled=new RoundedBoxGeometry(1,1,1,2,.054)
 const disk=new T.CylinderGeometry(.5,.5,1,16), cone=new T.CylinderGeometry(.01,.5,1,16)
 const roof=palaceRoof(), crown=new T.SphereGeometry(.5,16,10)
 const trees=createTrees(add)
 const grove=bamboo(),flower=lotus(),leaves=canopy()
 const turned=points=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24)
 const lantern=turned([[0,-.5],[.32,-.5],[.423,-.4],[.484,-.23],[.5,0],[.484,.23],[.423,.4],[.32,.5],[0,.5]])
 const pine=turned([[0,-.5],[.39,-.49],[.476,-.457],[.493,-.41],[.462,-.29],[.29,.1],[.14,.36],[.076,.453],[0,.5]])
 const paper=lanternPaper()
 const seal=new T.CircleGeometry(.5,40)
 const inlay=await new T.TextureLoader().loadAsync(sealURL)
 inlay.colorSpace=T.SRGBColorSpace
 const batches=new Map(), dummy=new T.Object3D()
 function add(g,c,x,y,z,w,h,d,r=0,tilt=0){
   // Reserve rounded solids for substantial volumes, keeping thin details crisp.
   if(g===box&&Math.min(w,h,d)>.068&&Math.max(w,h,d)<1.4)g=beveled
   if(c===0xf53b46)g=lantern
   g=lighting.geometry(g,c)
   if(g.userData.light==='lamp')c=0xffd18c
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(tilt,r,0,"YXZ");dummy.updateMatrix()
   if(!batches.has(g)) batches.set(g,[])
   batches.get(g).push(unfold.part(dummy.matrix.clone(),new T.Color(c)))
 }
 const localWaters=[],gateMeshes=[]
 const features=waterFeatures(waters)
 const khiem=buildKhiemTerrain(scene,canvas,features,height)
 const grassTexture=new T.CanvasTexture(grassMask(features))
 grassTexture.flipY=false
 // Extend the turf beyond the original +48 edge, without moving the city UVs.
 grassTexture.wrapT=T.MirroredRepeatWrapping
 const ground=new T.Mesh(khiem.terrain,landscape(false,lighting.calendar.weights,grassTexture))
 ground.receiveShadow=true
 scene.add(ground);khiem.hits.push(ground)
 const river=landscape(true,lighting.calendar.weights,null,khiem.tap)
 let seed=711
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const contour=points=>points.map(([x,z])=>new T.Vector2(x,-z))
 for(const {id,level,rings:[outline,...holes],banks} of features){
   const shape=new T.Shape(contour(outline))
   for(const island of holes)shape.holes.push(new T.Path(contour(island)))
   const water=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),river)
   water.position.y=level??.008;water.receiveShadow=true;scene.add(water)
   if(watersInCourt.has(id))localWaters.push(water)
   if(level!=null){khiem.hits.push(water);continue}
   if(id==='Sông Hương')continue
   for(const [[a,b],[u,v]] of banks){
     const len=Math.hypot(u-a,v-b), r=Math.atan2(u-a,v-b)
     add(box,0xdec285,(u+a)/2,.01,(b+v)/2,.045,.006,len+.008,r)
   }
 }
 for(const [outerBank,innerBank] of moatRings){
   const moatShape=new T.Shape(contour(outerBank))
   moatShape.holes.push(new T.Path(contour(innerBank)))
   const moat=new T.Mesh(new T.ShapeGeometry(moatShape).rotateX(-Math.PI/2),river)
   moat.position.y=.008;moat.receiveShadow=true;scene.add(moat)
   for(const bank of [innerBank,outerBank]){
     bankEdges(bank).forEach(([[x,z],[a,b]])=>{
       const len=Math.hypot(a-x,b-z),r=Math.atan2(a-x,b-z)
       add(box,0x816143,(x+a)/2,.009,(z+b)/2,.058,.018,len+.012,r)
       add(box,0xd7b676,(x+a)/2,.019,(z+b)/2,.042,.006,len+.009,r)
     })
   }
 }
 const wet=(x,z)=>inMoat(x,z)||features.some(f=>f.contains(x,z))
 // The distant river crossing can stream independently of the city gates.
 let bridgeURL=!new URLSearchParams(location.search).has('lite')&&models['./models/cautruongtien.glb']
 let updateBridge,rails,bridgeChanged=false
 async function streamBridge(url){
   try{
     const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
     const {scene:model}=await readModel(new GLTFLoader(),url)
     updateBridge=truongTien(model,nodes,river,cutaway)
     river.needsUpdate=true
     scene.add(model)
     rails.hidden=true
     bridgeChanged=true
   }catch(error){console.warn('Giữ cầu đơn giản',error)}
 }
 const craneModel=custom.get('caunguyenhoang')
 // This model occupies the existing river crossing, not a vacant land plot.
 custom.delete('caunguyenhoang')
 const crane=craneModel&&nguyenHoang(craneModel,nodes,river,cutaway)
 if(crane)scene.add(craneModel)
 const dragon=custom.get('hothuytien')
 custom.delete('hothuytien')
 const roads=roadSegments(edges,nodes)
 const links=junctions(edges)
 buildBridges({add,box,disk})
 buildCanalBridges(add,box)
 buildCitadel({begin:unfold.begin,add,box,westVault:custom.has('taythanhthuyquan')})
 const heights={},occupied=[], anchors={}, gates={}
 if(crane)reserveNguyenHoang(occupied,nodes)
 // Keep both side bridge approaches clear of random trees and lamps.
 for(const side of [-1,1])occupied.push([...world(side*.81,.86),.68])
 // This GLB replaces the artwork on the existing through gate, not its plot.
 const ngoMon=custom.get('ngomon')
 custom.delete('ngomon')
 const streetGate=custom.has(gateModel)?cityGate(custom.get(gateModel)):null
 custom.delete(gateModel)
 const cannon=custom.get('cuu-vi-than-cong')
 custom.delete('cuu-vi-than-cong')
 const cannonParts=[]
 cannon?.updateMatrixWorld(true)
 cannon?.traverse(o=>{
   if(o.isMesh)cannonParts.push([o.geometry.clone().applyMatrix4(o.matrixWorld),o.material.color])
 })
 const kyDai=custom.get('kydai')
 custom.delete('kydai')
 const {center:[cx,cz],width:cw,depth:cd,angle:cr}=forecourt
 occupied.push([cx,cz,Math.hypot(cw,cd)/2])
 unfold.begin(cx,cz,5)
 add(box,0xb77d59,cx,.005,cz,cw,.01,cd,cr)
 // Low paving stays below the road surface and leaves both approaches clear.
 for(let i=0;i<16;i++){
   const u=(i-7.5)*cw/16
   for(let j=0;j<14;j++){
     const v=(j-6.5)*cd/14
     add(box,(i+j)%2?0xd9ad81:0xe1b78e,cx+u*Math.cos(cr)+v*Math.sin(cr),.011,
       cz-u*Math.sin(cr)+v*Math.cos(cr),cw/16-.003,.004,cd/14-.003,cr)
   }
 }
 reserveLake(occupied)
 buildLake({begin:unfold.begin,add,box,roof,disk,crown,plant:trees.plant,flower,features})
 const layout=placeLandmarks(places.filter(p=>!replacements.has(p.id)&&p.id!=='chuatudam'&&p.id!=='chuathienmu'&&p.id!=='langminhmang'&&p.id!=='dienkientrung'&&p.id!=='dienthaihoa'&&p.id!=='cungandinh'&&p.id!=='nhathophucam'&&p.id!=='langdongkhanh'&&p.id!=='dannamgiao'&&p.id!=='langthieutri'&&p.id!=='langgialong'&&p.id!=='langkhaidinh'&&(!dragon||p.id!=='hothuytien')),nodes,roads,wet,custom)
 if(dem){
   const relief=buildGameRelief(dem,khiem.terrain,layout,features,undefined,siteRelief)
   ground.geometry=relief.geometry
   groundAt=relief.sample
   khiem.terrain.dispose()
 }
 const baseGround=groundAt
 groundAt=(x,z)=>withinMu(x,z)?hill(x,z):baseGround(x,z)
 const mound=hillMesh(ground.material)
 scene.add(mound)
 khiem.hits.push(mound)
 const temple=damTempleSite(groundAt)
 const mu=muSite()
 const imperial=imperialSite(groundAt)
 for(const a of entries)occupied.push([a.x,a.z,Math.hypot(a.width,a.depth)*.56])
 const innerCourt=hieuPark(scene,imperial,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 const kien=kienSite(groundAt)
 const thai=thaiHoaSite(groundAt)
 const dinh=palaceSite(groundAt)
 const cam=camSite(groundAt)
 const tu=tuSite(groundAt)
 const giao=giaoSite(groundAt)
 const xuong=xuongSite(groundAt,!!dem)
 const tho=thoSite(groundAt,!!dem)
 const ung=ungSurface(!!dem)
 const hieu=siteSurface(groundAt,!!dem)
 maskLakeBeds(ground.material,hieu.cuts)
 maskLakeBeds(ground.material,[],tho.lakes,"thoBed")
 maskLakeBeds(ground.material,[],xuong.lakes,"xuongBed")
 maskLakeBeds(ground.material,[],tu.lakes,"tuBed")
 function siteClearance(x,z){
   if(withinDamTemple(x,z))return temple.sample(x,z)
   if(withinMu(x,z))return mu.sample(x,z)
   const inside=imperialFloor(x,z)
   if(inside!==undefined)return inside
   if(atKien(x,z))return layers.royal?kien.sample(x,z):undefined
   if(atThaiHoa(x,z))return layers.court?thai.sample(x,z):undefined
   if(atPalace(x,z))return dinh.sample(x,z)
   if(atCam(x,z))return cam.sample(x,z)
   if(withinTu(x,z))return tu.sample(x,z)
   if(withinGiao(x,z))return giao.sample(x,z)
   if(withinXuong(x,z))return xuong.sample(x,z)
   if(withinTho(x,z))return tho.sample(x,z)
   const terrace=ung.sample(x,z)
   if(terrace!==undefined)return terrace
   const value=hieu.sample(x,z)
   return value===undefined?khiem.sample(x,z,true):value
 }
 const park=hieuPark(scene,hieu,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 const kienTrung=hieuPark(scene,kien,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let v=-10;v<=40;v+=10)for(const u of [-18,-6,6,18])occupied.push([...kienPoint(u,v),.4])
 const thaiHoa=hieuPark(scene,thai,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let v=-13;v<=40;v+=10)for(const u of [-18,-6,6,18])occupied.push([...thaiPoint(u,v),.4])
 const anDinh=hieuPark(scene,dinh,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let v=-58;v<=32;v+=10)for(const u of [-14,0,14])occupied.push([...palacePoint(u,v),.36])
 const cathedral=hieuPark(scene,cam,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let v=-35;v<60;v+=14)for(const u of [-15,0,15])occupied.push([...camPoint(u,v),.45])
 const tuLang=hieuPark(scene,tu,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(const a of tu.objects)occupied.push([a.x,a.z,.87])
 occupied.push([...nodes['lang-dong-khanh'],1.15])
 const tuDam=hieuPark(scene,temple,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let i=-30;i<=20;i+=10)for(let j=-45;j<=25;j+=10)occupied.push([...templePoint(i,j),.3])
 const thienMu=hieuPark(scene,mu,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let i=-48;i<=48;i+=12)for(let j=0;j<=226;j+=12)occupied.push([...muPoint(i,j),.36])
 const namGiao=hieuPark(scene,giao,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(let i=-159;i<=130;i+=16)for(let j=-102;j<=105;j+=16)occupied.push([...giaoPoint(i,j),.42])
 const xuongLang=hieuPark(scene,xuong,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(const a of xuong.objects)occupied.push([a.x,a.z,1])
 occupied.push([...nodes['lang-thieu-tri'],1.2])
 const thienTho=hieuPark(scene,tho,groundAt,khiem.hits,readModel,()=>{lastDraw=''},cutaway)
 for(const a of tho.objects)occupied.push([a.x,a.z,1])
 occupied.push([...nodes['lang-gia-long'],1.2])
 const updateUng=ungPark(scene,ung,khiem.hits,readModel,()=>{lastDraw=''},cutaway,groundAt)
 for(let d=0;d<=125;d+=12)occupied.push([...ungPoint(d),1.58])
 occupied.push([...nodes['lang-khai-dinh'],1.32])
 for(const a of hieu.objects)occupied.push([a.x,a.z,.64])
 // Keep the road approach visible in the diorama camera.
 occupied.push([...nodes['lang-minh-mang'],1.32])
 const aquarium=dragon&&buildAquarium(dragon,nodes['ho-thuy-tien'],groundAt,cutaway)
 if(aquarium){
   const {site}=aquarium
   scene.add(dragon,aquarium.apron)
   layout.set(site.model,site)
   occupied.push([site.x,site.z,1.24])
   for(const [,end] of site.walks)occupied.push([...end,.54])
   occupied.push([...nodes['ho-thuy-tien'],1.42])
   const [ring]=features.find(f=>f.id==='Hồ Thủy Tiên').rings
   const blocked=(x,z)=>wet(x,z)||nearRoad(roads,x,z,.55)||occupied.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.13)
   pineBank({site,ring,blocked,begin:unfold.begin,add,disk,pine})
 }
 const bridgeFloor=(x,z)=>crane?.deck(x,z)||aquarium?.walk(x,z)||0
 const deckHeight=(x,z)=>bridgeFloor(x,z)||canalDeck(x,z)
 const paving=buildRoads(roads,edges,links,profiles,!!crane,dem?groundAt:undefined)
 scene.add(paving)
 khiem.hits.push(paving)
 let architecture,loadingKhiem
 const pending=[]
 async function streamStatic(item){
   item.busy=true
   try{
     const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
     const file=await readModel(new GLTFLoader(),item.url)
     const geometry=singleMesh(file.scene)
     const flood=item.g.getAttribute('flood')
     item.g.dispose()
     item.g.copy(geometry)
     if(flood)item.g.setAttribute('flood',flood)
     heights[item.id]=geometry.boundingBox.max.y/metres
     item.building.bounds=null
     bridgeChanged=true
     item.done=true
   }catch(error){
     console.warn('Không tải được công trình',item.id,error)
     setTimeout(()=>{item.busy=false},10000)
   }
 }
 const baseFloor=floorSampler(paving.geometry,layout.get('thuongbac'),layout.get('biaquochoc'),layout.get('quochoc'),layout.get('haibatrung'))
 const railShapes={phuXuan:phuXuanPanel(),railPost:disk,finial:crown}
 for(const p of places){
   const [x,z]=nodes[p.arrival]
   const replacement=replacements.get(p.id)
   if(replacement){
     anchors[p.id]=[replacement.x,replacement.z]
     heights[p.id]=.46
     continue
   }
   const approach=unfold.begin(x,z,3.8)
   if(p.id==='dienkientrung'){
     anchors[p.id]=kienPoint(0,0)
     heights[p.id]=.76
     continue
   }
   if(p.id==='dienthaihoa'){
     anchors[p.id]=thaiPoint(0,0)
     heights[p.id]=.66
     continue
   }
   if(p.id==='cungandinh'){
     anchors[p.id]=palacePoint(0,0)
     heights[p.id]=.66
     continue
   }
   if(p.id==='nhathophucam'){
     anchors[p.id]=camPoint(0,35)
     heights[p.id]=1.05
     continue
   }
   if(p.id==='langdongkhanh'){
     const gate=tu.objects.find(a=>a.asset==='cung_mon')
     anchors[p.id]=[gate.x,gate.z]
     heights[p.id]=.48
     continue
   }
   if(p.id==='chuatudam'){anchors[p.id]=templePoint(-5,-14);heights[p.id]=.94;continue}
   if(p.id==='chuathienmu'){anchors[p.id]=muPoint(0,36);heights[p.id]=1.08;continue}
   if(p.id==='dannamgiao'){
     anchors[p.id]=giaoPoint(0,-105)
     heights[p.id]=.34
     continue
   }
   if(p.id==='langthieutri'){
     anchors[p.id]=xuongPoint(2,0)
     heights[p.id]=.42
     continue
   }
   if(p.id==='langgialong'){
     anchors[p.id]=thoPoint(0,0)
     heights[p.id]=.37
     continue
   }
   if(p.id==='langkhaidinh'){
     anchors[p.id]=ungPoint(12)
     heights[p.id]=.74
     continue
   }
   if(p.id==='langminhmang'){
     const gate=hieu.objects.find(o=>o.asset==='dai_hong_mon')
     anchors[p.id]=[gate.x,gate.z]
     heights[p.id]=.56
     continue
   }
   if(p.id==='hothuytien'&&aquarium){
     anchors[p.id]=[aquarium.site.x,aquarium.site.z]
     anchors.aquariumStop=[x,z]
     heights[p.id]=1.59
     continue
   }
   if(p.id==='caunguyenhoang'&&crane){
     anchors[p.id]=[x,z]
     anchors.craneHeading=Math.atan2(crane.frame.c,crane.frame.s)
     anchors.craneProximity=pos=>siteDistance(pos,p,nodes)
     heights[p.id]=1.16
     continue
   }
   if(p.kind==='bridge'&&!custom.has(p.id)){
     for(const beam of bridgeRails(p,nodes,edges,roads,wet)){
       const [color,a,y,b,w,h,d,r,tilt,shape]=beam
       add(railShapes[shape]??box,color,a,y,b,w,h,d,r,tilt)
       if(shape==='curb'){
         // Extend the foot below the sidewalk surface, up to the raised kerb.
         const side=Math.sign((a-x)*Math.cos(r)-(b-z)*Math.sin(r))
         const inset=side*.038
         add(box,0xb7aa91,a-inset*Math.cos(r),.009,b+inset*Math.sin(r),.043,.0138,d,r)
       }
     }
     anchors[p.id]=[x,z]
     if(bridgeURL&&p.id==='cautruongtien'){
       rails=approach
       const [a,b]=nodes['cau-truong-tien-nam']
       anchors.bridgeHeading=Math.atan2(a-x,b-z)
     }
     continue
   }
   if(!layout.has(p.id)){
     anchors[p.id]=[x+.45,z+.68]
     continue
   }
   const plot=layout.get(p.id)
   const {x:X,z:Z,r,size,radius}=plot
   if(p.id==='langtuduc'){
     anchors[p.id]=[X,Z]
     heights[p.id]=.49
     occupied.push([...origin,10],[X,Z,1])
     continue
   }
   occupied.push([X,Z,radius])
   const building=unfold.begin(X,Z,3.8,p.kind==='gate')
   // Store the plot centre and scaled facade axis for the exterior lights.
   building.flood=new T.Vector4(X,Z,radius*Math.cos(r),-radius*Math.sin(r))
   building.passage=layout.get(p.id).passage
   if(building.gate)gates[p.id]=building
   anchors[p.id]=[X,Z]
   if(p.kind==='dam'){
     const model=custom.get(p.id)
     building.fixedDeck=true
     anchors.damStop=[x,z]
     anchors.damHeading=-r
     // Keep the new corners and the view from the riverbank clear of props.
     for(const id of p.crossing)occupied.push([...nodes[id],.98])
     occupied.push([x,z,.88])
     heights[p.id]=.47
     if(model){
       const material=new T.MeshLambertMaterial({vertexColors:true})
       model.traverse(o=>{
         if(!o.isMesh)return
         o.material=material
         o.castShadow=o.receiveShadow=true
       })
       model.scale.setScalar(1/metres)
       model.rotation.y=r
       model.position.set(X,0,Z)
       scene.add(model)
     }else{
       add(box,0xb8a17e,X,.03,Z,p.width,.092,p.deckWidth+.1,r)
       add(box,0x747377,X,p.deckHeight-.003,Z,p.width,.006,p.deckWidth,r)
     }
     for(const side of [-1,1])for(let i=-2;i<=2;i++){
       const u=i*13.5/metres,v=side*4.58/metres
       const a=X+u*Math.cos(r)+v*Math.sin(r),b=Z-u*Math.sin(r)+v*Math.cos(r)
       for(const [y,w,h,d,color] of bridgeLamp)add(box,color,a,y+.059,b,w,h,d,r)
     }
     continue
   }
   if(p.kind==='watergate'){
     building.fixedDeck=true
     const west=p.id==='taythanhthuyquan'
     if(west)anchors.westGateStop=[x,z]
     else anchors.waterGateStop=[x,z]
     if(west&&custom.has(p.id)){
       const g=singleMesh(custom.get(p.id)),k=1/metres
       g.userData.waterGate=true
       add(g,0xffffff,X,0,Z,k,k,k,r)
       heights[p.id]=g.boundingBox.max.y*k
       continue
     }
     // Plant outside the parapets, leaving the full road open.
     if(!west)for(const side of [-1,1]){
       for(let i=0;i<9;i++){
         const u=side*(.51+.078*i),v=-.52-.12*Math.sin(i*1.7)**2
         const a=X+u*Math.cos(r)+v*Math.sin(r),b=Z-u*Math.sin(r)+v*Math.cos(r)
         const h=.09+.09*Math.sin(i*2.7)**2
         add(leaves,[0x456036,0x697b40,0x819351][i%3],a,h*.36,b,.21,h,.18,i)
         if(i===7)add(grove,0xffffff,a,0,b,.3,.44,.3,i)
       }
     }
   }
   if(p.id==='hotinhtam'){
     heights[p.id]=.31
     anchors.lakeStop=[x,z]
     continue
   }
   const row=cannonRow(p.id,layout.get(p.id))
   if(row&&cannonParts.length){
     const {guns,yaw,width,depth}=row,k=1/metres
     add(box,0x92755f,X,.015,Z,width,.03,depth,r)
     for(const [a,b] of guns){
       for(const [g,color] of cannonParts)add(g,color,a,.03,b,k,k,k,yaw)
     }
     heights[p.id]=.03+1.8*k
     Object.assign(layout.get(p.id),{w:width/2,d:depth/2})
     continue
   }
   if(p.model===gateModel&&streetGate){
     const [base,upper]=streetGate
     const floor=.028,k=1/metres
     building.hingeHeight=floor+8.5*k
     heights[p.id]=building.hingeHeight+upper.boundingBox.max.y*k
     add(base,0xffffff,X,floor,Z,k,k,k,r)
     add(upper,0xffffff,X,building.hingeHeight,Z,k,k,k,r)
     for(const side of [-1,1]){
       const outer=14.7*k,inner=openingWidth/2,offset=side*(outer+inner)/2
       add(box,0x776657,X+offset*Math.cos(r),floor/2,Z-offset*Math.sin(r),outer-inner,floor,5.2*k,r)
     }
     continue
   }
   if(p.id==='kydai'&&kyDai){
     const [base,mast]=flagTower(kyDai)
     building.gate=true
     building.podium=true
     add(base,0xffffff,X,0,Z,size,size,size,r)
     // Keep the rampart fixed as the foreground pole retracts behind the walker.
     const pole=unfold.begin(X,Z,3.8,true)
     gates[p.id]=pole
     pole.flood=building.flood
     pole.mast=true
     pole.hingeHeight=mast.boundingBox.min.y*size
     heights[p.id]=mast.boundingBox.max.y*size
     add(mast,0xffffff,X,0,Z,size,size,size,r)
     continue
   }
   if(p.id==='ngomon'&&ngoMon){
     for(const side of [-1,1]){
       const u=side*.565*size,v=.2695*size
       add(seal,0xffffff,X+u*Math.cos(r)+v*Math.sin(r),.03+.153*size,Z+v*Math.cos(r)-u*Math.sin(r),.096*size,.096*size,1,r)
       for(let j=-1;j<=1;j++){
         const a=side*(.482+j*.067)*size,b=.211*size
         add(lantern,0xff3754,X+a*Math.cos(r)+b*Math.sin(r),.03+.425*size,Z+b*Math.cos(r)-a*Math.sin(r),.025,.045,.025,r)
       }
     }
     building.hingeHeight=.03+terraceHeight*size
     for(const {g,hinge} of gateParts(ngoMon)){
       patina(g)
       g.userData.imperialGate=true
       add(g,0xffffff,X,.03+hinge*size,Z,size,size,size,r)
       heights[p.id]=Math.max(heights[p.id]??0,.03+size*(hinge+g.boundingBox.max.y))
     }
     continue
   }
   if(plot.model==='gahue'&&custom.has(p.id)){
     const station=custom.get(p.id),k=1/metres
     building.fixedDeck=true
     const apron=(u,v,width,depth,h,color)=>add(box,color,
       X+k*(u*Math.cos(r)+v*Math.sin(r)),h/2,Z+k*(v*Math.cos(r)-u*Math.sin(r)),width*k,h,depth*k,r)
     apron(0,13,22,12.3,.004,0x9c9490)
     apron(0,19.5,6,1,.005,0xb6aca1)
     for(const side of [-1,1]){
       for(let j=0;j<4;j++)apron(side*(4+j*2.15),10,.085,4.4,.0047,0xf6ebd0)
       apron(side*7.24,7.85,6.53,.1,.0047,0xf6ebd0)
     }
     occupied.push([X+.65*Math.sin(r),Z+.65*Math.cos(r),.65])
     for(const [name,light] of [['GA_HUẾ','stationSign'],['NeonRim','neonRim'],['Kính','glass']]){
       const part=station.getObjectByName(name)
       if(!part)continue
       const g=singleMesh(part)
       g.userData.light=light
       add(g,0xffffff,X,0,Z,k,k,k,r)
       part.removeFromParent()
     }
     const g=singleMesh(station)
     add(g,0xffffff,X,0,Z,k,k,k,r)
     heights[p.id]=g.boundingBox.max.y*k
     continue
   }
   if((plot.campus||p.id==='biaquochoc'||p.id==='phuvanlau'||p.id==='nghenhluongdinh'||p.id==='chotayloc'||p.id==='chodongba'||p.id==='thuongbac')&&custom.has(p.id)){
     const g=new T.BufferGeometry(),k=1/metres
     g.setAttribute('position',new T.Float32BufferAttribute([],3))
     g.setAttribute('color',new T.Float32BufferAttribute([],3))
     g.setAttribute('normal',new T.Float32BufferAttribute([],3))
     g.boundingSphere=new T.Sphere(new T.Vector3(),radius*metres)
     g.boundingBox=new T.Box3(new T.Vector3(),new T.Vector3(0,10,0))
     pending.push({id:p.id,url:custom.get(p.id).url,X,Z,g,building})
     if(plot.campus){
       building.fixedDeck=true
       const front=plot.d+.04
       add(box,0x67696b,X+front*Math.sin(r),.004,Z+front*Math.cos(r),.215,.008,.102,r)
     }
     if(p.id==='biaquochoc'){
       building.fixedDeck=true
       for(const side of [-1,1])for(const [u,v,height,kind] of [[19,-2,.54,2],[19,5,.47,1],[26,5,.59,3],[33,7,.55,2]]){
         const a=X+k*(side*u*Math.cos(r)-v*Math.sin(r))
         const b=Z-k*(side*u*Math.sin(r)+v*Math.cos(r))
         if(wet(a,b)||nearRoad(roads,a,b,.42))continue
         occupied.push([a,b,height*.46])
         trees.plant(a,b,height,u*side,kind)
       }
       // Keep both wings of the riverside lawn clear of generated trees and stalls.
       for(const u of [-25,-12,0,12,25]){
         occupied.push([X+k*(u*Math.cos(r)-16*Math.sin(r)),Z-k*(u*Math.sin(r)+16*Math.cos(r)),.61])
       }
     }
     if(p.id==='chodongba'||p.id==='thuongbac')building.fixedDeck=true
     if(p.id==='chotayloc'){
       building.fixedDeck=true
       anchors[p.id]=[X+13.5*k*Math.sin(r),Z+13.5*k*Math.cos(r)]
       add(box,0xb5a087,X+.788*Math.sin(r),.004,Z+.788*Math.cos(r),.255,.008,.09,r)
     }
     add(g,0xffffff,X,0,Z,k,k,k,r)
     heights[p.id]=g.boundingBox.max.y*k
     continue
   }
   if(plot.campus){
     const {width,depth}=p
     const paving=(c,v,w,d,h)=>add(box,c,X+v*Math.sin(r),h/2,Z+v*Math.cos(r),w,h,d,r)
     paving(0xdac096,0,width,depth,.009)
     paving(0x9abb73,0,width-.075,depth-.075,.012)
     paving(0xe4c89e,0,1.18*size,.7*size,.016)
     paving(0xe4c89e,depth/4+.04,.29,depth/2+.08,.017)
   }
   if(custom.has(p.id)){
     const model=custom.get(p.id)
     const bounds=new T.Box3().setFromObject(model)
     const center=bounds.getCenter(new T.Vector3())
     const extent=bounds.getSize(new T.Vector3())
     model.position.sub(new T.Vector3(center.x,bounds.min.y,center.z))
     model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
     const group=new T.Group()
     group.add(model)
     group.scale.setScalar(size/Math.max(extent.x,extent.z,.001))
     group.rotation.y=r
     group.position.set(X,.03+groundAt(X,Z),Z)
     scene.add(group)
     continue
   }
   const cos=Math.cos(r),sin=Math.sin(r)
   const part=(g,c,a,y,b,w,h,d)=>{
     if(!g.boundingBox)g.computeBoundingBox()
     heights[p.id]=Math.max(heights[p.id]??0,(y+h*g.boundingBox.max.y)*size+.03)
     add(g,c,X+(a*cos+b*sin)*size,y*size+.03,Z+(b*cos-a*sin)*size,w*size,h*size,d*size,r)
   }
   pavilion(part,{box,disk,cone,roof},p)
 }
 // Painted passenger boats along the Perfume River.
 for(const [x,z] of [[3.9,6.82],[6.5,4.27],[9.1,1.79],[-6,6.42],[11,-.24]]){
   if(inMoat(x,z)||!wet(x,z)||!clearRoads(roads,x,z,.43,.14,.39))continue
   unfold.begin(x,z)
   const r=.39
   const boat=(g,c,a,y,b,w,h,d)=>add(g,c,x+a*Math.cos(r)+b*Math.sin(r),y,z-a*Math.sin(r)+b*Math.cos(r),w,h,d,r)
   boat(crown,0x823829,0,.052,0,.85,.132,.24)
   boat(crown,0xf5a523,.35,.152,0,.097,.192,.094)
   boat(crown,0xffc246,.37,.242,0,.117,.077,.089)
   for(const side of [-1,1]){
     boat(cone,0xffdd66,.337,.296,side*.029,.023,.085,.023)
     boat(crown,0x34235a,.377,.257,side*.04,.019,.019,.012)
     for(let j=-4;j<=4;j++)boat(crown,0xffbc2b,j*.063,.07,side*.099,.057,.041,.018)
   }
   boat(disk,0xffcb43,0,.089,0,.766,.032,.221)
   for(const a of [-.21,0,.21])for(const b of [-.078,.078])
     boat(box,0xa52353,a,.166,b,.019,.147,.019)
   boat(roof,0x235451,0,.22,0,.54,.093,.265)
   boat(box,0xedbe61,0,.316,0,.389,.017,.024)
   for(const a of [-.255,.255])boat(crown,0xff394a,a,.172,.095,.059,.079,.059)
 }
 reserveAccess(footAccess,nodes,occupied)
 roadside({roads,edges,profiles,links,occupied,wet,begin:unfold.begin,add,box,disk,cone,crown,grove,flower,leaves,roof,plant:trees.plant,pine})
 const houses=streets({edges,profiles,begin:unfold.begin,add,roads,wet,occupied,box,disk,roof,crown})
 for(let i=0;i<16000;i++){
   const x=rand()*68-36,z=rand()*64-24
   if(nearWall(x,z,.38)||inMoat(x,z))continue
   if(withinDamTemple(x,z)||withinMu(x,z)||atKien(x,z)||atThaiHoa(x,z)||atPalace(x,z)||atCam(x,z)||withinTu(x,z)||withinGiao(x,z)||withinXuong(x,z)||withinTho(x,z)||within(x,z)||withinUng(x,z))continue
   unfold.begin(x,z,2.85)
   if(wet(x,z)){
     if(onDam(x,z,.21)||aquarium?.walk(x,z))continue
     if(crane&&Math.hypot(x-crane.frame.a,z-crane.frame.b)<4&&
        Math.abs((z-crane.frame.b)*crane.frame.c-(x-crane.frame.a)*crane.frame.s)<1.76)continue
     if(Math.hypot(x-anchors.taythanhthuyquan[0],z-anchors.taythanhthuyquan[1])<.9||Math.hypot(x-anchors.dongthanhthuyquan[0],z-anchors.dongthanhthuyquan[1])<.84||nearRoad(roads,x,z,roadRadius+.17)||features.some(f=>f.id.startsWith('Hồ Tịnh Tâm')&&f.contains(x,z)))continue
     if(!wet(x+.38,z)||!wet(x-.38,z)||!wet(x,z+.38)||!wet(x,z-.38)){
       add(disk,0x577049,x,.021,z,.156,.013,.124)
       add(disk,0x8e9854,x+.08,.023,z+.086,.108,.011,.094)
       add(flower,0xfff9de,x,.029,z,.129,.117,.129,x+z)
     }
     if(rand()<.24)add(box,0xd1c487,x,.012,z,.05+rand()*.28,.005,.014,-.4)
     continue
   }
   if(inRiverPark(x,z))continue
   const s=.23+rand()*.44
   if(occupied.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+s*.4))continue
   if(nearRoad(roads,x,z,roadRadius+.57*s))continue
   const spread=.43*s
   if(inMoat(x+spread,z)||inMoat(x-spread,z)||inMoat(x,z+spread)||inMoat(x,z-spread))continue
   const c=rand()
   const nearGate=Math.hypot(x-anchors.ngomon[0],z-anchors.ngomon[1])<1.55
   if(nearGate&&c>.55&&c<.92){
     add(grove,0xffffff,x,0,z,s*1.12,s*1.29,s*1.12,x*3.1)
     add(leaves,0x758045,x,.16*s,z,.77*s,.52*s,.8*s,c*6)
   }else if(c<.21){
     for(let j=0;j<3;j++)add(disk,c<.12?0xdec486:0xa7a460,x+rand()*.12,.005,z+rand()*.12,.032,.006,.023)
   }else if(c<.55){
     add(grove,0xffffff,x,0,z,s,s*1.24,s,x*3.1)
   }else{
     trees.plant(x,z,s,x*3.1+z,Math.floor(c*100)%4)
   }
 }
 // Soften only geometry between the camera and the walker, in view-space units.
 const walkerEye=new T.Vector3(),walkerFoot=new T.Vector3()
 function cutaway(shader){
   shader.uniforms.walkerEye={value:walkerEye}
   shader.uniforms.walkerFoot={value:walkerFoot}
   shader.fragmentShader='uniform vec3 walkerEye,walkerFoot;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
     #include <clipping_planes_fragment>
     vec3 hit=-vViewPosition;
     if(hit.z>walkerFoot.z+.012 && dot(hit-walkerFoot,viewMatrix[1].xyz)>.015){
       vec2 q=hit.xy*walkerEye.z/hit.z;
       vec2 a=walkerFoot.xy*walkerEye.z/walkerFoot.z;
       vec2 b=walkerEye.xy;
       float t=clamp(dot(q-a,b-a)/max(dot(b-a,b-a),.00001),0.,1.);
       float radius=length(q-mix(a,b,t));
       float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
       if(hit.z>mix(walkerFoot.z,walkerEye.z,t)+.012 && noise>smoothstep(.071,.15,radius))discard;
     }
   `)
 }
 const seasonMeshes=new Map()
 const calendar=lighting.calendar
 for(const [g,list] of batches){
   const mesh=new T.InstancedMesh(g,new T.MeshLambertMaterial({vertexColors:g.hasAttribute('color'),side:g.hasAttribute('color')?T.DoubleSide:T.FrontSide}),list.length)
   if(g.userData.imperialGate)gateMeshes.push(mesh)
   unfold.register(mesh,list)
   seasonMeshes.set(g,mesh)
   lighting.register(mesh)
   if(g===seal){
     mesh.material.map=inlay
     mesh.material.alphaTest=.45
   }
   if(g.userData.light==='lamp')mesh.material.map=paper
   mesh.material.onBeforeCompile=shader=>{
     if(!g.userData.waterGate)cutaway(shader)
     fibreShader(shader,g,lighting.night,!!g.attributes.flood)
   }
   mesh.material.customProgramCacheKey=()=>g.userData.waterGate?'waterGate':(g.attributes.flood?'lit-':'')+(g.userData.palace?'palace':g.userData.edging?'edging':g.userData.light||'fibre')
   mesh.receiveShadow=true;mesh.castShadow=g!==disk&&!g.userData.bloom
   scene.add(mesh)
 }
 const player=new T.Group(),walker=new T.Group()
 const rides=[null,createRide(true),createRide(false),createDuckBoat()]
 for(const ride of rides.slice(1,3))ride.group.scale.setScalar(.76)
 player.add(walker,...rides.slice(1).map(ride=>ride.group))
 function wear(g,c,y,w,h){
   const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:c}))
   mesh.position.y=y;mesh.scale.set(w,h,w);mesh.castShadow=true;walker.add(mesh)
 }
 const limbs=[]
 for(const side of [-1,1]){
   wear(disk,0x203733,.069,.052,.129)
   const leg=walker.children.at(-1)
   leg.position.x=side*.035
   limbs.push(leg)
 }
 wear(new T.CylinderGeometry(.24,.5,1,16),0xba362b,.2,.207,.25)
 wear(disk,0xffcf59,.085,.21,.019)
 wear(disk,0xffcc53,.218,.153,.022)
 wear(crown,0xffb68d,.34,.169,.177)
 wear(crown,0x382318,.358,.169,.157)
 walker.children.at(-1).position.z=-.023
 wear(crown,0x382318,.34,.081,.082)
 walker.children.at(-1).position.z=-.102
 const non=hat(.213,.168)
 non.position.y=.464;non.castShadow=true;walker.add(non)
 wear(disk,0xa96a29,.38,.425,.009)
 const ribbon=new T.Mesh(new T.PlaneGeometry(.099,.106),new T.MeshBasicMaterial({map:inlay,alphaTest:.5}))
 ribbon.rotation.y=Math.PI
 ribbon.position.set(0,.222,-.088)
 walker.add(ribbon)
 wear(crown,0x933025,.526,.042,.041)
 for(const side of [-1,1]){
   wear(crown,0x27144b,.346,.019,.026)
   walker.children.at(-1).position.set(side*.032,.346,.078)
   wear(crown,0x9d271c,.245,.064,.139)
   walker.children.at(-1).position.x=side*.076
 }
 walker.scale.set(.29,.344,.29)
 const floor=(x,z)=>temple.sample(x,z)??mu.sample(x,z)??imperialFloor(x,z)??(layers.royal?kien.sample(x,z):undefined)??(layers.court?thai.sample(x,z):undefined)??dinh.sample(x,z)??cam.sample(x,z)??tu.sample(x,z)??giao.sample(x,z)??xuong.sample(x,z)??tho.sample(x,z)??ung.sample(x,z)??khiem.sample(x,z)??Math.max(hieu.land(x,z),baseFloor(x,z),bridgeFloor(x,z),hieu.sample(x,z)??0)
 const view=createCamera(renderer,{...anchors,tdCourt:{entry:nodes['chua-tu-dam'],court:templePoint(0,-39),target:templePoint(-5,-14),height:.32},muCourt:{entry:nodes['chua-thien-mu'],court:muPoint(0,0),target:muPoint(0,36),height:.48},kienCourt:{entry:nodes['dien-kien-trung'],court:kienPoint(0,40),target:kienPoint(0,0)},thaiCourt:{
   entry:nodes['dien-thai-hoa'],court:thaiPoint(0,43.6),target:thaiPoint(0,0)
 },cathedralShot:{
   entry:nodes['nha-tho-chinh-toa-phu-cam'],court:camPoint(0,55),target:camPoint(0,33)
 }})
 player.rotation.y=view.yaw
 let lastX,lastZ,legTime=0,lastPose,lastLegYaw
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 scene.add(player)
 const trail=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0x995640,transparent:true,opacity:.46,depthWrite:false}))
 scene.add(trail)
 function route(points){
   // Carry the dash spacing through corners, using a single mesh for the route.
   const verts=[],dash=.079,period=.137,halfWidth=.009
   let travelled=0,nextDash=0
   for(let i=1;i<points.length;i++){
     const [x,z]=points[i-1],[u,v]=points[i],len=distance(points[i-1],points[i])
     if(!len)continue
     const dx=(u-x)/len,dz=(v-z)/len,a=dz*halfWidth,b=-dx*halfWidth
     while(nextDash<travelled+len){
       const from=Math.max(0,nextDash-travelled),to=Math.min(len,nextDash+dash-travelled)
       const x0=x+from*dx,z0=z+from*dz,x1=x+to*dx,z1=z+to*dz
       const y0=Math.max(.042,floor(x0,z0)+.016,deckHeight(x0,z0)+.014),y1=Math.max(.042,floor(x1,z1)+.016,deckHeight(x1,z1)+.014)
       verts.push(x0-a,y0,z0-b,x1-a,y1,z1-b,x0+a,y0,z0+b,
                  x0+a,y0,z0+b,x1-a,y1,z1-b,x1+a,y1,z1+b)
       if(nextDash+dash>travelled+len)break
       nextDash+=period
     }
     travelled+=len
   }
   lastDraw=''
   trail.geometry.dispose()
   trail.geometry=new T.BufferGeometry()
   trail.geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 }
 const drift=weather(scene,calendar,reduced)
 let lastDraw=''
 window.addEventListener('imperial-change',()=>{
   for(const m of localWaters)m.visible=layers.water
   for(const m of gateMeshes){
     m.visible=layers.court
     m.material.vertexColors=!layers.tint
     m.material.color.set(layers.tint?zones.court[1]:0xffffff)
     m.material.needsUpdate=true
   }
   lastDraw=''
 })
 function draw([x,z],moving,following,dt,manual,focus,transport,stride){
   const lightChanged=lighting.update(dt)
   const nearDam=onDam(x,z,1)
   const deck=deckHeight(x,z)||(nearDam?baseFloor(x,z):0)
   for(const item of pending){
     if(!item.done&&!item.busy&&Math.hypot(x-item.X,z-item.Z)<5.4)streamStatic(item)
   }
   park.update(x,z)
   innerCourt.update(x,z)
   kienTrung.update(x,z)
   thaiHoa.update(x,z)
   anDinh.update(x,z)
   cathedral.update(x,z)
   tuLang.update(x,z)
   tuDam.update(x,z)
   thienMu.update(x,z)
   namGiao.update(x,z)
   xuongLang.update(x,z)
   thienTho.update(x,z)
   updateUng(x,z)
   const nearKhiem=Math.hypot(x-origin[0],z-origin[1])<15
   if(nearKhiem&&!loadingKhiem){
     loadingKhiem=import('./khiem-lang.js').then(m=>m.buildKhiem(scene)).then(site=>{architecture=site;lastDraw=''}).catch(error=>{console.error(error);setTimeout(()=>{loadingKhiem=null},10000)})
   }
   architecture?.(x,z)
   const inKhiem=khiem.update(x,z,dt,view.camera)
   const localY=khiem.sample(x,z)
   const terrainY=localY==null?(temple.sample(x,z)??mu.sample(x,z)??imperialFloor(x,z)??(layers.royal?kien.sample(x,z):undefined)??(layers.court?thai.sample(x,z):undefined)??dinh.sample(x,z)??cam.sample(x,z)??tu.sample(x,z)??giao.sample(x,z)??xuong.sample(x,z)??tho.sample(x,z)??ung.sample(x,z)??hieu.land(x,z)):0
   const rise=Math.max(terrainY,hieu.sample(x,z)??0,deck-.028,(localY??0)-.025)
   const changed=view.update([x,z],following,dt,manual,focus,transport===3,anchors.kydai,stride,rise,view.eyes&&(khiem.inTheatre(x,z)||withinUng(x,z)||withinTu(x,z)||atCam(x,z)),terrainY,(atKien(x,z)||atThaiHoa(x,z))?.042:atPalace(x,z)?.061:undefined)
   if(bridgeURL&&rails){
     const u=rails.x-x,v=rails.z-z
     const ahead=u*Math.sin(view.viewYaw)+v*Math.cos(view.viewYaw)
     if(Math.hypot(u,v)<(ahead>0?10:8)){
       streamBridge(bridgeURL)
       bridgeURL=null
     }
   }
   const opening=unfold.update(x,z,dt,view.diorama?view.viewYaw:undefined,view.camera,changed||bridgeChanged)
   bridgeChanged=false
   const state=[x,z,moving,transport].join()
   const {x:spring,z:autumn,w:winter}=calendar.weights.value
   if(lightChanged){
     // Tint only foliage, leaving lanterns, roofs and stonework untouched.
     seasonMeshes.get(leaves).material.color.setRGB(1+.26*spring+2.25*autumn-.27*winter,1+.12*spring-.34*autumn-.28*winter,1-.34*autumn+.16*winter)
     seasonMeshes.get(grove).material.color.setRGB(1+.33*autumn-.19*winter,1-.16*autumn-.24*winter,1+.14*winter)
     trees.update(seasonMeshes,calendar.weights.value)
   }
   const drifting=drift(x,z,lighting.night.value,moving||changed||lightChanged)
   const glowing=updateBridge?.(dt,lighting.night.value,x,z)
   aquarium?.update(x,z,view.diorama)
   const craneLit=crane?.update(dt,lighting.night.value,x,z)
   if(!craneLit&&!inKhiem&&!glowing&&!drifting&&!lightChanged&&!opening&&!changed&&!moving&&lastDraw===state)return
   // Weather particles and bridge lights alone do not move shadow casters.
   sun.shadow.needsUpdate=!!(lightChanged||opening||changed||moving||lastDraw!==state)
   lastDraw=state
   const {x:a,y:b}=view.center
   const dx=x-(lastX??x),dz=z-(lastZ??z)
   lastX=x;lastZ=z
   if(manual||view.diorama)player.rotation.y=view.yaw
   else if(dx||dz){
     const turn=Math.atan2(dx,dz)-player.rotation.y
     player.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*20))
   }
   walker.visible=transport===0
   for(let i=1;i<rides.length;i++)rides[i].group.visible=transport===i
   if(transport){
     const travel=manual?dx*Math.sin(view.yaw)+dz*Math.cos(view.yaw):Math.hypot(dx,dz)
     rides[transport].roll(reduced.matches?0:travel/rides[transport].group.scale.x,!!(dx||dz)&&!reduced.matches)
   }
   const phase=reduced.matches?0:stride
   const height=transport?(transport===3?.008:Math.max(floor(x,z),.028+rise)+.001):floor(x,z)+.003*Math.abs(Math.sin(phase))
   player.position.set(x,height,z)
   if(transport===1||transport===2){
     const u=.07*Math.sin(player.rotation.y),v=.07*Math.cos(player.rotation.y)
     const slope=nearDam?floor(x+u,z+v)-floor(x-u,z-v):
       deck?Math.max(.028,deckHeight(x+u,z+v))-Math.max(.028,deckHeight(x-u,z-v)):
       groundAt(x+u,z+v)-groundAt(x-u,z-v)
     rides[transport].group.rotation.x=-Math.atan2(slope,.14)
   }
   legTime+=dt
   const pose=transport||view.eyes?'hidden':moving?'walk':'rest'
   if(pose!=='hidden'&&(pose!==lastPose||(moving||lastLegYaw!==player.rotation.y)&&legTime>=(view.diorama?1/24:1/60))){
     fitLegs(limbs,walker,floor,x,z,height,player.rotation.y,phase)
     lastLegYaw=player.rotation.y
     legTime=0
   }
   lastPose=pose
   player.visible=!view.eyes
   // Fog is measured from the lens, so keep the same clear area around the player.
   const depth=view.diorama?view.camera.position.distanceTo(player.position)-.5:0
   const lakeAir=aquarium?1-T.MathUtils.smoothstep(Math.hypot(x-aquarium.site.x,z-aquarium.site.z),3.1,5):0
   scene.fog.near=depth+1.94+1.38*lakeAir-.22*autumn-.38*winter
   scene.fog.far=depth+5.27+2.42*lakeAir-.56*autumn-1.08*winter
   lighting.position(view.camera,a,b,terrainY)
   walkerEye.set(x,.182+rise,z).applyMatrix4(view.camera.matrixWorldInverse)
   walkerFoot.set(x,.045+rise,z).applyMatrix4(view.camera.matrixWorldInverse)
   if(view.eyes)walkerFoot.z=1
   renderer.render(scene,view.camera)
   return changed
 }
 const tapRay=new T.Raycaster()
 function pickDeck(x,y){
   const parts=aquarium?.model.visible?aquarium.parts:craneModel?.visible?crane.parts:null
   if(!parts)return
   tapRay.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},view.camera)
   const hit=tapRay.intersectObjects(parts,false)[0]
   if(hit)return [hit.point.x,hit.point.z]
 }
 return {atKien,atThaiHoa,atPalace,atCam,atTu,atDamTemple,atMu,atGiao,atXuong,atTho,atUng,atHieu,bridgeWalks:[...(crane?.walks??[]),...(aquarium?.site.walks??[])],atKhiem:(x,z)=>!!architecture&&(khiem.sample(x,z)!=null||Math.hypot(x-anchors.langtuduc[0],z-anchors.langtuduc[1])<1.6),plots:layout,configure:view.configure,terrain:{...createTerrain(layout,houses,wet,siteClearance,bridgeFloor),getHeightAt:floor,groundAt},groundPoint:(x,y)=>pickDeck(x,y)??khiem.project(x,y)??view.groundPoint(x,y),heights,anchors,gates,houses,draw,get diorama(){return view.diorama},steer:view.steer,get yaw(){return view.yaw},screen:([x,z],h=0)=>view.screen([x,z],h+groundAt(x,z)),route,zoom:view.zoom,pan:view.pan,cycle:view.cycle,reset:view.reset}
}
