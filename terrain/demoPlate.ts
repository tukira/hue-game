import {BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Color, DoubleSide} from 'three'

// A cutaway edge for the review scene only, excluded from sampling and raycasting.
export function makePlate(ground: BufferGeometry, width: number, height: number, scale: number) {
  const top = ground.getAttribute('position')
  const perimeter: number[] = []
  for (let x=0;x<width;x++) perimeter.push(x)
  for (let z=1;z<height;z++) perimeter.push((z+1)*width-1)
  for (let x=width-2;x>=0;x--) perimeter.push((height-1)*width+x)
  for (let z=height-2;z>0;z--) perimeter.push(z*width)
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const rock = ['#867358','#584936','#493e32','#655342','#3e3830','#34332a','#1b2725'].map(c => new Color(c))
  const base = Math.min(-310, (ground.boundingBox?.min.y ?? 0)*scale-45)
  for (const [j,i] of perimeter.entries()) {
    const x = top.getX(i), z = top.getZ(i), h = top.getY(i)*scale
    const fold = Math.sin(x*.003+z*.002)*16 + Math.cos(z*.009-x*.004)*7
    const levels = [h,base-12,base-18,base-26,base-87+fold,base-94+fold,base-162]
    const lit = j<width || j>=2*width+height-2 ? .72 : 1
    levels.forEach((y,k) => {
      positions.push(x,y,z)
      const c = rock[k]
      colors.push(c.r*lit,c.g*lit,c.b*lit)
      if (!k) return
      const a = j*levels.length+k, b = ((j+1)%perimeter.length)*levels.length+k
      indices.push(a-1,a,b,b,b-1,a-1)
    })
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  return new Mesh(geo,new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
}
