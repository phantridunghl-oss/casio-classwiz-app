# Casio ClassWiz Web Suite — V4.0.0 (CalcES Math Engine)

Bộ giả lập ngoại tuyến (Offline PWA) gồm 3 phiên bản máy tính khoa học **Casio fx-580VN X**, **Casio fx-880BTG** và **Casio fx-880BTG Plus** — mô phỏng sát phần cứng thật cả hình dáng thân máy, bàn phím 3D, màu sắc, màn hình LCD lẫn toàn bộ luồng chức năng tính toán.

## Điểm mới ở V4.0.0

- **Thân máy & Bàn phím phần cứng chân thực (Bước 2):**
  - Vỏ máy vân carbon/nhám đúng tỷ lệ thật, tấm pin mặt trời 4 ô góc phải trên (`fx-580VN X`), khung LCD lõm có chiều sâu mặt kính.
  - Hỗ trợ đổi **5 màu vỏ máy** (Đen, Trắng, Xanh dương, Xanh lá, Hồng) lưu tự động và chỉnh kích thước nhanh (`A−` / `A+`).
  - Cụm phím kim loại & D-pad 4 chiều nổi, hiệu ứng lún phím 3D, nhãn phụ `SHIFT`/`ALPHA`/`Base-N` rõ nét và tiếng bấm phím Web Audio API bật/tắt.
- **LCD & Nhập liệu MathPrint 2D (Bước 3):**
  - Thanh trạng thái chuẩn (`S`, `A`, `M`, `STO`, `D`/`R`/`G`, `√□ MathI/MathO`, mũi tên cuộn 4 chiều `◀ ▲ ▼ ▶`).
  - Ô hộp `□` cho phân số, căn bậc 2/3/n, lũy thừa, log cơ số, `10ˣ`, `eˣ`, `Abs`, tích phân, đạo hàm, tổng Sigma, tích Π; cuộn lịch sử `▲/▼` và sửa trực tiếp trên LCD.
  - Báo lỗi chuẩn Casio (`Syntax ERROR`, `Math ERROR`, `Cannot Solve`) kèm `[AC] : Cancel`, `[◀][▶] : Goto` đưa con trỏ về đúng vị trí lỗi.
- **Chuẩn hóa phím chức năng Calculate & Phím tắt PC (Bước 4):**
  - Đầy đủ luồng `S⇔D`, `CALC`, `SHIFT+CALC` (`SOLVE` với dấu `=` đỏ `ALPHA+CALC` hiển thị `L-R=0`), `FACT`, `GCD`, `LCM`, `÷R`, `STO`/`RECALL` (2×5), `Ans`/`PreAns`, `ALPHA+DEL` (`UNDO` / `Ctrl+Z`).
  - Gắn đầy đủ phím tắt bàn phím máy tính (`0–9`, `+ − * /`, `Enter`, `Backspace`, `Esc`, mũi tên, `F1/F2`, `Ctrl+Z`...).
- **Toàn bộ `MENU` / `HOME` & chế độ giải toán ngay trong LCD (Bước 5):**
  - Lưới `MENU` 4×2 tự cuộn, `PT / Hệ PT` (`MENU 9`: bậc 1–5, hệ 2–6 ẩn, cực trị, `S⇔D`), `Bất PT` (`MENU (−)`: bậc 2–4, `▲▼` nhảy dòng, `S⇔D`), `Table` (`MENU 8`), `Số phức` (`OPTN (CMPLX)`), `Base-N` (phím `DEC/HEX/BIN/OCT`), `Ma trận` (thay thế ô khi nhảy, `=` tự tính phép đang chọn), `Vector`, `Thống kê` (`1-Var` 2 cột), và `SETUP` 4 trang kèm thanh tương phản.
- **Đồng bộ `fx-880BTG` & `fx-880BTG Plus` + PWA `v4.0.0` (Bước 6):**
  - Thân máy bo tròn nhám kèm vân tinh tế, phím `SHIFT` vàng kim, nhãn `OFF` vàng nhạt chuẩn máy thật, hiệu ứng lún phím 3D, đồng bộ cả 5 màu vỏ.
  - Màn hình **4-gradation grayscale**, menu số khoanh tròn `① ② ③ ④ ...` (`HOME`, `CATALOG`, `TOOLS`, `FORMAT`, `SETTINGS`), `HOME` tự cuộn 13 app (880) / 14 app (880 Plus kèm Hình học).
  - `CATALOG` 7 danh mục trên 880 (kèm Bảng tuần hoàn 118 nguyên tố) và **9 danh mục** trên 880 Plus (bổ sung `Hyperbol/Lgiác` & `Ký hiệu kỹ thuật`), hỗ trợ chọn nhanh bằng phím `1–9`.
  - `TOOLS` trên `fx-880BTG` có `CALC` & `Hoàn tác (Undo)`; `880 Plus` có 10 công cụ (kèm `SOLVE`, `FACT`, Ma trận, Vector).
  - Căn chỉnh phím `SHIFT+×` (`|■|`), `SHIFT+÷` (`%`), `SHIFT+√□` (`ⁿ√□`) đúng nhãn in.
  - Thanh tiện ích phụ gọn gàng bên cạnh máy (Desktop) hoặc ngăn trượt (Mobile), đóng nhanh khi chạm vùng nền ngoài.
  - Service Worker (`sw.js`) nâng cấp cache lên `casio-classwiz-v4.0.0` chứa đủ 11 module độc lập.

## Cấu trúc dự án

```text
casio-classwiz-app/
├── index.html                   # Bản chạy trực tiếp một tệp duy nhất (Offline PWA & MathPrint 2D)
├── manifest.json                # Cấu hình cài đặt PWA lên điện thoại Android / Desktop
├── sw.js                        # Service Worker lưu đệm ngoại tuyến (casio-classwiz-v4.0.0)
├── icon.svg                     # Biểu tượng ứng dụng
├── README.md                    # Tài liệu hướng dẫn này
├── modules/
│   ├── exact-engine.js          # Số học chính xác BigInt, phân số tối giản, căn thức, lượng giác/log
│   ├── parser.js                # Tokenizer, AST Parser, đạo hàm ký hiệu, tích phân chính xác
│   ├── solvers.js               # PT bậc 1-5, Hệ 2-6 ẩn, BPT 1-4, Ma trận 7×7, Thống kê, Mol hóa học
│   ├── formatter.js             # Định dạng ưu tiên chính xác, MathO/LineO, số thập phân tuần hoàn
│   ├── extended-tools.js        # Đổi đơn vị 9 danh mục, Hằng số CODATA, Tìm giao điểm đồ thị
│   ├── input-manager.js         # Bộ điều phối phím Casio (SHIFT, ALPHA, Base-N, lưới 2D, caret)
│   ├── mathprint-editor.js      # Trình soạn thảo MathPrint 2D (ô □, di chuyển 4 chiều, định vị lỗi)
│   ├── calc-features.js         # CALC, SOLVE Newton (L-R), FACT, GCD, LCM, ÷R, bảng RECALL
│   ├── eq-ineq-ui.js            # Dữ liệu trang nghiệm PT/Hệ PT/BPT chính xác & nhảy ô lưới hệ số
│   ├── advanced-modes.js        # Table, Base-N, Complex, Statistics 1-Var, SETUP 4 trang
│   └── classwiz-880.js          # FORMAT popup, DMS/ENG & menu TOOLS cho fx-880BTG / 880BTG Plus
└── tests/                       # 11 bộ kiểm thử tự động (Node.js)
```

## Xem trước màn hình LCD

![Casio ClassWiz LCD Preview](docs/lcd_preview.png)

## Cách sử dụng & kiểm thử

1. **Chạy ứng dụng**: Mở trực tiếp `index.html` trên trình duyệt (hoặc phục vụ qua HTTP/HTTPS để kích hoạt Service Worker offline 100%).
2. **Chạy toàn bộ 11 bộ kiểm thử tự động**:
   ```bash
   node tests/run_tests.js
   node tests/test_keypad_input.js
   node tests/test_step2_hardware_ui.js
   node tests/test_step2_mathprint.js
   node tests/test_step3_lcd_mathprint.js
   node tests/test_step3_calc_features.js
   node tests/test_step4_calculate_keys.js
   node tests/test_step4_menu_eq_ineq.js
   node tests/test_step5_advanced_modes.js
   node tests/test_step5_in_lcd_modes.js
   node tests/test_step6_880_pwa.js
   ```
3. **Mở Công cụ Mở rộng (CalcES)**: Trong giao diện máy tính, mở thanh bên (hoặc nút `☰` trên điện thoại) → mục **Công cụ Mở rộng (CalcES)** để dùng Đồ thị 2 hàm, Đổi đơn vị 9 loại, Hằng số khoa học, Hóa học & Khối lượng mol, Giải tích mở rộng và Quét biểu thức từ ảnh.
