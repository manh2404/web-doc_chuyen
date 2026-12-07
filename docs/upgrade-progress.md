# Tiến độ nâng cấp Hiên Truyện

Đặc tả nằm tại `C:\Users\a\Desktop\duaweb\web_doc_chuyen\read.md`. Đã khảo sát checkout và hai trang tham chiếu ngày 01/12/2026. [Đặc tả](../read.md) · [Trang chủ tham chiếu](https://truyenqq.com.vn/) · [Trang chi tiết tham chiếu](https://truyenqq.com.vn/nhat-nhan-chi-ha)

## Phase 0 · Khảo sát nền

- `web_doc_chuyen` là repository Next.js App Router có frontend và API nghiệp vụ cùng tiến trình. Node 24.18.0, npm 12.0.2, Git 2.52.0, Next.js 16.4.6, React 19.3.0, Tailwind 4.3.3, TypeScript strict và Playwright 1.65.1. Lockfile npm v3 và shim `next.cmd` có sẵn. `kho_media` chạy API và worker riêng ở cổng 4000.
- `git status --short` ghi nhận thay đổi trong checkout từ trước. Tài liệu và source đang dùng đều thuộc workspace `duaweb`.
- Kiểm tra chỉ đọc `story_db` xác nhận replica set, 3 truyện xuất bản, 9 chương chữ có thời điểm xuất bản, 5 thể loại, 0 bản ghi tiến độ và chưa có bộ đếm lượt đọc. Không có chương hình ảnh trong dữ liệu được kiểm kê.
- Health, readiness, stories và genres đã trả HTTP 200 trên bản nền cổng 3001. Chạy `npm.cmd run db:check` để kiểm tra kết nối. Phiên Playwright có ghi dữ liệu được chạy với một MongoDB local riêng và fixture tự viết.

| Route hoặc ranh giới | Mã và dữ liệu nền |
| --- | --- |
| `/`, `/truyen`, `/the-loai` | Server Components gọi `src/server/stories/catalog.mts`. `GET /api/v1/stories` và `/genres` dùng chung truy vấn. `stories` chứa slug, cover, thể loại, trạng thái. |
| `/truyen/[slug]`, `/truyen/[slug]/chuong/[chapterNumber]` | `StoryBookmark`, `Reader`, `CoverArt`; API public ở `/api/v1/stories/[slug]/chapters`. `chapters` chứa quan hệ storyId, số chương, văn bản, thời điểm và audio. |
| `/dang-nhap`, `/dang-ky`, `/tai-khoan`, `/quen-mat-khau`, `/dat-lai-mat-khau` | `AuthForm`, `AccountProfile`, Better Auth tại `/api/auth/*`; `profiles` liên kết với các collection `auth_*`. |
| `/tu-sach`, `/api/v1/bookshelf`, `/api/v1/progress/[storyId]` | `Library`, `StoryBookmark`, đồng bộ theo session. `bookshelves` và `reading_progress` có chỉ mục unique theo tài khoản và truyện; vị trí đọc dùng version và operationId. |
| `/admin/*`, `/api/v1/admin/*` | Quản lý truyện, chương, thể loại, thành viên và media. Kiểm tra role hoặc phạm vi phân công trong handler và nghiệp vụ, ghi `content_audit`. |
| `/api/v1/media/[id]/[variant]` | Proxy truy cập nội dung công khai qua kho media. Preview private kiểm session và quyền phía server. |

## Theo dõi phạm vi

| Phase | Nội dung đã có và việc nâng cấp |
| --- | --- |
| 0 | Đạt. Lint, typecheck, build và bài Playwright reader nền đều đạt. |
| 1 | Đạt. Lint, typecheck, build và hai bài Playwright trên `story_db` hiện tại đều đạt. |
| 2 | Đạt. Luồng quản trị, audio, chương thập phân và reader đạt trong lần chạy đầu. Đã sửa form giữ từ khóa cũ khi xóa lọc và chạy lại thành công ca tìm, lọc và chọn chương. |
| 3 | Đạt. Sáu bài Playwright trên replica set và kho media riêng đã qua, gồm quyền, số đọc khử trùng, xóa lịch sử, audio và tiến độ. |
| 4 | Hoàn thiện metadata, giới hạn JSON, ảnh bìa, drawer lọc trên điện thoại, tải riêng sidebar và đo bản production cục bộ. |

## Kết quả Phase 1

- Trang chủ mở thẳng vào dải bìa và các chương cập nhật. Nội dung dùng chung truy vấn ở `catalog.mts` và `home.mts` với `GET /api/v1/home`. MongoDB chỉ trả tối đa 3 bản tóm tắt chương trên mỗi truyện trong danh sách cập nhật. Tiêu đề cập nhật xuất hiện trước y=500 ở 1440×900.
- Header xanh đen, token cam, giao diện sáng/tối lưu theo trình duyệt và drawer mobile. Trang đầu giữ thương hiệu, dùng bìa truyện hiện có và giữ các URL cũ. Ảnh cũ vẫn có trong `public`.
- Bảng xếp hạng có trạng thái trống với dữ liệu ban đầu. Sidebar thể loại lấy số truyện công khai. Điều hướng thư viện và lịch sử dùng route có thật.
- Đã kiểm tra desktop, tablet và mobile 360–1440 px, overflow, ảnh bìa, dải cuộn, menu bằng phím Escape, lưu theme, phân trang và nút quay lại. [1440×900](upgrade-images/home-1440.png) · [1024×768](upgrade-images/home-1024.png) · [768×1024](upgrade-images/home-768.png) · [390×844](upgrade-images/home-390.png) · [360×800](upgrade-images/home-360.png)

## Kết quả Phase 2

- Gợi ý tìm truyện từ hai ký tự dùng API hiện tại, debounce 300 ms, hủy request cũ và hỗ trợ bàn phím. Danh sách lưới dùng truyện và chương thật, giữ bộ lọc trong URL. Trên điện thoại, nút **Bộ lọc truyện** mở drawer có áp dụng, xóa và đóng bằng Escape.
- Trang chi tiết có nút đọc mới nhất, mục lục tìm theo số hoặc tên, sắp thứ tự, và truyện liên quan cùng thể loại khi có. Reader có điều hướng đầu/cuối, chọn chương có phân trang, và bảng tùy chọn thu gọn. Giữ audio, theme đọc và đồng bộ tiến độ.
- API giữ URL chữ cũ và hỗ trợ thêm phần thập phân tối đa ba chữ số, nhãn ngoại truyện tùy chọn. Truyện có chương 1, 2.5, 3, 10 được kiểm thử trên MongoDB riêng. Mục lục và sitemap lọc chương nháp.
- Lỗi thực tế khi xóa lọc xảy ra vì input không điều khiển giữ giá trị cũ qua điều hướng Next.js. Form hiện lấy lại trạng thái URL, và ca xóa lọc/chọn mới đã qua kiểm thử.

## Kết quả Phase 3

- Lịch sử khách dùng localStorage của trình duyệt. Lịch sử thành viên dùng tiến độ đã đồng bộ. Có đọc tiếp, xóa từng mục và xóa toàn bộ với xác nhận. Xóa lịch sử làm sạch vị trí, giữ version xử lý hai tab và tách khỏi trạng thái theo dõi.
- MongoDB đếm tối đa một lượt mỗi truyện, mỗi ngày Việt Nam và mỗi thành viên hoặc trình duyệt. Cookie khách được ký và dùng HttpOnly. Collection `story_readers` lưu mã băm, storyId và ngày. Bảng xếp hạng hiển thị dữ liệu tích lũy kể từ khi chức năng chạy.
- Đã kiểm chứng CRUD hiện có, quyền người thường và biên tập viên, bảo vệ bản nháp, theo dõi, hai tab, phát/tua/khôi phục audio. Thử nghiệm có ghi chạy trên MongoDB cổng 27139, media cổng 4019 và storage tạm riêng.
- Dữ liệu công khai hiện có là truyện chữ. Chế độ trang ảnh, bình luận, đánh giá, báo lỗi và thông báo là các phần mở rộng tùy chọn. Footer cần thông tin liên hệ và pháp lý do chủ site cung cấp trước khi công khai.

## Kết quả Phase 4

- Trang chủ, truyện và chương có canonical, Open Graph và metadata theo nội dung. Sitemap chỉ liệt kê truyện và chương đã xuất bản, cùng các trang danh mục công khai. Trang chi tiết và chương có `BreadcrumbList`. Bản local chặn lập chỉ mục theo mặc định.
- Ba bìa mẫu dùng ảnh WebP tách riêng từ atlas và được `next/image` chọn kích thước theo viewport. Giữ atlas làm ảnh dự phòng cho dữ liệu hiện có. Media đính kèm vẫn đi qua proxy hiện có. Trang chủ tải truyện nổi bật/chương mới song song với sidebar và render sidebar qua `Suspense`. Dữ liệu xuất bản được truy vấn theo từng request để phản ánh ngay khi thay đổi trong admin hoặc Compass. Thể loại được dùng lại trong cùng lần render. Dữ liệu tài khoản dùng `no-store`.
- Bổ sung `X-Content-Type-Options`, `Referrer-Policy` và giới hạn JSON 400 KiB. Kiểm thử bao gồm payload quá giới hạn (HTTP 413), bản nháp không xuất hiện trong public, quyền sở hữu và phân công biên tập viên.
- Kiểm các cặp tương phản chữ/nền chính, điều hướng bằng bàn phím, focus trở về nút khi đóng drawer, và khả năng cuộn ở 360–1440 px. [Ngưỡng tương phản WCAG](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [Máy tính](upgrade-images/home-1440.png) · [Điện thoại](upgrade-images/home-390.png) · [Giao diện tối](upgrade-images/home-360-dark.png) · [Chi tiết truyện](upgrade-images/story-detail.png) · [Trang đọc](upgrade-images/hien-truyen-mobile.png)

### Kiểm thử ngày 01/12/2026

| Phạm vi | Kết quả |
| --- | --- |
| `web_doc_chuyen` | Lint, typecheck, build production và 4 unit test đạt. |
| Playwright trên môi trường tách riêng | 7/7 đạt, gồm xác minh tài khoản, quyền quản trị/biên tập, xuất bản, hai tab, xếp hạng, xử lý và phát lại audio. |
| Playwright trên `story_db` hiện tại | 5/5 ca chỉ đọc đạt. 2 ca có ghi tự bỏ qua theo cấu hình bảo vệ dữ liệu. |
| `kho_media` | Lint, typecheck, build và unit test HTTP Range đạt. Luồng xử lý audio được thử lại với API và worker tách riêng. |
| Bản xem tại `http://localhost:3001` | Trang chủ, health, readiness và API trang chủ trả HTTP 200 với cấu hình từ `.env.local`. Trang chủ lấy 3 truyện có chương và 3 thể loại có truyện trong MongoDB. |

Đo trang chủ trên bản production cục bộ bằng Microsoft Edge, không giới hạn CPU hoặc mạng. [Số đo Playwright](upgrade-images/quality-lab.json)

| Viewport | LCP | CLS | TTFB |
| --- | ---: | ---: | ---: |
| 1440×900 | 460 ms | 0.0048 | 66 ms |
| 390×844 | 176 ms | 0.0847 | 77 ms |

Lighthouse 13.6 trên Chrome headless mobile, mô phỏng RTT 150 ms, băng thông 1.638 kb/s và CPU chậm 4 lần, cho điểm Performance 90, Accessibility 100 và SEO 69. Bản local bị trừ điểm SEO vì chặn lập chỉ mục trong `robots.txt`. LCP mô phỏng 3.561 ms còn cao hơn mục tiêu 2.500 ms. CLS bằng 0 và TBT 69 ms. Chưa có số INP từ người dùng thật. [Kết quả Lighthouse](upgrade-images/lighthouse-mobile.json) · [CLI Lighthouse](https://github.com/GoogleChrome/lighthouse#using-the-node-cli)

## Vị trí tiếp tục bảo trì

| Phạm vi | Vị trí |
| --- | --- |
| Trang chủ và điều hướng | `src/app/page.tsx`, `src/app/site.css`, `src/features/layout`, `src/features/stories/featured-shelf.tsx` |
| Danh mục, trang đọc và giao diện tủ sách | `src/app/truyen`, `src/app/tu-sach`, `src/features/stories` |
| Truy vấn và quyền truy cập | `src/server/stories`, `src/app/api/v1`, `src/server/db` |
| Kiểm thử | `checks/library.test.mts`, `tests/*.spec.ts`, `playwright.config.ts` |

Để chạy lại, vào thư mục `web_doc_chuyen` trong PowerShell và chạy `npm.cmd run preview:local` sau khi cổng 3001 đã trống và đã có bản build. Nếu source thay đổi, dừng web rồi chạy `npm.cmd run build` trước khi mở bản xem. Dùng `Ctrl+C` để dừng bản xem khởi chạy từ terminal. [Hướng dẫn Windows, Compass và môi trường thử](../README.md)
