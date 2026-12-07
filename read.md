# HIÊN TRUYỆN — MASTER SPEC NÂNG CẤP WEBSITE ĐỌC TRUYỆN

> Tài liệu giao việc trực tiếp cho Codex trong VS Code. Hãy thực hiện bằng code trên repository hiện tại, không chỉ trả lời bằng kế hoạch, không dựng lại một dự án mới. Ưu tiên trang chủ trước, sau đó hoàn thiện luồng đọc truyện và các chức năng liên quan theo từng giai đoạn.

## 1. Bối cảnh, mục tiêu và nguồn tham chiếu

- Thương hiệu hiện tại: **Hiên Truyện**. Giữ tên và các dữ liệu, tài khoản, chức năng đang hoạt động.
- Dự án frontend nhìn thấy trong VS Code: `web_doc_chuyen`, có `src`, `public`, `package.json`, `next.config.ts`, `.env.local`, `tests`, `playwright.config...`. Hãy xác minh kiến trúc thực tế từ repository; không coi tên tệp bị cắt trong ảnh là đường dẫn chắc chắn.
- Công nghệ định hướng: Next.js + React + TypeScript + Tailwind CSS, Node.js/API hiện có, MongoDB. Người phát triển sử dụng Windows, VS Code, MongoDB Compass. Nếu backend tách riêng đã tồn tại, tiếp tục dùng backend đó; không tạo backend thứ hai. Nếu đang dùng Next.js Route Handlers, giữ cách tổ chức hiện tại. Kiểm tra phiên bản trước khi sửa và không tự nâng major version.
- Tham chiếu trải nghiệm: https://truyenqq.com.vn/ (trang chủ) và https://truyenqq.com.vn/nhat-nhan-chi-ha (chi tiết truyện). Trang chủ tham chiếu có thanh điều hướng, dải truyện phổ biến, danh sách truyện cập nhật kèm các chương gần nhất và bảng xếp hạng bên cạnh. Trang chi tiết có ảnh bìa, metadata, theo dõi, danh sách chương và tìm chương.
- Ảnh website hiện tại có hero rất lớn với dòng “Chậm lại, đọc một chương.” và chỉ bắt đầu phần truyện nổi bật ở dưới màn hình. Vấn đề cần xử lý: giống landing page quảng bá hơn cổng đọc truyện; chưa tối ưu mật độ thông tin và khả năng tìm truyện.
- Mục tiêu: website đọc truyện chuyên nghiệp, hiện đại, nhanh, giàu nội dung ngay khi mở, responsive, giao diện nhất quán, không lỗi khi thao tác. Hỗ trợ truyện tranh và truyện chữ nếu dữ liệu thực tế có cả hai; không đánh mất chức năng đọc truyện chữ đang có chỉ để giống website mẫu.
- Dùng website tham chiếu để học bố cục và UX, không sao chép mã nguồn, logo, hình nền, ảnh bìa, nội dung chương, dữ liệu hoặc API của bên thứ ba khi chưa được phép. Dùng nội dung hiện có mà dự án được quyền sử dụng hoặc fixture tự tạo. Không tự động crawl, hotlink, bypass bảo vệ hoặc nhập truyện từ website mẫu.

## 2. Quy tắc bắt buộc dành cho Codex

1. Đọc `AGENTS.md` (nếu có), README hiện có, tài liệu kiến trúc, package.json/lockfile, cấu trúc `src`, routing, global CSS, Tailwind config, auth, API client, các model, test và `.env.example` trước khi sửa. Tìm backend trong workspace cha nếu có quyền truy cập. Không xuất nội dung bí mật từ `.env.local`.
2. Chạy `git status --short` ở repository liên quan. Không reset, checkout đè, xóa hoặc ghi đè thay đổi của người dùng. Không xóa database/collection, không seed vào DB thật, không chạy migration phá hủy dữ liệu. Nếu không có Git, không tự ý dọn tệp; xác định điểm khôi phục trước thay đổi lớn.
3. Kiểm tra scripts thực tế trong package.json, phiên bản Node, npm và yêu cầu engines. Dùng `npm.cmd` trên Windows nếu PowerShell chặn `npm.ps1`. Giữ package manager và lockfile hiện tại. Chỉ chạy `npm.cmd ci` khi cần cài dependencies và lockfile tương thích; không chạy liên tục mỗi lần sửa. Không `npm audit fix --force`.
4. Kiểm tra các lỗi nền bằng lint/typecheck/build/test có sẵn trước khi thay đổi (ghi nhận lỗi tồn tại trước); kiểm tra server/API/DB nếu môi trường cho phép. Ưu tiên sửa lỗi cản trở triển khai; không tuyên bố thành công khi chưa chạy kiểm tra.
5. Lập bản đồ route, component, API, schema thực tế; ghi vào `docs/upgrade-progress.md`. Đối chiếu từng yêu cầu trong file này với chức năng đã có, thiếu, cần sửa. Tận dụng code hiện tại, tránh nhân bản model, route, auth, HTTP client, UI component.
6. Sau khảo sát, bắt đầu chỉnh code ngay theo thứ tự tại mục 12. Không chỉ tạo giao diện tĩnh. Đừng hỏi lại những điều có thể đọc được từ repository. Nếu thiếu secret, dịch vụ hoặc quyền truy cập, ghi rõ blocker và tiếp tục phần không phụ thuộc; không tự tạo secret production, không vượt quyền, không triển khai public hoặc tốn phí nếu chưa được phép.
7. Mỗi thay đổi phải có mục đích, nhỏ và có thể kiểm tra. Đừng thay framework, rewrite cả repo hoặc tạo ứng dụng demo bên cạnh. Giữ tương thích URL cũ; nếu thực sự cần đổi route, thêm redirect và kiểm thử.
8. Mọi chữ hiển thị hướng người dùng là tiếng Việt tự nhiên. Tên biến, file, kiểu dữ liệu bằng tiếng Anh nhất quán theo codebase. Không để placeholder, nút giả, lorem ipsum, link `#` không có tác dụng, số liệu giả trên giao diện production.
9. Tách Server/Client Component hợp lý: render dữ liệu trang công khai phía server nếu kiến trúc hỗ trợ; client chỉ cho thao tác tương tác. Không gửi DB credentials, admin token hoặc code server sang browser.
10. Cập nhật tài liệu vận hành thật, báo cáo kết quả từng giai đoạn, kiểm thử và phần còn thiếu. Không tự git commit/push, deploy hay thay đổi hạ tầng production nếu chưa được yêu cầu.

## 3. Thiết kế thương hiệu và design system

Đây là định hướng thiết kế đề xuất cho phiên bản mới. Có thể tinh chỉnh để tương thích code hiện tại, nhưng phải giữ bố cục nội dung dày và dễ đọc. Không dùng lại hero khổng lồ. Không tạo cảm giác template quản trị hoặc landing page AI chung chung.

### 3.1 Màu sắc

Dùng CSS custom properties hoặc Tailwind theme phù hợp phiên bản đang cài. Không trộn Tailwind v3/v4 tùy tiện. Mỗi theme có màu semantic riêng, không rải hardcode khắp component.

| Token            | Light     | Dark      | Mục đích                  |
| ---------------- | --------- | --------- | ------------------------- |
| `background`     | `#F4F6F9` | `#10141F` | Nền trang                 |
| `surface`        | `#FFFFFF` | `#191F2D` | Card, menu, panel         |
| `surface-muted`  | `#EEF1F5` | `#222A39` | Nền phụ, hover            |
| `header`         | `#202439` | `#171B29` | Thanh đầu trang           |
| `primary`        | `#C44B0A` | `#FF9B62` | Link nổi bật, CTA, accent |
| `primary-strong` | `#A83C06` | `#FFB487` | Hover                     |
| `on-primary`     | `#FFFFFF` | `#141820` | Chữ trên CTA              |
| `text`           | `#192334` | `#EDF1F7` | Chữ chính                 |
| `muted`          | `#596579` | `#A7B1C4` | Metadata, thời gian       |
| `border`         | `#DDE3EB` | `#343E50` | Viền                      |
| `success`        | `#16734A` | `#6BD9A1` | Hoàn thành                |
| `danger`         | `#B42318` | `#FF8D86` | Lỗi, báo cáo              |

Accent cam ấm, header xanh đen, bìa truyện là điểm nhấn thị giác; giữ nét riêng Hiên Truyện. Kiểm tra contrast WCAG AA cho text thường, trạng thái hover/focus và chế độ tối. Badge trạng thái không chỉ dựa vào màu.

### 3.2 Typography, khoảng cách và thành phần

- Font sans hỗ trợ tiếng Việt tốt: ưu tiên font hiện có, hoặc Be Vietnam Pro/Inter có Vietnamese subset nếu có thể dùng hợp pháp, tối ưu tải font và có system fallback. Không dùng chữ serif cỡ lớn cho phần danh sách. Logo có thể giữ nét chữ nhận diện riêng.
- Body 14–16px, tiêu đề section 18–22px semibold/bold, title truyện 14–16px, metadata 12–13px; trang chi tiết H1 khoảng 24–32px. Line-height 1.4–1.65 tùy khối; reader chữ riêng ở mục 7.
- Container tối đa 1320px (có thể 1360px nếu bố cục hiện tại phù hợp), desktop padding 24px, mobile 12–16px. Grid gap 12–20px. Spacing theo bội 4px. Radius 6–10px, shadow nhẹ, viền rõ; không dùng glassmorphism hoặc gradient tràn lan.
- Button cao khoảng 40–44px; nút thao tác mobile có vùng chạm khoảng 44px. Trạng thái hover/focus/active/disabled/loading đầy đủ.
- Dùng một thư viện icon sẵn có; nếu chưa có có thể thêm `lucide-react` sau khi kiểm tra package. Không dùng emoji thay toàn bộ icon. Icon-only button có accessible name.
- Bìa truyện nhất quán tỷ lệ 2:3, object-fit cover, có placeholder nội bộ khi lỗi. Không kéo méo ảnh. Nội dung chapter dùng tỷ lệ ảnh gốc.
- Dùng line clamp cho tên dài, metadata không đè nhau. Link truyện và chương là các anchor riêng, không lồng nút/link trái HTML semantics.
- Motion tinh tế khoảng 120–200ms; hỗ trợ prefers-reduced-motion. Không dùng animation gây dịch layout hoặc làm chậm đọc truyện.

### 3.3 Responsive

| Viewport    | Container / bố cục                                                                          |
| ----------- | ------------------------------------------------------------------------------------------- |
| >=1280px    | Header đầy đủ; main 2/3 + sidebar 1/3; dải nổi bật 7–8 bìa; cập nhật 2 cột                  |
| 1024–1279px | Main + sidebar khi đủ chỗ; dải nổi bật 5–6 bìa; cập nhật 2 cột nếu text không bị chật       |
| 768–1023px  | Main full width; sidebar chuyển xuống dưới; 4–5 bìa nổi bật; cập nhật 2 cột nếu phù hợp     |
| <768px      | Header gọn + search/drawer; 2–3 bìa trong dải vuốt ngang; cập nhật 1 cột; sidebar dưới main |

Không tràn ngang body ở 360px; chỉ carousel được cuộn ngang có chủ đích. Ưu tiên tính dễ dùng hơn ép số cột.

## 4. Trang chủ — ưu tiên cao nhất (P0)

### 4.1 Wireframe desktop

```text
┌──────────────────────────────────────────────────────────────────────┐
│ HIÊN TRUYỆN          [ Tìm truyện, tác giả...  🔍 ]    ☾   Tài khoản │
├──────────────────────────────────────────────────────────────────────┤
│ Trang chủ | Thể loại ▾ | Xếp hạng ▾ | Tìm truyện | Theo dõi | Lịch sử│
└──────────────────────────────────────────────────────────────────────┘
                         CONTAINER ~1320px
┌─ TRUYỆN NỔI BẬT ─────────────────────────────────────── Xem tất cả ─┐
│ [Bìa 1] [Bìa 2] [Bìa 3] [Bìa 4] [Bìa 5] [Bìa 6] [Bìa 7] [Bìa 8]  │
│  Tên      Tên      Tên      Tên      Tên      Tên      Tên      Tên  │
│  Ch. 23   Ch. 10   Ch. 53   Ch. 21   Ch. 7    Ch. 35   Ch. 14   ... │
└──────────────────────────────────────────────────────────────────────┘
┌─ TRUYỆN MỚI CẬP NHẬT ───────────────┐ ┌─ BẢNG XẾP HẠNG ────────────┐
│ Tất cả | Tranh | Chữ (nếu có)        │ │ Ngày | Tuần | Tháng         │
│ [Bìa] Tên truyện   [Bìa] Tên truyện │ │ 01 [Bìa] Tên truyện          │
│       Ch. 12  5m         Ch. 8   8m│ │ 02 [Bìa] Tên truyện          │
│       Ch. 11  1h         Ch. 7   1h│ │ 03 [Bìa] Tên truyện          │
│       Ch. 10  1d         Ch. 6   1d│ │ ...                          │
│ [Bìa] Tên truyện   [Bìa] Tên truyện │ ├─ THỂ LOẠI ──────────────────┤
│       ...                ...       │ │ [Action] [Fantasy] [...]    │
│             [1] [2] [3] [Tiếp]     │ │ [Đọc gần đây nếu có]        │
└────────────────────────────────────┘ └──────────────────────────────┘
│ Footer: Giới thiệu | Liên hệ | Điều khoản | Quyền riêng tư | Bản quyền│
```

Đây là wireframe chức năng, không phải kích thước pixel cứng. Bắt buộc hiện dải truyện và ít nhất phần đầu danh sách cập nhật trên viewport desktop 1440×900 khi có dữ liệu. Mục tiêu ở 1440×900: header + nav khoảng 104–124px; section nổi bật khoảng 250–310px, tiêu đề cập nhật bắt đầu trước khoảng y=500px; không có khoảng trống lớn. Không đặt banner marketing toàn màn hình trên trang chủ. Nếu giữ tranh minh họa cũ, chuyển xuống giới thiệu hoặc bỏ khỏi homepage; không xóa asset nếu còn dùng.

### 4.2 Header và điều hướng

- Header desktop nền tối, logo chữ Hiên Truyện riêng, ô tìm kiếm rộng khoảng 420–520px, nút đổi sáng/tối và khu vực tài khoản. Nav nền surface, cao khoảng 44–52px. Có thể sticky nav/header nếu không che nội dung; mobile chỉ sticky phần cần thiết.
- Menu: Trang chủ, Thể loại, Xếp hạng, Tìm truyện, Theo dõi/Tủ sách, Lịch sử. Tái sử dụng route hiện có. Không thêm Group/Fanpage nếu chưa có URL thật.
- Dropdown thể loại lấy từ DB/API, lưới nhiều cột trên desktop, drawer trên mobile; đóng khi Escape/click ngoài; keyboard usable. Menu xếp hạng dẫn đến lựa chọn thời gian đã hỗ trợ.
- Search autocomplete: gõ từ 2 ký tự, debounce khoảng 300ms, tối đa 6–8 gợi ý có thumbnail/tên/tác giả nếu có. Hủy request cũ hoặc bỏ response lỗi thời; Enter chuyển trang kết quả; Arrow Up/Down, Escape và focus hoạt động. Không fetch toàn bộ database về client.
- Tài khoản: hiện đăng nhập/đăng ký khi chưa auth, avatar/menu/tủ sách/đăng xuất khi đã auth. Không hiện chức năng admin cho người dùng thường (server vẫn kiểm quyền).

### 4.3 Dải truyện nổi bật / phổ biến

- Nằm ngay dưới nav. Tiêu đề với icon và accent cam/đường kẻ nhẹ. Bìa 2:3, overlay tối cuối ảnh hoặc metadata ngay dưới ảnh, tên tối đa 2 dòng, chương mới nhất, badge khi có dữ liệu. Tránh che phần lớn ảnh bìa.
- Hiển thị 7–8 thẻ desktop rộng, giảm theo viewport. Nút trước/sau, scroll snap/touch; ưu tiên CSS và component hiện có thay thư viện carousel nặng. Không auto-play mặc định; nếu bật phải có pause và reduced motion.
- Nguồn dữ liệu: truyện được biên tập đánh dấu nổi bật hoặc top theo dữ liệu có thật; fallback danh sách mới cập nhật, loại trùng. Nếu fallback, đặt nhãn đúng, không gắn “hot” giả. Có skeleton giữ kích thước, empty state, ảnh fallback.
- Click bìa/tên -> chi tiết; click chương -> reader của chương. Không làm toàn bộ section thành ảnh.

### 4.4 Truyện mới cập nhật

- Main khoảng 65–68% desktop. Hai cột item ngang: bìa khoảng 84×126px, tên, tối đa ba chương mới nhất, thời gian của từng chương. Chiều cao item đồng đều, viền nhẹ hoặc nền trắng theo nhóm. Trên mobile một cột, bìa khoảng 76×114px.
- Sort theo thời điểm chương được xuất bản/cập nhật hợp lệ mới nhất, không dựa vào thời gian sửa metadata truyện. Chỉ hiển thị nội dung đã publish.
- Sắp xếp chương theo thứ tự chương thực tế; hỗ trợ chương số thập phân/ngoại truyện thông qua order hoặc schema hiện có. Không sort chuỗi kiểu `1,10,2`.
- Có filter tất cả/tranh/chữ nếu dữ liệu hỗ trợ; có phân trang thật, mặc định khoảng 20 truyện/trang. Trạng thái filter/page dùng URL để reload/back không mất dữ liệu. Không tải tất cả chapter của mọi truyện chỉ để lấy 3 chương.
- Thời gian tương đối tiếng Việt: vài phút trước, hôm qua... dùng timestamp thực, tooltip ngày giờ tuyệt đối; xử lý SSR/hydration, timezone hiển thị vi-VN/Asia-Ho_Chi_Minh nếu phù hợp. Thiếu timestamp thì không bịa.

### 4.5 Sidebar

- Xếp hạng top 10: thứ hạng, thumbnail nhỏ nếu đủ không gian, tên, metadata/lượt xem thật nếu có. Tab Ngày/Tuần/Tháng (chỉ hiện khoảng thời gian được backend hỗ trợ); không dùng totalViews để giả số liệu theo ngày. Nếu chưa có stats theo kỳ, chỉ hiển thị top tổng và bổ sung stats ở P2.
- Thể loại: tag có link thật, dữ liệu động. Có thể thêm “Đọc gần đây” (chỉ nếu có lịch sử) và “Đã hoàn thành” dựa trên trạng thái thật. Không hiển thị block rỗng vô nghĩa.
- Không chèn quảng cáo giả, popup hay khung social không có URL.

### 4.6 Footer

Logo/tên, mô tả ngắn, link điều hướng, liên hệ, điều khoản, quyền riêng tư và chính sách bản quyền. Không tự bịa pháp nhân/email. Nếu chưa có thông tin pháp lý hoặc liên hệ, ghi nhận cần người vận hành bổ sung trước khi public; link chỉ hiện khi có trang thật. Nút về đầu trang nếu hữu ích.

## 5. Trang tìm kiếm, thể loại, xếp hạng (P1)

- Giữ URL hiện tại; đường dẫn gợi ý `/truyen`, `/the-loai/[slug]`, `/tim-kiem`, `/xep-hang` chỉ dùng khi phù hợp. Không tạo hai route trùng chức năng.
- Danh sách dạng grid bìa 2:3: 6 cột desktop, 4 tablet, 2 mobile hoặc điều chỉnh theo kích thước. Tên, chương gần nhất, trạng thái và loại nội dung nếu có.
- Bộ lọc: từ khóa, thể loại (một/nhiều nếu backend hỗ trợ), trạng thái, loại truyện, sắp xếp mới cập nhật/phổ biến/tên. Có reset filter và tổng kết quả nếu có count thật. Query params ổn định, validate whitelist sort/filter, page/limit giới hạn. Mobile filter drawer có nút áp dụng và xóa.
- Tìm kiếm tiếng Việt có dấu/không dấu; chuẩn hóa `đ/Đ` -> `d`, Unicode, trim và khoảng trắng. Tạo trường search normalized hoặc dùng cơ chế có sẵn. Không đưa raw regex từ user vào Mongo; escape input, giới hạn độ dài; ưu tiên tìm kiếm index/prefix hoặc full-text phù hợp. Mongo local không mặc định có Atlas Search.
- Trang xếp hạng phải có phân trang/thời gian được hỗ trợ, thứ hạng đúng theo dataset, tie-break ổn định. Không chế số view để UI trông đông truyện.
- Loading, không có kết quả, lỗi API có nút thử lại. URL filter chia sẻ được và back/forward hoạt động.

## 6. Trang chi tiết truyện (P1)

- Breadcrumb Trang chủ > thể loại (nếu phù hợp) > tên truyện; H1 tên truyện. Desktop bìa khoảng 200–240px ngang, metadata bên cạnh; mobile bố cục gọn và CTA dễ chạm.
- Metadata thực: tên khác, tác giả, thể loại link, trạng thái, loại nội dung, cập nhật, lượt xem, theo dõi, đánh giá (chỉ nếu có hệ thống thật). Không ép hiển thị trường không có dữ liệu.
- CTA: Đọc từ đầu, Đọc mới nhất, Đọc tiếp (nếu có progress), Theo dõi/Bỏ theo dõi. Guest được chuyển đến login với return URL an toàn hoặc dùng local nếu chức năng hiện có hỗ trợ; không giả thành công.
- Mô tả có mở rộng/thu gọn, sanitize nếu HTML. Danh sách chương gồm tên/số chương, thời gian, tìm theo số/tên, thứ tự mới/cũ; phân trang hoặc tải thêm với truyện nhiều chương. Chương chưa publish không hiển thị công khai.
- Truyện tương tự: cùng thể loại, loại trừ chính truyện, không random thiếu kiểm soát; khối bình luận/đánh giá nếu có API hoặc triển khai P2. Có empty/error/404 thật, không render màn trắng.

## 7. Trang đọc truyện (P1 — chức năng cốt lõi)

- Dùng route chapter hiện có, URL riêng có thể bookmark; breadcrumb, tên truyện, tên chương; nút chương trước/sau, chọn chương nhanh, trở về danh sách chương. Điều hướng trên/dưới nội dung; disabled ở đầu/cuối, không tạo URL chapter không tồn tại. Không tính chương tiếp theo bằng +1 cứng.
- Truyện tranh: ảnh chapter theo thứ tự, giữ aspect ratio, width 100% tối đa khoảng 900–1100px tùy ảnh; nền reader tùy theme. Lazy-load ảnh sau vùng đầu, reserve kích thước nếu biết, ảnh lỗi cho retry từng ảnh. Không fetch hết hàng trăm ảnh lập tức. Không áp dụng object-fit cover/crop cho nội dung trang truyện. Chế độ cuộn dọc mặc định, chế độ từng trang chỉ khi có đủ dữ liệu và test.
- Truyện chữ: giữ renderer hiện có hoặc dùng nội dung đã sanitize; max-width khoảng 760–820px, cỡ chữ mặc định 18–20px, line-height 1.8–2, điều chỉnh 14–28px, theme sáng/tối/sepia nếu phù hợp. Không ép truyện chữ thành hình ảnh. Giữ các đoạn, tiêu đề, ngắt dòng hợp lý.
- Toolbar gọn, có thể ẩn khi đọc; mobile không che nội dung, có safe-area. Keyboard previous/next chỉ khi không đang nhập liệu và không xung đột browser; thao tác qua button có label.
- Lưu lịch sử khi thực sự đọc; lưu chapter và vị trí cuộn/page index, debounce/throttle, khôi phục đúng vị trí. Không ghi mỗi sự kiện scroll. Guest lưu local theo phiên bản schema, user đăng nhập đồng bộ API nếu có; xung đột dùng updatedAt hợp lệ, không ghi dữ liệu của user khác. Nút đánh dấu/đọc tiếp hoạt động.
- Báo lỗi chương: loại lỗi, ghi chú ngắn, gửi server nếu hỗ trợ; không báo đã gửi khi chưa có API.
- Đảm bảo không chặn thao tác mặc định của browser, không thêm anti-copy/anti-debug, không inject script ngoài không rõ nguồn.

## 8. Tài khoản, thư viện, quản trị (P2, sau khi P0/P1 ổn định)

- Tái sử dụng auth/session hiện tại. Đăng ký, login, logout, reset password nếu đã hỗ trợ; nếu có email dev, không tự bật gửi mail production. Validate server, hash password bằng thư viện an toàn hiện có, rate limit, cookie HttpOnly/SameSite/Secure trong HTTPS theo kiến trúc. Không lưu password plaintext hoặc secret/token nhạy cảm trong localStorage.
- Tủ sách: truyện theo dõi, trạng thái chương mới nếu có dữ liệu, đọc tiếp, bỏ theo dõi; lịch sử: thời điểm, chương đã đọc, xóa từng mục hoặc xóa tất cả có xác nhận. Nếu guest lưu local, phân vùng dữ liệu khi đổi tài khoản.
- Thông báo chương mới trong app là tùy chọn sau khi follow hoạt động; không thêm push/email spam.
- Bình luận, đánh giá nếu triển khai: validate độ dài, escape/sanitize nội dung, kiểm quyền sửa/xóa, chống spam, phân trang, báo cáo; đánh giá 1–5 mỗi tài khoản/truyện với unique index. Không hiển thị điểm giả.
- Admin nếu chưa có: dashboard dữ liệu thật, quản lý truyện, thể loại, chương, ảnh/nội dung, trạng thái draft/published, preview, người dùng theo role, báo cáo; có validation và xác nhận khi thao tác phá hủy. Không công khai admin registration. Server kiểm tra quyền từng request; không chỉ ẩn menu.
- Upload chỉ qua cơ chế lưu trữ được phép, kiểm MIME/kích thước/số lượng/path, giới hạn tải, không cho upload script hoặc dùng tên file người dùng trực tiếp làm đường dẫn. Không tự thuê dịch vụ lưu trữ. File chapter có thứ tự và URL an toàn.

## 9. Kiến trúc frontend và dữ liệu

### 9.1 Component và cấu trúc tham khảo

Chỉ tổ chức theo cấu trúc này khi phù hợp với codebase; không ép chuyển thư mục/routing hoặc tạo tất cả file nếu đã có component tương đương.

```text
web_doc_chuyen/
  src/
    app/                    # nếu repo dùng App Router; giữ Pages Router nếu đang dùng
    components/
      layout/               # Header, MainNav, MobileMenu, Footer, Container
      stories/              # StoryCard, StoryCover, PopularCarousel, UpdatedStoryItem
      rankings/             # RankingPanel, RankingItem
      search/               # SearchBox, SearchSuggestions, FilterBar
      reader/               # ChapterNavigation, ComicReader, TextReader, ReaderSettings
      common/               # SectionHeading, Skeleton, EmptyState, ErrorState, Pagination
    lib/                    # HTTP client/server fetch, formatters, route helpers
    hooks/                  # hook tương tác dùng lại
    types/                  # DTO/domain types hoặc shared package hiện có
  public/                   # logo gốc, fallback tự tạo, asset được phép
  tests/                    # test hiện có + test nâng cấp
  docs/upgrade-progress.md  # tiến độ do Codex duy trì
```

- Một HTTP client/adapter nhất quán cho frontend; server fetch dùng URL theo kiến trúc, client dùng relative URL nếu proxy cùng origin. Không hardcode localhost trong production component. Không dùng `NEXT_PUBLIC_` cho DB URI hoặc secret. Nếu gọi API cross-origin, cấu hình CORS đúng origin dev/prod và credentials khi cần; không mở `*` với credentials.
- Tách domain type khỏi API DTO nếu cần adapter; tránh `any`; validate runtime dữ liệu không tin cậy bằng thư viện hiện có (ví dụ Zod nếu có). Error boundary và loading boundary theo router hiện tại.
- Không dùng Redux, Redis, microservices hoặc thư viện UI khổng lồ chỉ để làm mới giao diện; thêm dependency khi giải quyết vấn đề thực và tương thích. Ưu tiên native CSS/Tailwind, React state hoặc state management hiện có.

### 9.2 MongoDB — tương thích schema hiện tại

Các trường dưới đây là mô hình logic đề xuất, không phải yêu cầu rename collection hoặc migration ngay. Map chúng sang model thực tế; chỉ thêm trường/index khi cần thiết. Nếu DB đã có dữ liệu phải giữ nguyên; migration additive có dry run, kiểm tra duplicate trước unique index và xác nhận riêng cho thay đổi nguy hiểm. Tận dụng driver/Mongoose đang sử dụng.

| Entity                   | Trường logic chính                                                                                                                                          | Index/quan hệ cần xem xét                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Story                    | id, slug, title, alternateTitles, author, description, cover, genres, contentType, status, publicationStatus, lastChapterAt, featured, createdAt, updatedAt | slug unique nếu dữ liệu sạch; publicationStatus + lastChapterAt; genre + publicationStatus; search normalized |
| Chapter                  | id, storyId, slug/key, title, numberLabel, sortOrder, pages hoặc textContent, publicationStatus, publishedAt                                                | unique storyId + chapter key; storyId + status + sortOrder; storyId + status + publishedAt                    |
| Genre                    | id, name, slug                                                                                                                                              | slug unique nếu phù hợp                                                                                       |
| User                     | id, username/email, role, passwordHash hoặc auth reference                                                                                                  | unique theo auth hiện có                                                                                      |
| Follow                   | userId, storyId, createdAt                                                                                                                                  | unique userId + storyId                                                                                       |
| ReadingProgress          | userId, storyId, chapterId, position, updatedAt                                                                                                             | unique userId + storyId; userId + updatedAt                                                                   |
| StoryViewDaily (nếu cần) | storyId, day, count                                                                                                                                         | unique storyId + day; day + count, xem query plan                                                             |
| Comment/Rating/Report    | userId, targetId, content/value/status, timestamps                                                                                                          | index theo target + createdAt; rating unique theo user + story                                                |

- Lưu timestamp UTC; timezone chỉ khi hiển thị và xác định ngày xếp hạng (quy định nhất quán, ví dụ Asia/Ho_Chi_Minh). Đừng đổi kiểu dữ liệu thời gian cũ tùy tiện.
- Tận dụng pagination và projection, tránh N+1 queries; homepage có thể dùng aggregate theo lô hoặc denormalize latestChapters tối đa 3 với quy tắc cập nhật rõ ràng. Không load toàn bộ nội dung chapter khi chỉ cần danh sách.
- Kết nối Mongo dùng URI server-side lấy từ env thực tế. Tái sử dụng connection/pool, xử lý timeout/error; với Next hot reload tránh tạo connection mới mỗi request nếu có thể. MongoDB Compass là GUI, cần mongod local/DB service thực sự đang chạy; kiểm tra host/port/database đúng với Compass. Không tự đổi sang Atlas hoặc giả định URI đang là localhost.
- Chỉ số lượt đọc: định nghĩa view hợp lý, atomic increment, giới hạn lặp/retry nếu có thể, không tính mỗi image request. Xếp hạng theo kỳ dùng thống kê thật, không suy diễn từ total count. Không log dữ liệu nhạy cảm của người đọc.

### 9.3 API contract (tham khảo, giữ endpoint thực tế nếu có)

| Method     | Endpoint gợi ý                                            | Mục đích                                                                       |
| ---------- | --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| GET        | `/api/home`                                               | Nổi bật, truyện mới cập nhật, top nếu hỗ trợ; hoặc dùng các API sẵn có theo lô |
| GET        | `/api/stories?q=&genre=&status=&type=&sort=&page=&limit=` | Tìm kiếm/lọc/phân trang                                                        |
| GET        | `/api/stories/:slug`                                      | Chi tiết truyện public                                                         |
| GET        | `/api/stories/:slug/chapters?page=&limit=&order=&q=`      | Danh sách chương, không payload nội dung                                       |
| GET        | `/api/stories/:slug/chapters/:chapterKey`                 | Nội dung chương + thông tin prev/next                                          |
| GET        | `/api/genres`                                             | Thể loại                                                                       |
| GET        | `/api/rankings?period=week&limit=10`                      | Xếp hạng thật theo kỳ được hỗ trợ                                              |
| GET        | `/api/me/follows`                                         | Tủ sách người đăng nhập                                                        |
| PUT/DELETE | `/api/me/follows/:storyId`                                | Theo dõi/bỏ theo dõi idempotent                                                |
| GET        | `/api/me/history`                                         | Lịch sử của chính người dùng                                                   |
| PUT/DELETE | `/api/me/history/:storyId`                                | Ghi tiến độ/xóa một mục                                                        |
| POST       | `/api/reports`                                            | Báo lỗi nếu hỗ trợ                                                             |

Không thay đổi contract cũ mà không cập nhật caller và test. Nếu đã có endpoints tương đương, dùng chúng; không tạo `/api/home` bắt buộc nếu server component có thể lấy dữ liệu hiệu quả. Ví dụ dạng response nếu cần thiết kế API mới (không ép thay response cũ):

```json
{
  "data": [
    {
      "id": "...",
      "slug": "...",
      "title": "...",
      "coverUrl": "...",
      "latestChapters": [{ "id": "...", "label": "12", "publishedAt": "..." }]
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
}
```

JSON trên chỉ minh họa cấu trúc; giá trị thật phải nhất quán với dữ liệu. Status 400 input sai, 401 chưa đăng nhập, 403 không quyền, 404 không có/không public, 429 giới hạn, 500 lỗi nội bộ với message an toàn. Đừng trả stack trace/URI/token cho browser. Limit ví dụ 1–50 (điều chỉnh theo endpoint), whitelist sort và filter. Kiểm tra ID/slug/query/body; không spread request body thẳng vào Mongo filter/update. Nếu có API public write, CSRF/rate-limit theo mô hình auth. Cache public dữ liệu phù hợp phiên bản Next.js; dữ liệu cá nhân không shared-cache.

## 10. SEO, hiệu năng, bảo mật, khả năng truy cập

- Homepage và mỗi trang truyện/chương có metadata title/description riêng, canonical đúng base URL đã cấu hình, OpenGraph bìa được quyền sử dụng. Không bịa domain production. Sitemap chỉ route public đã publish; robots.txt chặn khu vực private/admin và môi trường dev/staging theo cấu hình. Không xem robots là bảo mật. Thêm structured data phù hợp dữ liệu thực (ví dụ BreadcrumbList), không giả rating.
- Dùng next/image hoặc giải pháp hiện tại cho thumbnail, chỉ allowlist remote hosts cần thiết. Không cấu hình wildcard nguy hiểm hoặc proxy ảnh tùy ý gây SSRF; chapter ảnh dài phải kiểm tra tương thích và tải hiệu quả. Chỉ ưu tiên preload/LCP cho ảnh cần thiết; lazy-load phần dưới fold. Giảm CLS bằng kích thước/ratio. Dùng responsive sizes hợp lý, tránh font/image thừa.
- Homepage không chờ các block không thiết yếu nếu có thể render song song/Suspense; lỗi sidebar không làm sập toàn trang. Cache/revalidate dữ liệu public trong khoảng hợp lý theo yêu cầu cập nhật; invalidate khi publish chapter. Không dùng cache chung cho user-private routes.
- Mục tiêu kiểm thử production build: LCP <=2.5s, CLS <=0.1, INP <=200ms ở điều kiện thiết bị/mạng phù hợp; Lighthouse mobile Performance >=85, Accessibility >=95, SEO >=90 trên homepage có dữ liệu nếu môi trường cho phép. Đây là mục tiêu, không được báo đạt nếu chưa đo. Ghi điều kiện đo và kết quả thật; tối ưu lỗi chính, không hy sinh tính năng chỉ để đạt điểm.
- Semantic landmarks, một H1 rõ ràng, label form, alt phù hợp (ảnh trang truyện có alt theo thứ tự), focus visible, skip link, keyboard nav, reduced motion. Không bẫy focus ngoài dialog, dialog/drawer quản lý focus đúng. Dark mode lưu preference, không flash mạnh hoặc hydration warning.
- Chống XSS/NoSQL injection/CSRF/IDOR, kiểm role/ownership server-side, sanitize nội dung giàu định dạng, kiểm redirect nội bộ, giới hạn body/query/uploads. Không log secrets. Security headers phù hợp, không bật CSP tùy tiện làm hỏng reader/auth; test trước.
- Trang 404, error, loading, empty state tử tế; mất mạng có retry và thông báo rõ. Không nuốt lỗi bằng catch rỗng hoặc fake dữ liệu để che lỗi backend.

## 11. Kiểm thử và Definition of Done

Dùng test runner và Playwright config có sẵn. Không thay test để làm xanh giả tạo. Tạo fixture nhỏ tự viết hoặc có quyền sử dụng trong môi trường test tách biệt; không chạy destructive tests vào DB thật. Nếu dữ liệu thật ít, UI vẫn phải hoạt động khi chỉ có 1–2 truyện hoặc không có truyện. Nếu seed fixture cần, dùng explicit dev/test command, idempotent và không drop collection.

- Unit/integration: formatter thời gian, chuẩn hóa tìm kiếm tiếng Việt, chapter ordering (1, 2, 2.5, 10 và ngoại truyện), pagination/filter, API validation, follow idempotent, auth/ownership, progress nếu đã triển khai.
- E2E: mở homepage -> click bìa -> chi tiết -> chọn chapter -> reader -> next/prev -> quay lại; search tên có/không dấu; filter và reload/back; dark mode; login và theo dõi nếu môi trường hỗ trợ; đọc tiếp; 404; API lỗi có retry; người dùng thường không truy cập được admin.
- Visual: chụp ảnh homepage ở 1440×900, 1024×768, 768×1024, 390×844 và kiểm tra thêm 360px; light/dark, trang chi tiết và reader. Có thể lưu screenshot ở `test-results` hoặc thư mục artifact phù hợp, không commit bí mật. Dùng browser/Playwright thật, không chỉ đọc code. Kiểm tra bìa không méo, không overlap, không body overflow, section cập nhật nằm trên fold desktop, menu/search thao tác được.
- Kiểm tra console/network: không lỗi hydration, uncaught exception, HTTP 500 do thay đổi, request lặp vô hạn, lỗi ảnh hàng loạt. Nếu API/DB thiếu, ghi lỗi và không coi đó là pass.
- Chạy scripts thật tương ứng lint/typecheck/test/build, cả frontend/backend nếu có và có quyền truy cập. Không tạo report “passed” khi chưa chạy.

Tiêu chí bắt buộc P0: bỏ hero lớn khỏi trang chủ; header/nav mới; truyện nổi bật; danh sách mới cập nhật; sidebar xếp hạng/thể loại với dữ liệu đúng; responsive; giữ link và backend hoạt động; loading/empty/error. P1: search/filter/detail/reader dùng được từ homepage đến chapter, không mất tính năng cũ. P2: các chức năng tài khoản/quản trị được bổ sung an toàn theo khả năng môi trường. Mỗi phase chỉ đánh dấu xong khi đạt tiêu chí và đã kiểm thử phần có thể chạy.

## 12. Trình tự triển khai — không làm mọi thứ trong một lần sửa lớn

### Phase 0 — Khảo sát và ổn định nền

- [ ] Xác định frontend/backend root, versions, routing, data flow, CSS, auth, model, trạng thái Git.
- [ ] Đọc env example và kiểm API/DB (không in secrets), baseline lint/build/test; liệt kê blocker.
- [ ] Tạo `docs/upgrade-progress.md`: route map, component map, API/schema map, lệnh chạy thực tế, tiến độ và checklist.
- [ ] Nếu gặp Internal Server Error: đọc log terminal backend/Next, xem status network, kiểm env/API base URL/DB connection và stack server, sửa nguyên nhân trước. Không che lỗi bằng try/catch hoặc mock production.

### Phase 1 — P0: Design system + trang chủ

- [ ] Theme/tokens/font/container/button/common states.
- [ ] Header/nav/search UI, mobile drawer, theme toggle; dùng route có thật.
- [ ] PopularCarousel + StoryCover + UpdatedStoryItem + RankingPanel + GenrePanel.
- [ ] Kết nối dữ liệu hiện có, bổ sung API tối thiểu nếu thiếu, pagination/loading/error.
- [ ] Bỏ hero lớn, kiểm bố cục desktop/mobile, chụp screenshot, test homepage và liên kết. Giữ asset cũ nếu còn dùng.

### Phase 2 — P1: Luồng tìm và đọc truyện

- [ ] Autocomplete, search, genre, rankings, filters, pagination thật.
- [ ] Chi tiết truyện, tìm/sort chương, CTA và truyện liên quan.
- [ ] Reader theo loại nội dung, chapter navigation, reader settings, lưu tiến độ theo kiến trúc.
- [ ] E2E homepage -> detail -> chapter; test lỗi và responsive; đảm bảo URL cũ không hỏng.

### Phase 3 — P2: Tài khoản và tính năng cộng đồng/quản trị

- [ ] Hoàn thiện auth hiện có, follow/history/sync, quyền truy cập.
- [ ] Ranking theo kỳ với dữ liệu thật nếu chưa có; comment/rating/report có kiểm quyền nếu phù hợp.
- [ ] Admin CRUD, publish workflow, upload an toàn nếu chưa có; không phá dữ liệu cũ.
- [ ] Kiểm thử auth/ownership/validation, test với DB riêng. Không deploy thật.

### Phase 4 — Hoàn thiện chất lượng

- [ ] SEO, a11y, responsive, performance, security; đo thực tế nếu có công cụ.
- [ ] Build production, lint/typecheck/test cả các dự án liên quan, smoke test.
- [ ] Cập nhật README hướng dẫn Windows/Compass/env example, giải thích config cần người dùng bổ sung.
- [ ] Báo cáo file thay đổi, tính năng hoàn tất, kết quả test, blocker, phần còn lại, lệnh chạy chính xác.

**Cách làm việc:** chạy Phase 0 rồi Phase 1 trong lượt đầu tiên, ưu tiên giao diện homepage hoàn chỉnh có dữ liệu. Nếu đủ ngữ cảnh và các test ổn định, tiếp tục Phase 2 trở đi; không dừng ở kế hoạch. Nếu giới hạn context/tool hoặc môi trường chưa chạy được, ghi checkpoint trong `docs/upgrade-progress.md` (không ghi secret), gồm file đã sửa, lệnh/test thật, việc tiếp theo cụ thể. Lượt Codex kế tiếp đọc checkpoint rồi tiếp tục; không làm lại phase đã đạt.

## 13. Lệnh vận hành Windows (Codex phải xác minh trước khi dùng)

Mở terminal đúng thư mục chứa package.json của từng app. Ví dụ nếu đang ở workspace cha:

```powershell
cd web_doc_chuyen
node -v
npm.cmd -v
npm.cmd run
# Nếu thiếu node_modules và có package-lock.json đồng bộ:
npm.cmd ci
npm.cmd run dev
```

Nếu có backend Node.js riêng, mở terminal thứ hai, `cd` đúng thư mục backend phát hiện từ workspace, chạy scripts phù hợp. Không đoán port hoặc tên thư mục backend. Nếu port bị chiếm, xác định process trước; không kill process tùy tiện. MongoDB local: mở Compass, kiểm tra DB connection thực; service MongoDB phải chạy nếu dự án dùng local. Không cài lại MongoDB nếu kết nối đang hoạt động. `.env.local` và env backend phải khớp `.env.example`/code; không dán URI có password vào báo cáo.

Các lệnh kiểm tra ví dụ — chỉ chạy script thực sự có trong package.json, hoặc công cụ đã cài tương đương:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
# Nếu có Playwright trong repo và cấu hình test an toàn:
npx.cmd playwright test
```

Nếu `npm.cmd ci` lỗi lockfile/package.json không khớp, đọc log và giải quyết đồng bộ có kiểm soát; không xóa lockfile hoặc node_modules theo thói quen. Nếu lỗi execution policy, dùng npm.cmd thay vì thay chính sách toàn hệ thống. Không đổi `NODE_ENV`/tắt bảo mật chỉ để qua build. Báo command, exit status và nguyên nhân thật.

## 14. Mẫu báo cáo sau mỗi lượt Codex

```markdown
## Tiến độ

- Phase đang thực hiện:
- Phần đã hoàn thành:
- Route/component/API/schema đã thay đổi:
- File thay đổi và mục đích:
- Kiểm tra đã chạy + kết quả thật (pass/fail/not run):
- Screenshot nếu đã chụp:
- Lỗi cũ phát hiện / lỗi còn lại / blocker:
- Lệnh chạy frontend và backend (đã xác minh):
- Bước tiếp theo cụ thể:
```

## 15. Chỉ thị bắt đầu thực hiện

Bạn là senior full-stack engineer kiêm UI/UX designer. Hãy đọc toàn bộ tài liệu này, kiểm tra workspace đang mở, xác định chính xác thư mục `web_doc_chuyen` và backend liên quan. Sau đó bắt đầu thực hiện Phase 0 và Phase 1 bằng cách sửa trực tiếp source code, ưu tiên trang chủ Hiên Truyện với bố cục cổng đọc truyện chuyên nghiệp như đã đặc tả. Đừng tạo project mới. Đừng chỉ trả lời cách làm. Đừng xóa dữ liệu cũ. Đừng sao chép nội dung TruyenQQ. Khi hoàn thành, chạy kiểm thử, chụp screenshot nếu có thể, ghi tiến độ để các lượt sau tiếp tục Phase 2–4. Nếu có blocker, xử lý phần có thể làm và báo rõ phần không thể kiểm chứng.
