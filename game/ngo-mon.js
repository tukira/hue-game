import {gateOpening} from './placement.js'

export const terraceHeight=.30

// Blender's +Z faces the street after glTF export. Keep the roof line intact
// and widen only the lower gate to fit the playable road and its pavements.
export function gateParts(model){
 const parts=[]
 model.updateMatrixWorld(true)
 model.traverse(mesh=>{
   if(!mesh.isMesh)return
   const section=mesh.name.slice(0,2)
   const base=section==='01'||section==='02'
   const paving=mesh.name.startsWith('03b')
   const upper=!base&&!paving
   const g=mesh.geometry
   g.applyMatrix4(mesh.matrixWorld)
   const pos=g.attributes.position
   const hinge=upper?terraceHeight:0
   for(let i=0;i<pos.count;i++){
     let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
     const a=Math.abs(x)
     if(paving&&z>3.005){
       x*=a<3?.074:.444/13.97
     }else if(base||paving){
       const half=gateOpening/2
       // The folded door leaves reach 1.94 m from the axis. The side
       // arches begin at 13.84 m and the outer walls end at 29.2 m.
       const u=a<1.94?a/1.94*half:a<13.84?
         half+(a-1.94)/11.9*(.444-half):.444+(a-13.84)*.0156
       x=Math.sign(x)*u
     }else x*=.02345
     y=y<=5.6?y*terraceHeight/5.6:terraceHeight+(y-5.6)*.034
     pos.setXYZ(i,x,y-hinge,(z-1.52)*.021)
   }
   g.computeVertexNormals()
   g.computeBoundingBox()
   g.computeBoundingSphere()
   parts.push({g,hinge,paving})
 })
 return parts
}
