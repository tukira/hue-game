// Art direction from nghien_cuu_duong_pho.md. Keys are never drawn.
// Reviewed exceptions retain their previous rendering, including district defaults.
export const unchanged=new Set(['Quốc lộ 49','Đường không tên 17','Đường không tên 28',
 'Đường không tên 23','Hoài Thanh','Đường Sử Hy Nhan','Đường không tên 1',
 'Quốc lộ 1 - Đường tránh Thành phố Huế','Đại Nam'])
const streets=new Map()
function group(kind,names){
 for(const name of names)streets.set(name,kind)
}
group('highway',['Quốc lộ 49','Quốc lộ 1 - Đường tránh Thành phố Huế','Võ Văn Kiệt','Đường tỉnh 25'])
group('avenue',['Nguyễn Huệ','Điện Biên Phủ','Nguyễn Hoàng','Lê Quý Đôn','Lý Thường Kiệt'])
group('city',['Hà Nội','Hùng Vương'])
group('campus',['Lê Lợi'])
group('river',['Lý Nam Đế','Huỳnh Thúc Kháng','Phan Đình Phùng','Phan Chu Trinh','Lương Y','Đường ven Ngự Hà'])
group('garden',['Kim Long','Phạm Thị Liên','Nguyễn Sinh Cung','Đường Lê Quang Quyền','Nguyễn Phúc Nguyên'])
group('temple',['Thiên Thai','Đại Nam','Đặng Huy Trứ','Duy Tân','Lối chùa Quang Minh'])
group('pine',['Đường ven hồ Thủy Tiên','Lối bờ bắc Thủy Tiên','Lối Đàn Nam Giao','Đường Minh Mạng','Lê Ngô Cát'])
group('craft',['Làng hương Thủy Xuân'])
group('tea',['Lê Huân'])
group('rice',['Nhật Lệ'])
group('food',['Hàn Mặc Tử','Đường nối Bà Triệu – Hàn Mặc Tử'])
group('wall',['Đường Xuân 68','Lê Trung Đình','Ông Ích Khiêm','Lê Duẩn','Đinh Tiên Hoàng','Mai Thúc Loan','Lê Thánh Tôn','Thái Phiên','Trần Văn Kỷ','Nguyễn Trãi','Đào Duy Anh','Tăng Bạt Hổ'])
group('residential',['An Ninh','Hoài Thanh','Đường Sử Hy Nhan','Đoàn Hữu Trưng','Nguyễn Trường Tộ','Phan Bội Châu','Ngự Bình','Bùi Thị Xuân'])
group('district',['Đường không tên 17','Đường không tên 28','Đường không tên 23','Đường không tên 1'])
group('arch',['Cầu Nguyễn Hoàng'])
group('concrete',['Cầu Phú Xuân','Đường không tên 43'])
group('steel',['Cầu Trường Tiền'])
group('lookout',['Cầu Dã Viên','Lối xuống cầu Dã Viên'])
group('crest',['Đập Đá'])
group('gate',['Cửa Hữu','Cửa Quảng Đức','Cửa Ngăn','Đông Ba'])
group('imperialGate',['Ngọ Môn'])
group('pond',['Cầu Trung Đạo'])
group('court',['Sân Đại Triều Nghi'])
group('west',['Hành lang phía tây'])
group('east',['Hành lang phía đông'])
group('mosaic',['Sân điện Kiến Trung','Lối Cung An Định'])
group('tomb',['Minh Mang','Đoàn Nhữ Hài','Lối vào lăng Tự Đức','Huyền Trân Công Chúa'])
group('brick',['Đường vào Khiêm Lăng'])
group('field',['Lối vào lăng Thiệu Trị'])
group('stone',['Đường không tên 36'])
group('canal',['Lối Ngự Bình – Võ Văn Kiệt','Đường tỉnh 12D'])
group('junction',['Đường không tên 2','Lối ra Quốc lộ 49','Lối Đại Nam – Võ Văn Kiệt','Lối Tỉnh lộ 25 – Đại Nam'])
group('park',['Đường không tên 20','Lối Phan Đình Phùng – Lê Lợi','Đường nối Lê Lợi – Bà Triệu'])
group('school',['Lối Nguyễn Huệ – Lê Lợi','Nguyễn Khoa Chiêm','Đào Tấn'])
export function character({name,a,b}){
 const touches=id=>a===id||b===id
 if(name==='Trần Hưng Đạo')return touches('cong-vien-thuong-bac')?'river':'market'
 if(name==='Nguyễn Trãi'&&touches('cho-tay-loc'))return 'market'
 if(name==='Đường Trần Phú'&&touches('thuan-hoa-duong-tran-phu-01'))return 'market'
 if(touches('lang-tam-doan-nhu-hai-01')&&['Huyền Trân Công Chúa','Đoàn Nhữ Hài'].includes(name))return 'craft'
 return streets.get(name)
}

// Small vignettes fit the same reserved plot as the existing benches.
// Local positive Z faces the carriageway.
export function stall(kind,put,{box,disk,crown,roof},seed){
 const wood=0x75432b,cream=0xffe6b5
 const rice=kind==='rice',tea=kind==='tea'
 const cloth=rice?0x47724b:tea?0xb74732:kind==='food'?0xd89532:[0x287871,0xb54431,0xc58237][seed%3]
 for(const x of [-.15,.15])put(box,wood,x,.17,-.065,.019,.34,.019)
 put(roof,cloth,0,.343,0,.36,.078,.22)
 for(let i=-3;i<=3;i++)put(box,i%2?cream:cloth,i*.05,.316,.098,.05,.052,.016)
 put(box,wood,0,.063,0,.31,.126,.136)
 put(box,0xd39858,0,.133,0,.344,.018,.167)
 if(rice){
   // Leaf-wrapped bánh chưng, tied crosswise, next to the stock pot.
   put(disk,0x474846,-.096,.195,0,.119,.105,.119)
   put(disk,0xaca996,-.096,.252,0,.13,.012,.13)
   put(box,wood,-.096,.265,0,.042,.016,.018)
   for(const [x,y] of [[.026,.167],[.109,.167],[.068,.217]]){
     put(box,0x557c38,x,y,0,.079,.049,.079)
     put(box,cream,x,y,0,.009,.052,.082)
     put(box,cream,x,y,0,.082,.053,.009)
   }
 }else if(kind==='market'&&seed%3===0){
   // Folded fabrics on the counter, with two lengths hung from the rail.
   const silk=[0x398783,0xe9a64e,0x943750,0x705482,0xf2d6a1]
   for(let i=0;i<3;i++){
     const x=(i-1)*.103
     for(let j=0;j<=i+1;j++)put(box,silk[(i+j+seed)%5],x,.154+j*.023,.018,.097,.022,.104)
   }
   for(const x of [-.095,.095])put(box,x<0?silk[2]:silk[4],x,.233,-.06,.08,.173,.013)
 }else if(kind==='market'&&seed%3===1){
   for(const x of [-.097,.097]){
     put(disk,0x5b4740,x,.185,0,.122,.084,.122)
     put(disk,cream,x,.228,0,.126,.012,.126)
     put(disk,x<0?0xc47731:0x9a4935,x,.235,0,.106,.006,.106)
   }
   for(let i=0;i<4;i++)put(disk,cream,0,.153+i*.017,.04,.063,.021,.063)
   for(const x of [-.115,.115])put(box,wood,x,.047,.125,.061,.094,.061)
   put(box,0xbb7444,0,.096,.125,.274,.019,.072)
 }else if(kind==='market'){
   for(let i=-1;i<=1;i++){
     const x=i*.105
     put(disk,0xb5783c,x,.16,0,.105,.04,.105)
     for(const [s,y] of [[-.023,.19],[.023,.19],[0,.226]])
       put(crown,[0xf7a832,0x83a748,0xd5492d][i+1],x+s,y,0,.049,.05,.05)
   }
 }else{
   put(disk,0x346767,-.097,.19,0,.086,.093,.086)
   put(disk,cream,-.097,.24,0,.094,.012,.094)
   for(const x of [-.047,.047]){
     put(disk,cream,x+.055,.165,.016,.068,.046,.068)
     put(disk,tea?0x8e4820:0xe9a64d,x+.055,.19,.016,.055,.006,.055)
     put(disk,wood,x,.04,.132,.069,.08,.069)
     put(disk,cloth,x,.083,.132,.082,.014,.082)
   }
   if(tea)put(crown,0xf53b46,.14,.247,.056,.069,.09,.069)
 }
}
