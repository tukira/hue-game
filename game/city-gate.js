import layout from '../data/play-layout-hue-v0.json' with {type:'json'}

export const metres=layout.metersPerUnit
export const openingWidth=3.825/metres
export const gateDepth=9.25/metres
export const gateModel='cua-kinh-thanh'
export const approaches=Object.values(layout.sites).filter(s=>s.model===gateModel).map(p=>p.center)

export function approachDistance(x,z){
 let d=Infinity
 for(const [a,b] of approaches)d=Math.min(d,(a-x)**2+(b-z)**2)
 return Math.sqrt(d)
}

// Start steering before the front wheel enters the vault.
export function laneLimit(x,z){
 return .013+.133*Math.min(1,Math.max(0,(approachDistance(x,z)-.39)/.36))
}
