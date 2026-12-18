import plan from '../viewer/public/layout.json' with {type:'json'}
import {metres} from './city-gate.js'
import layout from '../data/play-layout-hue-v0.json' with {type:'json'}
// Vụ Khiêm Môn is the mapped landmark. Local east points up on the game map.
const [x,z]=layout.sites.langtuduc.center
const [east,south]=plan.gates[0]
export const step=plan.siteScale/metres
export const origin=[x-south*step,z+east*step]
export function world(u,v){return [origin[0]+v*step,origin[1]-u*step]}
export function local(X,Z){return [(origin[1]-Z)/step,(X-origin[0])/step]}
const ring=points=>points.map(([u,v])=>world(u,v))
export const khiemWaters=[
 {id:'Hồ Lưu Khiêm',outline:ring(plan.lake),holes:[ring(plan.island)],level:.008},
 {id:'Tiểu Khiêm Trì',outline:ring(plan.pond),level:.011+4.48/metres}
]

export function paintKhiem(ctx){
 ctx.save()
 ctx.translate(...origin);ctx.rotate(-Math.PI/2);ctx.scale(step,step)
 function polygon(points,color,stroke,width=3){
   ctx.beginPath()
   for(const p of points)ctx.lineTo(...p)
   if(color){ctx.closePath();ctx.fillStyle=color;ctx.fill()}
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
 }
 polygon(plan.wall,'#9bba76','#73604d',4)
 polygon(plan.island,'#709552')
 for(const [w,line] of plan.roads)polygon(line,null,'#ecd19c',w)
 for(const [,u,v,,w,d,,r,k] of plan.buildings){
   ctx.save();ctx.translate(u,v);ctx.rotate(-r);ctx.scale(k,k);ctx.fillStyle='#ab5737';ctx.fillRect(-w/2,-d/2,w,d);ctx.restore()
 }
 ctx.restore()
}

const stops=[
 ['Vụ Khiêm Môn',[138,5,178],[125,3.8,159],[128,164],'Cửa vào Khiêm Lăng. Qua cổng, đường gạch uốn theo hồ Lưu Khiêm rồi mới dẫn tới bậc thềm khu tẩm điện.'],
 ['Hồ Lưu Khiêm',[201,28,68],[161,3,67],[114,54],'Hồ được mở rộng từ dòng suối trong khu lăng. Mặt nước phía trước hai trục là minh đường. Đảo Tịnh Khiêm nằm giữa phần hồ rộng. Chạm mặt hồ để tạo gợn nước.'],
 ['Xung Khiêm Tạ',[172,8,47],[150,4,19],[119,12.7],'Nhà tạ vươn ra mặt nước, nơi vua nghỉ ngơi, ngắm cảnh và làm thơ. Từ đây có thể nhìn về Dũ Khiêm Tạ trước cổng cung.'],
 ['Dũ Khiêm Tạ',[144,6.6,58],[123,3.6,43],[109.5,43.6],'Nhìn từ tạ về phía tây là khoảng sân rộng và ba lối lên Khiêm Cung Môn.'],
 ['Khiêm Cung Môn',[109,4.2,44],[77,8.2,46.6],[104,44.5],'Tam quan dạng vọng lâu trên nền cao. Từ chân thềm, ba lối lên mở ra sân điện Hòa Khiêm.'],
 ['Điện Hòa Khiêm',[69,9,47],[38,10,49.5],[69,47.1],'Điện chính từng là nơi làm việc của vua Tự Đức, sau là nơi thờ vua và Hoàng hậu. Hai bên sân có Pháp Khiêm Vu và Lễ Khiêm Vu.'],
 ['Điện Lương Khiêm',[-12,23,59],[19,9,51],[26,51],'Nằm sau Hòa Khiêm, điện từng là nơi nhà vua nghỉ ngơi và về sau dùng để thờ bà Từ Dũ.'],
 ['Minh Khiêm Đường',[32,20,10],[21.75,9,22.78],[8.28,23.86],'Từ lối giữa, nhìn lên trần sao và gác phía trên vòm gạch. Xoay lại để xem sân khấu, rồi đi qua hàng cột bên phải để ra sân.'],
 ['Bái Đình',[36,8,-33],[-14,8,-26],[25,-32],'Hai hàng tượng đá chầu về đường giữa sân. Từ đây trục nghi lễ đi qua nhà bia rồi vòng hồ bán nguyệt để lên mộ.'],
 ['Bi Đình',[11,8.3,-31],[-16,11,-26.7],[20,-32.2],'Bên trong nhà bia là bia Khiêm Cung Ký cao khoảng 5 m, nặng khoảng 20 tấn. Bài văn bia do vua Tự Đức tự soạn.'],
 ['Bửu Thành',[-42,30,-32],[-93,9,-14],[-68,-21],'Sau Tiểu Khiêm Trì là tường gạch bao quanh mộ vua bằng đá. Khu mộ nằm cao hơn sân chầu.'],
 ['Lăng Hoàng hậu',[-13,28,-116],[-40,6,-151],[-29,-132],'Khu lăng Lệ Thiên Anh Hoàng hậu có trục riêng, nằm bên kia nhánh nước và tách khỏi lăng vua Kiến Phúc.'],
 ['Lăng Kiến Phúc',[114,18,-100],[119,5,-141],[120,-117],'Khu mộ Kiến Phúc nằm gần Chấp Khiêm Đường, về phía bắc của hồ.']
]


export const khiemStops=stops.map(([name,,[x,,z],[u,v],body])=>({
 name,body,interior:name==='Minh Khiêm Đường',point:world(u,v),look:world(x,z)
}))
