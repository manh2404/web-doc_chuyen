# HIÊN TRUYỆN — ĐẶC TẢ HỆ THỐNG NHẬP VÀ ĐỒNG BỘ DỮ LIỆU TRUYỆN TRANH

> Chỉ thị thực thi dành cho Codex trong VS Code. Hãy đọc toàn bộ file này và `read.md` nếu có, kiểm tra repository hiện tại, rồi trực tiếp triển khai code theo từng giai đoạn. Không chỉ đưa ra kế hoạch hoặc đoạn code mẫu. Không tạo một website mới.

## 1. Mục tiêu

Hiên Truyện hiện còn ít truyện và chủ yếu là dữ liệu demo. Cần xây dựng một thư viện truyện tranh có nhiều bộ, nhiều chương và nội dung ảnh thật được phép đăng tải, có khả năng nhập hàng loạt, tìm kiếm, đọc từ đầu, chuyển chương, theo dõi và cập nhật chương mới. Dữ liệu phải được lưu bền vững và phục vụ qua API thực tế, không hardcode trong frontend.

- Giữ thương hiệu Hiên Truyện và giao diện đã nâng cấp theo `read.md`.
- Tiếp tục sử dụng Next.js, React, TypeScript, Tailwind CSS, Node.js/API và MongoDB theo kiến trúc thực tế. Không tạo backend hoặc database thứ hai nếu dự án đã có.
- Môi trường người phát triển: Windows, VS Code, Codex, MongoDB Compass. Compass là công cụ quản lý dữ liệu; cần kết nối đến MongoDB server đang chạy bằng URI hiện có.
- Hỗ trợ nhập truyện bằng ZIP/CBZ, thư mục ảnh, JSON manifest và API/feed được phép sử dụng.
- Mục tiêu năng lực ban đầu: xử lý ít nhất 100 bộ và 1.000 chương bằng job chạy theo lô; đây là mục tiêu kỹ thuật, không phải số lượng nội dung đã có hoặc phải đi lấy bất chấp quyền sử dụng.
- Phân biệt dữ liệu thật được cấp quyền và fixture kiểm thử. Không đưa dữ liệu demo vào thư viện thật để giả vờ đã có nội dung.

## 2. Website tham chiếu và quyền nội dung

Hai URL người dùng cung cấp để hiểu luồng đọc truyện:

- https://truyenqq.com.vn/cuong-gia-den-tu-trai-tam-than — tham chiếu trang chi tiết bộ truyện: tên, bìa, tác giả, trạng thái, thể loại, giới thiệu, danh sách chương.
- https://truyenqq.com.vn/tro-thanh-dai-hoang-tu-huyen-thoai-kiem-ca/chapter-64 — tham chiếu trang đọc chương: tiêu đề chương, bộ chọn chương, chương trước/sau, vùng nội dung.

Chỉ sử dụng chúng làm tham chiếu về UX và loại dữ liệu. Không coi việc một trang có thể truy cập công khai là giấy phép tái đăng. Không mặc định rằng hai bộ truyện trên hoặc bản dịch tiếng Việt, ảnh bìa, trang truyện của chúng có quyền sao chép. Không crawl hàng loạt, tải lại hoặc hotlink ảnh/chương từ TruyenQQ khi chưa xác nhận quyền của chủ sở hữu; không vượt CAPTCHA, chống bot, paywall, token hoặc hạn chế truy cập. Không dùng watermark removal.

Codex được phép tự tìm nguồn có công bố điều khoản hoặc giấy phép phù hợp (tác giả tự đăng, nhà xuất bản cung cấp API/feed tái phân phối, kho tác phẩm public domain hoặc Creative Commons có quyền phù hợp), lập danh sách ứng viên và ghi dẫn chứng. Kiểm tra từng tác phẩm, bản dịch, bìa và chương; giấy phép của API không tự động là giấy phép nội dung. Nếu quyền chưa rõ, chỉ lưu URL và ghi chú nội bộ, không tải nội dung và không công khai tác phẩm trong thư viện. Với bản dịch, chuyển thể hoặc giấy phép có điều kiện, kiểm tra quyền tương ứng trước khi thực hiện.

Ưu tiên tự động nhập nguồn đã được xác nhận quyền, lưu đầy đủ tên tác giả, nguồn, license, attribution, phạm vi cấp quyền và ngày xác minh. Không cần sao chép tài khoản, bình luận, lượt xem hoặc số đánh giá từ website khác. Chỉ tính số liệu từ Hiên Truyện.

Nếu môi trường Codex không có internet, hoặc chưa có nguồn hợp lệ/credentials, vẫn hoàn thiện toàn bộ pipeline nhập từ file và adapter interface, kiểm thử bằng fixture gốc; ghi rõ blocker trong `docs/data-import-progress.md`. Không tự khai đã xác minh giấy phép khi chưa có bằng chứng. Không mua dịch vụ, publish hoặc deploy ra internet nếu chưa được yêu cầu.

## 3. Kiểm tra hệ thống trước khi sửa

1. Đọc `AGENTS.md`, `read.md`, README, package.json, lockfile, config TypeScript/Tailwind/Next, route, model MongoDB, API client, auth, admin, reader, test và `.env.example` hiện có. Xác định frontend/backend thực tế và thư mục root của từng dự án.
2. Chạy `git status --short`; không reset, checkout đè hoặc xóa thay đổi người dùng. Không drop collections, không xóa dữ liệu demo cũ bằng lệnh hàng loạt, không chạy migration phá hủy. Không tự commit/push.
3. Kiểm tra Node/npm, dependency, script lint/typecheck/test/build và kết nối API/DB hiện tại. Dùng `npm.cmd` trên PowerShell nếu cần. Không chạy npm ci khi không cần thiết, không đổi major version tùy tiện.
4. Xác định tên biến môi trường và schema đang dùng; không in secret hoặc ghi secret vào Git. Nếu thiếu MongoDB server, giải thích blocker; không tự chuyển sang Atlas.
5. Ghi báo cáo ngắn về kiến trúc và mapping model hiện có vào `docs/data-import-progress.md`, sau đó bắt đầu sửa code. Tận dụng model/service hiện hữu; không tạo các collection trùng chức năng.
6. Phải kiểm tra namespace DB trước khi import. Mặc định dry-run. Chạy import thật trước hết trên database development/test được chỉ định, không phải production.

## 4. Kiến trúc đề xuất (điều chỉnh theo repository)

```text
Nguồn đã xác minh quyền / file tác giả cung cấp
            |
     Source registry / Admin upload
            |
     Import adapter + validation
            |
      Dry-run / Preview / Dedup
            |
     Import job + worker có giới hạn
          /   \
     MongoDB   Media storage
          \   /
       API hiện tại
            |
 Trang chủ / Chi tiết / Reader / Admin
```

Tách nghiệp vụ khỏi UI và HTTP handler. Worker có thể là CLI Node.js độc lập lúc development; nếu backend đã có queue, tái sử dụng. Không chạy import kéo dài trong vòng đời request Next.js. Không thêm Redis, Docker hoặc cloud storage bắt buộc chỉ để chạy local.

Cấu trúc minh họa (không ép đường dẫn nếu kiến trúc hiện tại khác):

```text
src/.../importer/
  adapters/             # manifest, local archive, authorized feed
  rights.ts             # kiểm tra phạm vi quyền và attribution
  validation.ts         # xác thực dữ liệu
  normalizers.ts        # chuẩn hóa title, slug, chapter number
  media-storage.ts      # interface lưu ảnh
  import-service.ts     # dry-run, import, dedup, checkpoint
  job-service.ts        # trạng thái, retry, cancel
scripts/                # entrypoint CLI
fixtures/comics/        # nội dung gốc chỉ dùng kiểm thử
import-data/            # dữ liệu nhập local, gitignore
  incoming/
  reports/
docs/
  data-import-progress.md
  data-import-guide.md
```

## 5. Mô hình dữ liệu MongoDB

Tái sử dụng tên collection, ObjectId, timestamp và enum hiện có. Các bảng dưới là hợp đồng nghiệp vụ, không bắt buộc tạo mới nếu đã có trường tương đương.

### 5.1 Comic/Story

| Trường                                               | Nội dung                                                  |
| ---------------------------------------------------- | --------------------------------------------------------- |
| `_id`, `slug`                                        | Định danh nội bộ, slug unique, không đổi URL tùy tiện     |
| `title`, `alternativeTitles`, `searchNormalized`     | Tên, tên khác, dữ liệu tìm kiếm tiếng Việt không dấu      |
| `author`, `artist`, `translator`                     | Thông tin được cung cấp; không bịa khi thiếu              |
| `description`                                        | Mô tả được cấp quyền hoặc mô tả gốc hợp lệ                |
| `coverAssetId` / `coverUrl`                          | Bìa do storage của dự án phục vụ, không hotlink trái phép |
| `genreIds`, `status`, `type`                         | Thể loại, trạng thái sáng tác, comic/novel                |
| `publicationStatus`                                  | draft, published, archived; tách biệt trạng thái sáng tác |
| `sourceId`, `externalId`, `rightsId`                 | Định danh nguồn và hồ sơ quyền                            |
| `latestChapterId`, `latestChapterAt`, `chapterCount` | Tính từ chương đã publish có nội dung hợp lệ              |
| `views`, `followerCount`, `rating`                   | Chỉ số của Hiên Truyện, không sao chép số liệu bên ngoài  |
| `createdAt`, `updatedAt`                             | UTC, frontend hiển thị giờ phù hợp                        |

### 5.2 Chapter

- `comicId`, `externalId` (nếu có), `slug`, `numberLabel`, `sortOrder`, `title`.
- `numberLabel` giữ chương như `0`, `12.5`, `Ngoại truyện`; `sortOrder` ổn định và có tie-breaker. Không dùng sort chuỗi đơn thuần.
- `publicationStatus`, `contentType`, `publishedAt`, `sourceId`, `rightsId`, `pageCount`, `contentChecksum`, `createdAt`, `updatedAt`.
- Truyện tranh dùng danh sách trang (tham chiếu Media/Page); truyện chữ giữ schema và reader đang hoạt động, không ép chuyển thành ảnh.
- Chương mới hoặc bản cập nhật ở trạng thái draft/staging cho đến khi tất cả trang hợp lệ. Không làm hỏng chương đang publish nếu lần cập nhật thất bại.

### 5.3 Page/MediaAsset

- `chapterId`, `order`, `assetId`, `storageKey`, `mimeType`, `width`, `height`, `sizeBytes`, `sha256`, `rightsId`.
- Không lưu ảnh base64 hoặc cả bộ ảnh trong document Comic/Chapter. Lưu file ở storage, metadata ở MongoDB. Nếu dự án dùng GridFS sẵn, cân nhắc tái sử dụng phù hợp; không nhúng binary lớn vào document thông thường.
- Mỗi chương có thứ tự trang duy nhất, bắt đầu từ quy ước hiện tại (0 hoặc 1), không thiếu trang.
- Có checksum để phát hiện trùng hoặc dữ liệu lỗi, không dùng checksum thay cho xác minh quyền.

### 5.4 ImportSource, Rights, ImportJob

- Source: `name`, `adapterType`, `baseUrl` (nếu có), `enabled`, `allowedHosts`, `scheduleEnabled`, `lastSuccessfulSyncAt`, `rateLimit`, `secretRef` (không chứa token thật).
- Rights: `sourceId`, `workId`, `licenseName`, `licenseUrl`, `evidenceUrl` hoặc tham chiếu tài liệu cấp quyền, `rightsHolder`, `attribution`, `allowedActions` (metadata, cover, pages, translation, redisplay...), `verifiedAt`, `verifiedBy`, `expiresAt` (nếu có), `status` (pending/verified/revoked/expired). Áp dụng điều kiện giấy phép cụ thể, không tự đặt verified.
- Job: `sourceId`, `mode` (dry-run/import/sync), `status` (queued/running/partial/succeeded/failed/cancelled), `idempotencyKey`, `attempt`, `cursor`, `stats`, `errorSummary`, `startedAt`, `finishedAt`, `heartbeatAt`, `createdBy`.
- Lưu log lỗi theo item có mã lỗi, comic/chapter/page và khả năng retry. Không log credential, signed URL nhạy cảm hoặc toàn bộ binary.

### 5.5 Index và nhất quán

- Unique slug cho comic; unique có điều kiện `(sourceId, externalId)` khi các trường hợp lệ.
- Unique `(comicId, slug)` cho chapter; unique external identity theo nguồn nếu có; `(chapterId, order)` cho trang.
- Index phục vụ published status, latestChapterAt, genre/status, tìm kiếm, job status/createdAt.
- Audit trùng dữ liệu cũ trước khi thêm unique index. Không xóa record cũ tự động để index thành công.
- Dùng atomic upsert và xử lý duplicate-key race. MongoDB local standalone có thể không hỗ trợ transaction nhiều document: dùng staging + commit pointer hoặc quy trình compensating có thể chạy lại; không yêu cầu replica set chỉ để thử local nếu không cần.

## 6. Nhập file thực tế — chức năng bắt buộc đầu tiên

### 6.1 Định dạng thư mục

```text
import-data/incoming/
  bo-truyen-cua-toi/
    manifest.json
    cover.webp
    chapters/
      001/
        001.jpg
        002.jpg
      002/
        001.jpg
        002.jpg
```

Có thể chọn thư mục có nhiều bộ hoặc upload ZIP/CBZ. CBZ chỉ là archive ảnh; metadata và quyền cần manifest hoặc form admin bổ sung. Không suy diễn tên tác giả/giấy phép từ tên file.

### 6.2 Manifest JSON minh họa

Đây là ví dụ schema, không phải dữ liệu thật hoặc xác nhận quyền của bất kỳ tác phẩm nào. Tất cả ảnh trong ví dụ phải do người có quyền cung cấp.

```json
{
  "schemaVersion": 1,
  "sourceKey": "creator-local",
  "externalId": "my-comic-001",
  "title": "Tên bộ truyện được cấp quyền",
  "alternativeTitles": [],
  "author": "Tên tác giả thực tế",
  "description": "Giới thiệu do tác giả cung cấp",
  "genres": ["Fantasy", "Adventure"],
  "status": "ongoing",
  "type": "comic",
  "cover": "cover.webp",
  "rightsRef": "verified-rights-record-id",
  "chapters": [
    {
      "externalId": "chapter-001",
      "numberLabel": "1",
      "sortOrder": 1,
      "title": "Chương 1",
      "pages": ["chapters/001/001.jpg", "chapters/001/002.jpg"]
    },
    {
      "externalId": "chapter-002",
      "numberLabel": "2",
      "sortOrder": 2,
      "title": "Chương 2",
      "pages": ["chapters/002/001.jpg", "chapters/002/002.jpg"]
    }
  ]
}
```

Validate schema bằng thư viện hiện có hoặc Zod tương thích. Dùng paths tương đối bên trong thư mục import; reject path traversal, absolute paths, symlink escape. Nếu manifest liệt kê pages thì giữ đúng thứ tự; nếu tự phát hiện file thì natural sort (`2.jpg` trước `10.jpg`). Cảnh báo file bị thiếu, tên trùng, chương trùng, trang không đọc được.

### 6.3 Pipeline

1. Quét input, parse manifest và chuẩn hóa tên/slug/thể loại.
2. Kiểm tra hồ sơ quyền, quyền đối với cover và trang truyện; ghi lý do nếu bị chặn.
3. Validate tất cả đường dẫn, số chương, số trang, ảnh, kích thước và checksum; không tải file ngoài thư mục được phép.
4. Dry-run: hiển thị số bộ/chương/trang mới, cập nhật, trùng, lỗi, dự kiến dung lượng; không ghi DB nghiệp vụ hoặc copy ảnh.
5. Import thật: tạo job, xử lý từng bộ/chương, lưu ảnh vào staging/storage, kiểm tra file tồn tại, upsert metadata, hoàn tất chapter atomically theo kiến trúc, cập nhật latestChapter.
6. Mặc định tạo draft; chỉ publish khi quyền hợp lệ và tất cả trang có thể đọc, theo cấu hình admin cho phép. Dữ liệu kiểm thử không được publish sang thư viện thật.
7. Tạo báo cáo JSON và UI kết quả: discovered, created, updated, skipped, rejected, failed; chapter/page counts, error codes.
8. Chạy lại cùng input không tạo trùng hoặc làm tăng lượt xem. Nếu lỗi một bộ, các bộ khác vẫn tiếp tục; resume từ checkpoint.

## 7. Adapter nguồn online hợp lệ

Thiết kế interface typed, ví dụ `listComics(cursor)`, `getComic(externalId)`, `listChapters(externalId, cursor)`, `getChapter(externalId)`, `getAsset(assetRef)`, `getRightsEvidence()`. Dùng API/feed được nguồn cho phép. Không tạo adapter TruyenQQ khi chưa được xác nhận quyền và điều khoản. Không viết scraper hoặc cách né chặn cho website mẫu.

- Tìm nguồn ứng viên bằng tài liệu chính thức; lưu `docs/data-sources.md` gồm URL, API docs, giấy phép theo từng tác phẩm, quyền ảnh/bản dịch/tái phân phối, điều kiện ghi công, hạn chế, trạng thái và ngày kiểm tra.
- Nếu có nguồn đủ điều kiện và truy cập hợp lệ, triển khai ít nhất một adapter thật theo docs chính thức. Nếu không có, dùng adapter local/manifest và test mock; ghi rõ online adapter chưa được kích hoạt. Không tạo endpoint bịa.
- Lấy metadata, chapter list và pages chỉ trong phạm vi quyền đã xác minh. Lưu source reference và attribution. Nếu quyền chỉ cho phép link, không tải trang truyện; giữ link nguồn ở danh mục được phép hoặc danh sách ứng viên nội bộ.
- Pagination/cursor, timeout, retry exponential backoff có jitter cho lỗi transient, tôn trọng Retry-After và quota. Không retry vô hạn. Dừng khi lỗi auth/permission, giấy phép hết hạn hoặc nguồn yêu cầu ngừng.
- Giới hạn số item/lần chạy và concurrency theo điều khoản. Dùng checkpoint, không tải lại chương không đổi, tận dụng ETag/Last-Modified nếu nguồn hỗ trợ.
- Không lấy hoặc lưu nội dung từ nguồn không được duyệt. Không nhận URL bất kỳ do người dùng public nhập và fetch server-side.
- Chống SSRF: chỉ HTTPS và host allowlist; xác minh DNS/IP cả khi redirect, chặn private/loopback/link-local/metadata endpoint; giới hạn redirect, kích thước và thời gian tải. Local import dùng filesystem, không dùng URL bypass.

## 8. Lưu trữ và phục vụ ảnh

- Development: storage thư mục riêng do server quản lý, ví dụ `MEDIA_ROOT=./data/media`; cấu hình phù hợp cwd backend. Đưa dữ liệu vào `.gitignore`. Không ghi động vào `public/` của Next.js production hoặc phụ thuộc filesystem tạm của serverless.
- Production: dùng storage bền vững nếu có (S3-compatible hoặc hệ thống hiện tại), interface chung, không tự tạo dịch vụ trả phí. Không expose credentials.
- Storage key bất biến do server sinh, không dùng tên file người dùng làm path trực tiếp; có staging và cleanup có kiểm soát. Không xóa file đang được chapter khác tham chiếu.
- Chấp nhận JPEG/PNG/WebP và các định dạng thực sự được reader hỗ trợ. Xác minh magic bytes và decode ảnh; reject HTML/SVG/script và dữ liệu hỏng. Giới hạn byte, pixel, tổng dung lượng archive, số file, tỷ lệ nén; chặn zip bomb/zip slip. Không giải nén archive không giới hạn.
- Bìa có thumbnail tối ưu; trang truyện giữ chất lượng và tỷ lệ gốc. Không xóa watermark; không chỉnh nội dung trái phạm vi quyền. Không resize ảnh đến mức chữ không đọc được.
- Reader load ảnh theo thứ tự, lazy-load trang dưới màn hình, có kích thước/aspect ratio tránh nhảy layout, retry lỗi và không tải đồng loạt cả thư viện.
- Endpoint ảnh kiểm tra chapter publication và quyền truy cập, không cho enumerate file staging/draft. Khi gỡ nội dung, vô hiệu hóa URL và purge cache phù hợp.

## 9. API nghiệp vụ (mapping vào route hiện có)

Các đường dẫn dưới chỉ là ví dụ hợp đồng. Không tạo API trùng với route cũ; ưu tiên mở rộng endpoint sẵn có và giữ tương thích frontend.

| Method | Route gợi ý                               | Mục đích                             |
| ------ | ----------------------------------------- | ------------------------------------ |
| GET    | `/api/comics`                             | danh mục, search, filter, pagination |
| GET    | `/api/comics/latest`                      | truyện có chương mới                 |
| GET    | `/api/comics/:slug`                       | chi tiết, attribution, metadata      |
| GET    | `/api/comics/:slug/chapters`              | danh sách chương có phân trang       |
| GET    | `/api/comics/:slug/chapters/:chapterSlug` | nội dung trang ảnh, prev/next        |
| GET    | `/api/admin/import/sources`               | nguồn và trạng thái quyền            |
| POST   | `/api/admin/import/jobs`                  | tạo dry-run/import/sync job          |
| GET    | `/api/admin/import/jobs/:id`              | trạng thái, thống kê và lỗi          |
| POST   | `/api/admin/import/jobs/:id/retry`        | retry phần lỗi                       |
| POST   | `/api/admin/import/jobs/:id/cancel`       | yêu cầu dừng job an toàn             |

- Public API chỉ trả comic/chapter published có nội dung hợp lệ và quyền còn hiệu lực. Không leak hồ sơ cấp quyền riêng tư, đường dẫn file tuyệt đối hoặc secret.
- Admin endpoints kiểm tra role server-side, auth, CSRF theo cơ chế hiện có, validate input, rate limiting và audit log. Không tin role truyền từ frontend.
- Pagination có giới hạn max; validate sort/filter bằng allowlist, không đưa raw Mongo query từ client; chống NoSQL injection và XSS.
- Giữ API response/error format hiện tại; lỗi rõ ràng, không expose stacktrace production. POST tạo job trả job ID, không chờ hết batch trong request.

## 10. Trang quản trị nhập truyện

Tích hợp vào admin dashboard hiện có, không dựng login/admin song song. Tất cả label bằng tiếng Việt.

- Tab "Nguồn truyện": danh sách nguồn, trạng thái quyền, thêm nguồn hợp lệ, bật/tắt đồng bộ.
- Tab "Nhập truyện": chọn ZIP/CBZ/manifest hoặc nguồn đã duyệt, khai báo quyền, xem trước dữ liệu, kiểm tra trùng, nút dry-run và nhập thật tách biệt. Upload lớn có giới hạn, không dùng request body vô hạn.
- Tab "Tiến trình": job status, tổng số bộ/chương/trang, số hoàn thành/lỗi/bỏ qua, thời gian, lỗi từng item, retry/cancel. Hiển thị trạng thái từ backend, không tạo thanh tiến độ giả.
- Tab "Quản lý truyện": sửa metadata, bìa, thể loại, chapter list, preview reader, publish/unpublish; cập nhật quyền và xử lý yêu cầu gỡ nội dung.
- Chỉ admin có quyền mới thao tác. Không publish nếu thiếu quyền hoặc ảnh. Cảnh báo trước thao tác phá hủy; ưu tiên archive/unpublish thay vì hard delete.
- Nếu chạy CLI local, vẫn tạo giao diện quản lý job hoặc báo cáo dễ đọc; không phụ thuộc UI để chạy worker.

## 11. Tích hợp website Hiên Truyện

- Trang chủ lấy comic published từ MongoDB qua API hiện có; nổi bật, mới cập nhật, thể loại và bảng xếp hạng theo dữ liệu thật. Không dùng mảng truyện hardcode hoặc lượt xem ngẫu nhiên.
- Truyện mới cập nhật hiển thị bìa, tên, 1–3 chương gần nhất và thời gian. Chỉ xếp nổi bật khi có quy tắc/thiết lập hợp lệ; không tạo số liệu giả.
- Trang chi tiết có cover, tác giả, trạng thái, thể loại, mô tả, số liệu Hiên Truyện, danh sách chương, nút đọc từ đầu/đọc tiếp/theo dõi, thông tin nguồn và ghi công khi yêu cầu.
- Trang reader hiển thị đủ trang ảnh theo thứ tự, giữ tỷ lệ, chapter picker, trước/sau, lưu lịch sử và vị trí đọc nếu hỗ trợ. Chương thiếu ảnh không được public như đã hoàn thành.
- Tìm kiếm tên, tên thay thế, không dấu; filter thể loại và trạng thái, pagination. Tái sử dụng reader truyện chữ nếu có.
- Khi chưa có nội dung được duyệt, hiển thị empty state rõ ràng và hướng admin nhập truyện. Không thay bằng truyện giả không gắn nhãn.
- Kiểm tra responsive desktop/mobile, skeleton, empty/error states, ảnh lỗi, 404, accessibility, SEO metadata đúng nội dung và cache invalidation sau publish.

## 12. Đồng bộ chương mới

- Chỉ bật cho nguồn đã duyệt, có quyền lấy chương mới và điều khoản cho phép automation. Mặc định tắt khi cài mới.
- Dùng worker/scheduler hiện có hoặc CLI có thể được chạy định kỳ bằng Windows Task Scheduler. Không tạo cron bên trong mỗi Next.js request. Không cần bật lịch chạy ngay nếu chưa có nguồn thật.
- Mỗi lần sync: kiểm tra quyền, lấy danh sách thay đổi, so sánh external IDs/checksum, import phần mới theo pipeline, cập nhật metadata của chapter đã thay đổi sau khi kiểm tra đầy đủ.
- Không tự xóa chapter nội bộ chỉ vì nguồn tạm lỗi/không trả dữ liệu; nếu quyền bị thu hồi, ngừng đồng bộ và unpublish nội dung bị ảnh hưởng.
- Lock mỗi source để tránh job trùng, heartbeat, retry hữu hạn, checkpoint, log. Cho phép cancel tại ranh giới item, không bỏ dữ liệu nửa chừng.
- Thời gian lịch theo cấu hình và quota nguồn; mặc định đề xuất 60 phút khi điều khoản cho phép, không tự chọn lịch gây quá tải.

## 13. Biến môi trường và CLI

Bổ sung `.env.example` theo cấu trúc thực tế, không sửa hoặc in `.env.local` của người dùng. Các tên dưới là đề xuất; reuse biến hiện có nếu tương đương.

```dotenv
# Reuse the existing MongoDB URI variable and database name.
MEDIA_ROOT=./data/media
IMPORT_ROOT=./import-data/incoming
IMPORT_MODE=dry-run
IMPORT_CONCURRENCY=2
IMPORT_MAX_COMICS_PER_JOB=100
IMPORT_MAX_PAGES_PER_CHAPTER=300
IMPORT_MAX_IMAGE_BYTES=20000000
IMPORT_MAX_ARCHIVE_BYTES=500000000
IMPORT_SYNC_ENABLED=false
```

Giới hạn trên là mặc định đề xuất cho local, có thể cấu hình và thêm giới hạn tổng dung lượng sau giải nén/pixel/timeout. Không coi config trong ví dụ là config thực tế. Không mở rộng giới hạn thiếu kiểm soát.

Tạo npm scripts thật ở package sở hữu importer; dùng runtime TS/JS phù hợp với project. Các tên đề xuất phải được hỗ trợ thật nếu đưa vào hướng dẫn cuối:

```powershell
# Chạy tại thư mục chứa package.json của importer
npm.cmd run import:comics -- --input ./import-data/incoming --dry-run
npm.cmd run import:comics -- --input ./import-data/incoming --apply
npm.cmd run import:sync -- --source <approved-source-id> --dry-run
npm.cmd run import:status -- --job <job-id>
```

`--apply` là hành động ghi thật, cần chỉ định hoặc xác nhận DB development, hồ sơ quyền và phạm vi input. Không mặc định auto-publish. Không thực thi các placeholder `<...>` nguyên văn. Nếu chọn tên scripts khác, cập nhật guide đúng lệnh thực tế, không báo hoàn thành với scripts chưa tồn tại.

MongoDB Compass: mở connection URI hiện tại (không chia sẻ credentials), chọn đúng database, kiểm tra các collection tương ứng với comic/chapter/media/import jobs. Dùng document counts và query theo comicId để kiểm chứng. Không chỉnh trực tiếp dữ liệu chapter trong Compass như cách nhập chính.

## 14. Kiểm thử bắt buộc

Tạo fixture tự sáng tác hoặc file hình đơn giản do test sinh ra, không dùng ảnh truyện bên ngoài chưa có quyền. Fixture gắn nhãn test, tạo trong DB test riêng. Ví dụ 3 bộ × 3 chương × 3 trang để kiểm thử đầy đủ; test tải có thể dùng metadata và file ảnh nhỏ sinh tự động, không phải kho nội dung thật.

- Unit: normalize tiếng Việt, slug collision, chapter decimal, natural sort, manifest validation, rights gate, checksum, path/ZIP safety.
- Integration: import mới; import lặp không trùng; thêm chương mới; update chương không phá bản cũ; missing page; retry/resume; partial failure; concurrency; unknown/revoked rights không publish; không tăng lượt xem khi import.
- Security: người không phải admin không tạo job/upload; SSRF, NoSQL injection, path traversal, zip bomb, oversized image, HTML giả ảnh bị chặn; private assets không public.
- E2E (Playwright nếu đã có): admin dry-run và nhập fixture, publish fixture trong test, truyện xuất hiện trang chủ, click chi tiết, mở reader, đổi chương, search, mobile 360px không tràn ngang.
- Kiểm tra ảnh response status/size/type, thứ tự trang, không có broken URL, browser console không lỗi nghiêm trọng.
- Chạy lint, typecheck, test, build production theo scripts repo. Ghi kết quả lệnh và số test pass/fail thực tế, phân biệt lỗi có sẵn và lỗi mới. Không khai đã chạy khi môi trường không cho phép.

## 15. Trình tự thực hiện cho Codex

### Phase 0 — Audit và bảo toàn hệ thống

- Khảo sát code, DB, API, auth, reader; mapping model và routes; ghi baseline lỗi.
- Tạo `docs/data-import-progress.md` có checklist từng giai đoạn và blocker.

### Phase 1 — Import local hoạt động end-to-end (ưu tiên cao nhất)

- Rights registry, manifest validator, schema/index tương thích, storage, importer CLI, dry-run, idempotency, fixture test.
- Import fixture vào DB test, mở được ít nhất một chương có nhiều trang từ API. Tạo báo cáo thật.

### Phase 2 — Giao diện và quản trị

- Admin preview/import/job, trang chủ/chi tiết/reader lấy dữ liệu thật, publish/unpublish, search, attribution.
- Kiểm thử desktop/mobile và phân quyền.

### Phase 3 — Nguồn hợp lệ và nhập hàng loạt

- Tự nghiên cứu nguồn cấp quyền, ghi bằng chứng trong `docs/data-sources.md`; không tự phê duyệt khi bằng chứng chưa đủ.
- Triển khai adapter theo API/feed hợp lệ nếu có. Dry-run trước, kiểm thử batch nhỏ 1–3 bộ, kiểm tra ảnh/thứ tự/trùng/quyền, sau đó mở rộng theo giới hạn và phạm vi đã được duyệt.
- Nếu chưa có nguồn đủ điều kiện, giữ adapter offline hoạt động, ghi rõ dữ liệu thật cần người dùng cung cấp hoặc phê duyệt nguồn; không dừng toàn bộ phần kỹ thuật.

### Phase 4 — Cập nhật, tối ưu, bàn giao

- Sync incremental, retry/resume, audit, storage cleanup an toàn, metrics, tối ưu query/ảnh, kiểm thử tải.
- Hoàn thiện `docs/data-import-guide.md` với lệnh PowerShell thực tế, folder mẫu, hướng dẫn tạo hồ sơ quyền, thao tác admin, xem dữ liệu trong Compass, xử lý lỗi và backup/restore.
- Chạy build/test, cập nhật checklist. Không tự deploy production.

## 16. Định nghĩa hoàn thành

- [ ] Không tạo dự án mới, không mất dữ liệu cũ, không phá luồng đọc truyện chữ.
- [ ] Có import CLI chạy được, dry-run không ghi DB nghiệp vụ, import thật chỉ ghi vào DB được chỉ định.
- [ ] Nhập nhiều bộ, nhiều chương, nhiều trang ảnh; dữ liệu ảnh/metadata tồn tại sau restart.
- [ ] Import lại không trùng; cập nhật chương mới; lỗi có thể retry/resume.
- [ ] Hiển thị truyện đã publish trên trang chủ, chi tiết, search và reader; mọi nút chính hoạt động.
- [ ] Nguồn/quyền được lưu, kiểm tra trước tải/publish; có attribution và gỡ nội dung; fixture không lọt production.
- [ ] Có admin job status và error report thật; không có nút/tiến độ giả.
- [ ] Có hướng dẫn dùng MongoDB Compass, backup, lệnh chạy local và kết quả kiểm thử.
- [ ] Báo cáo riêng: số truyện/chương/trang thật đã nhập hợp lệ, số fixture, số bị chặn, nguồn chưa đủ quyền, lỗi chưa xử lý. Không dùng số lượng target làm số lượng đã nhập.

## 17. Chỉ thị cuối cùng

Bắt đầu ngay Phase 0 rồi Phase 1 trên source code hiện tại. Sau khi từng phase ổn định, tiếp tục phase sau trong phạm vi quyền và môi trường cho phép. Không chỉ viết tài liệu. Không bỏ qua kiểm thử. Nếu gặp lỗi, đọc log và sửa nguyên nhân thay vì tắt TypeScript, bỏ validation hoặc bỏ auth. Nếu thiếu nguồn truyện thật, hoàn thiện công cụ và test bằng fixture riêng, ghi rõ yêu cầu đầu vào còn thiếu; không lấy nội dung trái quyền để đạt KPI.

Khi kết thúc phiên, cập nhật `docs/data-import-progress.md`: phase đã hoàn thành, file đã sửa, lệnh đã chạy, kết quả test, nguồn/quyền đã xác minh, số dữ liệu thực nhập, blocker, và bước tiếp theo. Khi phiên mới bắt đầu, đọc lại file này cùng tiến độ và tiếp tục công việc còn thiếu, không làm lại từ đầu.
