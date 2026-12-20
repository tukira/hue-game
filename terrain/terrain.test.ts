import {describe,expect,it,vi} from 'vitest'
import {Raycaster, Vector3} from 'three'
import {TerrainMapBuilder} from './TerrainMapBuilder'
import {heightmapSurface} from './terrainMath'
import {sampleValley,smooth} from './demoData'

const contours = {
  type: 'FeatureCollection',
  features: [
    {type:'Feature',properties:{elevation:10},geometry:{type:'LineString',coordinates:[[0,0],[0,20]]}},
    {type:'Feature',properties:{ele:'20'},geometry:{type:'MultiLineString',coordinates:[[[2,9],[2,11]],[[-2,9],[-2,11]]]}},
  ]
}

describe('TerrainMapBuilder', () => {
  it('uses the rendered triangles on both sides of a grid diagonal, including boundaries', () => {
    const builder = new TerrainMapBuilder({originX:-2,originZ:4,cellSizeX:2,cellSizeZ:3,verticalScale:2})
    const mesh = builder.loadFromHeightmap([0,2,4,10,20,50],3,2)
    mesh.updateMatrixWorld()
    const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0))
    for (const [x,z] of [[-1.6,4.6],[-.2,6.9],[1.6,5.6],[0,6],[2,7]]) {
      ray.ray.origin.set(x,150,z)
      expect(builder.getHeightAt(x,z)).toBeCloseTo(ray.intersectObject(mesh)[0].point.y)
    }
    expect(builder.getHeightAt(-1,5.5)).toBe(12)
    expect(builder.getHeightAt(2.1,7)).toBeNaN()
    expect(builder.getElevationAt(2,7)).toBe(50)
    builder.dispose()
  })
  it('retains the long contour in the middle of a narrow valley', () => {
    const builder = new TerrainMapBuilder({project:(x,y)=>[x+10,-y]})
    const mesh = builder.loadFromContours(contours)
    expect(builder.getHeightAt(10,-10)).toBeCloseTo(10)
    expect(builder.getHeightAt(11,-10)).toBeCloseTo(15)
    expect(builder.getHeightAt(12,-10)).toBeCloseTo(20)
    expect(builder.getHeightAt(12,-1)).toBeNaN()
    const normal = mesh.geometry.getAttribute('normal')
    for (let i=0;i<normal.count;i++) expect(normal.getY(i)).toBeGreaterThan(0)
    builder.dispose()
  })
  it('reads closed 3D contour lines and handles duplicated end vertices', () => {
    const builder = new TerrainMapBuilder()
    builder.loadFromContours({type:'LineString',coordinates:[[0,0,9],[0,2,9],[2,2,9],[0,0,9]]})
    expect(builder.getHeightAt(.5,1)).toBeCloseTo(9)
    builder.dispose()
  })
  it('updates style without rebuilding, frees resources on replacement and shutdown', () => {
    const b = new TerrainMapBuilder()
    const mesh = b.loadFromContours(contours)
    const release = vi.spyOn(mesh.geometry,'dispose')
    const freeMaterial = vi.spyOn(mesh.material,'dispose')
    b.setContourStyle({minorStep:2,majorStep:8,opacity:.4,lineColor:0xff0000})
    expect(mesh.material.uniforms.minorStep.value).toBe(2)
    expect(mesh.material.uniforms.majorStep.value).toBe(8)
    expect(mesh.material.uniforms.lineOpacity.value).toBe(.4)
    expect(release).not.toHaveBeenCalled()
    b.loadFromHeightmap([0,0,0,0],2,2)
    expect(release).toHaveBeenCalledOnce()
    const normal = mesh.geometry.getAttribute('normal')
    for (let i=0;i<normal.count;i++) expect(normal.getY(i)).toBe(1)
    const releaseNew = vi.spyOn(mesh.geometry,'dispose')
    b.dispose()
    b.dispose()
    expect(releaseNew).toHaveBeenCalledOnce()
    expect(freeMaterial).toHaveBeenCalledOnce()
    expect(b.getHeightAt(0,0)).toBeNaN()
  })
  it('rejects invalid input without losing the previous surface', () => {
    const b = new TerrainMapBuilder()
    b.loadFromHeightmap([1,2,3,4],2,2)
    expect(()=>b.loadFromContours({type:'FeatureCollection',features:[]})).toThrow()
    expect(()=>b.setContourStyle({minorStep:0})).toThrow()
    expect(()=>b.loadFromHeightmap([1,NaN,3,4],2,2)).toThrow()
    expect(()=>heightmapSurface([1,2],2,2)).toThrow()
    expect(b.getHeightAt(0,0)).toBe(1)
    b.dispose()
  })
  it('keeps unsmoothed samples intact and includes hills and riverbed', () => {
    const data = sampleValley()
    const original = data.grid.slice()
    const result = smooth(data)
    expect(result.some(x=>x<0)).toBe(true)
    expect(result.some(x=>x>100)).toBe(true)
    expect(result.every(Number.isFinite)).toBe(true)
    expect(data.grid.every((n,i)=>n===original[i])).toBe(true)
  })
})
