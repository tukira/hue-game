import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
import {templeRelief,withinDamTemple} from './tu-dam.js'
import {tuRelief,withinTu} from './tu-lang.js'
import {giaoRelief,giaoFoundation,giaoApproach} from './nam-giao.js'
import {xuongRelief,withinXuong} from './xuong-lang.js'
import {thoRelief,withinTho} from './thien-tho.js'
import {relief,within} from './hieu-plan.js'
import {ungRelief,withinUng} from './ung-plan.js'

export function siteRelief(x,z,base,elevation){
 base=templeRelief(x,z,base)
 return tuRelief(x,z,giaoRelief(x,z,xuongRelief(x,z,thoRelief(x,z,ungRelief(x,z,relief(x,z,base,elevation),elevation),elevation),elevation),elevation))
}

// Keep the four corners of each sampled site centre on the original mesh.
// Some sites use a custom model and therefore have no generic building plot.
const centres=Object.values(layout.sites).flatMap(s=>[s.center??layout.nodes[s.arrival],s.courtCenter]).filter(p=>p&&p[1]>11)
siteRelief.approach=giaoApproach
siteRelief.fixed=(x,z,spacing)=>z<=layout.nodes['chua-tu-dam'][1]+spacing||
 withinDamTemple(x,z)||giaoFoundation(x,z)||
 withinTu(x,z)||withinXuong(x,z)||withinTho(x,z)||withinUng(x,z)||within(x,z)||
 centres.some(([a,b])=>Math.abs(x-a)<=spacing&&Math.abs(z-b)<=spacing)
