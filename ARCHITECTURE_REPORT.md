# BÁO CÁO KIẾN TRÚC BỘ MÁY TÍNH TOÁN — CASIO CLASSWIZ WEB SUITE V2.0.0 (CALCES ENGINE)

## 1. Kiến trúc phân tách module (Modular Architecture)

Để đảm bảo dễ mở rộng, dễ kiểm thử tự động và tránh lỗi ở một chức năng làm treo toàn bộ giao diện, hệ thống được tách thành **5 module độc lập** (đặt tại thư mục `modules/` để kiểm thử bằng Node.js và được gộp gọn vào `index.html` để chạy ngoại tuyến 100%):

| Module | Vai trò chính | Thành phần cốt lõi |
|---|---|---|
| `modules/exact-engine.js` | Bộ số học chính xác không phụ thuộc `Number` cho mọi phép tính | `ExactFrac` (phân số tối giản `BigInt`), `ExactVal` (tổ hợp tuyến tính căn thức tối giản `a√b + cπ`), trục căn thức mẫu số, lượng giác chính xác (bội `15°`), logarit chính xác, giai thừa/chỉnh hợp/tổ hợp `BigInt`. |
| `modules/parser.js` | Bộ phân tích cú pháp AST & giải tích ký hiệu | Tokenizer hỗ trợ nhân ngầm (`2x`, `2(3+4)`, `2√3`), hỗn số (`1⌟2⌟3`), `12P3`/`12C3`; Recursive-Descent AST Parser; giới hạn an toàn `500` ký tự & `60` tầng lồng nhau; đạo hàm ký hiệu `diffAST`, tích phân đa thức chính xác `exactPolyIntegral`, bộ đánh giá chính xác `evalASTExact`. |
| `modules/solvers.js` | Bộ giải phương trình, bất phương trình, giải tích, ma trận, thống kê & hóa học | Hệ tuyến tính `2–6` ẩn (khử Gauss `BigInt` chính xác + phát hiện vô nghiệm / vô số nghiệm), đa thức bậc `1–5` (Durand-Kerner), bất phương trình bậc `1–4` (xử lý nghiệm kép, `x=r`, `x≠r`, `ℝ`, `∅`), `lim`, Simpson, Richardson, ma trận đến `7×7` + `Ax=b`, thống kê đến `999` dòng, `InvBinom`/`InvPois`, phân tích khối lượng mol công thức hóa học. |
| `modules/formatter.js` | Bộ định dạng ưu tiên kết quả chính xác | Ưu tiên hiển thị dạng chính xác (`1/2`, `2√3`, `5√2`, `√3/2`), chuyển đổi qua lại `Dec`, hỗn số `a b/c`, số thập phân vô hạn tuần hoàn `0.(a)` và `FACT` mà không làm sai lệch giá trị gốc. Tôn trọng cờ `exactOrigin` (không ép số thập phân như `0.333333` thành phân số `1/3` khi không đủ căn cứ). |
| `modules/extended-tools.js` | Công cụ mở rộng tách biệt khỏi vỏ máy Casio | Bộ đổi đơn vị `9` danh mục, bảng hằng số khoa học CODATA, thuật toán tìm giao điểm `f(x) = g(x)` (chia đôi hội tụ) cho công cụ vẽ đồ thị. |

---

## 2. Danh sách chức năng đã hoàn thiện & kiểm thử

- **Giữ nguyên 3 phiên bản Casio**: `fx-880BTG` (13 ứng dụng gốc + Bảng tuần hoàn 118), `fx-880BTG Plus` (13 ứng dụng gốc + Hình học, Cực trị bậc 3, FACT, Solver), `fx-580VN X` (12 chế độ 1–9, A–C + RESET 3 tùy chọn + 42 hằng số + 16 cặp đổi đơn vị).
- **Tính toán chính xác**: Phân số tối giản `1/3 + 1/6 = 1/2`, `2/3 + 1/3 = 1`, căn thức `√12 = 2√3`, `√50 = 5√2`, trục căn `1/√2 = √2/2`, lượng giác đặc biệt `sin(30°) = 1/2`, `cos(60°) = 1/2`, `sin(60°) = √3/2`, logarit `log(100) = 2`, `ln(e) = 1`, hỗn số `1⌟2⌟3 + 1/3 = 2`, giai thừa `BigInt` (`30!`), `12P3`, `12C3`, `GCD`, `LCM`, bảo vệ không ép nhầm số thập phân `0.333333`.
- **Equation & Solver**: Phương trình bậc `1` đến bậc `5`, hệ phương trình tuyến tính `2` đến `6` ẩn (phát hiện rõ vô nghiệm & vô số nghiệm), Solver tổng quát.
- **Inequality**: Bất phương trình đa thức bậc `1–4` với xử lý nghiệm kép (`x = 2`, `x ≠ 2`, `∀x ∈ ℝ`, `∅`).
- **Calculus**: Đạo hàm biểu thức ký hiệu (`d/dx`), đạo hàm tại điểm (chính xác cho đa thức/sơ cấp + gần đúng Richardson), tích phân xác định (chính xác cho đa thức `∫₀¹ x² dx = 1/3` + gần đúng Simpson), giới hạn `lim`, tổng `Σ`, tích `Π`, có nhãn phân biệt rõ `Chính xác (Exact)` và `Gần đúng (Approx)`.
- **Matrix & Vector**: Ma trận tối đa `7×7` (`A+B`, `A−B`, `A×B`, `det(A)`, `A⁻¹`, `Aᵀ`, giải hệ `Ax = B₁`), vectơ 2D/3D (`A·B`, `A×B`, `|A|`, góc giữa hai vectơ).
- **Statistics & Distribution**: Thống kê 1 biến & 2 biến lên đến `999` dòng dữ liệu với kiểm tra lỗi chặt; 5 mô hình hồi quy; phân phối Chuẩn (`NormPD`, `NormCD`, `InvNorm`), Nhị thức (`BinPD`, `BinCD`, `InvBinom`), Poisson (`PoiPD`, `PoiCD`, `InvPois`).
- **Table → Đồ thị & Spreadsheet**: Bảng giá trị `f(x), g(x)` có nút chuyển thẳng sang công cụ Đồ thị; Spreadsheet hỗ trợ tham chiếu ô và `SUM`, `AVG`, `MIN`, `MAX`.
- **Công cụ Mở rộng (CalcES)**: Đồ thị 2 hàm số `f(x), g(x)` kèm tìm giao điểm, phóng to/thu nhỏ và bảng giá trị; Đổi đơn vị 9 danh mục; Hằng số khoa học tìm kiếm & chèn trực tiếp; Hóa học 118 nguyên tố & tính khối lượng mol (`H2SO4`, `Ca(OH)2`, `CuSO4·5H2O`); Quét biểu thức từ ảnh có khung kiểm chứng/sửa trước khi tính.
- **Lịch sử & Bộ nhớ**: Lưu tối đa `100` phép tính gần nhất theo từng model, hỗ trợ mở lại, sửa, xóa từng mục, `Ans`, `PreAns` và `10` biến nhớ (`A..F, x, y, z, M`).

---

## 3. Danh sách chức năng chưa hoàn thiện / giới hạn hiện tại (Trung thực)

1. **Nhận diện OCR chữ viết tay hoàn toàn ngoại tuyến trong "Quét biểu thức"**: Do ứng dụng chạy 100% cục bộ không phụ thuộc máy chủ/API AI bên ngoài, công cụ quét ảnh hiện tải và hiển thị ảnh đề gốc kèm cảnh báo độ chắc chắn và ô chỉnh sửa để người dùng đối chiếu trước khi tính — chưa tích hợp mô hình OCR nhận diện tự động chữ viết tay toán học phức tạp (như phân số/tích phân viết tay).
2. **Tích phân bất định / nguyên hàm ký hiệu tổng quát**: Tích phân xác định chính xác dạng phân số đã hoàn thiện cho mọi hàm đa thức (`∫₀¹ x² dx = 1/3`); các hàm siêu việt phức tạp (như `∫ sin(x²) dx`) dùng tích phân số Simpson và được gắn nhãn rõ `Gần đúng (Approx)`.
3. **Đồng bộ dữ liệu đám mây giữa nhiều thiết bị**: Hiện tại dữ liệu lịch sử (100 mục) và biến nhớ được lưu cục bộ bền vững theo từng phiên bản máy (`localStorage`). Đồng bộ liên thiết bị đòi hỏi triển khai thêm máy chủ backend và đăng nhập tài khoản.

---

## 4. Kết quả kiểm thử tự động (`tests/run_tests.js`)

- **Tổng số ca kiểm thử**: `40 / 40` ĐẠT (`0` lỗi).
- **Kiểm tra cấu trúc giao diện & mã nguồn (`check_web_app.py`)**: `OK: no issues found.` (không có lỗi cú pháp, không có nút chết, không xóa tính năng cũ).
- Chi tiết từng ca kiểm thử được lưu tại `tests/test_results.json` và biểu đồ trực quan tại `docs/calces_test_results.png`.
