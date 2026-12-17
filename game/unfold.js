import * as T from 'three'

// Parts of each building share one hinge. Batch only local scenery, including shadows.
export function createUnfolding(){
 const cells=new Map(),fixed=[],meshes=[]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let group,visible=[],previousX,previousZ,previousYaw,animating=false
 const key=(x,z)=>Math.floor(x)*256+Math.floor(z)
 function begin(x,z,reach=3.35,gate=false){
   // Start opening scenery earlier as the clear foreground extends.
   group={x,z,reach:reach+.42,gate,parts:[],progress:0}
   const cell=key(x,z)
   if(!cells.has(cell))cells.set(cell,[])
   cells.get(cell).push(group)
   return group
 }
 function part(matrix,color){
   const item={matrix,color}
   if(group)group.parts.push(item)
   else fixed.push(item)
   return item
 }
 function register(mesh,items){
   mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.count=0
   items.forEach(item=>item.mesh=mesh)
   meshes.push(mesh)
 }
 const hinge=new T.Matrix4(),offset=new T.Matrix4(),result=new T.Matrix4()
 function emit(item,fold){
   const {mesh,matrix,color}=item
   mesh.setMatrixAt(mesh.count,fold?result.multiplyMatrices(hinge,matrix):matrix)
   mesh.setColorAt(mesh.count++,color)
 }
 function update(x,z,dt,yaw){
   const moved=previousX!==x||previousZ!==z
   if(!moved&&!animating&&yaw===previousYaw)return false
   previousYaw=yaw
   if(moved){
     const first=previousX===undefined
     previousX=x;previousZ=z
     visible=[]
     for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
       for(const entry of cells.get(key(x+i,z+j))||[]){
         const d=Math.hypot(entry.x-x,entry.z-z)
         if(d>entry.reach+.55){entry.progress=0;continue}
         if(!entry.parts.length)continue
         if(first&&d<1.6)entry.progress=1
         entry.open=d<entry.reach||entry.progress>0
         if(entry.open)visible.push(entry)
       }
     }
   }
   animating=false
   for(const mesh of meshes)mesh.count=0
   for(const item of fixed)emit(item,false)
   for(const entry of visible){
     const t=entry.progress=reduced.matches?1:Math.min(1,entry.progress+dt/.74)
     // Lower a foreground gate only while it crosses the sightline.
     let lift=1
     if(entry.gate&&yaw!==undefined){
       const dx=x-entry.x,dz=z-entry.z
       const behind=dx*Math.sin(yaw)+dz*Math.cos(yaw)
       const side=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))
       const smooth=T.MathUtils.smoothstep
       lift-=.95*smooth(behind,-.19,.25)*(1-smooth(behind,1.3,2.1))*(1-smooth(side,.48,.95))
     }
     // Keep the passage at full width and height, retract only the upper floors.
     const bottom=entry.hingeHeight??(entry.passage?.318:.012)
     entry.lift=lift
     // A compressed flag looks like a stripe. Hide it on the camera side.
     if(entry.mast&&lift<.72)continue
     if(entry.mast)lift=1
     if(entry.podium)lift=1-.4*T.MathUtils.smoothstep(.72-lift,0,.67)
     if(t<1||lift<1){
       if(t<1)animating=true
       const k=1-(1-t)**3
       hinge.makeTranslation(entry.x,bottom,entry.z)
       // Grow inside the reserved footprint so the roof never swings into a road.
       const width=entry.passage?1:.84+.16*k
       hinge.multiply(offset.makeScale(width,(.03+.97*k)*lift,width))
       hinge.multiply(offset.makeTranslation(-entry.x,-bottom,-entry.z))
     }
     for(const item of entry.parts){
       const fixedPier=entry.passage&&item.matrix.elements[13]<=bottom-(entry.hingeHeight?.001:0)
       emit(item,!fixedPier&&(t<1||lift<1))
     }
   }
   for(const mesh of meshes){
     if(!mesh.count)continue
     for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
       attr.clearUpdateRanges()
       attr.addUpdateRange(0,mesh.count*attr.itemSize)
       attr.needsUpdate=true
     }
   }
   return true
 }
 return {begin,part,register,update}
}
