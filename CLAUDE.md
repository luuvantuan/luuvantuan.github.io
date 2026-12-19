# CLAUDE.md — đọc trước khi làm việc trong repo này

Repo của trang **luuvantuan.com** (Astro, GitHub Pages). Đây là trang riêng, tách khỏi web học `hoc.luuvantuan.com` (repo `luuvantuan/membership-site`). Quy tắc viết blog nằm trong AGENTS.md (nạp bên dưới).

@AGENTS.md

## Cách làm việc với anh Tuấn
- Trả lời bằng tiếng Việt, gọi anh là "anh", xưng "em". Viết ngắn, nói kết quả trước.
- Máy anh: thư mục `C:\luuvantuandotcom\luuvantuan-blog`. Trước khi làm: `git checkout main` rồi `git pull`.
- Đẩy lên `main` là GitHub Actions tự dựng và đưa lên web (khoảng 1 phút). Ngoài ra web tự dựng lại mỗi ngày lúc 00:05 giờ Việt Nam (cron `5 17 * * *` UTC) để bài hẹn giờ hiện ra.
- Kiểm trước khi đẩy: `npm ci` rồi `npm run build`.
- Chỉ commit file của đợt việc đó, không `git add -A`. Không đưa mật khẩu, key bí mật, token vào chat, file hay commit.
- Không đổi cấu trúc bảng hay dữ liệu thật trên Supabase khi anh chưa đồng ý.
- Cuối mỗi đợt việc: cập nhật mục "Tình hình hiện tại" bên dưới, commit cùng đợt đó, để Claude ở mọi nơi (web, terminal trên máy anh) biết đang làm gì.

## Quy tắc anh đặt (giữ lâu dài)
- **Nhạc:** không lưu, không tải file nhạc có bản quyền. Chỉ nhúng trình phát chính thức, từ tài khoản chính chủ. Anh dặn (13/12/2026): không dùng NCS nữa, lấy nhạc Âu Mỹ trên SoundCloud, chạy ẩn, bấm một cái là đổi bài.
- **Game:** tự làm, không chép game có sẵn (không Mario, không Battle City: không dùng tên, nhân vật, hình, nhạc, màn chơi của họ).
- **Ảnh:** chỉ ảnh của anh hoặc ảnh giấy phép tự do (Unsplash, Pexels, Wikimedia).
- **Quyền duyệt lưu bút** kiểm ở Supabase (RLS + hàm `public.is_admin()`), không dựa vào việc ẩn nút trên trang. Trang công khai chỉ dùng publishable key; không bao giờ đưa service_role key vào mã chạy trên trình duyệt.

## Tình hình hiện tại (cập nhật 19/12/2026)

### Bỏ hẳn Vercel (19/12/2026, anh dặn "chuyển từ Vercel qua Supabase", giữ giao diện cũ)
- Trang này không còn gọi máy chủ nào trên Vercel (hoc.luuvantuan.com đã thành trang tĩnh nên các `/api/...` cũ chết, làm anh không vào được /admin: đăng nhập Supabase xong thì kẹt ở bước tải bài).
- Thay bằng 2 hàm Supabase (Edge Functions, project `gncrtwkdjihtwyfnudxw`, `verify_jwt = false`, hàm tự kiểm quyền). Mã ở `supabase/functions/`:
  - `blog-admin`: cầu nối GitHub cho /admin (viết, sửa, xoá bài, ảnh, cài đặt). Chỉ admin `is_admin` + aal2. GitHub token cất ở Storage riêng tư `blog-admin/github-token.txt` (đã có sẵn từ trước, không phải nhập lại). `PROXY` trong `public/admin/admin.js`.
  - `luu-but`: `/moi` báo email lưu bút mới (Guestbook.astro gọi sau khi khách gửi, `data-notify`), `/gui-thu` trả lời và thư hàng loạt từ /admin, `/huy-thu?t=` huỷ nhận thư. Trang huỷ: `src/pages/huy-thu.astro` (`/huy-thu/?t=`).
  - Triển khai lại hàm: dùng công cụ Supabase (MCP `deploy_edge_function`, gửi kèm `../_shared/common.ts`) hoặc trên máy anh `supabase functions deploy blog-admin --no-verify-jwt` (cần Supabase CLI).
- **Gửi thư cần SMTP trong Supabase** (anh tự nhập, không dán vào chat): Supabase → Edge Functions → Secrets, thêm `SMTP_HOST` (smtp.gmail.com), `SMTP_PORT` (465), `SMTP_USER` (gmail gửi thư), `SMTP_PASS` (mật khẩu ứng dụng Gmail 16 ký tự), `MAIL_FROM` (tuỳ chọn). Chưa nhập thì lưu bút vẫn gửi và duyệt bình thường, chỉ không có email.
- Viết blog vẫn lưu bài thành file Markdown trong repo (giữ SEO, bài cũ còn nguyên), không chuyển bài vào bảng Supabase.
- Chưa thử: gọi 2 hàm từ trình duyệt thật (máy đám mây không vào được supabase.co); đã chạy thử trên máy đám mây bằng Deno (kiểm kiểu, CORS, chặn khi chưa đăng nhập).

### Đã làm và đang chạy
- **Trang Quản trị trên điện thoại (14/12, anh bảo đưa lên):** màn hình hẹp (≤800px) menu hiện hết thành 3 cột, có biểu tượng, không phải kéo ngang, không nút ☰ (anh dặn). Máy tính giữ cột menu trái. Kéo xuống qua menu thì chỉ còn một thanh mỏng dính trên cùng ghi mục đang mở (`#nav-mini`, hàm `bindMiniNav`), bấm vào để cuộn lên lại menu (anh dặn). Nút "Xem web" mở ngay trong trang, không mở cửa sổ mới. Mã ở `public/admin/admin.css` (mục "Màn hình hẹp") và hàm `shell` trong `public/admin/admin.js`. Đã chụp thử khung 360/390px; **chưa thử trên điện thoại thật.**
- **Mục "⚙ Quản trị" trên menu (14/12, anh bảo đưa lên):** link tới `/admin/` trong `src/layouts/Base.astro` (`[data-admin-link]`, ẩn sẵn). Chỉ khi trình duyệt có phiên `/admin` (localStorage `lvt-admin-auth`) mới tải `/admin/vendor/supabase.min.js`, kiểm đủ 2 lớp (aal2) và `rpc is_admin`; đúng thì hiện. Khách không tải gì thêm. Chỉ là lối tắt, quyền thật vẫn do /admin và Supabase kiểm. Đã thử 4 trường hợp bằng jsdom + supabase-js thật; **chưa xem trên trình duyệt thật.**
- **Giao diện "thế giới 9x"** (pha tuổi thơ 9x Việt Nam và web thập niên 1990): cửa sổ kiểu Windows 98, thanh taskbar, đồng hồ, bộ đếm lượt ghé, chữ chạy. Menu và chân trang lấy từ `src/data/settings.json` (sửa ở /admin → Cài đặt), dùng các mục chức năng thay cho link mạng xã hội. 5 ngôn ngữ: vi, en, zh-hans, zh-hant, es (chữ giao diện 9x ở `src/truongxua.ts`, `src/retro.ts`).
- **Lưu bút kiểu trường xưa** (`src/components/Guestbook.astro`): khách ghi lời nhắn vào bảng Supabase `luu_but` (dùng chung project với web học), mặc định `approved=false`, chỉ hiện khi đã duyệt. Không còn ô email/mật khẩu hay nút đăng nhập ở trang công khai.
- **Liên lạc trong Lưu bút, chỉ admin thấy (16/12, anh bảo "lên đi"):** form theo thứ tự anh dặn: Tên, Số điện thoại, Email, Link (blog/Facebook/Instagram, một ô), Lời nhắn, ô "Nhận thư từ Tuấn" (không tick sẵn). Tên, SĐT, email, link, lời nhắn đều **bắt buộc** (anh dặn); trên Supabase có trigger `luu_but_bat_buoc` chặn lưu bút mới thiếu liên lạc (lưu bút cũ không bị ảnh hưởng). Link gõ thiếu `https://` thì tự thêm. Cột `email`, `phone`, `link`, `nhan_thu` của `luu_but`: khách (anon) và thành viên chỉ được GHI, không đọc được; `token`, `huy_thu_at` chỉ server đụng. Admin đọc qua hàm `public.luu_but_lien_lac(ids)` (`is_admin()` + aal2; hàm cũ `luu_but_lien_he` để nguyên, không dùng). SQL: `supabase/2026-12-16-luu-but-lien-he.sql`, `supabase/2026-12-16-luu-but-gui-thu.sql` (đã chạy).
- **Quản trị → Lưu bút (16/12):** mỗi lưu bút hiện SĐT, email, link, nhãn Nhận thư / Đã huỷ; nút "✉ Trả lời qua email" (gõ tại chỗ, gửi tới email người đó), "💬 Zalo" (mở zalo.me/<số>), "👤 Facebook/Instagram/Mở link". Khung "📨 Gửi thư cho mọi người": chỉ người tick nhận thư, lưu bút đã duyệt, chưa huỷ; đếm trước, hỏi xác nhận, gửi dần, có link huỷ nhận. `{ten}` = tên người nhận. Thư do hàm Supabase `luu-but/gui-thu` gửi (19/12, trước đây ở Vercel). Mã: `guestbookMail`, `bindGuestbookMail`, `contactHtml` trong `public/admin/admin.js`. Thư báo lưu bút mới vẫn chỉ có tên. **Chưa gửi thử thư thật, chưa xem trang admin bằng tài khoản thật.**
- **Kiểm lời nhắn Lưu bút (16/12, anh dặn "ít nhất 100 kí tự không bao gồm icon, phải có nghĩa, không spam"):** đếm ký tự sau khi bỏ mã mặt cười và emoji (bộ đếm "x/100" dưới ô). Chặn: dưới 100 ký tự; link, email, số điện thoại trong lời nhắn; từ khoá cờ bạc, quảng cáo; một chữ lặp 5 lần liền (aaaaa) hoặc một dấu lặp 12 lần; ít chữ (số, ký hiệu); viết hoa gần hết; dưới 12 từ hoặc lặp vài từ; gõ bừa bàn phím; lời nhắn trùng lời đã có; cùng email hoặc SĐT gửi lại trong 10 phút hoặc quá 3 lần một ngày; cả trang quá 30 lưu bút trong 10 phút. Báo lỗi rõ theo 5 thứ tiếng (`gbRules` trong `src/truongxua.ts`). Luật ở `public/kiem-loi-nhan.js` và Supabase kiểm lại y hệt (`public.luu_but_loi_nhan_loi`, trigger `luu_but_kiem_loi_nhan`, SQL `supabase/2026-12-16-luu-but-loi-nhan.sql`, đã chạy): sửa luật thì sửa cả hai. Không có máy nào hiểu hết nghĩa; anh duyệt tay vẫn là bước cuối. Chưa dùng AI kiểm (cần key Anthropic còn tiền).
- **Mặt cười trong Lưu bút (15/12):** `public/mat-cuoi.js`, 30 hình pixel tự vẽ (mặt cười, hoa hồng `@};-`, quà, bánh…; không dùng hình của Yahoo), gõ mã `:)` `:D` `=))`… hoặc bấm chọn; lời nhắn vẫn lưu dạng chữ. Sửa file này thì thêm/tăng `?v=` ở thẻ script.
- **Duyệt lưu bút trong Quản trị:** `https://luuvantuan.com/admin/#/luu-but` (`public/admin/admin.js`, `renderGuestbook`): tab Chờ duyệt / Đã duyệt / Tất cả, nút Duyệt / Ẩn / Xoá, số chờ duyệt trên menu trái và ở Tổng quan. Đăng nhập admin = email + mật khẩu + Authenticator.
- **Email báo lưu bút mới:** sau khi khách gửi, trang gọi hàm Supabase `luu-but/moi` (19/12, trước đây là hoc.luuvantuan.com trên Vercel). Gửi một email tới tài khoản admin, tối đa một thư mỗi 10 phút, không gửi trùng. Cần SMTP trong Secrets của Supabase.
- **Góc tuổi thơ** (`src/components/Toys.astro`; anh dặn 15/12/2026: tên góc không có chữ "9x"): bốn game đứng liền nhau (máy tính 1 hàng, điện thoại 2×2); băng cát-xét cỡ đầy đủ, có dòng hướng dẫn bên dưới, trong khung "Lưu Văn Tuấn": bên phải tên, điện thoại thì ngay dưới câu giới thiệu (anh dặn) (`TapeDeck.astro`). "Xe tăng bút bi" (`TankGame.astro`), "Tèo đi hái chuối" (`BrickGame.astro`), "Rắn săn mồi" trên điện thoại phím (`SnakeGame.astro`, thêm 15/12), mở trong cửa sổ bật lên. "Ô ăn quan" chơi với máy (`QuanGame.astro`, thêm 15/12). Sửa `public/game-sound.js` thì tăng số `?v=` ở thẻ script các game. Bấm "Trò chơi" (#choi-game) hiện bảng chọn 4 game (`GameMenu.astro`). **Ô ăn quan, Rắn săn mồi chưa thử trên điện thoại thật.**
- **Cài như ứng dụng điện thoại (PWA, 13/12):** `public/manifest.webmanifest`, `public/icons/`, `public/sw.js` (lấy bản mới trên mạng trước, mất mạng thì dùng bản đã lưu hoặc `offline.html`). **Chưa thử cài trên điện thoại thật.**
- **Âm thanh hai game (13/12):** `public/game-sound.js`, tiếng động và nhạc nền tự soạn bằng Web Audio, có nút 🔊/🔇 nhớ lựa chọn; cát-xét đang phát thì nhạc nền game im. **Chưa nghe thử bằng tai, chưa thử trên điện thoại.**
- **Băng cát-xét chạy ẩn** (`src/components/Cassette.astro`, danh sách `src/data/cat-xet.json`): 44 bài Âu Mỹ (phát ngẫu nhiên) từ tài khoản SoundCloud chính chủ. Bấm băng lần đầu là phát, bấm tiếp là đổi bài, hết bài tự chuyển (SoundCloud Widget API, khung phát đặt ngoài màn hình). Góc dưới phải chỉ có một dòng tên bài, ca sĩ, link SoundCloud và nút tắt (SoundCloud yêu cầu ghi nguồn). **Chưa thử trên điện thoại thật.**
- Đã bỏ: nhạc nền tự phát, mục "Nhạc học trò", 6 bài nhạc học trò, trang `/quan-tri-luu-but`.

### Đang chờ anh
- Nhập SMTP vào Supabase → Edge Functions → Secrets (xem mục "Bỏ hẳn Vercel") để có email lưu bút.
- Xoá project Vercel khi thấy /admin chạy (anh tự xoá).
- **Hồ sơ 9x, trường xưa, album ảnh:** điền vào `src/data/hoso9x.json` (mục trống thì cửa sổ tự ẩn; ảnh đặt ở `public/images/anh-xua/`).
- Thử: gửi một lưu bút, xem có email không, duyệt ở /admin; bấm băng cát-xét trên điện thoại.
