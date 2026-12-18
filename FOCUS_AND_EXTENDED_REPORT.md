# BÁO CÁO SỬA LỖI NHẢY FOCUS & HOÀN THIỆN CÔNG CỤ MỞ RỘNG — V2.2.0

## 1. Các lỗi đã sửa triệt để

1. **Sửa lỗi nhảy vị trí con trỏ & mất focus trong Đổi đơn vị (`ext-u-val`)**:
   - Loại bỏ hoàn toàn lời gọi `renderExtTab()` khi nhập ký tự, bấm `DEL`, `AC`, hoặc đổi đơn vị từ/sang.
   - Bổ sung hàm cập nhật tại chỗ `updateExtUnitResultInPlace()` chỉ cập nhật nội dung kết quả (`#ext-u-src-echo`, `#ext-u-res-val`, `#ext-u-from-lbl`, `#ext-u-to-lbl`, nút chèn), giữ nguyên phần tử DOM `#ext-u-val`, giữ nguyên `selectionStart` và `scrollTop = 0`.
   - Bổ sung kiểm tra dữ liệu chặt `parseUnitValueStrict()` (không bao giờ hiển thị `NaN` hoặc `Infinity`, tự động định dạng số rất lớn/nhỏ bằng ký hiệu khoa học).
2. **Sửa lỗi dựng lại ô tìm kiếm Hằng số khoa học (`ext-c-q`)**:
   - Tách riêng `updateExtConstListInPlace()` chỉ cập nhật danh sách `#ext-const-list`, giữ nguyên phần tử DOM `#ext-c-q`, giữ nguyên vị trí con trỏ và không làm cuộn modal.
   - Tìm kiếm không phân biệt chữ hoa/thường theo tên, ký hiệu (`c`, `h`, `ħ`, `ε₀`, `μ₀`, `σ`, `Nₐ`, ...), danh mục và đơn vị; chèn hằng số vào LCD giữ nguyên biểu thức đang nhập.
3. **Sửa lỗi Công cụ Hóa học (`ext-chem-f`)**:
   - Sửa lỗi thuộc tính khối lượng nguyên tử (`el.w` thay vì `el.mass`) vốn khiến phép tính khối lượng mol trên giao diện trả về `NaN g/mol` (phát hiện và xác minh lại qua kiểm thử trình duyệt thực tế Selenium Chrome: `H2SO4 = 98.0720 g/mol`).
   - Khi bấm bất kỳ ô nào trong 118 nguyên tố, ký hiệu được chèn **đúng vị trí con trỏ hiện tại** (`casioInp.extCaret`) mà không dựng lại ô nhập.
4. **Hoàn thiện thuật toán tìm giao điểm Đồ thị (`findIntersections`)**:
   - Bổ sung tìm **nghiệm tiếp xúc / nghiệm bội chẵn** bằng phương pháp tìm cực tiểu cục bộ `|f(x) - g(x)|` + tinh chỉnh **Golden-Section Search** (kiểm chứng `x²` và `2x - 1` tiếp xúc tại `(1, 1)` với nhãn `tiếp xúc`).
   - Bổ sung kiểm tra liên tục lân cận để **chặn giao điểm giả tại tiệm cận đứng / điểm gián đoạn** (kiểm chứng `1/x` và `0` trả về `0` giao điểm giả).
5. **Chống nhảy giao diện trên điện thoại Android (`390×844`)**:
   - Thêm `overflow-anchor: none`, cố định `min-height` cho khung kết quả `.ext-out` và danh sách hằng số `.ext-const-list`, đảm bảo không tràn ngang (`scrollWidth = 390 <= innerWidth = 390`).

## 2. Kết quả kiểm thử thực tế (3 bộ kiểm thử tự động)

- **40/40 bài kiểm thử Toán học (`tests/run_tests.js`)**: ĐẠT (`0` lỗi).
- **13/13 bài kiểm thử Nhập liệu phím Casio (`tests/test_keypad_input.js`)**: ĐẠT (`0` lỗi).
- **9/9 ca kiểm thử trình duyệt thực tế Chrome/Selenium (`tests/test_browser_e2e.py`, phủ đủ 10 kịch bản bắt buộc)**:
  1. Nhập `1234567890` liên tục trong Đổi đơn vị: `sameNode=True`, `focus=True`, `carets=1..10`, `scrollDiff=0px`.
  2. Nhập `-123.456` bằng phím Casio: kết quả đúng `−123456`.
  3. Dùng `LEFT` × 3 và chèn `99` vào giữa: `-123.99456`, `caret=7`.
  4. Dùng `DEL` xóa 1 ký tự ở giữa: `-123.9456`, `caret=6`.
  5. Dùng `AC` xóa ô đang chọn: `val=""`, `focus=True`, hiển thị `"Giá trị không hợp lệ"` (không `NaN`).
  6. Tìm kiếm hằng số chuỗi dài `"Tốc Độ Ánh Sáng"`: `sameNode=True`, `focus=True`, `caret=15`, khớp `1` kết quả.
  7. Chuyển ô Đồ thị bằng `DOWN`: luôn chỉ có đúng `1` ô `.casio-active-field`.
  8. Hóa học chèn nguyên tố giữa chuỗi (`H` → `2` → `O` → `LEFT` → `S` → `RIGHT` → `4`): `H2SO4`, `sameNode=True`, `98.07 g/mol`.
  9. Giao điểm cắt (`x²` vs `x+2`: 2 điểm), tiếp xúc (`x²` vs `2x-1`: `(1, 1) tangent`), chặn tiệm cận (`1/x` vs `0`: 0 nghiệm giả).
  10. Khung hình điện thoại Android `390×844`: `docW=390 <= winW=390`, `modalW=358px`.

## 3. Giới hạn còn tồn tại (Trung thực)

- Công cụ **Quét biểu thức từ ảnh** chạy hoàn toàn ngoại tuyến nên chưa có mô hình OCR nhận diện tự động chữ viết tay toán học phức tạp (luôn yêu cầu người dùng đối chiếu ảnh và chỉnh sửa trước khi tính).
- Trong tab **Tìm kiếm hằng số**, Mini-Keypad Casio chuyên cho số và ký hiệu toán học; khi cần gõ từ tiếng Việt có dấu dài để lọc theo tên, người dùng vẫn có thể gõ trực tiếp hoặc cuộn danh sách để chọn.
