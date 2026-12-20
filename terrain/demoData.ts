import type {Raster} from './hueDem'

export function sampleValley(): Raster {
  const width = 221, height = 401, grid = new Float32Array(width * height)
  for (let i = 0; i < grid.length; i++) {
    const x = (i % width) / (width - 1), z = Math.floor(i / width) / (height - 1)
    const hill = (u: number,v: number,w: number) => Math.exp(-((x-u)**2 + 3*(z-v)**2) / w)
    const hills = 182*hill(.26,.73,.039)+119*hill(.8,.33,.041)+84*hill(.2,.25,.034)+65*hill(.85,.89,.06)
    const river = x-.51-.12*Math.sin(z*12)-.045*Math.sin(z*24)
    const flats = 8+3*Math.sin(16*x)*Math.cos(14*z)
    grid[i] = flats + hills*(1+.07*Math.cos(21*x+16*z))* (1-Math.exp(-river*river/.012)) - 26*Math.exp(-river*river/.0015)
  }
  return {grid,width,height,dx:34,dz:36}
}

// Display option only. The original DEM is retained for readout and mesh reloads.
export function smooth({grid,width}: Raster) {
  const a = new Float32Array(grid.length), b = new Float32Array(grid.length)
  for (let i=0;i<grid.length;i++) {
    const x = i%width
    a[i] = ((x ? grid[i-1] : grid[i])+2*grid[i]+(x+1<width ? grid[i+1] : grid[i]))/4
  }
  for (let i=0;i<a.length;i++) b[i] = ((a[i-width]??a[i])+2*a[i]+(a[i+width]??a[i]))/4
  return b
}
