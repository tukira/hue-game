import Constrainautor from '@kninnug/constrainautor'
import Delaunator from 'delaunator'

export interface GridOptions {
  /** Distance between sample centres. Rows run toward +Z. */
  cellSizeX?: number
  cellSizeZ?: number
  originX?: number
  originZ?: number
}

export type Point = readonly [number, number]
export type Project = (x: number, y: number) => Point

export interface Surface {
  positions: Float32Array
  indices: Uint32Array
  sample(x: number, z: number): number
}

function finite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError('Expected finite coordinates and elevations')
  return value
}

export function heightmapSurface(grid: ArrayLike<number>, width: number, height: number,
  {cellSizeX: sx = 1, cellSizeZ: sz = 1, originX: x0 = 0, originZ: z0 = 0}: GridOptions = {}): Surface {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || grid.length !== width * height)
    throw new RangeError('Heightmap requires width × height samples, at least 2 × 2')
  if (finite(sx) <= 0 || finite(sz) <= 0) throw new RangeError('Cell sizes must be positive')
  finite(x0)
  finite(z0)
  const positions = new Float32Array(grid.length * 3)
  const indices = new Uint32Array((width - 1) * (height - 1) * 6)
  let t = 0
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = row * width + col
      positions[i * 3] = x0 + sx * col
      positions[i * 3 + 1] = finite(grid[i])
      positions[i * 3 + 2] = z0 + sz * row
      if (row === height - 1 || col === width - 1) continue
      indices[t++] = i
      indices[t++] = i + width
      indices[t++] = i + 1
      indices[t++] = i + 1
      indices[t++] = i + width
      indices[t++] = i + width + 1
    }
  }
  const elevation = (i: number) => positions[i * 3 + 1]
  function sample(x: number, z: number) {
    const u = (x - x0) / sx, v = (z - z0) / sz
    if (u < 0 || u > width - 1 || v < 0 || v > height - 1) return NaN
    const ix = Math.min(Math.floor(u), width - 2), iz = Math.min(Math.floor(v), height - 2)
    const a = iz * width + ix, b = a + 1, c = a + width
    const dx = u - ix, dz = v - iz
    // Interpolate on the same diagonal used by the index buffer.
    return dx + dz <= 1
      ? elevation(a) * (1 - dx - dz) + elevation(b) * dx + elevation(c) * dz
      : elevation(b) * (1 - dz) + elevation(c) * (1 - dx) + elevation(c + 1) * (dx + dz - 1)
  }
  return {positions, indices, sample}
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new TypeError('Invalid GeoJSON object')
  return value as Record<string, unknown>
}

type Vertex = [number, number, number]

/** Interpolate scattered contour vertices within their convex hull. */
export function contourSurface(geojson: unknown, project: Project = (x, y) => [x, y]): Surface {
  const root = object(geojson)
  const features: unknown = root.type === 'FeatureCollection' ? root.features : [root]
  if (!Array.isArray(features)) throw new TypeError('Expected GeoJSON features')
  const points = new Map<string, number>()
  const vertices: Vertex[] = []
  const edges: [number, number][] = []
  for (const item of features) {
    const feature = object(item)
    const props = object(feature.properties ?? {})
    const level = props.elevation ?? props.ele ?? props.height ?? props.contour ?? props.ELEV
    const geometry = object(feature.type === 'Feature' ? feature.geometry : feature)
    const lines: unknown = geometry.type === 'LineString' ? [geometry.coordinates]
      : geometry.type === 'MultiLineString' ? geometry.coordinates : null
    if (!Array.isArray(lines)) throw new TypeError('Expected LineString or MultiLineString')
    for (const line of lines) {
      if (!Array.isArray(line) || line.length < 2) throw new TypeError('Invalid contour line')
      let previous: number | undefined
      for (const point of line) {
        if (!Array.isArray(point)) throw new TypeError('Invalid contour vertex')
        const [x, z] = project(finite(point[0]), finite(point[1]))
        const h = finite(typeof level === 'string' && level.trim() ? Number(level) : level ?? point[2])
        const key = finite(x) + ',' + finite(z)
        let index = points.get(key)
        if (index === undefined) {
          index = vertices.push([x, h, z]) - 1
          points.set(key, index)
        } else if (vertices[index][1] !== h) {
          throw new RangeError('Conflicting contour elevations')
        }
        if (previous !== undefined && previous !== index) edges.push([previous,index])
        previous = index
      }
    }
  }
  const positions = Float32Array.from(vertices.flat())
  const triangulation = Delaunator.from(vertices, p => p[0], p => p[2])
  const indices = triangulation.triangles
  if (!indices.length) throw new RangeError('At least three non-collinear samples required')

  // Force every contour segment to remain an edge, including long diagonals.
  new Constrainautor(triangulation).constrainAll(edges)

  // Spatial lookup avoids scanning the entire triangulation per moving object.
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  for (const [x,,z] of vertices) {
    left = Math.min(left,x); right = Math.max(right,x)
    top = Math.min(top,z); bottom = Math.max(bottom,z)
  }
  const n = Math.min(128, Math.ceil(Math.sqrt(indices.length / 12)))
  const col = (x: number) => Math.min(n - 1, Math.floor(n * (x - left) / (right - left)))
  const row = (z: number) => Math.min(n - 1, Math.floor(n * (z - top) / (bottom - top)))
  const bins = Array.from({length: n * n}, (): number[] => [])
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertices[indices[i]], b = vertices[indices[i + 1]], c = vertices[indices[i + 2]]
    const x1 = col(Math.min(a[0], b[0], c[0])), x2 = col(Math.max(a[0], b[0], c[0]))
    const z1 = row(Math.min(a[2], b[2], c[2])), z2 = row(Math.max(a[2], b[2], c[2]))
    for (let r = z1; r <= z2; r++) for (let k = x1; k <= x2; k++) bins[r * n + k].push(i)
  }
  function sample(x: number, z: number) {
    if (!(x >= left && x <= right && z >= top && z <= bottom)) return NaN
    for (const i of bins[row(z) * n + col(x)]) {
      const [ax, ay, az] = vertices[indices[i]]
      const [bx, by, bz] = vertices[indices[i + 1]]
      const [cx, cy, cz] = vertices[indices[i + 2]]
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det
      if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) return u * ay + v * by + (1 - u - v) * cy
    }
    return NaN
  }
  return {positions, indices, sample}
}
