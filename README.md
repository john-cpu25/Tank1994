# Tankzors Remake – mã nguồn

Game bắn xe tăng nhìn từ trên xuống, làm lại từ Tankzors Pro (Nokia S40), 70 màn chiến dịch gốc, chơi đơn trên PC.
Viết bằng HTML5 Canvas + JavaScript thuần, không dùng thư viện.

## Cấu trúc
| Thư mục / file | Nội dung |
|---|---|
| `src/game.js` | Toàn bộ logic game: nạp ảnh, bản đồ, xe tăng, AI, đạn, nổ, nút bấm/kích hoạt, nhiệm vụ, HUD, cửa hàng, nghiên cứu, độ khó, nhạc |
| `src/shell.html` | Khung HTML + CSS giao diện (menu, chọn màn, giới thiệu, xưởng, hướng dẫn, kết thúc) |
| `src/maps.js` | 70 bản đồ chiến dịch trích từ file JAR (kích thước, ô nền, 198 tham số, tên, lời dẫn) |
| `assets/original/` | Sprite pixel gốc của game Nokia (dùng ở chế độ "Pixel gốc" và một số chi tiết) |
| `assets/hd/` | Ảnh HD: xe tăng `hd_t_*`, nền `hd_grass/sand/road/plate`, tường `hd_crate/conc/iron/iron2/brick`, bụi cây… |
| `assets/menu_art.jpg` | Ảnh menu neon |
| `assets/sound/` | `start.mp3` (nhạc mở màn), `over.mp3` (khi chết / thua), `move.mp3` (tiếng động cơ, lặp liền mạch) |
| `build.py` | Gộp tất cả thành 1 file `dist/Tankzors.html` (ảnh, nhạc nhúng base64) |
| `dist/Tankzors.html` | Bản game đã đóng gói, mở trực tiếp bằng trình duyệt |
| `dist/Tankzors_Full.html` | Bản riêng FULL nâng cấp: mở hết 70 màn, nghiên cứu tối đa, giáp/khiên/khung gầm/radar/ảnh nhiệt tối đa, đạn & vật phẩm tự nạp đầy mỗi màn; lưu tiến trình riêng (khóa `tankzors_full_v1`) |
| `tools/` | Script phụ lúc phát triển (giải mã bản đồ/chữ tiếng Việt từ JAR, cắt ảnh HD, test tự động bằng Playwright). Đường dẫn trong các script này là của máy làm việc, cần sửa lại nếu muốn chạy. |

## Sửa và đóng gói lại
1. Sửa `src/game.js`, `src/shell.html` hoặc thay ảnh trong `assets/` (giữ nguyên tên file).
2. Chạy `python build.py`.
3. Mở `dist/Tankzors.html`.

Muốn đổi ảnh xe: thay `assets/hd/hd_t_player.png`, `hd_t_light.png`, `hd_t_heavy.png`, `hd_t_kamikaze.png`, `hd_t_siege.png`, `hd_t_boss.png`, `hd_t_turret.png` (ảnh vuông nền trong suốt, mũi xe hướng lên).

## Ghi chú
- Lưu tiến trình trong localStorage, khóa `tankzors_remake_v2`.
- Sprite và bản đồ gốc thuộc về nhà phát triển Tankzors; chỉ dùng cho mục đích cá nhân.
