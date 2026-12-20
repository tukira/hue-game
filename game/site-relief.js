import {tuRelief} from './tu-lang.js'
import {giaoRelief} from './nam-giao.js'
import {xuongRelief} from './xuong-lang.js'
import {thoRelief} from './thien-tho.js'
import {relief} from './hieu-plan.js'
import {ungRelief} from './ung-plan.js'

export function siteRelief(x,z,base,elevation){
 return tuRelief(x,z,giaoRelief(x,z,xuongRelief(x,z,thoRelief(x,z,ungRelief(x,z,relief(x,z,base,elevation),elevation),elevation),elevation),elevation))
}
