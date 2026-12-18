# Casio ClassWiz Web Suite — V2.0.0 (CalcES Math Engine)

Bộ giả lập ngoại tuyến (Offline PWA) gồm 3 phiên bản máy tính khoa học **Casio fx-880BTG**, **Casio fx-880BTG Plus** và **Casio fx-580VN X**, được nâng cấp bộ máy tính toán theo phong cách **CalcES** với hệ thống số học chính xác `BigInt`, rút gọn căn thức, giải tích ký hiệu/số và bộ Công cụ Mở rộng.

## Cấu trúc dự án

```text
casio-classwiz-pwa/
├── index.html                  # Bản chạy trực tiếp một tệp duy nhất (Offline PWA & Canvas)
├── manifest.json               # Cấu hình cài đặt PWA lên điện thoại Android / Desktop
├── sw.js                       # Service Worker lưu đệm ngoại tuyến v2.0.0
├── icon.svg                    # Biểu tượng ứng dụng
├── ARCHITECTURE_REPORT.md      # Báo cáo kiến trúc, danh sách hoàn thiện & giới hạn
├── README.md                   # Tài liệu hướng dẫn này
├── modules/
│   ├── exact-engine.js         # Số học chính xác BigInt, phân số tối giản, căn thức, lượng giác/log chính xác
│   ├── parser.js               # Tokenizer, AST Parser, đạo hàm ký hiệu, tích phân đa thức chính xác
│   ├── solvers.js              # PT bậc 1-5, Hệ 2-6 ẩn, BPT 1-4, Ma trận 7×7, Thống kê 999 dòng, Mol hóa học
│   ├── formatter.js            # Định dạng ưu tiên chính xác, MathO/LineO, không ép nhầm thập phân
│   └── extended-tools.js       # Đổi đơn vị 9 danh mục, Hằng số CODATA, Tìm giao điểm đồ thị
├── tests/
│   ├── run_tests.js            # Bộ kiểm thử tự động 40 ca (Node.js)
│   └── test_results.json       # Kết quả kiểm thử xuất tự động
└── docs/
    └── calces_test_results.png # Ảnh minh họa kết quả kiểm thử
```

## Cách sử dụng & kiểm thử

1. **Chạy ứng dụng**: Mở trực tiếp `index.html` trên trình duyệt (Chrome/Edge/Safari trên điện thoại Android hoặc máy tính) — hoạt động 100% không cần mạng đối với mọi phép tính cục bộ.
2. **Chạy kiểm thử tự động**:
   ```bash
   node tests/run_tests.js
   ```
3. **Mở Công cụ Mở rộng (CalcES)**: Trong giao diện máy tính, mở thanh bên (hoặc nút `☰` trên điện thoại) → mục **Công cụ Mở rộng (CalcES)** để dùng Đồ thị 2 hàm, Đổi đơn vị 9 loại, Hằng số khoa học, Hóa học & Khối lượng mol, Giải tích mở rộng và Quét biểu thức từ ảnh.
