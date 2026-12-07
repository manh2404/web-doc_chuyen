# Website đọc truyện và nghe audio

Đọc [README gốc](../README.md), [kiến trúc](../docs/kien_truc/README.md) và [lộ trình](../docs/lo_trinh/README.md) trước khi triển khai. Mục tiêu là website đọc truyện tiếng Việt có quản trị, tủ sách, tiến độ và audio theo chương.

Bản nâng cấp Hiên Truyện có dải bìa, chương mới, bảng xếp hạng và tìm kiếm ngay ở trang chủ. [Đặc tả](read.md) · [Tiến độ, ảnh chụp và nghiệm thu](docs/upgrade-progress.md)

Nhập và đọc truyện tranh dùng cùng danh mục và hệ quản trị. [Hướng dẫn nhập truyện](docs/data-import-guide.md) · [Nguồn và giấy phép](docs/data-sources.md) · [Tiến độ importer](docs/data-import-progress.md)

## Công nghệ và cấu hình

Next.js App Router, Node.js LTS, TypeScript, Tailwind CSS, REST Route Handlers, Fetch API, Zod, React Hook Form, Mongoose và Better Auth với MongoDB adapter. Database `story_db`, cổng phát triển 3001.

| Thành phần | Phiên bản đã cài |
| --- | --- |
| Node.js / npm | 24.18.0 / 12.0.2 |
| Next.js / React / TypeScript | 16.4.6 / 19.3.0 / 5.9.3 |
| Tailwind CSS / ESLint | 4.3.3 / 9.39.5 |
| Mongoose / Zod | 9.13.1 / 4.6.7 |
| Better Auth / MongoDB adapter | 1.7.29 / 1.7.29 |
| MongoDB Node.js Driver / React Hook Form | 7.9.1 / 7.92.0 |
| Playwright | 1.65.1 |

## Chạy cục bộ trên Windows

Mở PowerShell tại thư mục `web_doc_chuyen` với Node.js 24 LTS.

Nếu API health đã trả HTTP 200 cùng `data.status` bằng `"ok"`, mở trang chủ ngay trên tiến trình hiện tại. [Trang chủ Hiên Truyện](http://localhost:3001) · [API health](http://localhost:3001/api/v1/health)

Khi chạy ở cửa sổ PowerShell của bạn, dùng `Ctrl+C` trong cửa sổ đó để dừng ứng dụng. Với bản xem đang chạy ẩn hoặc khi gặp `EADDRINUSE`, kiểm tra PID cổng 3001 và đối chiếu dòng lệnh với thư mục `web_doc_chuyen` trước khi dừng. [Cách kiểm tra PID và dừng server](../README.md#dừng-dev-server-khi-cổng-đang-bận)

Chạy `npm.cmd ci` khi cài lần đầu, khi lockfile thay đổi hoặc khi cần khôi phục dependencies. Dừng dev server của web này và đợi cổng 3001 trống trước khi cài.

```powershell
npm.cmd ci
```

Khi dependencies đã sẵn sàng và cổng 3001 đang trống, khởi chạy ứng dụng.

```powershell
npm.cmd run dev
```

Nếu PowerShell báo thiếu `next` hoặc npm báo `EPERM` khi xóa tệp `.node`, làm theo [hướng dẫn khôi phục trên Windows](../README.md#khôi-phục-khi-powershell-báo-thiếu-next).

Bước 4 đọc truyện và tài khoản từ MongoDB. Điền cấu hình vào `web_doc_chuyen/.env.local` theo mục biến môi trường ở dưới.

Dừng tiến trình ở cổng 3001 trước khi chạy `npm.cmd run build`. Sau khi build xong, lệnh `preview:local` mở bản xem trên cổng 3001 và cho phép lưu thư thử khi `BETTER_AUTH_URL=http://localhost:3001`.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview:local
```

Dùng `npm` thay cho `npm.cmd` trên macOS và Linux.

## Vai trò và chức năng

| Vai trò | Quyền |
| --- | --- |
| Khách | Tìm truyện, đọc chương và nghe audio công khai, lưu tùy chọn tại trình duyệt |
| Thành viên | Tủ sách và đồng bộ tiến độ đọc/nghe theo tài khoản |
| Biên tập viên | Quản lý truyện được phân công, chương và media liên quan |
| Quản trị viên | Quản lý toàn bộ nội dung, phân công biên tập viên và cấp quyền |

## Trang chính

| Route | Chức năng |
| --- | --- |
| `/` | Truyện mới cập nhật, thể loại và truyện nổi bật |
| `/truyen` | Tìm theo tên/tác giả, lọc thể loại, trạng thái, phân trang |
| `/xep-hang` | Lượt đọc hôm nay, 7 ngày, 30 ngày hoặc toàn bộ |
| `/truyen/[slug]` | Bìa, tác giả, mô tả, thể loại, trạng thái và danh sách chương |
| `/truyen/[slug]/chuong/[chapterNumber]` | Nội dung, chương trước/sau, tùy chọn đọc và audio |
| `/dang-ky`, `/dang-nhap`, `/quen-mat-khau` | Tài khoản và khôi phục truy cập |
| `/tu-sach` | Truyện đã theo dõi và đọc tiếp |
| `/tu-sach?xem=lich-su` | Lịch sử khách hoặc thành viên, đọc tiếp và xóa lịch sử |
| `/tai-khoan` | Hồ sơ và tùy chọn đồng bộ |
| `/admin` | Mở màn hình quản lý truyện theo vai trò |
| `/admin/truyen`, `/admin/truyen/[id]` | Tạo, sửa, phân công và xuất bản truyện |
| `/admin/truyen/[id]/chuong` | Quản lý và xuất bản chương |
| `/admin/the-loai` | Thêm và sửa thể loại |
| `/admin/media` | Upload bìa, ảnh minh họa và audio |
| `/admin/thanh-vien` | Admin cấp quyền và phân công |

Trang đọc hỗ trợ theme sáng, tối và giấy, chỉnh cỡ chữ và khoảng cách dòng, mục lục và nút quay lại chi tiết truyện. Nếu chương có audio công khai, trình phát hỗ trợ phát, dừng, tua, tốc độ từ 0,75× đến 2× và lưu vị trí nghe.

## Dữ liệu MongoDB

| Collection | Trường chính | Index quan trọng |
| --- | --- | --- |
| Auth do thư viện quản lý | User, session, account và token theo adapter | Theo schema thư viện |
| `profiles` | authUserId, displayName, role, readingPreferences | authUserId unique |
| `genres` | name, slug | slug unique |
| `stories` | title, normalizedTitle, slug, author, description, genreIds, coverAssetId, publicationStatus, completionStatus, editorUserIds, lastPublishedAt | slug unique, publicationStatus + lastPublishedAt, genreIds |
| `chapters` | storyId, chapterNumber, title, content, publicationStatus, publishedAt, audioAssetId | storyId + chapterNumber unique, storyId + publicationStatus + chapterNumber |
| `bookshelves` | authUserId, storyId, addedAt | authUserId + storyId unique |
| `reading_progress` | authUserId, storyId, chapterId, textPosition, audioPositionSeconds, version, lastOperationId, updatedAt | authUserId + storyId unique |
| `story_readers` | Mã băm lượt đọc, storyId, ngày Việt Nam, createdAt | day + storyId, storyId |
| `content_audit` | actorUserId, action, entityType, entityId, timestamp | entityType + entityId + timestamp |

`publicationStatus` có draft, published, archived. `completionStatus` của truyện có ongoing hoặc completed. Nội dung chương là văn bản chia đoạn. Số chương dương có tối đa ba chữ số thập phân. Nhãn ngoại truyện được lưu riêng với số dùng để sắp xếp và tạo URL.

```mermaid
erDiagram
    STORY ||--o{ CHAPTER : contains
    STORY }o--o{ GENRE : belongs_to
    PROFILE ||--o{ BOOKSHELF : owns
    STORY ||--o{ BOOKSHELF : appears_in
    PROFILE ||--o{ READING_PROGRESS : owns
    STORY ||--o{ READING_PROGRESS : resumes
```

## Quy tắc nội dung và tiến độ

- Truyện và chương công khai phải có trạng thái published. API đọc chương kiểm tra đồng thời trạng thái truyện cha và chương.
- Biên tập viên được phép thao tác trên truyện có ID tài khoản trong danh sách phân công. Server kiểm tra quyền cho mỗi request.
- Chương trước/sau dựa vào danh sách chương published đã sắp xếp, hỗ trợ thứ tự có khoảng trống và chương đầu/cuối.
- Sửa chương bằng version hoặc điều kiện updatedAt để phát hiện hai người sửa cùng lúc, hiển thị xung đột và cho người dùng tải bản mới.
- Khách lưu tùy chọn và tiến độ ở localStorage. Thành viên lưu MongoDB và đồng bộ theo session. Đăng xuất chuyển về bộ dữ liệu khách.
- Request tiến độ có expectedVersion và operationId. Server chỉ cập nhật nếu version khớp, sau đó tăng version. Retry cùng operation gần nhất trả kết quả đã áp dụng, request cũ trả 409 để client lấy lại bản mới.
- Client gửi tuần tự, debounce khi đọc/nghe và lưu khi tạm dừng hoặc đổi chương. Khi hai tab xung đột, lấy tiến độ mới nhất rồi cho người đọc chọn tiếp tục tại vị trí hiện tại hoặc vị trí đã lưu.
- `textPosition` nằm trong khoảng 0 đến 1. Audio position hợp lệ theo thời lượng asset. ChapterId phải thuộc đúng storyId và đang truy cập được.
- Tủ sách thêm lại cùng truyện trả trạng thái hiện có. Gỡ hoặc lưu trữ truyện giữ dữ liệu tiến độ và hiển thị thông báo phù hợp.
- Audio hiển thị khi asset ready, đúng namespace và được xuất bản. Trạng thái xử lý hoặc lỗi có phản hồi rõ trong admin.
- Mỗi truyện có thông tin nguồn hoặc quyền khai thác do chủ dự án cung cấp trước xuất bản thật. Dữ liệu seed dùng truyện tự viết.

## API nghiệp vụ

Tiền tố `/api/v1`, response theo tài liệu kiến trúc, auth tại `/api/auth/*`.

| Method và route | Quyền | Công việc |
| --- | --- | --- |
| `GET /stories`, `GET /stories/[slug]` | Công khai | Truyện published |
| `GET /home`, `GET /rankings` | Công khai | Các khối trang chủ và xếp hạng theo khoảng thời gian |
| `GET /genres` | Công khai | Thể loại |
| `GET /stories/[slug]/chapters` | Công khai | Danh sách chương published, có phân trang |
| `GET /stories/[slug]/chapters/[chapterNumber]` | Công khai | Nội dung cùng ID chương trước/sau |
| `GET /me`, `PATCH /me` | Thành viên | Hồ sơ, theme, fontSize và lineHeight |
| `GET /bookshelf`, `PUT /bookshelf/[storyId]`, `DELETE /bookshelf/[storyId]` | Thành viên | Tủ sách của mình |
| `GET /progress/[storyId]`, `PUT /progress/[storyId]` | Thành viên | Tiến độ và kiểm tra version |
| `DELETE /progress/[storyId]`, `DELETE /progress` | Thành viên | Xóa lịch sử theo truyện hoặc toàn bộ lịch sử của mình |
| `POST /stories/[slug]/chapters/[chapterNumber]/read` | Cùng origin | Ghi một lượt đọc mỗi truyện/ngày cho thành viên hoặc trình duyệt |
| `GET /admin/stories`, `GET /admin/stories/[id]` | Editor được phân công hoặc admin | Đọc nội dung quản trị |
| `POST /admin/stories` | Admin | Tạo bản nháp truyện |
| `PATCH /admin/stories/[id]` | Editor được phân công hoặc admin | Sửa metadata và trạng thái nội dung |
| `GET /admin/stories/[id]/chapters` | Editor được phân công hoặc admin | Đọc danh sách gồm bản nháp |
| `POST /admin/stories/[id]/chapters` | Editor được phân công hoặc admin | Tạo chương |
| `PATCH /admin/chapters/[id]` | Editor được phân công hoặc admin | Sửa chương với kiểm tra version |
| `POST /admin/chapters/[id]/publish` | Editor được phân công hoặc admin | Kiểm tra và xuất bản |
| `POST /admin/chapters/[id]/archive` | Editor được phân công hoặc admin | Gỡ khỏi danh sách công khai |
| `POST /admin/genres`, `PATCH /admin/genres/[id]` | Admin | Quản lý thể loại |
| `GET /admin/members` | Admin | Tìm thành viên đã xác minh và tra vai trò |
| `PATCH /admin/members/[authUserId]/role` | Admin | Cấp vai trò với audit |
| `PUT /admin/stories/[id]/editors` | Admin | Cập nhật phân công |
| `/admin/media/*` | Editor được phân công hoặc admin | Proxy kho media với kiểm tra quyền tài nguyên |

## Biến môi trường dự kiến

Tạo `web_doc_chuyen/.env.local` từ `web_doc_chuyen/.env.example` nếu tệp chưa có. Điền URI server đang dùng trong Compass vào `MONGODB_URI` và giữ `MONGODB_DB=story_db`. Giữ các tùy chọn `authSource`, `replicaSet` và `tls` trong URI nếu server dùng chúng. Chạy `npm.cmd run db:check` trong thư mục dự án để kiểm tra MongoDB, hoặc xem [API readiness](http://localhost:3001/api/v1/ready) khi web đang chạy với cấu hình mới.

```dotenv
APP_URL=http://localhost:3001
ALLOW_PUBLIC_INDEX=0
MONGODB_URI=
MONGODB_DNS_SERVERS=
MONGODB_DB=story_db
BETTER_AUTH_URL=http://localhost:3001
BETTER_AUTH_SECRET=
AUTH_COOKIE_PREFIX=story
MEDIA_API_URL=http://localhost:4000
MEDIA_SERVICE_KEY=GENERATE_A_STORY_ONLY_SERVICE_KEY
SMTP_HOST=YOUR_SMTP_HOST
SMTP_PORT=587
SMTP_USER=YOUR_SMTP_USER
SMTP_PASSWORD=YOUR_SMTP_PASSWORD
EMAIL_FROM=YOUR_VERIFIED_SENDER
```

Mẫu `.env.example` liệt kê các biến ứng dụng đang đọc ở local. `ALLOW_PUBLIC_INDEX=1` dành cho bản public đã xác nhận sẵn sàng crawl. Các biến SMTP dành cho triển khai. Cấu hình thật được cung cấp qua `.env.local` và môi trường triển khai.

## Thử tài khoản tại development

Với `dev` hoặc `preview:local` tại `http://localhost:3001`, dùng `/dang-ky`, `/dang-nhap`, `/quen-mat-khau` và `/tai-khoan`. Thư xác minh và đặt lại mật khẩu nằm trong `web_doc_chuyen/.dev-mail`. Tìm thư theo dòng `To` rồi mở liên kết ở cuối tệp. Cookie xác thực có tiền tố `story`. `GET/PATCH /api/v1/me` dùng danh tính của phiên hiện tại, còn `GET /api/v1/admin/access` yêu cầu quyền admin.

Chạy `npm.cmd run db:indexes` để tạo index và `npm.cmd run db:seed` để tạo dữ liệu mẫu trong `genres`. Cấp admin cho tài khoản đã xác minh bằng `npm.cmd run admin:bootstrap -- email-da-xac-minh@example.test`. Xem [hướng dẫn dùng Compass, email và kiểm thử hai phiên](../README.md#cấu-hình-mongodb-từ-bước-2).

## Dữ liệu mẫu Bước 4

```powershell
npm.cmd run db:check
npm.cmd run db:indexes
npm.cmd run db:seed-stories
```

Mỗi truyện tự viết có ba chương. Chạy lại seed chỉ thêm truyện, chương hoặc thể loại mẫu còn thiếu. Trong Compass, bấm **Refresh** ở `story_db`, rồi mở các collection `stories`, `chapters` và `genres` để đối chiếu. [Bưu cục cuối mưa](http://localhost:3001/truyen/buu-cuc-cuoi-mua) · [Tiệm trà trên tầng mây](http://localhost:3001/truyen/tiem-tra-tren-tang-may) · [Người giữ đèn bến Vạc](http://localhost:3001/truyen/nguoi-giu-den-ben-vac)

Ảnh minh họa đầu trang và ba bìa được tạo bằng ImageGen cho Hiên Truyện. [Ảnh đầu trang](public/images/stories/hero.png) · [Ảnh bìa ghép](public/images/stories/covers.png)

Logo và văn bản trong reader dùng Noto Serif phục vụ từ ứng dụng với tập ký tự tiếng Việt. Danh sách và điều khiển dùng Segoe UI hoặc font hệ thống. [Noto Serif](https://fontsource.org/fonts/noto-serif/about) · [Giấy phép OFL](public/fonts/noto-serif/LICENSE)

<details>
<summary>Prompt tạo ảnh</summary>

Ảnh đầu trang

> Use case: illustration-story. Panoramic wide 3:2 editorial illustration for a contemporary Vietnamese fiction reading website. Scene on the right: a small warm amber lamp glowing over open blank pages and a cup of tea on the wooden veranda of a quiet Vietnamese riverside house. Lush muted jade hills, soft river mist and moonlit blue twilight in the distance. Elegant hand-painted gouache and paper texture, restrained colors (deep petrol teal, dark ink-blue, parchment, amber light). A literary atmospheric, peaceful scene, no people required, no readable text, no logos or watermarks. Full bleed, intentional strong composition.

Ảnh bìa

> Use case: illustration-story. One single edge-to-edge 3-panel contact sheet, precisely three equal-width vertical book cover illustrations from left to right, no gutters, no frames or words. Left third: a tiny Vietnamese post office on an old lane after rain, puddles and glowing window, muted indigo and terracotta watercolor. Center third: a small wooden tea shop at the edge of a misty mountain village, teacup, terraces and clouds, sage green and ivory. Right third: an old river signal lamp and small wooden boat at an estuary at dusk, dark petrol blue and honey yellow. Each subject fully contained in its own panel, sufficiently centered to crop; contemporary literary gouache on paper, detailed but restrained, matching book cover art series. No typography, text, logos, or borders.

</details>

## Thử xuất bản truyện và đọc tiếp

1. Đăng ký một tài khoản quản trị, xác minh qua thư trong `.dev-mail`, rồi chạy `npm.cmd run admin:bootstrap -- email-cua-ban@example.test` với email đã xác minh. Đăng nhập và mở trang **Quản trị nội dung**. [Đăng ký](http://localhost:3001/dang-ky) · [Đăng nhập](http://localhost:3001/dang-nhap) · [Quản trị](http://localhost:3001/admin)
2. Trong **Truyện và chương**, điền tên, slug chữ thường có gạch nối, tác giả, giới thiệu và nguồn hoặc quyền sử dụng. Chọn thể loại rồi bấm **Tạo bản nháp**. Màn hình **Thể loại** cho phép thêm hoặc sửa thể loại.
3. Mở **Quản lý chương**, điền số chương, tên và văn bản. Bấm **Tạo bản nháp chương**, sau đó bấm **Xuất bản chương** và xác nhận. Quay về **Thông tin truyện**, bấm **Xuất bản truyện** và xác nhận. Chương hiện lên trong mục lục khi cả truyện lẫn chương đã xuất bản.
4. Để thử phân công, đăng ký và xác minh tài khoản thứ hai. Dùng tài khoản admin tìm email đó trong **Thành viên**, chọn **Biên tập viên** và **Lưu vai trò**. Mở truyện, chọn tài khoản ở **Phân công biên tập viên** rồi bấm **Lưu phân công**.
5. Dùng cửa sổ InPrivate hoặc hồ sơ Edge khác để đăng ký, xác minh và đăng nhập tài khoản thành viên. Mở truyện vừa xuất bản, bấm **Thêm vào tủ sách**, mở một chương, cuộn đến vị trí muốn lưu và chờ thông báo **Đã lưu tiến độ**. Mở **Tủ sách** và bấm **Đọc tiếp** để trở lại vị trí đó. [Tủ sách](http://localhost:3001/tu-sach)
6. Để thử xung đột, dùng hai tab cùng phiên thành viên và tải cùng một chương trong cả hai tab trước khi cuộn. Lưu ở tab thứ nhất, sau đó cuộn và lưu ở tab thứ hai. Khi hiện lựa chọn, **Dùng vị trí đã lưu** sẽ khôi phục vị trí tài khoản. **Giữ vị trí này** sẽ gửi lại vị trí của tab sau khi nhận phiên bản mới nhất.

## Kiểm thử Bước 4

Khi bản xem cục bộ đang chạy và có dữ liệu mẫu, thực thi `npm.cmd run test:unit` và `npm.cmd run test:e2e` trong PowerShell. Các bài trình duyệt chỉ đọc chặn gửi lượt đọc bằng cấu hình test. Các bài tạo dữ liệu, sửa nội dung hoặc ghi lượt đọc cần MongoDB tách riêng và được bỏ qua khi chạy lệnh mặc định.

Để chạy cả các bài có ghi, dùng replica set test tên `storyUpgradeLocal` tại `127.0.0.1:27139`. Đặt các biến sau trong PowerShell cho cả tiến trình web và Playwright.

```powershell
$env:DUAWEB_ISOLATED_TEST = '1'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27139/?replicaSet=storyUpgradeLocal'
npm.cmd run db:seed-stories
npm.cmd run preview:local
```

`/api/v1/ready` phải trả `data.isolatedTest: true` trước khi Playwright ghi fixture. Để thử audio, chạy API và worker kho media test bằng cùng MongoDB local, `MONGODB_DB=media_db`, `PORT=4019` và `LOCAL_STORAGE_PATH` trỏ vào thư mục tạm riêng. Đặt thêm `MEDIA_API_URL=http://localhost:4019` và `DUAWEB_MEDIA_E2E=1` trong terminal test của web và Playwright. Ảnh và số đo local lưu trong `test-results`.

Xem biên bản nâng cấp để đối chiếu kết quả lint, typecheck, build, unit test và Playwright trên `story_db` cùng kết quả tích hợp trên môi trường riêng. [Tiến độ nâng cấp](docs/upgrade-progress.md) · [Ảnh trang chủ](docs/upgrade-images/home-1440.png) · [Ảnh trang đọc trên điện thoại](docs/upgrade-images/hien-truyen-mobile.png)

## Ảnh và audio từ kho media

Đặt `MEDIA_API_URL=http://localhost:4000` và `MEDIA_SERVICE_KEY` trong `web_doc_chuyen/.env.local`. Khóa trùng với `STORY_SERVICE_KEY` của kho media. Trong **Kho media**, chọn **Ảnh** hoặc **Audio**, tải lên và chờ **Sẵn sàng**. Ảnh bìa và minh họa dùng mã ở form truyện. Audio dùng **Mã audio chương** ở form chương. Khi truyện và chương đều xuất bản, người đọc có thể mở trình phát và tua. Vị trí nghe của khách nằm trên trình duyệt. Thành viên đồng bộ vị trí nghe cùng tiến độ đọc trong MongoDB. [Hướng dẫn kho media và FFmpeg](../kho_media/README.md)

Chạy bài nghe tiếp bằng cách thiết lập API media test và các biến riêng theo mục kiểm thử. [Kiểm thử trên Windows](#kiểm-thử-bước-4)

## Tiêu chí hoàn thành toàn bộ website

- Tìm, lọc và đọc truyện từ MongoDB với giao diện mobile dễ đọc.
- Truyện nháp, chương nháp và nội dung đã gỡ có kiểm tra truy cập ở server.
- Tiến độ và tủ sách đúng tài khoản. Hai tab cập nhật có phát hiện xung đột.
- Biên tập viên truyện A nhận lỗi quyền khi thử sửa truyện B.
- Bìa và audio upload thành công từ admin, xử lý xong rồi được xuất bản và phát đúng chương.
- Player tua được, lưu vị trí và khôi phục khi đọc tiếp. Thiếu audio vẫn hiển thị trang đọc đầy đủ.
- Metadata, canonical và sitemap chỉ bao gồm nội dung được phép công khai.
- Lint, typecheck, build và kiểm thử quyền nội dung, thứ tự chương, tiến độ đã đạt. Playwright kiểm tra quản trị xuất bản rồi thành viên đọc tiếp.

## Scripts theo giai đoạn

Các lệnh đang có gồm `dev`, `build`, `start`, `preview:local`, `lint`, `typecheck`, `db:check`, `db:indexes`, `db:seed`, `db:seed-stories`, `admin:bootstrap`, `test:unit` và `test:e2e`.
