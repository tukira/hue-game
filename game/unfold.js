import * as T from 'three'

// Parts of each building share one hinge. Batch only local scenery, including shadows.
export function createUnfolding(groundAt=()=>0){
 const cells=new Map(),fixed=[],meshes=[]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let group,visible=[],previousX,previousZ,previousYaw,animating=false
 const key=(x,z)=>Math.floor(x)*256+Math.floor(z)
 function begin(x,z,reach=3.35,gate=false){
   // Start opening scenery earlier as the clear foreground extends.
   group={x,z,base:groundAt(x,z),reach:reach+.42,gate,parts:[],progress:0}
   const cell=key(x,z)
   if(!cells.has(cell))cells.set(cell,[])
   cells.get(cell).push(group)
   return group
 }
 function part(matrix,color){
   // Translate the assembly as a whole so windows, roofs and trunks stay aligned.
   if(group)matrix.elements[13]+=group.base
   const item={matrix,color,flood:group?.flood}
   if(group)group.parts.push(item)
   else fixed.push(item)
   return item
 }
 function register(mesh,items){
   mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   if(items.some(item=>item.flood)){
     const flood=new T.InstancedBufferAttribute(new Float32Array(items.length*4),4)
     mesh.geometry.setAttribute('flood',flood.setUsage(T.DynamicDrawUsage))
   }
   mesh.count=0
   items.forEach(item=>item.mesh=mesh)
   meshes.push(mesh)
 }
 const hinge=new T.Matrix4(),offset=new T.Matrix4(),result=new T.Matrix4()
 function emit(item,fold){
   const {mesh,matrix,color}=item
   mesh.setMatrixAt(mesh.count,fold?result.multiplyMatrices(hinge,matrix):matrix)
   // The visible instances are repacked every time the walker moves.
   const flood=mesh.geometry.attributes.flood
   if(flood){
     const v=item.flood
     if(v)flood.setXYZW(mesh.count,v.x,v.y,v.z,v.w)
     else flood.setXYZW(mesh.count,0,0,0,0)
   }
   mesh.setColorAt(mesh.count++,color)
 }
 const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere()
 const blockers=[]
 function hiddenDetail(item,eye){
   // Test the whole detail against the shadow cone of an opaque house core.
   const e=item.matrix.elements
   const x=e[12]-eye.x,y=e[13]-eye.y,z=e[14]-eye.z
   const length2=x*x+y*y+z*z
   for(const b of blockers){
     const depth=x*b.u+y*b.v+z*b.w
     if(depth<=b.distance+item.radius)continue
     const width=depth*b.slope-item.radius
     if(width>0&&length2-depth*depth<width*width)return true
   }
   return false
 }
 function bounds(entry){
   entry.bounds=new T.Sphere()
   for(const item of entry.parts){
     const g=item.mesh.geometry
     if(!g.boundingSphere)g.computeBoundingSphere()
     sphere.copy(g.boundingSphere).applyMatrix4(item.matrix)
     entry.bounds.union(sphere)
     item.radius=sphere.radius+sphere.center.distanceTo(resultPosition.setFromMatrixPosition(item.matrix))
   }
   entry.bounds.radius+=.18
 }
 const resultPosition=new T.Vector3()
 function update(x,z,dt,yaw,camera,changed){
   const moved=previousX!==x||previousZ!==z
   if(!moved&&!changed&&!animating&&yaw===previousYaw)return false
   previousYaw=yaw
   if(camera)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   if(moved||changed){
     const first=previousX===undefined
     previousX=x;previousZ=z
     visible=[]
     blockers.length=0
     const aheadX=camera?-camera.matrixWorld.elements[8]:0,aheadZ=camera?-camera.matrixWorld.elements[10]:0
     for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
       for(const entry of cells.get(key(x+i,z+j))||[]){
         const d=Math.hypot(entry.x-x,entry.z-z)
         if(d>entry.reach+.55){entry.progress=0;continue}
         if(!entry.parts.length)continue
         if(first&&d<1.6)entry.progress=1
         const ahead=(entry.x-x)*aheadX+(entry.z-z)*aheadZ
         entry.open=d<entry.reach+(ahead>0?.4:0)||entry.progress>0
         entry.distance=d
         if(camera&&entry.solid&&entry.progress===1&&d<2.8){
           const u=entry.x-camera.position.x,v=entry.base+entry.solid-camera.position.y,w=entry.z-camera.position.z
           const distance=Math.hypot(u,v,w)
           if(distance>.3)blockers.push({u:u/distance,v:v/distance,w:w/distance,distance,slope:entry.solid/distance})
         }
         if(entry.open)visible.push(entry)
       }
     }
   }
   animating=false
   for(const mesh of meshes)mesh.count=0
   for(const item of fixed)emit(item,false)
   for(const entry of visible){
     if(entry.hidden)continue
     if(camera&&!entry.gate&&entry.distance>1.8){
       if(!entry.bounds)bounds(entry)
       if(!frustum.intersectsSphere(entry.bounds))continue
     }
     const t=entry.progress=entry.fixedDeck||reduced.matches?1:Math.min(1,entry.progress+dt/.74)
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
     const bottom=entry.base+(entry.hingeHeight??(entry.passage?.318:.012))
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
       if(camera&&!entry.gate&&entry.distance>2.2){
         // Drop trim and small fittings first, preserving the silhouette.
         if(item.radius<(entry.distance-2.2)*.018)continue
         if(item.radius<.11&&t===1&&blockers.length&&hiddenDetail(item,camera.position))continue
       }
       const fixedPier=entry.passage&&item.matrix.elements[13]<=bottom-(entry.hingeHeight?.001:0)
       emit(item,!fixedPier&&(t<1||lift<1))
     }
   }
   for(const mesh of meshes){
     if(!mesh.count)continue
     for(const attr of [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.attributes.flood]){
       if(!attr)continue
       attr.clearUpdateRanges()
       attr.addUpdateRange(0,mesh.count*attr.itemSize)
       attr.needsUpdate=true
     }
   }
   return true
 }
 return {begin,part,register,update}
}
