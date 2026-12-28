# Góc thủ công

Web hướng dẫn gấp giấy 3D cho học sinh tiểu học. Bài đầu tiên: máy bay phản lực (Thủ công lớp 2).

Công nghệ: React, Vite, TypeScript, Babylon.js.

## Chạy thử

Cần Node.js 22.12 trở lên.

```bash
npm install
npm run dev
```

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy trên máy và mở trình duyệt |
| `npm run build` | Kiểm tra kiểu rồi xuất web tĩnh ra `dist/` |
| `npm run preview` | Xem thử bản trong `dist/` |
| `npm test` | Kiểm tra phần tính nếp gấp và bộ phát |

Thư mục `dist/` đặt lên máy chủ web tĩnh nào cũng được, kể cả trong thư mục con. Mở thẳng `dist/index.html` bằng cách bấm đúp thì không chạy, hãy dùng `npm run preview`.

## Cấu trúc

```
src/
  core/      Lõi gấp giấy, không dính React
    types.ts     Kiểu dữ liệu của một bài
    paper.ts     Cắt và uốn tờ giấy theo nếp gấp
    viewer.ts    Cảnh Babylon.js: giấy, mũi tên, máy quay
    player.ts    Bộ phát từng bước
  scenery/   Cảnh dựng quanh mô hình: đồng quê, hai bạn nhỏ, lúc phóng máy bay
  lessons/   Dữ liệu từng bài, mỗi bài một thư mục
  ui/        Giao diện React
```

`core` không được import từ `ui` hay từ một bài cụ thể. Nhờ vậy, đổi khung web chỉ phải viết lại `ui`.

## Thêm một bài

1. Tạo `src/lessons/<ten-bai>/`, lấy thư mục `may-bay-phan-luc` làm mẫu.
2. `index.ts`: tên bài, lớp, lời từng bước, góc nhìn, thời gian.
3. `model.ts`: khổ giấy, các nếp gấp theo thứ tự, mũi tên và chuyển động. Mỗi nếp là một đường thẳng `line(x, y, nx, ny)`: đi qua điểm `(x, y)`, còn `(nx, ny)` chỉ về phía được gấp lên. Góc gấp 180 là gập sát.
4. Thêm bài vào danh sách trong `src/lessons/index.ts`.
5. Ảnh nhỏ của từng bước được chụp tự động. Ảnh bìa `cover.webp` thì chạy `npm run dev`, mở bài, rồi gõ trong Console:

   ```js
   copy(viewer.snapshot({ progress: 7.98, alpha: -35, beta: 62, radius: 40, width: 960, height: 640 }))
   ```

   Dán vào thanh địa chỉ và lưu ảnh lại.

### Giới hạn hiện tại của lõi

- Mô hình phải đối xứng qua đường dấu giữa.
- Chỉ có nếp gập lên phía trên và bước bẻ thân, mở cánh. Chưa có kiểu gấp lộn vào trong, luồn giấy hay lật mặt giấy giữa chừng, nên các bài như thuyền cần bổ sung lõi trước.
