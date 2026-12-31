# Casio ClassWiz Web Suite — V3.0.0 (CalcES Math Engine)

Bộ giả lập ngoại tuyến (Offline PWA) gồm 3 phiên bản máy tính khoa học **Casio fx-580VN X**, **Casio fx-880BTG** và **Casio fx-880BTG Plus**, sử dụng màn hình dot-matrix 4 mức độ xám (4-gradation grayscale) đặc trưng của dòng 880BTG, nền xanh-xám chuẩn fx-580VN X, bộ máy tính toán **CalcES** `BigInt`, trình soạn thảo **MathPrint 2D** và bộ Công cụ Mở rộng.

## Điểm mới ở V3.0.0

- **LCD & Nhập liệu MathPrint 2D chuẩn máy thật (Bước 2):**
  - Thanh trạng thái chuẩn (`√□`, `[D]/[R]/[G]`, `[S]`, `[A]`, `[M]`, `→□`, `FIX/SCI`, `▲▼`, `MathI/MathO`).
  - Ô hộp trống `□`, di chuyển con trỏ 4 chiều (`◀ ▶ ▲ ▼`), ngoặc tự co giãn theo chiều cao biểu thức, lịch sử tính toán ngay trong LCD.
  - Báo lỗi chuẩn Casio (`Lỗi cú pháp` / `Lỗi phép tính`, `[AC]:Hủy`, `[◀][▶]:Đi đến`) cho phép nhảy con trỏ về đúng vị trí lỗi.
- **Tính năng đặc trưng chế độ Calculate (Bước 3):**
  - `CALC` hỏi biến lặp lại ngay trong LCD, `SHIFT+CALC` (`SOLVE` với dấu `=` đỏ `ALPHA+CALC` hiển thị `L-R=0`).
  - `FACT` (thừa số nguyên tố), `GCD`, `LCM`, phép chia có dư `÷R`, `STO` / `RECALL` (bảng 2×5) và lan truyền giá trị chính xác qua biến nhớ `Ans`.
- **`MENU` 4×2 & Giải PT / Hệ PT / Bất PT ngay trong LCD (Bước 4):**
  - Lưới `MENU` 4×2 kèm thanh tên chế độ nền tối cho `fx-580VN X`.
  - Toàn bộ màn chọn chế độ, lưới nhập hệ số (đảo ngược màu ô đang chọn, bấm `=` luôn nhảy ô) và duyệt nghiệm (`x1`, `x2`, cực trị, `S⇔D`) cho PT bậc 1–5, Hệ 2–6 ẩn và Bất PT bậc 2–4.
- **Table (`MENU 8`), chế độ nâng cao & `SETUP` 4 trang (Bước 5):**
  - Bảng giá trị 3 bước (`f(x)` → `g(x)` → `Start/End/Step` → bảng cuộn 2D).
  - Số phức (`Complex` với `OPTN (CMPLX)`), Hệ cơ số (`Base-N` phím phần cứng `DEC/HEX/BIN/OCT`), Ma trận, Vector, Thống kê (`1-Var` 2 cột) và `SHIFT+MENU` `SETUP (1/4..4/4)` kèm thanh chỉnh tương phản.
- **Đồng bộ `fx-880BTG` & `fx-880BTG Plus` + PWA v3.0.0 (Bước 6):**
  - Giao diện LCD 4-gradation grayscale tinh chỉnh riêng cho `theme-880` cùng lưới `HOME` tròn (13 app trên 880 Thường, 14 app trên 880 Plus kèm Hình học).
  - Popup **`FORMAT`** trực tiếp trong LCD (`Chuẩn`, `Thập phân`, `Phân số`, `Hỗn số`, `Thừa số nguyên tố`, `Độ/Phút/Giây`, `Ký hiệu kỹ thuật`, `Số thập phân TH`) và `SHIFT+FORMAT` (`⇄`) đảo nhanh `Standard ↔ Decimal`.
  - Phím `SHIFT+EXE` (`≈`) xuất thập phân gần đúng trên cả 3 dòng máy; `TOOLS` tích hợp sẵn `CALC` & `SOLVE` (880 Plus); `CATALOG` có `Bảng tuần hoàn (118)` trên cả 880 Thường và 880 Plus; `SETTINGS → Cài đặt Hệ thống → Sáng/tối Mhình`.
  - Service Worker (`sw.js`) cập nhật cache `casio-classwiz-v3.0.0` bao gồm đầy đủ 11 module độc lập.

## Cấu trúc dự án

```text
casio-classwiz-app/
├── index.html                   # Bản chạy trực tiếp một tệp duy nhất (Offline PWA & MathPrint 2D)
├── manifest.json                # Cấu hình cài đặt PWA lên điện thoại Android / Desktop
├── sw.js                        # Service Worker lưu đệm ngoại tuyến (casio-classwiz-v3.0.0)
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
├── tests/
│   ├── run_tests.js             # 40 ca toán học (Node.js)
│   ├── test_keypad_input.js     # 15 ca nhập liệu bàn phím Casio
│   ├── test_step2_mathprint.js  # 32 ca MathPrint 2D & định vị lỗi
│   ├── test_step3_calc_features.js # 28 ca CALC / SOLVE / FACT / GCD / LCM / ÷R
│   ├── test_step4_menu_eq_ineq.js  # 26 ca MENU / PT / Hệ PT / BPT
│   ├── test_step5_advanced_modes.js # 25 ca Table / Base-N / Complex / Stat / SETUP
│   ├── test_step6_880_pwa.js    # Kiểm thử fx-880BTG/Plus & toàn vẹn PWA/bundle
│   └── test_results.json        # Kết quả kiểm thử xuất tự động
└── docs/
    └── lcd_preview.png          # Ảnh chụp LCD thực tế
```

## Xem trước màn hình LCD

![Casio ClassWiz LCD Preview](docs/lcd_preview.png)

## Cách sử dụng & kiểm thử

1. **Chạy ứng dụng**: Mở trực tiếp `index.html` trên trình duyệt (hoặc phục vụ qua HTTP/HTTPS để kích hoạt Service Worker offline 100%).
2. **Chạy toàn bộ 7 bộ kiểm thử tự động**:
   ```bash
   node tests/run_tests.js
   node tests/test_keypad_input.js
   node tests/test_step2_mathprint.js
   node tests/test_step3_calc_features.js
   node tests/test_step4_menu_eq_ineq.js
   node tests/test_step5_advanced_modes.js
   node tests/test_step6_880_pwa.js
   ```
3. **Mở Công cụ Mở rộng (CalcES)**: Trong giao diện máy tính, mở thanh bên (hoặc nút `☰` trên điện thoại) → mục **Công cụ Mở rộng (CalcES)** để dùng Đồ thị 2 hàm, Đổi đơn vị 9 loại, Hằng số khoa học, Hóa học & Khối lượng mol, Giải tích mở rộng và Quét biểu thức từ ảnh.
