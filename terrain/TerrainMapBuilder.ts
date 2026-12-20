import {BufferAttribute, BufferGeometry, Color, Mesh} from 'three'
import {contourSurface, heightmapSurface, type GridOptions, type Project, type Surface} from './terrainMath'
import {terrainMaterial, type ContourStyle} from './terrainShader'

export interface TerrainOptions extends GridOptions {
  waterLevel?: number
  project?: Project
  verticalScale?: number
}

export class TerrainMapBuilder {
  readonly mesh: Mesh<BufferGeometry, ReturnType<typeof terrainMaterial>>
  private surface?: Surface
  private disposed = false

  constructor(private readonly options: TerrainOptions = {}) {
    this.mesh = new Mesh(new BufferGeometry(), terrainMaterial(0))
    this.setWaterLevel(options.waterLevel ?? 0)
    this.setVerticalScale(options.verticalScale ?? 1)
  }

  loadFromHeightmap(grid: ArrayLike<number>, width: number, height: number) {
    return this.replace(heightmapSurface(grid,width,height,this.options))
  }

  loadFromContours(geojson: unknown) {
    return this.replace(contourSurface(geojson,this.options.project))
  }

  private replace(surface: Surface) {
    if (this.disposed) throw new Error('TerrainMapBuilder is disposed')
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new BufferAttribute(surface.positions,3))
    geometry.setIndex(new BufferAttribute(surface.indices,1))
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
    this.surface = surface
    return this.mesh
  }

  /** Local coordinates, before parent transforms. NaN outside the terrain. */
  getHeightAt(x: number, z: number): number {
    return this.getElevationAt(x,z) * this.mesh.scale.y
  }

  getElevationAt(x: number, z: number): number {
    return this.surface?.sample(x,z) ?? NaN
  }

  setVerticalScale(scale: number) {
    if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('Invalid vertical scale')
    this.mesh.scale.y = scale
  }

  setWaterLevel(value: number) {
    if (!Number.isFinite(value)) throw new RangeError('Invalid water level')
    this.mesh.material.uniforms.waterLevel.value = value
  }

  setContourStyle({minorStep,majorStep,lineColor,opacity}: Partial<ContourStyle>) {
    const u = this.mesh.material.uniforms
    const minor = minorStep ?? u.minorStep.value, major = majorStep ?? u.majorStep.value
    if (!Number.isFinite(minor) || !Number.isFinite(major) || minor <= 0 || major < minor)
      throw new RangeError('Expected 0 < minorStep <= majorStep')
    if (opacity !== undefined && !(opacity >= 0 && opacity <= 1)) throw new RangeError('Expected opacity in [0,1]')
    u.minorStep.value = minor
    u.majorStep.value = major
    if (lineColor !== undefined) u.lineColor.value = new Color(lineColor)
    if (opacity !== undefined) u.lineOpacity.value = opacity
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.surface = undefined
  }
}
