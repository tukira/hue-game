import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Preserve the Blender origin under the pole. Batch the separate masonry,
// steps and flag into two coloured meshes, including for the unfolding pass.
function splitModel(model,split,scale){
 model.updateMatrixWorld(true)
 const base=[],mast=[]
 model.traverse(o=>{
   if(!o.isMesh)return
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
   g.applyMatrix4(o.matrixWorld)
   for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal')g.deleteAttribute(name)
   const colors=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<colors.length;i+=3)o.material.color.toArray(colors,i)
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   g.computeBoundingBox()
   const parts=g.boundingBox.min.y>=split?mast:base
   parts.push(g)
 })
 return [base,mast].filter(parts=>parts.length).map(parts=>{
   const g=mergeGeometries(parts)
   g.scale(scale,scale,scale)
   g.computeBoundingBox()
   return g
 })
}

export function flagTower(model){
 return splitModel(model,18.53,1/46)
}

export function cityGate(model){
 const [base,upper]=splitModel(model,8.499,1)
 upper.translate(0,-8.5,0)
 upper.computeBoundingBox()
 return [base,upper]
}

export function riverPavilion(model){
 return splitModel(model,Infinity,1)[0]
}
