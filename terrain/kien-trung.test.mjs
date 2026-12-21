import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {createTerrain} from '../game/terrain'
import {nodes} from '../game/map'
import {inPalace,local} from '../game/citadel'
import {stops,kienSite,point,atKien} from '../game/kien-trung'
import {atThaiHoa} from '../game/thai-hoa'

const site=kienSite(()=>0)
it('keeps Kiến Trung behind Thái Hòa, inside the palace wall',async()=>{
 expect(site.objects).toHaveLength(4)
 expect(local(...point(0,0))[0]).toBeCloseTo(0,5)
 for(const a of site.objects){
   expect(a.dem).toBeTypeOf('number')
   const file=await readFile('game/models/kien_trung/'+a.asset+'.glb')
   expect(file.toString('ascii',0,4)).toBe('glTF')
   const gltf=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
   for(const mesh of gltf.meshes)for(const p of mesh.primitives){
     const {min,max}=gltf.accessors[p.attributes.POSITION]
     for(const x of [min[0],max[0]])for(const z of [min[2],max[2]]){
       const X=a.x+(x*a.cos+z*a.sin)*a.u,Z=a.z+(z*a.cos-x*a.sin)*a.u
       expect(inPalace([X,Z],-.1),mesh.name).toBe(true)
       expect(atThaiHoa(X,Z),mesh.name).toBe(false)
     }
   }
 }
})
it('routes around the fountain, climbs all three stairs and enters the lobby',()=>{
 const terrain=createTerrain(new Map(),[],()=>false,site.sample)
 let prev=nodes['san-kien-trung']
 const start=nodes['dien-kien-trung']
 expect(atKien(...start)).toBe(true)
 for(let n=0;n<=50;n++){
   expect(terrain.clear(prev.map((x,i)=>x+(start[i]-x)*n/50))).toBe(true)
 }
 expect(stops).toHaveLength(6)
 for(const dest of [start,...stops.map(s=>s.point),start]){
   expect(atKien(...dest)).toBe(true)
   expect(terrain.path(prev,dest).at(-1)).toEqual(dest)
   prev=dest
 }
 for(const u of [-19.5,0,19.5]){
   let h=0
   for(let v=19;v>=13;v-=.125){
     const y=site.sample(...point(u,v))
     expect(y).toBeGreaterThanOrEqual(h-.001)
     h=y
   }
 }
 expect(site.sample(...point(0,31))).toBeNull()
 expect(site.sample(...point(5,8))).toBeNull()
},30000)
