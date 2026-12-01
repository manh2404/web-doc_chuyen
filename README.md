# Website đọc truyện và nghe audio

Đọc [README gốc](../README.md), [kiến trúc](../docs/kien_truc/README.md) và [lộ trình](../docs/lo_trinh/README.md) trước khi triển khai. Mục tiêu là website đọc truyện tiếng Việt có quản trị, tủ sách, tiến độ và audio theo chương.

## Công nghệ và cấu hình

Next.js App Router, Node.js LTS, TypeScript, Tailwind CSS, REST Route Handlers, Fetch API, Zod, React Hook Form, Mongoose và Better Auth với MongoDB adapter. Database `story_db`, cổng phát triển 3001.

| Thành phần | Phiên bản đã cài |
| --- | --- |
| Node.js / npm | 24.18.0 / 12.0.2 |
| Next.js / React / TypeScript | 16.4.6 / 19.3.0 / 5.9.3 |
| Tailwind CSS / ESLint | 4.3.3 / 9.39.5 |
| Mongoose / Better Auth / MongoDB adapter | Chờ bước 2 |

## Chạy cục bộ từ Bước 1

Mở PowerShell tại thư mục `web_doc_chuyen` với Node.js 24 LTS.

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở [trang chủ](http://localhost:3001) hoặc [kiểm tra API health](http://localhost:3001/api/v1/health). API trả HTTP 200 cùng `data.status` bằng `"ok"` khi ứng dụng đang chạy. Bước 1 dùng cấu hình mặc định, còn `.env.example` ghi sẵn địa chỉ phát triển cho giai đoạn cấu hình.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Để thử bản production cục bộ sau khi build, dừng tiến trình dev rồi chạy `npm.cmd run start` trên cổng 3001. Dùng `npm` thay cho `npm.cmd` trên macOS và Linux.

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
| `/truyen/[slug]` | Bìa, tác giả, mô tả, thể loại, trạng thái và danh sách chương |
| `/truyen/[slug]/chuong/[chapterNumber]` | Nội dung, chương trước/sau, tùy chọn đọc và audio |
| `/dang-ky`, `/dang-nhap`, `/quen-mat-khau` | Tài khoản và khôi phục truy cập |
| `/tu-sach` | Truyện đã theo dõi và đọc tiếp |
| `/tai-khoan` | Hồ sơ và tùy chọn đồng bộ |
| `/admin` | Tổng quan nội dung |
| `/admin/truyen`, `/admin/truyen/[id]` | Tạo, sửa, phân công và xuất bản truyện |
| `/admin/truyen/[id]/chuong` | Quản lý và xuất bản chương |
| `/admin/media` | Upload bìa, ảnh minh họa và audio |
| `/admin/thanh-vien` | Admin cấp quyền và phân công |

Trang đọc hỗ trợ theme sáng/tối/giấy, chỉnh cỡ chữ và khoảng cách dòng, mục lục, nút quay lại chi tiết truyện. Player có phát/tạm dừng, thời gian, tua và tốc độ 0.75x, 1x, 1.25x, 1.5x, 2x. Người đọc chủ động bấm phát audio.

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
| `content_audit` | actorUserId, action, entityType, entityId, timestamp | entityType + entityId + timestamp |

`publicationStatus` có draft, published, archived. `completionStatus` của truyện có ongoing hoặc completed. Nội dung chương bản đầu là plain text chia đoạn, có giới hạn độ dài và hiển thị an toàn. ChapterNumber là số nguyên dương.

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
| `GET /genres` | Công khai | Thể loại |
| `GET /stories/[slug]/chapters` | Công khai | Danh sách chương published, có phân trang |
| `GET /stories/[slug]/chapters/[chapterNumber]` | Công khai | Nội dung cùng ID chương trước/sau |
| `GET /me`, `PATCH /me` | Thành viên | Hồ sơ, theme, fontSize và lineHeight |
| `GET /bookshelf`, `PUT /bookshelf/[storyId]`, `DELETE /bookshelf/[storyId]` | Thành viên | Tủ sách của mình |
| `GET /progress/[storyId]`, `PUT /progress/[storyId]` | Thành viên | Tiến độ và kiểm tra version |
| `GET /admin/stories`, `GET /admin/stories/[id]` | Editor được phân công hoặc admin | Đọc nội dung quản trị |
| `POST /admin/stories` | Admin | Tạo truyện và phân công |
| `PATCH /admin/stories/[id]` | Editor được phân công hoặc admin | Sửa metadata và trạng thái nội dung |
| `GET /admin/stories/[id]/chapters` | Editor được phân công hoặc admin | Đọc danh sách gồm bản nháp |
| `POST /admin/stories/[id]/chapters` | Editor được phân công hoặc admin | Tạo chương |
| `PATCH /admin/chapters/[id]` | Editor được phân công hoặc admin | Sửa chương với kiểm tra version |
| `POST /admin/chapters/[id]/publish` | Editor được phân công hoặc admin | Kiểm tra và xuất bản |
| `POST /admin/chapters/[id]/archive` | Editor được phân công hoặc admin | Gỡ khỏi danh sách công khai |
| `POST /admin/genres`, `PATCH /admin/genres/[id]` | Admin | Quản lý thể loại |
| `PATCH /admin/members/[authUserId]/role` | Admin | Cấp vai trò với audit |
| `PUT /admin/stories/[id]/editors` | Admin | Cập nhật phân công |
| `/admin/media/*` | Editor được phân công hoặc admin | Proxy kho media với kiểm tra quyền tài nguyên |

## Biến môi trường dự kiến

```dotenv
APP_URL=http://localhost:3001
MONGODB_URI=mongodb+srv://USER:PASSWORD@HOST/story_db
MONGODB_DB=story_db
BETTER_AUTH_URL=http://localhost:3001
BETTER_AUTH_SECRET=GENERATE_ANOTHER_UNIQUE_RANDOM_SECRET
AUTH_COOKIE_PREFIX=story
MEDIA_API_URL=http://localhost:4000
MEDIA_SERVICE_KEY=GENERATE_A_STORY_ONLY_SERVICE_KEY
MEDIA_PUBLIC_BASE_URL=http://localhost:4000
SMTP_HOST=YOUR_SMTP_HOST
SMTP_PORT=587
SMTP_USER=YOUR_SMTP_USER
SMTP_PASSWORD=YOUR_SMTP_PASSWORD
EMAIL_FROM=YOUR_VERIFIED_SENDER
```

AI tạo `.env.example` theo schema cấu hình thực tế. Các biến tùy chỉnh được ánh xạ trong code, cookie web đọc truyện có prefix riêng. Cấu hình thật được cung cấp qua `.env.local` và môi trường triển khai.

## Tiêu chí hoàn thành

- Tìm, lọc và đọc truyện từ MongoDB với giao diện mobile dễ đọc.
- Truyện nháp, chương nháp và nội dung đã gỡ có kiểm tra truy cập ở server.
- Tiến độ và tủ sách đúng tài khoản. Hai tab cập nhật có phát hiện xung đột.
- Biên tập viên truyện A nhận lỗi quyền khi thử sửa truyện B.
- Bìa và audio upload thành công từ admin, xử lý xong rồi được xuất bản và phát đúng chương.
- Player tua được, lưu vị trí và khôi phục khi đọc tiếp. Thiếu audio vẫn hiển thị trang đọc đầy đủ.
- Metadata, canonical và sitemap chỉ bao gồm nội dung được phép công khai.
- Lint, typecheck, build và kiểm thử quyền nội dung, thứ tự chương, tiến độ đã đạt. Playwright kiểm tra quản trị xuất bản rồi thành viên đọc tiếp.

## Scripts theo giai đoạn

`dev`, `build`, `start`, `lint`, `typecheck` từ bước 1. Thêm `db:indexes`, `db:seed`, `admin:bootstrap`, `test`, `test:e2e` khi tới chức năng tương ứng. Ghi cách chạy và kết quả đã kiểm tra trong README sau triển khai.
