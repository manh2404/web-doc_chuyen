# Tiến độ Comic Data Importer

## Phase 0 · Khảo sát 01/12/2026

- Đã đối chiếu `read.md` và `read_data.md` trong `C:\Users\a\Desktop\duaweb\web_doc_chuyen`. Checkout chứa các thay đổi có sẵn của Hiên Truyện. Node 24.18.0, npm 12.0.2, Git 2.52.0, Next.js App Router và TypeScript strict.
- Bản đang chạy ở cổng 3001 trả 200 cho health, readiness, home, stories và genres. API Express kho media chạy riêng ở cổng 4000 và tiếp tục phục vụ bìa, minh họa, audio cũ.
- `stories` và `chapters` dùng ObjectId, unique slug và cặp unique `(storyId, chapterNumber)`. `/truyen`, `/truyen/[slug]`, trang chủ, chương và API dùng chung truy vấn trong `src/server/stories/catalog.mts` và `home.mts`. Tủ sách, tiến độ và xếp hạng tham chiếu ID hiện có.
- Better Auth, `profiles`, kiểm quyền quản trị phía server và `content_audit` đang có. Importer dùng lại các ranh giới đó. Trang truyện giữ URL số cũ. Trang ảnh dùng file ngoài `public` và con trỏ metadata trong document chương để đổi một chương nguyên vẹn.
- Chỉ chạy fixture trong MongoDB loopback riêng. Thư viện thật chỉ chứa tác phẩm có hồ sơ quyền. [Tiến độ luồng hiện có](upgrade-progress.md)

| Giai đoạn | Trạng thái |
| --- | --- |
| 0 | Đạt. Đã khảo sát route, model, auth, cổng và nguồn tham chiếu. `db:check` xác nhận `story_db` replica set. |
| 1 | Đạt. Import thư mục/JSON/ZIP/CBZ kèm manifest, hồ sơ quyền, dry-run, tệp SHA-256, định danh nguồn và staging bản ảnh. |
| 2 | Đạt trong môi trường riêng. Playwright nhập ZIP từ admin, xác nhận quyền, đăng và đọc ảnh tại 360 px rồi gỡ truyện. |
| 3 | Đạt. Hai bộ có giấy phép đã qua dry-run, nhập test và được xuất bản trên bản cục bộ hiện tại. |
| 4 | Đạt trên local. Đồng bộ lặp, lô tải, đối soát storage, smoke test và hướng dẫn vận hành đã hoàn thành. Lịch chạy định kỳ để người vận hành cấu hình. |

## Mã nguồn và dữ liệu

| Thành phần | Vị trí |
| --- | --- |
| Kiểm tra quyền, gói cục bộ, ZIP và SHA-256 | `src/server/comics/model.mts`, `files.mts`, `repository.mts` |
| Nhập, hàng đợi, heartbeat và CLI | `src/server/comics/import.mts`, `jobs.mts`, `scripts/comic-import.mts` |
| API hợp lệ và lưu HTTP validators | `src/server/comics/peppercarrot.mts`, `feed-http.mts`, `comic_feed_assets` |
| Admin và đọc ảnh | `/admin/nhap-truyen`, `/api/v1/admin/import`, `/api/v1/comic-media`, `src/features/stories/comic-pages.tsx` |
| Audit file chưa tham chiếu | `src/server/comics/storage-audit.mts`, `npm.cmd run import:storage-audit` |

Kho ảnh truyện tranh là thư mục `COMIC_STORAGE_ROOT` ngoài `public`, chia sẻ giữa web và worker. Hash bảo vệ file bất biến và tránh lưu bản sao. Các trường `comic` và `pendingComic` trên `chapters` giữ liên kết theo thứ tự. Cập nhật chương bằng một thao tác MongoDB theo version. Tác vụ chạy lại dùng định danh và checksum để bỏ qua những chương đã ghi. Các chỉ mục được bổ sung trên `stories`, `chapters`, `comic_sources`, `comic_rights`, `comic_import_jobs` và dữ liệu cache nguồn. Kho media hiện tại tiếp tục phục vụ luồng bìa, minh họa và audio cũ.

## Kiểm thử tách riêng

- Build production, lint và typecheck đạt. `npm.cmd run test:unit` đạt 8/8 khi bật MongoDB test và 7/7 ca chạy mặc định. Ca có ghi tự bỏ qua khi thiếu marker DB riêng.
- `npm.cmd run test:e2e` đạt 8/8 trên MongoDB loopback 27139 và kho media test 4019. Có kiểm tra ZIP, quyền tài khoản thường, dry-run, ảnh nháp, xuất bản, thứ tự ảnh, truyện trang 0 và 1.5, tìm tên khác, gỡ ảnh và luồng audio cũ.
- Lô tải test `6b0ef43a41d1df40d0577481` nhập 100 bộ, 1.000 chương và 1.000 liên kết trang trong khoảng 35 giây, dùng ảnh PNG nhỏ sinh từ test. Có thêm fixture ZIP 1 bộ × 2 chương và các ca MongoDB theo phiên riêng. Fixture chỉ dùng trong test.
- Pepper&Carrot ở DB test nhập được 1 bộ, 3 chương, 21 trang và bìa. Mini Fantasy Theater nhập được 1 bộ, 3 chương và 3 trang toàn tập. Đây là nội dung có giấy phép và được ghi riêng khỏi fixture. [Bằng chứng nguồn và phạm vi](data-sources.md)

## Dữ liệu thật và bản chạy hiện tại

| Bộ truyện | Chương | Trang ảnh | Giấy phép | Tác vụ nhập |
| --- | ---: | ---: | --- | --- |
| [Hạt Tiêu & Cà Rốt](http://localhost:3001/truyen/hat-tieu-va-ca-rot) · bản dịch tiếng Việt | 3 | 21 | CC BY 4.0 | `6b0ef5b042e0903cc61abc14` |
| [Mini Fantasy Theater](http://localhost:3001/truyen/mini-fantasy-theater) · bản gốc tiếng Anh | 3 | 3 | CC BY-SA 4.0 | `6b0ef5ebc14b355052bb76e4` |

- Bản hiện tại có 5 truyện công khai, gồm 3 truyện chữ đã có và 2 bộ mới. Lô thật có 0 chương bị chặn và 0 lỗi. Cả 24 ảnh trả HTTP 200, kiểu JPEG, có dữ liệu và magic bytes hợp lệ. Hai bìa có phiên bản WebP 320 px. `import:storage-audit` tìm được 27 blob duy nhất đang được tham chiếu và 0 thiếu. [Kiểm tra API và trình duyệt](data-import-images/live-smoke.json)
- Lần đồng bộ lặp `6b0ef6909c2e4d4acafbd679` bỏ qua đủ 3 chương Pepper&Carrot. Số chương thêm hoặc cập nhật bằng 0. Đồng bộ dùng ETag hoặc Last-Modified khi nguồn cung cấp validators. Kho ứng viên Little Nemo và các URL TruyenQQ vẫn dùng để tìm hiểu nguồn/quyền và giao diện. [Danh sách nguồn](data-sources.md)
- Playwright trên `story_db` hiện tại đạt 5/5 ca chỉ đọc và tự bỏ qua 3 ca có ghi. Edge đã mở danh mục desktop và reader 360 px của cả hai bộ, không tràn ngang hoặc có lỗi JavaScript. [Danh mục](data-import-images/library-desktop.png) · [Reader Hạt Tiêu & Cà Rốt](data-import-images/hat-tieu-va-ca-rot-360.png) · [Reader Mini Fantasy Theater](data-import-images/mini-fantasy-theater-360.png)
- Web preview cổng 3001 và `import:worker` đang dùng cấu hình local hiện tại. Worker có heartbeat và nhận tác vụ từ giao diện. API media hiện tại vẫn ở cổng 4000. Báo cáo storage chỉ liệt kê đối tượng cần xem xét, không tự xóa file. [Lệnh Windows và cách tiếp tục](data-import-guide.md)
