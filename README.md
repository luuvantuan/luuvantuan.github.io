# luuvantuan.com

Blog cá nhân của Lưu Văn Tuấn, làm bằng [Astro](https://astro.build), chạy trên GitHub Pages.

## Làm việc hằng ngày

| Việc | Lệnh |
|---|---|
| Xem blog trên máy (có cả bài nháp) | `npm run dev` rồi mở http://localhost:4321 |
| Tạo bài mới | `npm run new "Tiêu đề bài viết"` |
| Kiểm tra build trước khi đăng | `npm run build` |
| Đăng lên web | `git add . && git commit -m "Bài mới" && git push` |

GitHub tự dựng lại web sau khoảng 1–2 phút mỗi lần bạn `git push` (xem tiến độ ở tab **Actions** của repo).

## Viết bài

Mỗi bài là một file `.md` trong `src/content/blog/`. Tên file là đường dẫn: `di-da-lat.md` sẽ thành `luuvantuan.com/blog/di-da-lat/`.

Đầu mỗi file có phần thông tin:

```yaml
---
title: "Tiêu đề bài"
description: "Một câu tóm tắt, hiện ở danh sách bài và trên Google"
date: 2026-11-26
tags: ["Kinh doanh"]
draft: true   # xóa dòng này để đăng bài
---
```

Xem `src/content/blog/mau-bai-viet.md` để biết cách viết chữ đậm, chèn ảnh, chèn video YouTube.

## Đăng bài trên web (trang quản trị)

Vào **https://luuvantuan.com/admin/** để viết, sửa, xóa bài, quản lý chủ đề, ảnh và bản dịch ngay trên trình duyệt, kể cả trên điện thoại. Bấm lưu là bài được commit lên GitHub, khoảng 1–2 phút sau web cập nhật.

**Đăng nhập: mật khẩu + Google Authenticator (bảo mật 2 lớp)**

- Dùng tài khoản admin của hoc.luuvantuan.com (Supabase). Chưa có mật khẩu hoặc quên: bấm *Chưa có mật khẩu?* ở màn hình đăng nhập (mở https://hoc.luuvantuan.com/forgot-password).
- Lần đầu đăng nhập: quét mã QR bằng app Google Authenticator. Từ đó mỗi lần đăng nhập cần mật khẩu và mã 6 số.
- Đổi mật khẩu, chuyển Google Authenticator sang điện thoại mới, đăng xuất mọi thiết bị: mục **Bảo mật**.
- Trang quản trị không giữ GitHub token. Mọi lệnh ghi đi qua `https://hoc.luuvantuan.com/api/blog-admin` (repo membership-site); máy chủ chỉ cho qua khi tài khoản là admin **và** đã nhập mã 2 lớp. GitHub token cất trên máy chủ (biến `BLOG_GITHUB_TOKEN` trên Vercel, hoặc dán ở mục Bảo mật).
- Mất điện thoại: vào Supabase → Authentication → Users → chọn tài khoản → xoá yếu tố MFA, rồi đăng nhập lại để cài mã mới.

**Các mục (học theo WordPress)**

| Mục | Dùng để |
|---|---|
| Bảng tin | Tổng quan, bản nháp nhanh, bài sắp đăng, bài SEO yếu, hoạt động gần đây |
| Tất cả bài | Lọc theo trạng thái / chủ đề, xem cột Bản dịch, điểm SEO, ảnh thu nhỏ; Sửa · Nhân bản · Xóa |
| Viết bài | Ảnh thu nhỏ, chấm SEO kiểu Yoast (từ khoá chính, xem trước trên Google), hẹn giờ đăng, lịch sử sửa, tự lưu trên máy |
| Bản dịch | Mỗi bài thêm được bản English / 简体 / 繁體 (chuyển tự động từ 简体) / Español, lưu ở `src/content/dich/<ngôn ngữ>/` |
| Chủ đề | Thêm, đổi tên (5 ngôn ngữ), xoá chủ đề. Lưu ở `src/data/topics.json` |
| Thư viện Media | Xem, tải lên, sao chép link, xoá ảnh / video (mỗi file tối đa 3MB; video dài đăng YouTube) |

**Hẹn giờ:** chọn ngày đăng trong tương lai rồi bấm *Lên lịch*. GitHub Actions dựng lại web mỗi ngày lúc 00:05 giờ Việt Nam, bài tự hiện khi tới ngày.

**Thử trên máy:** chạy `npm run dev`, mở http://localhost:4321/admin/index.html (bản dev không tự mở `/admin/`). Đăng nhập thật vẫn dùng máy chủ hoc.luuvantuan.com nên mọi thay đổi ghi thẳng lên GitHub.

## Ảnh và video

| Loại | Thư mục | Cách chèn vào bài |
|---|---|---|
| Ảnh | `public/images/` | `![mô tả](/images/ten-anh.jpg)` |
| Video ngắn (mp4, dưới 50MB) | `public/videos/` | `<video src="/videos/ten.mp4" controls playsinline></video>` |
| Video dài | Đăng lên YouTube | Xem `mau-bai-viet.md` |

Đặt tên file không dấu, không khoảng trắng (ví dụ `da-lat-1.jpg`). Nén ảnh dưới 500KB tại https://squoosh.app.
Có nhiều ảnh cho một bài thì tạo thư mục con: `public/images/di-da-lat/1.jpg` → `![](/images/di-da-lat/1.jpg)`.

## Chủ đề (tag)

Danh sách chủ đề nằm trong `src/data/topics.json`, sửa dễ nhất ở trang quản trị → **Chủ đề**.
Mỗi chủ đề có `key` (giá trị ghi trong bài, không đổi) và `names` (tên hiện trên web theo 5 ngôn ngữ).
Gắn vào bài bằng dòng `tags:` với đúng `key`, ví dụ `tags: ["Fitness"]`. Sai tên là build báo lỗi.

## Sửa thông tin chung

- Tên blog, mô tả, **link kênh YouTube**: `src/site.ts`
- Trang giới thiệu: `src/pages/gioi-thieu.astro`
- Câu chào ở trang chủ: `src/pages/index.astro`
- Màu sắc, font chữ: `src/styles/global.css` (phần `:root` ở đầu file)

## Cài đặt GitHub Pages và tên miền (làm 1 lần)

Code nằm ở repo `luuvantuan/luuvantuan.github.io`, được build bằng GitHub Actions (file `.github/workflows/deploy.yml`).

1. Trong repo trên GitHub, mở **Settings → Pages**:
   - **Source:** chọn **GitHub Actions**
   - **Custom domain:** nhập `luuvantuan.com`, bấm Save. Khi kiểm tra DNS xong thì tick **Enforce HTTPS**.
2. Ở nơi quản lý DNS của tên miền, **xóa chỗ đang chuyển hướng `luuvantuan.com` sang YouTube**, rồi thêm các bản ghi sau:
   - 4 bản ghi `A` cho `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - 1 bản ghi `CNAME` cho `www`: `luuvantuan.github.io`
3. Nếu `link.luuvantuan.com` vẫn đang trỏ về GitHub, có thể xóa bản ghi đó (trang link cũ đã được thay bằng blog).
