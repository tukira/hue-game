import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function inlayGeometry(layout){
const {cos,sin,PI}=Math
const ornaments=[]
function detail(name,dx,dy,h,w,d,type,turn=0){
 const [,x,z,y,,,,a,k]=layout.buildings.find(o=>o[0]===name)
 dx*=k;dy*=k
 const g=new T.PlaneGeometry(w*k,d)
 const uv=g.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(type===2?1:.5)+(type===1?.5:0),uv.getY(i)*.5+(type===2?0:.5))
 g.rotateY(PI/2+a+turn).translate(x+cos(a)*dx-sin(a)*dy,y+h,z-sin(a)*dx-cos(a)*dy)
 ornaments.push(g)
}
for(const j of [-1,1]){
 for(const h of [2.16,4.64,6.81])detail('kct_bi_dinh',9.17,j*6.195,h,1.56,1.42,1)
 detail('kct_bi_dinh',4.17,j*1.95,11.1,2.1,1.83,1)
}
for(const j of [-1,1])detail('kct_bi_dinh',0,.63*j,2.8,3.8,3.54,2,j*PI/2)
for(const [n,,,z,w,d,h] of layout.buildings){
 if(!n.startsWith('kct_')||n==='kct_bi_dinh'||n.endsWith('_duong'))continue
 const gate=n==='kct_khiem_cung_mon'
 const deep=gate?w*.29:w*.33
 detail(n,.23,0,h+.57,.71,.71,0)
 if(n==='kct_hoa_khiem_dien'){
  for(let i=0;i<12;i++)detail(n,5.895,(i-5.5)*2,4.978,1.42,.23,1)
  continue
 }
 for(let i=-2;i<=2;i++)detail(n,deep+.16,i*(gate?.89:2.7),h*(gate?.662:.723),gate?.84:1.04,gate?.96:1,1)
}
return mergeGeometries(ornaments)
}
