# Địa hình Huế

Từ thư mục gốc, chạy `npm run dev` để [chơi game](http://127.0.0.1:5173/) hoặc `npm run dev:terrain` để mở [trang xem địa hình và đồng mức](http://127.0.0.1:5186/terrain.html). Dùng `npm run check:terrain` để kiểm tra TypeScript strict và chạy Vitest với DEM gốc. Lệnh `npm run build:terrain` xuất trang riêng vào `dist-terrain/`.

## Xem và đo

- Kéo để xoay, kéo chuột phải để dịch, cuộn để thu phóng. Nút hình bản đồ cho góc nhìn từ trên xuống. Mũi tên vòng khôi phục góc nhìn.
- Nhấp vào lưới để so sánh cao độ nội suy với ô đo gốc gần nhất. Với DEM Huế, bảng đo cũng hiện vĩ độ và kinh độ.
- Chiều cao mặc định được phóng đại 1,5 lần. Tắt làm mượt và đặt 1× để xem địa hình gốc. Bộ lọc làm mượt dùng nhân nhị thức 3 × 3, giữ riêng mảng dữ liệu gốc.
- Mực nước 1 m là ngưỡng tô màu thử nghiệm. Vùng xanh dương cho biết cao độ dưới ngưỡng, không xác định ranh giới thủy văn hoặc phạm vi ngập. Đồng mức luôn tính từ cao độ 0 m, độc lập với hệ số phóng đại và mực nước.
- Khi thiếu `hue_dem.tif` lúc khởi động Vite, demo chuyển sang đồi và sông mô phỏng. Nếu file lỗi hoặc có ô NoData, demo báo lỗi và dùng dữ liệu mẫu.

## Dữ liệu và API

`hueDem.ts` đọc kênh đầu của GeoTIFF WGS 84, hàng đầu ở phía bắc. Các ô đo được đặt tại tâm pixel. Khoảng cách giữa các cột và hàng tính riêng theo mét tại vĩ độ giữa vùng. Đây là phép xấp xỉ cục bộ cho khu vực nhỏ. Hướng +X là đông, +Z là nam, +Y là lên.

```ts
import { TerrainMapBuilder } from './terrain/TerrainMapBuilder'

const terrain = new TerrainMapBuilder({
  cellSizeX: 30, cellSizeZ: 30, originX: 0, originZ: 0,
  verticalScale: 1, waterLevel: 0
})
scene.add(terrain.loadFromHeightmap(new Float32Array([0, 3, 5, 9]), 2, 2))
terrain.setContourStyle({ minorStep: 5, majorStep: 20, lineColor: '#182e25', opacity: .7 })
const y = terrain.getHeightAt(15, 15)
if (Number.isFinite(y)) tree.position.set(15, y, 15)
// Khi tháo cảnh
terrain.dispose()
```

Dùng AmbientLight và DirectionalLight trong scene. Lưới dùng ShaderMaterial, pháp tuyến đỉnh được tính lại khi thay dữ liệu. Shader tính màu và đường đồng mức theo độ cao nội suy trên mặt tam giác, không tạo hình học đường riêng. Đặt opacity bằng 0 để ẩn đường. Module không tạo texture.

- `loadFromHeightmap(grid, width, height)` nhận mảng phẳng theo hàng, có ít nhất 2 × 2 mẫu hữu hạn. Mặc định ô 1 × 1, mẫu đầu tại (0, 0). Truy vấn độ cao dùng đúng đường chéo của lưới, thời gian O(1).
- `loadFromContours(geojson)` nhận FeatureCollection, Feature hoặc hình học LineString / MultiLineString. Dùng thuộc tính elevation, ele, height, contour, ELEV hoặc tọa độ thứ ba. Dữ liệu cần ít nhất ba điểm không thẳng hàng. Các đoạn phải không cắt nhau, không chồng lấn, có đỉnh chung tại điểm nối. Tạo lưới Delaunay có ràng buộc trong bao lồi, lập chỉ mục không gian cho truy vấn. Hai vòng đồng mức cùng cao độ không đủ để suy ra đỉnh núi nằm bên trong.
- Tọa độ đường mặc định là [x, z] cục bộ. Với GeoJSON kinh vĩ độ, truyền hàm `project(lon, lat)` trong constructor để đổi sang cùng hệ tọa độ cục bộ. Dùng gốc gần bản đồ để hạn chế sai số Float32.
- Hai hàm nạp trả về cùng `mesh`, tự giải phóng geometry cũ. `getHeightAt(x,z)` trả về Y có phóng đại, `getElevationAt(x,z)` trả về cao độ trước phóng đại. Cả hai trả về NaN khi chưa nạp hoặc nằm ngoài lưới. Đặt đối tượng cùng cha với mesh, gọi theo tọa độ cục bộ trước biến đổi của nhóm.
- `setWaterLevel(m)`, `setVerticalScale(k)` và `setContourStyle(style)` không dựng lại lưới. `dispose()` tách mesh khỏi scene và giải phóng tài nguyên của builder.

## Tích hợp trong game

`gameRelief.ts` khớp DEM với bản đồ đã thu gọn theo các mốc địa danh phía nam. Một đơn vị bản đồ theo chiều đông tây tương ứng khoảng 110 m. Chiều bắc nam dùng nội suy theo từng đoạn. Cao độ ban đầu tính từ phần cao hơn mốc 5 m, nhân với `gameExaggeration` (1,5) rồi chia cho 110. Đây là tỷ lệ phục vụ trò chơi. Thanh chỉnh trong trang xem địa hình chỉ tác động lên trang đó.

Lưới được làm mượt một lần khi dựng cảnh. Khu trung tâm, hai đầu cầu và bờ nước giữ cao độ nền cũ. Khiêm Lăng dùng lưới riêng từ `viewer/public/height.bin`. Các khu đất đặt công trình được san phẳng và nối dần với sườn đồi. Nếu thiếu DEM, game dùng lại nền cũ.

Trong cảnh 3D, `terrain.groundAt(x,z)` trả về cao độ đất. `terrain.getHeightAt(x,z)` tính cả mặt đường, cầu và sân để đặt chân nhân vật. Đường đồng mức chỉ hiển thị trên trang xem địa hình.
