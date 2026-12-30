# Góc thủ công

Web hướng dẫn gấp giấy 3D cho học sinh tiểu học. Đang có: mũ ca lô (Thủ công lớp 1), máy bay phản lực, thuyền phẳng đáy không mui (Thủ công lớp 2).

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
    paper.ts     Tờ giấy đối xứng qua đường giữa (máy bay)
    layers.ts    Gấp theo từng lớp giấy, hình không đối xứng (mũ ca lô, thuyền)
    evert.ts     Lộn thuyền phẳng đáy từ trong ra ngoài
    basin.ts     Chậu nước ở cảnh cuối bài thuyền
    cells.ts     Cắt ô, chia tam giác, dùng chung cho hai kiểu trên
    viewer.ts    Cảnh Babylon.js: giấy, mũi tên, máy quay
    signs.ts     Ký hiệu thao tác: Miết, Lật
    press.ts     Ghép ký hiệu miết với nếp gấp để vẽ nét đứt
    player.ts    Bộ phát từng bước
  lessons/   Dữ liệu từng bài, mỗi bài một thư mục
  ui/        Giao diện React
```

`core` không được import từ `ui` hay từ một bài cụ thể. Nhờ vậy, đổi khung web chỉ phải viết lại `ui`.

## Thêm một bài

1. Tạo `src/lessons/<ten-bai>/`, lấy thư mục `may-bay-phan-luc` (hình đối xứng) hoặc `mu-ca-lo` (hình không đối xứng) làm mẫu.
2. `index.ts`: tên bài, lớp, lời từng bước, góc nhìn, thời gian.
3. `model.ts`: khổ giấy, các nếp gấp theo thứ tự, mũi tên, chuyển động và ký hiệu thao tác (`signs`). Mỗi nếp là một đường thẳng `line(x, y, nx, ny)`: đi qua điểm `(x, y)`, còn `(nx, ny)` chỉ về phía được gấp lên. Góc gấp 180 là gập sát. Nếp nào có miết (`press`) thì cần một ký hiệu `press` chạy dọc đúng nếp đó: nét đứt hiện dần theo tay miết rồi giữ lại tới hết bước đó; thêm `keepUntil` nếu bước sau còn gấp theo nếp này. Miết dọc mép giấy không có nếp thì dùng `trace`.
4. Thêm bài vào danh sách trong `src/lessons/index.ts`, bài lớp nhỏ tự xếp trước.
5. Ảnh nhỏ của từng bước được chụp tự động. Ảnh bìa `cover.webp` thì chạy `npm run dev`, mở bài, rồi gõ trong Console:

   ```js
   copy(viewer.snapshot({ progress: 8.12, alpha: -35, beta: 62, radius: 40, width: 960, height: 640 }))
   ```

   Dán vào thanh địa chỉ và lưu ảnh lại.

Các bước theo đúng thứ tự trong sách Thủ công, chỉ bước cuối được sáng tạo thêm để minh hoạ sản phẩm. Kích thước giấy ở bước 1 lấy từ `sheet` và tự ghi lên mô hình, nhớ nêu cả trong lời hướng dẫn.

### Hai kiểu gấp

- `folds`: mô hình đối xứng qua đường dấu giữa, chỉ gập lên phía trên, thêm bước bẻ thân và mở cánh.
- `layers`: gập ra trước hoặc ra sau (`back`), chọn lớp giấy (`only`, `except`), gấp lấy dấu rồi mở (`mark`), nhấc lớp giấy để luồn vào trong (`lift`), mở phồng (`open`), lộn thuyền (`evert`), xé bỏ phần giấy thừa để được hình vuông (`trim`). Khi dùng `layers` thì để `folds` rỗng.

Chưa có kiểu gấp lộn ngược cả góc giấy như đầu chim, mũi thuyền.
