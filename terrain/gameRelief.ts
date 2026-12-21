import { BufferAttribute, BufferGeometry, MathUtils } from 'three'
import { heightmapSurface } from './terrainMath'
import type { Raster } from './hueDem'

interface Plot { x:number; z:number; radius:number }
interface Water { id:string; banks:[number[],number[]][]; contains:(x:number,z:number)=>boolean }
const {clamp,smoothstep,lerp} = MathUtils

// The street layout compresses the southern districts much more than the centre.
// Latitude control points follow local OSM landmarks (data/raw and osm_data).
const south = [
  [0,16.46761],[12,16.454],[17.35,16.43874],[19.07,16.42974],
  [26.08,16.41790],[29.26,16.39871],[31.53,16.38789],[36.08,16.36642],[39,16.3595]
]
function latitude(z:number) {
  for (let i=1;i<south.length;i++) {
    const [a,start] = south[i-1], [b,end] = south[i]
    if (z<=b) return lerp(start,end,(z-a)/(b-a))
  }
  return south[south.length-1][1]
}

// Low-pass in game space, not in degrees. Three box passes approximate a Gaussian.
function blur(data:Float32Array,width:number,radius:number) {
  const temp = new Float32Array(data.length)
  function pass(src:Float32Array,dst:Float32Array,lines:number,length:number,stride:number,step:number) {
    for(let i=0;i<lines;i++){
      const base = i*stride
      let sum = src[base]*(radius+1)
      for(let j=1;j<=radius;j++) sum+=src[base+j*step]
      for(let j=0;j<length;j++){
        dst[base+j*step]=sum/(2*radius+1)
        sum+=src[base+Math.min(j+radius+1,length-1)*step]-src[base+Math.max(0,j-radius)*step]
      }
    }
  }
  const height = data.length/width
  pass(data,temp,height,width,width,1)
  pass(temp,data,width,height,1,width)
}

export const gameExaggeration = 1.5

interface SiteProjection {
  (x:number,z:number,base:number,elevation:(lon:number,lat:number)=>number):number
  approach?:(x:number,z:number,y:number,finish:boolean)=>number
  fixed?:(x:number,z:number,spacing:number)=>boolean
}

// Diffuse height differences after the surveyed sites have been inserted.
// Never diffuse through water or into a fixed foundation. Red/black sweeps
// let both sides of each road share a single continuous terrain surface.
function smoothApproaches(grid:Float32Array,width:number,spacing:number,fixed:Uint8Array) {
  const height=grid.length/width
  const passes=Math.ceil((.85/spacing)**2)
  for(let pass=0;pass<passes;pass++){
    for(let parity=0;parity<2;parity++)for(let j=1;j<height-1;j++){
      const end=(j+1)*width-1
      for(let k=j*width+1+((j+parity)&1);k<end;k+=2){
        if(!fixed[k])grid[k]=(grid[k-1]+grid[k+1]+grid[k-width]+grid[k+width])*.25
      }
    }
  }
}

export function buildGameRelief(dem:Raster, localPatch:BufferGeometry, plots:ReadonlyMap<string,Plot>,
  waters:Water[], exaggeration=gameExaggeration,
  projectSite?:SiteProjection) {
  const {lon,lat,degreesX,degreesY}=dem
  if(lon===undefined || lat===undefined || !degreesX || !degreesY) throw new Error('Missing DEM georeference')
  const source = heightmapSurface(dem.grid,dem.width,dem.height)
  // Match the exact pitch and diagonal of the existing Khiêm Lăng courtyard mesh.
  // Its outermost ring used to extend to the horizon and is replaced below.
  const patch = localPatch.getAttribute('position')
  const stride = Math.sqrt(patch.count)
  const px = patch.getX(stride+1), pz = patch.getZ(stride+1)
  const size = stride-3
  const spacing = (patch.getX(stride+1+size)-px)/size
  const left = Math.ceil((px+44)/spacing), top = Math.ceil((pz-11)/spacing)
  const x0=px-left*spacing, z0=pz-top*spacing
  const width = Math.ceil((40-x0)/spacing)+1, height = Math.ceil((52-z0)/spacing)+1
  const grid = new Float32Array(width*height)
  const shore = new Float32Array(grid.length)
  const water = waters.filter(w=>w.id==='Sông Hương'||w.id==='Hồ Thủy Tiên')
  // ≈110 m per horizontal map unit between the southern tombs. Use this
  // geographic scale for relief instead of the enlarged architectural scale.
  const metresPerMapUnit=110
  const east = Float64Array.from({length:width},(_,i)=>
    clamp((107.578913+(x0+i*spacing+.46)*metresPerMapUnit/dem.dx*degreesX-lon)/degreesX,0,dem.width-1))
  for(let j=0;j<height;j++) {
    const z=z0+j*spacing, row=clamp((latitude(z)-lat)/degreesY,0,dem.height-1)
    for(let i=0;i<width;i++){
      const x=x0+i*spacing, k=j*width+i
      const elevation = source.sample(east[i],row)
      grid[k]=Math.max(0,elevation-5)*exaggeration/metresPerMapUnit
      if(water.some(w=>w.contains(x,z))) shore[k]=1
    }
  }
  // Mark the four vertices of every shoreline cell, including narrow inlets.
  for(const body of water)for(const [[a,b],[c,d]] of body.banks){
    const steps=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)*4/spacing))
    for(let i=0;i<=steps;i++){
      const u=Math.floor((lerp(a,c,i/steps)-x0)/spacing)
      const v=Math.floor((lerp(b,d,i/steps)-z0)/spacing)
      if(u<0||u>=width-1||v<0||v>=height-1)continue
      const k=v*width+u
      shore[k]=shore[k+1]=shore[k+width]=shore[k+width+1]=1
    }
  }
  const dry=Float32Array.from(shore,v=>1-v)
  for(let i=0;i<3;i++){blur(grid,width,4);blur(dry,width,3)}
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=x0+i*spacing,z=z0+j*spacing,k=j*width+i
    const outside=Math.max(px-x,x-px-spacing*size,pz-z,z-pz-spacing*size)
    // Keep the old city, bridge landings, water and local survey on their datum.
    grid[k]*=smoothstep(z,14.9,19.5)*smoothstep(outside,.45,4.4)*smoothstep(dry[k],.48,1)
  }
  // Ease the short, steep transition between the temple court and the lakeside road.
  const temple=plots.get('chuaquangminh')
  if(temple){
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const dx=x0+i*spacing-temple.x,dz=z0+j*spacing-temple.z
      grid[j*width+i]*=lerp(.3,1,smoothstep(dx*dx+dz*dz,2.25,16))
    }
  }
  // Level each southern building pad while retaining a soft transition to the hillside.
  function levelPlots(margin:number,falloff:number) {
    for(const [id,{x,z,radius}] of plots) {
      if(z<15 || id==='langtuduc')continue
      const u=(x-x0)/spacing, v=(z-z0)/spacing
      if(u<0 || u>width-1 || v<0 || v>height-1)continue
      const level=grid[Math.round(v)*width+Math.round(u)]
      const range=(radius+falloff)/spacing
      for(let j=Math.max(0,Math.ceil(v-range));j<=v+range&&j<height;j++){
        for(let i=Math.max(0,Math.ceil(u-range));i<=u+range&&i<width;i++){
          const distance=Math.hypot(i-u,j-v)*spacing
          const k=j*width+i
          grid[k]=lerp(level,grid[k],smoothstep(distance,radius+margin,radius+falloff))
        }
      }
    }
  }
  levelPlots(.35,2.2)
  // Blend down to the banks again after levelling nearby parcels.
  for(let i=0;i<grid.length;i++)grid[i]*=smoothstep(dry[i],.35,.93)
  // Limit abrupt changes caused by resampling the compressed southern edge.
  // Bound both gradient components so diagonal roads stay within the same grade.
  const limit=spacing*.16/Math.SQRT2
  for(const dir of [1,-1]){
    for(let k=dir>0?0:grid.length-1;k>=0&&k<grid.length;k+=dir){
      const prev=k-dir*width, prevCol=k-dir
      if(prev>=0&&prev<grid.length)grid[k]=Math.min(grid[k],grid[prev]+limit)
      if(dir>0?k%width>0:k%width<width-1)grid[k]=Math.min(grid[k],grid[prevCol]+limit)
    }
  }
  blur(grid,width,2)
  // Restore flat foundations after smoothing, without filling shoreline cells.
  levelPlots(.18,.75)
  for(let k=0;k<grid.length;k++)if(shore[k])grid[k]=0
  for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){
    grid[(top+j)*width+left+i]=patch.getY((j+1)*stride+i+1)
  }
  if(projectSite){
    // Site anchors use bilinear GeoTIFF samples. Resample from the same
    // four pixel centres before triangulating in the remapped game grid.
    const elevation=(x:number,y:number)=>{
      const u=clamp((x-lon)/degreesX,0,dem.width-1),v=clamp((y-lat)/degreesY,0,dem.height-1)
      const i=Math.min(Math.floor(u),dem.width-2),j=Math.min(Math.floor(v),dem.height-2)
      const a=j*dem.width+i,b=a+dem.width
      return lerp(lerp(dem.grid[a],dem.grid[a+1],u-i),lerp(dem.grid[b],dem.grid[b+1],u-i),v-j)
    }
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      if(i>=left&&i<=left+size&&j>=top&&j<=top+size)continue
      const index=j*width+i
      grid[index]=projectSite(x0+i*spacing,z0+j*spacing,grid[index],elevation)
    }
  }
  if(projectSite?.fixed){
    const fixed=new Uint8Array(grid.length)
    const pads=[...plots.values()].filter(p=>p.z>=z0)
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const k=j*width+i,x=x0+i*spacing,z=z0+j*spacing
      if(shore[k] || (i>=left&&i<=left+size&&j>=top&&j<=top+size)
        || projectSite.fixed(x,z,spacing)
        || pads.some(p=>(x-p.x)**2+(z-p.z)**2<=(p.radius+spacing*Math.SQRT2)**2))fixed[k]=1
      else if(projectSite.approach)grid[k]=projectSite.approach(x,z,grid[k],false)
    }
    smoothApproaches(grid,width,spacing,fixed)
    // Fit long approach grades last so nearby level pads cannot pull a dip
    // into the climb. Only free ground may change.
    if(projectSite.approach)for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
      const k=j*width+i
      if(!fixed[k])grid[k]=projectSite.approach(x0+i*spacing,z0+j*spacing,grid[k],true)
    }
  }
  const field=heightmapSurface(grid,width,height,{cellSizeX:spacing,cellSizeZ:spacing,originX:x0,originZ:z0})
  const geometry=new BufferGeometry()
  const position=new BufferAttribute(field.positions,3)
  // Extend the flat northern floodplain and far edges without tessellating empty space.
  for(let i=0;i<width;i++){
    position.setZ(i,-90)
    position.setZ((height-1)*width+i,90)
  }
  for(let j=0;j<height;j++){
    position.setX(j*width,-90)
    position.setX((j+1)*width-1,90)
  }
  geometry.setAttribute('position',position)
  geometry.setIndex(new BufferAttribute(field.indices,1))
  geometry.computeVertexNormals()
  // Remap the stretched border cells so picking and height queries still agree.
  function gridAxis(value:number,start:number,count:number) {
    const end=start+(count-1)*spacing
    if(value<start+spacing)return lerp(start,start+spacing,(value+90)/(start+spacing+90))
    if(value>end-spacing)return lerp(end-spacing,end,(value-end+spacing)/(90-end+spacing))
    return value
  }
  function sample(x:number,z:number) {
    if(z<z0+spacing || Math.abs(x)>90 || z>90)return 0
    return field.sample(gridAxis(x,x0,width),gridAxis(z,z0,height))
  }
  return {geometry,sample}
}
