# Casio ClassWiz Web Suite — V2.5.0 (CalcES Math Engine)

Bộ giả lập ngoại tuyến (Offline PWA) gồm 3 phiên bản máy tính khoa học **Casio fx-880BTG**, **Casio fx-880BTG Plus** và **Casio fx-580VN X**, sử dụng màn hình dot-matrix 4 mức độ xám (4-gradation grayscale) đặc trưng của dòng 880BTG, bộ máy tính toán **CalcES** `BigInt`, rút gọn căn thức, giải tích ký hiệu/số và bộ Công cụ Mở rộng.

## Điểm mới ở V2.5.0

- **Nâng cấp màn hình LCD chuẩn máy thật**:
  - **Thanh trạng thái (Status bar):** Hiển thị gọn gàng `S`, `A`, `M`, `STO`, `RCL`, `D`/`R`/`G`, `MathI/MathO` (`MathI/DecO`, `LineI/LineO`, `LineI/DecO`) và biểu tượng pin/năng lượng mặt trời dot-matrix.
  - **MathPrint 2D & Dot-Matrix:** Sửa nét móc căn thức (`RAD_SVG` & `ExactVal.toDisplay()`) nối liền mạch với thanh gạch ngang; sửa lỗi chỉ số trên (`^2`) bị rớt xuống đáy trong tích phân; tăng độ nét pixel dot-matrix (`0.98`, `geometricPrecision`); tinh chỉnh bảng màu 4-gradation grayscale cho `fx-880BTG`/`Plus` tách biệt với nền xanh-xám của `fx-580VN X`.
  - **Menu & Giải phương trình:** Icon tròn đặc trưng cho `fx-880BTG`/`fx-880BTG Plus`, menu lưới đánh số `1–9, A–C` cho `fx-580VN X`, giao diện nhập hệ số phương trình/hệ phương trình chuẩn Casio (hỗ trợ đủ hệ `2–6` ẩn `x,y,z,t,u,v` và đa thức bậc `1–5`).
- **Hoàn thiện Offline PWA (`sw.js`)**: Service Worker hoàn chỉnh với tên cache `casio-classwiz-v2.5.0`, pre-cache toàn bộ tài nguyên tĩnh & module, tự động xóa cache cũ khi `activate` và fallback ngoại tuyến khi điều hướng.
- **Đồng bộ module & kiểm thử**: Tách đủ 6 module chuẩn trong `modules/` (bao gồm `modules/input-manager.js`) cùng 2 bộ kiểm thử tự động Node.js đạt 100% PASS.

## Cấu trúc dự án

```text
casio-classwiz-app/
├── index.html                  # Bản chạy trực tiếp một tệp duy nhất (Offline PWA & MathPrint 2D)
├── manifest.json               # Cấu hình cài đặt PWA lên điện thoại Android / Desktop
├── sw.js                       # Service Worker lưu đệm ngoại tuyến (casio-classwiz-v2.5.0)
├── icon.svg                    # Biểu tượng ứng dụng
├── README.md                   # Tài liệu hướng dẫn này
├── ARCHITECTURE_REPORT.md      # Báo cáo kiến trúc, danh sách hoàn thiện & giới hạn
├── FOCUS_AND_EXTENDED_REPORT.md# Báo cáo sửa lỗi nhảy focus & công cụ mở rộng
├── KEYPAD_TEST_REPORT.md       # Báo cáo kiểm thử nhập liệu bằng bàn phím Casio
├── modules/
│   ├── exact-engine.js         # Số học chính xác BigInt, phân số tối giản, căn thức, lượng giác/log chính xác
│   ├── parser.js               # Tokenizer, AST Parser, đạo hàm ký hiệu, tích phân đa thức chính xác
│   ├── solvers.js              # PT bậc 1-5, Hệ 2-6 ẩn, BPT 1-4, Ma trận 7×7, Thống kê 999 dòng, Mol hóa học
│   ├── formatter.js            # Định dạng ưu tiên chính xác, MathO/LineO, không ép nhầm thập phân
│   ├── extended-tools.js       # Đổi đơn vị 9 danh mục, Hằng số CODATA, Tìm giao điểm đồ thị
│   └── input-manager.js        # Bộ điều phối phím Casio (SHIFT, ALPHA, Base-N, lưới 2D, caret)
├── tests/
│   ├── run_tests.js            # Bộ kiểm thử tự động 40 ca toán học (Node.js)
│   ├── test_keypad_input.js    # Bộ kiểm thử tự động 15 ca nhập liệu phím Casio (Node.js)
│   └── test_results.json       # Kết quả kiểm thử xuất tự động
└── docs/
    └── lcd_preview.png         # Ảnh chụp LCD thực tế sau nâng cấp (fx-880BTG & fx-580VN X)
```

## Xem trước màn hình LCD (V2.5.0)

![Casio ClassWiz LCD Preview](docs/lcd_preview.png)

## Cách sử dụng & kiểm thử

1. **Chạy ứng dụng**: Mở trực tiếp `index.html` trên trình duyệt (hoặc phục vụ qua HTTP/HTTPS để kích hoạt Service Worker offline 100%).
2. **Chạy kiểm thử tự động**:
   ```bash
   node tests/run_tests.js
   node tests/test_keypad_input.js
   ```
   Kết quả hiện tại:
   - `tests/run_tests.js`: **40 / 40 PASS** (`0` lỗi)
   - `tests/test_keypad_input.js`: **15 / 15 PASS** (`0` lỗi)
3. **Mở Công cụ Mở rộng (CalcES)**: Trong giao diện máy tính, mở thanh bên (hoặc nút `☰` trên điện thoại) → mục **Công cụ Mở rộng (CalcES)** để dùng Đồ thị 2 hàm, Đổi đơn vị 9 loại, Hằng số khoa học, Hóa học & Khối lượng mol, Giải tích mở rộng và Quét biểu thức từ ảnh.
