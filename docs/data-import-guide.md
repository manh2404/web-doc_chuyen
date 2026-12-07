# Nhập truyện tranh trên Windows

Mở PowerShell tại `C:\Users\a\Desktop\duaweb\web_doc_chuyen`. Website, worker và CLI cùng dùng URI trong `.env.local` và `MONGODB_DB=story_db`. Giữ nguyên `authSource`, `replicaSet` và TLS của kết nối hiện có. Biến cần thiết nằm trong [.env.example](../.env.example).

## Thư mục và khởi chạy

- `COMIC_IMPORT_ROOT` mặc định là `import-data/incoming`. Gói tải qua admin nằm dưới `uploads/` trong thư mục này.
- `COMIC_STORAGE_ROOT` mặc định là `import-data/storage`. Page và thumbnail được lưu dưới tên băm SHA-256. Web và worker cần dùng cùng thư mục bền vững.
- `COMIC_IMPORT_ALLOW_WRITE=1` bật thao tác ghi trên database development đã kiểm tra. `COMIC_SYNC_ENABLED=1` bật đồng bộ web có ghi. Đặt biến trong môi trường của tiến trình và khởi chạy lại bản xem khi thay đổi cấu hình.

```powershell
npm.cmd run db:check
$env:COMIC_IMPORT_ALLOW_WRITE = '1'
npm.cmd run import:worker -- --db story_db
```

Chạy worker ở PowerShell riêng nếu dùng giao diện admin. `Ctrl+C` yêu cầu worker dừng nhận tác vụ tiếp theo. Có thể chạy `npm.cmd run import:worker -- --db story_db --once` để xử lý một tác vụ rồi thoát.

## Nạp dữ liệu mẫu từ web (Pepper&Carrot, CC BY 4.0)

Nguồn mẫu dùng hồ sơ đã khai báo sẵn tại `docs/peppercarrot-vi-rights.json` (3 tập tiếng Việt, có bằng chứng/ghi công/phạm vi). Lệnh này chỉ gọi API/asset trong allowlist `www.peppercarrot.com/0_sources/*`, có kiểm tra quyền, dedupe theo định danh/checksum và rate-limit.

Dry-run (kiểm tra manifest/asset, không ghi chapter/story; có đăng ký hồ sơ nguồn/quyền đã xác minh để đối chiếu):

```powershell
$env:COMIC_IMPORT_ALLOW_WRITE = '1'
npm.cmd run import:sample-web -- --db story_db --dry-run
```

Nạp thật (tạo job sync + xử lý ngay, lưu chương ở trạng thái chờ xuất bản):

```powershell
$env:COMIC_IMPORT_ALLOW_WRITE = '1'
$env:COMIC_SYNC_ENABLED = '1'
npm.cmd run import:sample-web -- --db story_db --apply
```

Sau khi nạp, mở `/admin/nhap-truyen` để kiểm tra và bấm **Xuất bản** cho truyện mẫu.

## Đóng gói và nhập local

Tạo `bo-truyen/manifest.json`, `bo-truyen/cover.webp` và các ảnh trong `bo-truyen/chapters/`. Có thể nén cả thư mục thành ZIP. CBZ ảnh cần manifest ở cạnh có `chapters[].archive` chỉ tới CBZ. Khi khai báo `pages`, thứ tự mảng được giữ nguyên. CBZ không khai báo `pages` dùng thứ tự tên tự nhiên.

```json
{
  "schemaVersion": 1,
  "sourceKey": "tac-gia-local",
  "externalId": "bo-truyen-001",
  "rightsRef": "ho-so-001",
  "title": "Tên truyện theo hồ sơ",
  "author": "Tên tác giả",
  "description": "Giới thiệu đã được phép đăng.",
  "type": "comic",
  "status": "ongoing",
  "cover": "cover.webp",
  "chapters": [
    { "externalId": "mo-dau", "numberLabel": "0", "sortOrder": 0, "title": "Mở đầu", "pages": ["chapters/00/1.jpg", "chapters/00/2.jpg"] },
    { "externalId": "ngoai-truyen", "numberLabel": "Ngoại truyện", "sortOrder": 1.5, "title": "Ngoại truyện", "archive": "chapters/extra.cbz" }
  ]
}
```

Trong **Quản trị nội dung -> Nhập truyện tranh -> Nguồn truyện**, đăng ký JSON gồm `source` và `rights`. Dùng [hồ sơ CC BY 4.0 thực tế](peppercarrot-vi-rights.json) để xem cấu trúc. Mỗi hồ sơ phải ghi đúng tác phẩm, người giữ quyền, bằng chứng, phạm vi và ghi công. Với nguồn local, đặt `adapter` là `local` và `syncEnabled` là `false`. Chỉ đánh dấu đã xác minh sau khi đối chiếu bằng chứng. Hồ sơ đã duyệt được giữ cố định. Nếu quyền thay đổi, đăng ký hồ sơ mới bao phủ các chương còn được phép hoặc thu hồi hồ sơ cũ để gỡ truyện.

Trong **Nhập truyện**, chọn ZIP hoặc nhập đường dẫn tương đối ở thư mục đầu vào, rồi chọn **Chạy kiểm tra**. Đọc số lượng và lỗi trong **Tiến trình**, sau đó chọn **Nhập gói này**. Trong **Quản lý truyện**, bấm **Xem trước** để mở bìa và ảnh từng chương, rồi **Xuất bản**. Mục **Sửa thông tin** dùng quản trị truyện sẵn có. Gỡ truyện sẽ chặn các URL ảnh công khai.

Các lệnh CLI tương ứng, thay `bo-truyen` và `ten-truyen` bằng giá trị thực tế.

```powershell
npm.cmd run import:registry -- --file .\ho-so-quyen.json --db story_db --verify
npm.cmd run import:comics -- --input .\import-data\incoming\bo-truyen --dry-run
npm.cmd run import:comics -- --input .\import-data\incoming\bo-truyen --db story_db --apply
npm.cmd run import:publish -- --story ten-truyen --db story_db
npm.cmd run import:publish -- --story ten-truyen --db story_db --archive
```

Dry-run CLI không ghi dữ liệu. Dry-run admin lưu tiến trình vào `comic_import_jobs` để tra cứu. Giới hạn 100 bộ và 1.000 chương mỗi tác vụ, 300 trang mỗi chương, ảnh tĩnh JPEG/PNG/WebP tối đa 10 MiB và 40 triệu pixel, ZIP 512 MiB nén. `MISSING_FILE` báo trang/bìa thiếu. `RIGHTS_REQUIRED` báo quyền thiếu, hết hạn hoặc thu hồi. `CHAPTER_IDENTITY` báo trùng số hoặc định danh nguồn không khớp. Sửa gói rồi bấm **Thử lại**. Phần đã ghi được nhận diện bằng định danh và checksum. Chương công khai giữ bản cũ cho đến khi cập nhật hợp lệ được xuất bản.

## Đồng bộ từ nguồn đã duyệt

```powershell
$env:COMIC_IMPORT_ALLOW_WRITE = '1'
$env:COMIC_SYNC_ENABLED = '1'
npm.cmd run import:sync -- --source peppercarrot --dry-run
npm.cmd run import:sync -- --source peppercarrot --db story_db --apply
```

Đồng bộ chỉ chọn tập trong hồ sơ `verified` và bản ngôn ngữ đã duyệt. Khi có tập mới, hồ sơ mới có thể bổ sung định danh tập trong `chapterIds` và tên/ghi công trong `chapterCredits`, sau khi kiểm chứng trang nguồn. Dùng `npm.cmd run import:status -- --job MA_TAC_VU` để tra cứu. Nếu dùng Windows Task Scheduler, đặt thư mục **Start in** là `web_doc_chuyen` và chạy lệnh đồng bộ với cùng môi trường. Việc duyệt bản nhập và xuất bản là thao tác riêng.

Để dùng lại gói Mini Fantasy Theater từ ba bản JPEG do tác giả cung cấp, dùng hồ sơ CC BY-SA 4.0 và chạy luồng local sau. [Hồ sơ Mini Fantasy Theater](mini-fantasy-theater-rights.json)

```powershell
npm.cmd run import:registry -- --file docs/mini-fantasy-theater-rights.json --db story_db --verify
npm.cmd run import:prepare-mini
npm.cmd run import:comics -- --input .\import-data\incoming\mini-fantasy-theater-en --dry-run
npm.cmd run import:comics -- --input .\import-data\incoming\mini-fantasy-theater-en --db story_db --apply
```

## Compass, lưu trữ và kiểm thử

- Trong Compass, bấm **Refresh** ở `story_db`, tìm `stories` với `{ type: "comic" }`, rồi lấy `_id` và lọc `chapters` theo `storyId` kiểu ObjectId. `comic.pages` giữ danh sách đã xuất bản, `pendingComic.pages` giữ bản chờ duyệt. `comic_sources`, `comic_rights`, `comic_import_jobs` và `comic_feed_assets` lưu nguồn, quyền, tiến trình và HTTP validators.
- Sao lưu `story_db` bằng công cụ backup MongoDB và sao lưu cả `COMIC_STORAGE_ROOT` vào cùng một mốc khi worker dừng. Kiểm chứng bản khôi phục trong môi trường riêng trước khi chuyển cấu hình. `npm.cmd run import:storage-audit` báo checksum tham chiếu bị thiếu và file mồ côi trên 7 ngày, giữ cả trang live, trang chờ và ảnh nguồn cần dùng.
- Chạy `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run test:unit` và `npm.cmd run build`. Dừng bản xem trước khi build. Mặc định `npm.cmd run test:e2e` chạy các ca chỉ đọc. Ca có ghi yêu cầu MongoDB loopback và marker `isolatedTest` như [hướng dẫn kiểm thử](../README.md#kiểm-thử-bước-4).
