import {replacements} from '../game/imperial.js'
import {beforeAll, expect, it} from 'vitest'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {siteRelief} from '../game/site-relief'
import {decodeHue} from './hueDem'
import {buildGameRelief} from './gameRelief'
import {buildKhiemTerrain} from '../game/khiem-terrain'
import {waterFeatures} from '../game/water'
import {edges, nodes, places, profiles, waters} from '../game/map'
import {placeLandmarks, roadSegments} from '../game/placement'
import {buildRoads, junctions} from '../game/road-profiles'
import {floorSampler} from '../game/footing'
import {inMoat} from '../game/moat'

const features = waterFeatures(waters)
const roads = roadSegments(edges,nodes)
const lots = placeLandmarks(places.filter(p=>!replacements.has(p.id)&&p.id!=='chuatudam'&&p.id!=='chuathienmu'&&p.id!=='langminhmang'&&p.id!=='dienkientrung'&&p.id!=='dienthaihoa'&&p.id!=='cungandinh'&&p.id!=='nhathophucam'&&p.id!=='langdongkhanh'&&p.id!=='dannamgiao'&&p.id!=='langthieutri'&&p.id!=='langgialong'&&p.id!=='langkhaidinh'),nodes,roads,(x,z)=>inMoat(x,z)||features.some(f=>f.contains(x,z)))
let survey, relief, dem

beforeAll(async()=>{
  const bytes = await readFile('hue_dem.tif')
  dem = await decodeHue(Uint8Array.from(bytes).buffer)
  const park = buildKhiemTerrain(new Scene(),null,features,await readFile('viewer/public/height.bin'))
  survey = park.terrain
  relief = buildGameRelief(dem,survey,lots,features,undefined,siteRelief)
  return ()=>{
    relief.geometry.dispose()
    survey.dispose()
  }
},30000)

it('keeps the original Khiêm Lăng survey, bridge landings and banks intact',()=>{
  const {geometry,sample} = relief
  expect(geometry.attributes.normal.array.every(Number.isFinite)).toBe(true)
  const p = survey.attributes.position
  const size = Math.sqrt(p.count)
  let delta = 0
  for(let j=1;j<size-1;j++)for(let i=1;i<size-1;i++){
    const k=j*size+i
    delta = Math.max(delta,Math.abs(sample(p.getX(k),p.getZ(k))-p.getY(k)))
  }
  expect(delta).toBeLessThan(.00001)
  for(const [key,point] of Object.entries(nodes)){
    if(/^cau-.*-(bac|nam)$/.test(key))expect(sample(...point),key).toBe(0)
  }
  let shore = 0
  for(const f of features)if(f.level==null)for(const [a,b] of f.banks){
    for(let i=0;i<20;i++){
      shore = Math.max(shore,sample(a[0]+(b[0]-a[0])*i/20,a[1]+(b[1]-a[1])*i/20))
    }
  }
  expect(shore).toBeLessThan(.008)
})

it('levels each southern landmark foundation above the floodplain',()=>{
  for(const [key,p] of lots){
    if(p.z<15||key==='langtuduc')continue
    const h = relief.sample(p.x,p.z)
    expect(h,key).toBeGreaterThan(0)
    for(const s of [-1,1])for(const t of [-1,1]){
      const x=p.x+s*p.w*Math.cos(p.r)+t*p.d*Math.sin(p.r)
      const z=p.z-s*p.w*Math.sin(p.r)+t*p.d*Math.cos(p.r)
      expect(relief.sample(x,z),key).toBeCloseTo(h,4)
    }
  }
})

it('keeps paving above hills and the 95th percentile of road gradients below 10%',()=>{
  const {sample} = relief
  const alternative = buildGameRelief(dem,survey,lots,features,2,siteRelief)
  const paving = buildRoads(roads,edges,junctions(edges),profiles,true,sample)
  const floor = floorSampler(paving.geometry)
  const grades=[], steeper=[]
  let clearance=Infinity
  for(const [x,z,u,v,len2] of roads){
    const len=Math.sqrt(len2)
    for(let j=0;j<len;j+=.06){
      const a=x+j*u/len,b=z+j*v/len
      if(b<15)continue
      const grade = height=>Math.abs(height(a+.06*u/len,b+.06*v/len)-height(a,b))/.06
      grades.push(grade(sample))
      steeper.push(grade(alternative.sample))
      for(const side of [-.29,-.16,0,.16,.29]){
        const X=a+v*side/len,Z=b-u*side/len
        clearance=Math.min(clearance,floor(X,Z)-sample(X,Z))
      }
    }
  }
  paving.geometry.dispose()
  alternative.geometry.dispose()
  const p95 = values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.95)]
  expect(clearance).toBeGreaterThan(.005)
  expect(p95(grades)).toBeLessThan(.1)
  expect(p95(grades)).toBeLessThan(p95(steeper))
  expect(grades.at(-1)).toBeLessThan(.16)
},30000)


it('retains the original elevation of every site and eases the approach from Từ Đàm',()=>{
  // Calling only the projector reproduces the terrain before regional smoothing.
  const baseline=buildGameRelief(dem,survey,lots,features,undefined,(...args)=>siteRelief(...args))
  try{
    for(const place of places){
      for(const point of [place.center??nodes[place.arrival],place.courtCenter].filter(Boolean)){
        expect(relief.sample(...point),place.id).toBeCloseTo(baseline.sample(...point),6)
      }
    }
    const start=nodes['chua-tu-dam'], bend=nodes['thuan-hoa-dien-bien-phu-02']
    const gate=nodes['dan-nam-giao'], end=[gate[0],17.5]
    const summit=relief.sample(...end)
    expect(summit).toBeCloseTo(baseline.sample(...end),6)
    expect(relief.sample(...bend)).toBeGreaterThan(summit*.15)
    expect(relief.sample(...gate)).toBeGreaterThan(summit*.7)
    const points=[start,bend,gate,end]
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i]
      const length=Math.hypot(u-x,v-z)
      let last=relief.sample(x,z)
      for(let j=1;j<=100;j++){
        const h=relief.sample(x+(u-x)*j/100,z+(v-z)*j/100)
        expect(h).toBeGreaterThanOrEqual(last-1e-6)
        expect((h-last)*100/length).toBeLessThan(.16)
        last=h
      }
    }
  }finally{baseline.geometry.dispose()}
},30000)
