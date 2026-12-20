export interface Raster {
  grid: Float32Array
  width: number
  height: number
  dx: number
  dz: number
  lon?: number
  lat?: number
  degreesX?: number
  degreesY?: number
}

export async function readHue(): Promise<Raster | null> {
  const sources = import.meta.glob<string>('../hue_dem.tif', {query:'?url',import:'default',eager:true})
  const src = sources['../hue_dem.tif']
  if (!src) return null
  const response = await fetch(src)
  if (!response.ok) throw new Error('Không tải được hue_dem.tif')
  return decodeHue(await response.arrayBuffer())
}

export async function decodeHue(buffer: ArrayBuffer): Promise<Raster> {
  const {fromArrayBuffer} = await import('geotiff')
  const tiff = await fromArrayBuffer(buffer)
  const image = await tiff.getImage()
  const width = image.getWidth(), height = image.getHeight()
  const [lon,lat] = image.getOrigin()
  const [degreesX,degreesY] = image.getResolution()
  if (image.getGeoKeys()?.GeographicTypeGeoKey !== 4326 || degreesX <= 0 || degreesY >= 0)
    throw new Error('Cần GeoTIFF WGS 84 hướng Bắc lên trên')
  const samples = await image.readRasters({interleave:true,samples:[0]})
  const noData = image.getGDALNoData()
  const grid = Float32Array.from(samples)
  if (grid.some(v => !Number.isFinite(v) || v === noData)) throw new Error('DEM chứa ô trống, cần nội suy trước khi dựng')
  // WGS84 radii of curvature at the central latitude. Local metric approximation.
  const rad = Math.PI / 180, phi = (lat + degreesY * height / 2) * rad
  const e2 = 0.00669437999014, k = Math.sqrt(1 - e2 * Math.sin(phi) ** 2)
  const dx = degreesX * rad * 6378137 * Math.cos(phi) / k
  const dz = -degreesY * rad * 6378137 * (1 - e2) / k ** 3
  return {grid,width,height,dx,dz,lon:lon+degreesX/2,lat:lat+degreesY/2,degreesX,degreesY}
}

