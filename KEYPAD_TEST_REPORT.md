# BÁO CÁO KIỂM THỬ NHẬP LIỆU BẰNG BÀN PHÍM CASIO — V2.1.0

Tất cả ô nhập số và biểu thức trên toàn bộ ứng dụng đều được gán `inputmode="none"` (không tự bật bàn phím điện thoại khi chạm) và được quản lý tập trung qua `modules/input-manager.js` (`CasioInputManager`).

## 1. Phạm vi kết nối theo từng ứng dụng

| # | Ứng dụng | Model hỗ trợ | Điều hướng & xác nhận | Phím Casio hỗ trợ | Trạng thái |
|---|---|---|---|---|---|
| 1 | Solver | 880 / 880+ / 580 | Tự chọn ô PT, `LEFT`/`RIGHT` dời con trỏ, `EXE` giải | Số, phép toán, ngoặc, `x`, `SHIFT`, `ALPHA`, `DEL`, `AC` | ĐẠT |
| 2 | Statistics | 880 / 880+ / 580 | `UP`/`DOWN` đổi dòng `x`/`y`, `EXE` tính | Số, dấu âm, thập phân, dấu `,` (`SHIFT+)`), `DEL`, `AC` | ĐẠT |
| 3 | Distribution | 880 / 880+ / 580 | `LEFT`/`RIGHT` đổi tham số, `EXE` chuyển ô / tính | Số, dấu âm, thập phân, `DEL`, `AC` | ĐẠT |
| 4 | Matrix (`2×2`–`7×7`) | 880 / 880+ / 580 | Lưới 2D `UP`/`DOWN`/`LEFT`/`RIGHT`, `EXE` sang ô kế | Số, dấu âm, thập phân, `DEL`, `AC` | ĐẠT |
| 5 | Vector (`2D`/`3D`) | 880 / 880+ / 580 | Lưới 2D giữa A/B, `EXE` sang ô kế | Số, dấu âm, thập phân, `DEL`, `AC` | ĐẠT |
| 6 | Ratio | 880 / 880+ / 580 | `LEFT`/`RIGHT` chuyển `a, b, c/d`, `EXE` giải | Số, dấu âm, thập phân, `DEL`, `AC` | ĐẠT |
| 7 | Table | 880 / 880+ / 580 | `UP`/`DOWN` giữa `f(x), g(x), Start, End, Step`, `EXE` tạo bảng | Đủ hàm, biến `x`, số, `SHIFT`, `ALPHA`, `DEL`, `AC` | ĐẠT |
| 8 | Spreadsheet | 880 / 880+ | Lưới 2D `A1..C4`, `EXE` xác nhận & tính lại | Số, `=`, `:`, `A–C`, `SUM/AVG/MIN/MAX` qua `ALPHA`, `DEL`, `AC` | ĐẠT |
| 9 | Base-N | 880 / 880+ / 580 | Hỗ trợ cả 2 ô `v1`/`v2`, cập nhật tại chỗ không mất focus | Số hợp lệ theo hệ (`BIN/OCT/DEC/HEX`), `A–F` qua phím chức năng/`ALPHA`, `DEL`, `AC` | ĐẠT |
| 10 | Verify | 580VN X | `UP`/`DOWN` đổi vế trái/phải, `EXE` kiểm tra | Số, phép toán, ngoặc, `SHIFT`, `ALPHA`, `DEL`, `AC` | ĐẠT |
| 11 | Geometry | 880BTG Plus | `LEFT`/`RIGHT`/`UP`/`DOWN` chuyển cạnh/góc/bán kính, `EXE` giải | Số, thập phân, `DEL`, `AC` | ĐẠT |
| 12 | Math Box | 880 / 880+ | Menu & tham số chọn bằng điều hướng và `EXE` | `UP`/`DOWN`/`LEFT`/`RIGHT`, `EXE`, `BACK`, `AC` | ĐẠT |
| 13 | Đổi đơn vị | Mở rộng | Mini-Keypad Casio + phím cứng máy chính | Số, dấu âm, thập phân, `DEL`, `AC`, `EXE` | ĐẠT |
| 14 | Hằng số khoa học | Mở rộng | Mini-Keypad Casio + chọn chèn vào LCD | `DEL`, `AC`, `EXE` + lọc danh sách | ĐẠT |
| 15 | Giải tích mở rộng | Mở rộng | Mini-Keypad Casio + `UP`/`DOWN` đổi ô `expr`/`a`/`b`/`x₀` | Số, biến `x`, hàm lượng giác/log/căn, `DEL`, `AC`, `EXE` | ĐẠT |
| 16 | Công cụ hóa học | Mở rộng | Mini-Keypad Casio + nút bấm 118 nguyên tố | Số chỉ số, `DEL`, `AC`, `EXE` + chèn nguyên tố trực tiếp | ĐẠT |
| 17 | Đồ thị `f(x), g(x)` | Mở rộng | Mini-Keypad Casio + `UP`/`DOWN` chuyển ô `f, g, xmin, xmax, ymin, ymax` | Số, biến `x`, phép toán, hàm, `DEL`, `AC`, `EXE` | ĐẠT |

## 2. Kết quả kiểm thử tự động

- **Bộ máy toán học (`tests/run_tests.js`)**: `40 / 40` ĐẠT (`0` lỗi).
- **Nhập liệu chỉ bằng phím Casio (`tests/test_keypad_input.js`)**: `13 / 13` ĐẠT (`0` lỗi).
- **Kiểm tra mã nguồn & giao diện (`check_web_app.py --previous`)**: `OK: no issues found.`
