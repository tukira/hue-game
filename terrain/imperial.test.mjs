import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {entries,imperialFloor,layers} from '../game/imperial'
import {world} from '../game/citadel'
import {nodes,sites} from '../game/map'
import {createTerrain} from '../game/terrain'
import {kienSite} from '../game/kien-trung'
import {thaiHoaSite} from '../game/thai-hoa'
const thai=thaiHoaSite(()=>0),kien=kienSite(()=>0)
function floor(x,z){
 for(const fn of [imperialFloor,thai.sample,kien.sample]){
   const y=fn(x,z)
   if(y!==undefined)return y
 }
}
const t=createTerrain(new Map(),[],()=>false,floor)
it('keeps the palaces axial, ordered and replaceable',async()=>{
 const axis=['dai_cung_mon','can_chanh','can_thanh','khon_thai'].map(id=>entries.find(a=>a.asset===id))
 let prev=sites.dienthaihoa.center
 expect(entries.filter(a=>a.asset==='dinh')).toHaveLength(9)
 for(const a of axis){
   expect(a.u).toBe(0)
   expect(a.x).toBeLessThan(prev[0])
   expect(a.status).toBe('destroyed')
   prev=[a.x,a.z]
 }
 expect(sites.dienkientrung.center[0]).toBeLessThan(prev[0])
 for(const a of entries){
   expect(['low','medium']).toContain(a.confidence)
   expect(a.notes).toBeTruthy()
 }
 for(const asset of new Set(entries.map(a=>a.asset))){
   const b=await readFile('game/models/hoang_thanh/'+asset+'.glb')
   expect(b.toString('ascii',0,4)).toBe('glTF')
 }
})
it('keeps public approaches open and removes hidden ruins from collision',()=>{
 for(const s of [-1,1]){
   expect(t.line(world(s*2.14,-1.3571),world(s*2.14,-5.99))).toBe(true)
   expect(t.line(world(s*2.14,-5.99),world(0,-5.99))).toBe(true)
 }
 expect(t.clear(world(0,-3.69))).toBe(false)
 try{
   layers.destroyed=false
   expect(t.clear(world(0,-3.69))).toBe(true)
 }finally{layers.destroyed=true}
 expect(t.path(nodes['dien-thai-hoa'],nodes['dien-kien-trung']).at(-1)).toEqual(nodes['dien-kien-trung'])
 for(const a of entries.filter(a=>a.asset==='cong'||a.asset==='cua_noi')){
   expect(t.clear([a.x,a.z]),a.name).toBe(true)
 }
})
it('protects the two basins while keeping the bridge and precinct gates accessible',()=>{
 for(const s of [-1,1]){
   expect(t.clear(world(.54*s,-.75))).toBe(false)
   expect(t.line(world(.66*s,-7.39),world(.66*s,-7.99))).toBe(true)
 }
 expect(t.line(world(0,-.43),world(0,-1.06))).toBe(true)
 for(const id of ['cung-dien-tho','cung-truong-sanh','duyet-thi-duong','vuon-co-ha']){
   expect(t.path(nodes['dien-thai-hoa'],nodes[id]).at(-1)).toEqual(nodes[id])
 }
})
