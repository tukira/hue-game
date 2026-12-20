import '@fontsource-variable/source-sans-3'
import '@fontsource-variable/playfair-display'
import './demo.css'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {TerrainMapBuilder} from './TerrainMapBuilder'
import {readHue, type Raster} from './hueDem'
import {sampleValley, smooth} from './demoData'
import {makePlate} from './demoPlate'
import {palette} from './terrainShader'

const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const canvas = document.querySelector('canvas')!
const scene = new T.Scene()
const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true})
const camera = new T.OrthographicCamera(-1,1,1,-1,1,90000)
const controls = new OrbitControls(camera,canvas)
controls.maxPolarAngle = Math.PI*.48
controls.minZoom = .5
controls.maxZoom = 16
const sun = new T.DirectionalLight(0xfff4d9,1.05)
sun.position.set(-5,7,4)
scene.add(new T.AmbientLight(0xe4efff,.48),sun)
const group = new T.Group()
scene.add(group)

let raster: Raster, terrain: TerrainMapBuilder
let plate: ReturnType<typeof makePlate> | undefined
let frame = 0
const fmt = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1})
const ray = new T.Raycaster()
const mouse = new T.Vector2()
const tip = el('tip')
const numeric = (id: string) => Number(input(id).value)

// Render on demand. A burst of pointer events costs at most one frame per refresh.
function requestDraw() {
  tip.hidden = true
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    el('compass').style.transform = 'rotate('+controls.getAzimuthalAngle()+'rad)'
    renderer.render(scene,camera)
  })
}
controls.addEventListener('change',requestDraw)

function resize() {
  const {clientWidth:w,clientHeight:h} = canvas
  if (!w || !h) return
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7,Math.sqrt(2300000/(w*h))))
  renderer.setSize(w,h,false)
  const span = Math.max(10800,19200*h/w)
  camera.top = span/2
  camera.right = span*w/h/2
  camera.left = -camera.right
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  requestDraw()
}
const observer = new ResizeObserver(resize)
observer.observe(canvas)

function reset(plan = false) {
  controls.target.set(0,200,0)
  camera.zoom = 1
  if (plan) camera.position.set(300,30000,.001)
  else camera.position.set(24500,20400,8700)
  camera.updateProjectionMatrix()
  controls.update()
  requestDraw()
}
function style() {
  el('opacityValue').textContent = numeric('opacity')+'%'
  el('waterValue').textContent = fmt.format(numeric('water'))+' m'
  terrain?.setWaterLevel(numeric('water'))
  terrain?.setContourStyle({
    minorStep:numeric('minor'),majorStep:numeric('major'),lineColor:input('ink').value,
    opacity:input('lines').checked ? numeric('opacity')/100 : 0
  })
  const stops = [-22,0,0,9,25,57,128,185,218]
  // Nonlinear legend gives the lowlands a readable interval.
  const fractions = [0,20,20,30,40,52,68,85,100]
  el('ramp').style.background = 'linear-gradient(90deg,'+palette.map((c,i)=>c+' '+fractions[i]+'%').join(',')+')'
  el('ticks').replaceChildren(...[0,1,4,6,8].map(i=>{
    const span = document.createElement('span')
    span.style.left = fractions[i]+'%'
    span.style.transform = 'translateX(-'+(i===0?0:i===8?100:50)+'%)'
    span.textContent = fmt.format(stops[i]+numeric('water'))
    return span
  }))
  requestDraw()
}

function removePlate() {
  if (!plate) return
  plate.removeFromParent()
  plate.material.dispose()
  plate.geometry.dispose()
  plate = undefined
}
function scale() {
  const factor = numeric('scale')
  el('scaleValue').textContent = fmt.format(factor)+'×'
  if (!terrain) return
  terrain.setVerticalScale(factor)
  removePlate()
  plate = makePlate(terrain.mesh.geometry,raster.width,raster.height,factor)
  group.add(plate)
  requestDraw()
}
function reload() {
  if (!raster) return
  const values = input('filter').checked ? smooth(raster) : raster.grid
  terrain.loadFromHeightmap(values,raster.width,raster.height)
  scale()
}

function show(data: Raster) {
  const {width,height,dx,dz,grid} = data
  const real = data.lon !== undefined
  raster = data
  terrain?.dispose()
  terrain = new TerrainMapBuilder({cellSizeX:dx,cellSizeZ:dz})
  group.position.set(-(width-1)*dx/2,0,-(height-1)*dz/2)
  group.add(terrain.mesh)
  reload()
  style()
  reset()
  let low = Infinity, high = -Infinity
  for (const h of grid) { low = Math.min(low,h); high = Math.max(high,h) }
  el('low').textContent = fmt.format(low)+' m'
  el('high').textContent = fmt.format(high)+' m'
  el('source').textContent = real ? 'hue_dem.tif' : 'Đồi và sông'
  el('extent').textContent = width+' × '+height+' mẫu'
  el('metadata').textContent = (real ? 'WGS 84' : 'Dữ liệu mẫu')+'  ·  '+fmt.format(width*dx/1000)+' × '+fmt.format(height*dz/1000)+' km'
  el('dem').setAttribute('aria-pressed',String(real))
  el('sample').setAttribute('aria-pressed',String(!real))
  el('loading').hidden = true
}

let start = new T.Vector2()
canvas.addEventListener('pointerdown',e => start.set(e.clientX,e.clientY))
canvas.addEventListener('click',e => {
  if (!terrain || start.distanceTo(mouse.set(e.clientX,e.clientY)) > 5) return
  const bounds = canvas.getBoundingClientRect()
  const x = e.clientX-bounds.left, y = e.clientY-bounds.top
  mouse.set(2*x/bounds.width-1,1-2*y/bounds.height)
  ray.setFromCamera(mouse,camera)
  const hit = ray.intersectObject(terrain.mesh,false)[0]
  tip.hidden = !hit
  if (!hit) return
  const p = group.worldToLocal(hit.point)
  const {lon,lat,degreesX,degreesY,grid,width,dx,dz} = raster
  const i = p.x/dx, j = p.z/dz
  const level = terrain.getElevationAt(p.x,p.z)
  const raw = grid[Math.round(j)*width+Math.round(i)]
  tip.textContent = 'Bề mặt  '+fmt.format(level)+' m\nMẫu gần nhất  '+fmt.format(raw)+' m'
  if (lat !== undefined && lon !== undefined && degreesX && degreesY) {
    tip.textContent += '\n'+(lat+j*degreesY).toFixed(5)+'° N  '+(lon+i*degreesX).toFixed(5)+'° E'
  }
  tip.style.left = Math.max(4,Math.min(x+12,bounds.width-tip.offsetWidth-6))+'px'
  tip.style.top = Math.max(4,y-tip.offsetHeight-8)+'px'
})

for (const id of ['opacity','minor','major','ink','lines','water']) el(id).oninput = style
el('scale').oninput = scale
el('filter').onchange = reload
el('reset').onclick = () => reset()
el('plan').onclick = () => reset(true)
for (const [id,k] of [['plus',1.25],['minus',.8]] as const) {
  el(id).onclick = () => {
    camera.zoom = T.MathUtils.clamp(camera.zoom*k,controls.minZoom,controls.maxZoom)
    camera.updateProjectionMatrix()
    requestDraw()
  }
}

async function startDemo() {
  resize()
  reset()
  const dem = el('dem') as HTMLButtonElement
  dem.disabled = true
  el('sample').onclick = () => show(sampleValley())
  try {
    const data = await readHue()
    if (data) {
      dem.disabled = false
      dem.onclick = () => show(data)
      if (!raster) show(data)
    } else if (!raster) show(sampleValley())
  } catch (error) {
    console.error(error)
    show(sampleValley())
    el('metadata').textContent = 'Không đọc được DEM · Đang dùng dữ liệu mẫu'
  }
}
void startDemo()
if (import.meta.hot) import.meta.hot.dispose(() => {
  cancelAnimationFrame(frame)
  controls.dispose()
  observer.disconnect()
  removePlate()
  terrain?.dispose()
  renderer.dispose()
})
