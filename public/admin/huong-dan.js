/* Quản trị → Hướng dẫn: cách tự làm mọi việc bằng tay. Sửa tính năng thì sửa luôn dòng tương ứng ở đây. */
window.HUONG_DAN_ADMIN = (() => {
  const muc = [
    ["Trang chủ luuvantuan.com", [
      ["Đổi chỗ các ô", `Mở <a href="#/trang-chu">Trang chủ</a>, nắm ⠿ kéo lên xuống.`],
      ["Ẩn một ô", "Bỏ tick <b>Hiện</b>. Tick lại là ô quay về."],
      ["Thêm ô mới", "Bấm <b>+ Thêm ô</b>, chọn Chữ, Ảnh, Video hoặc Nút mời rồi điền."],
      ["Biểu tượng bên trái", "Tự đi theo các ô bên phải: thêm, ẩn, xoá, đổi chỗ, đổi tên, đổi hình ô nào thì bên trái đổi theo."],
      ["Cho Google tìm thấy", "Ô có mã HTML, video hoặc bài dài tự có trang riêng với đường dẫn theo tên ô, ví dụ luuvantuan.com/banh-xe-cuoc-doi/. Muốn sửa tiêu đề, mô tả thì bấm tên ô, mở mục <b>Tìm trên Google</b>. Tiêu đề và mô tả của chính trang chủ nằm ở đầu trang, mục <b>Tên trang và logo</b>."],
      ["Trang riêng của Trò chơi, Lưu bút, Trường xưa", "Bấm tên ô Góc tuổi thơ, Lưu bút hoặc Trường xưa, mở mục <b>Tìm trên Google</b> để sửa tiêu đề, mô tả, bài viết và ảnh khi gửi link. Ẩn ô khỏi trang chủ thì trang riêng vẫn còn."],
      ["Đường dẫn ngắn", "Trong mục <b>Tìm trên Google</b> của ô, điền <b>Đường dẫn phụ</b>, ví dụ bxcd. Ai gõ luuvantuan.com/bxcd cũng tới đúng trang."],
      ["Bánh xe cuộc đời có miền riêng", "Trang chính là banhxecuocdoi.luuvantuan.com. Vẫn sửa ở ô Bánh xe cuộc đời trong mục Trang chủ, lưu xong khoảng 10 phút là miền đó đổi theo. Ô này cứ để nguyên, xoá hay ẩn đi là miền riêng hết trang."],
      ["Dán mã HTML", "Bấm <b>+ Thêm ô</b>, chọn <b>Mã HTML</b>, đặt tên, dán cả mã vào ô Nội dung rồi Lưu."],
      ["Đổi hình nhỏ", `Ô trên trang chủ: bấm tên ô, chọn <b>Hình nhỏ</b> hoặc <b>Tải hình của mình</b> (ảnh nào cũng được, kể cả hình anh tự làm sau này). Biểu tượng menu: mở <a href="#/trang-chu">Trang chủ</a>, mục <b>Hình trên trang chủ</b> của từng nút.`],
      ["Thêm trường, hồ sơ, ảnh xưa, nhạc", "Bấm tên ô Trường xưa, Hồ sơ 9x, Album ảnh xưa hoặc Góc tuổi thơ, bấm nút <b>+ Thêm</b> ở dưới."],
      ["Đưa lên web", "Bấm <b>Lưu và đưa lên web</b>. Chưa bấm thì web chưa đổi, bản đang sửa vẫn giữ trên máy anh."],
      ["Sửa lời chào, menu, chân trang, logo", `Mở <a href="#/trang-chu">Trang chủ</a>, các mục ở đầu trang: Menu và chân trang, Lời chào, Tên trang và logo, Bản dịch. Nút menu sửa một lần, đầu trang và chân trang cùng đổi. Kéo ⠿ để đổi chỗ, bỏ tick <b>Hiện trên web</b> để ẩn.`],
    ]],
    ["Blog", [
      ["Viết bài", `Mở <a href="#/posts">Bài viết</a>, bấm <a href="#/new">Viết bài mới</a>, viết xong bấm <b>Đăng</b>. Muốn hẹn giờ thì chọn ngày sau hôm nay.`],
      ["Sửa bài, xem lại bản cũ", `Mở <a href="#/posts">Bài viết</a>, bấm tên bài. Bản cũ nằm trong mục Lịch sử sửa của bài.`],
      ["Đăng, ẩn, xoá nhiều bài", "Tick các bài, chọn việc ở ô <b>Hành động hàng loạt</b>, bấm Áp dụng. Ẩn bài là Chuyển về nháp."],
      ["Chủ đề", `Mở <a href="#/topics">Chủ đề</a> để thêm, sửa, xoá.`],
      ["Ảnh, video", `Mở <a href="#/media">Thư viện Media</a>, kéo thả file vào. Mỗi file tối đa 3 MB; video dài thì đăng YouTube rồi dán link.`],
      ["Trang SOS", `Số khẩn cấp và lời mời sửa ở <a href="#/trang-chu">Trang chủ</a>, bấm tên ô <b>SOS</b>. Kéo để xếp thứ tự. Trang chủ và trang SOS cùng hiện các số này. Bỏ tick Hiện là ẩn ô, trang <a href="https://sos.luuvantuan.com/" target="_blank" rel="noopener">sos.luuvantuan.com</a> vẫn còn.`],
      ["Nhạc cho băng cát-xét", `Tải file mp3 hoặc m4a (tối đa 6 MB) vào <a href="#/media">Thư viện Media</a>, bấm vào bài rồi bấm <b>Cho vào băng cát-xét</b>. Đổi tên, xếp thứ tự, bỏ bài ra ở <a href="#/trang-chu">Trang chủ</a>, ô Góc tuổi thơ. Chỉ dùng nhạc tự làm hoặc được phép dùng.`],
    ]],
    ["Lấy lại thứ đã xoá", [
      ["Bài, bản dịch, ảnh, chủ đề", `Mở <a href="#/thung-rac">Thùng rác</a>, bấm <b>Khôi phục</b>.`],
      ["Ô trên trang chủ", `Cuối mục <a href="#/trang-chu">Trang chủ</a> có thùng rác riêng. Khôi phục xong nhớ bấm Lưu.`],
      ["Nút menu", `Ở <a href="#/trang-chu">Trang chủ</a>, mục Menu và chân trang, ngay dưới danh sách menu có <b>Nút đã xoá</b>.`],
      ["Bot, món hàng, khách, chiến dịch", `Mở <a href="/admin/tu-dong/#/thung-rac">Tự động hoá → Thùng rác</a>.`],
    ]],
    ["Bot, cửa hàng, chiến dịch", [["Hướng dẫn riêng", `Mở <a href="/admin/tu-dong/#/huong-dan">Tự động hoá → Hướng dẫn</a>.`]]],
    ["Trang học truongxua.luuvantuan.com", [
      ["Vào chỗ sửa", `Đăng nhập ở <a href="https://truongxua.luuvantuan.com/login/" target="_blank" rel="noopener">trang học</a> bằng tài khoản admin. Góc trái dưới có nút <b>⚙ Quản trị</b>, trong bài và khoá có các nút sửa.`],
      ["Sửa bài", "Mở bài, bấm <b>✎ Sửa bài này</b>. Học viên thấy ngay."],
      ["Thêm bài, khoá, câu lạc bộ, đổi thứ tự, đổi ảnh bìa", "Bấm các nút + , ▲ ▼ và nút ảnh ngay trên trang. Sửa xong hết thì bấm <b>⚙ Quản trị → Đưa lên web</b>, khoảng 3 đến 5 phút sau mọi người thấy."],
      ["Sửa hàng Theo dõi, menu, chữ trang chủ, câu tiếp sức", "Bấm <b>⚙ Quản trị</b> rồi chọn mục. Hàng Theo dõi có thêm nút ✎ ngay cạnh, ở chân trang."],
      ["Xoá và lấy lại", "Bấm 🗑 Xoá. Lấy bài về ở cuối trang khoá, khoá ở chính trang khoá, câu lạc bộ ở cuối trang Câu lạc bộ, nút theo dõi ở <b>Nút đã xoá</b>."],
    ]],
    ["Khi có trục trặc", [
      ["Lưu rồi mà web chưa đổi", "Chờ 2 phút rồi tải lại trang bằng <b>Ctrl + F5</b>. Dòng trạng thái ở đầu trang quản trị báo web đang dựng hay đã xong."],
      ["Web báo dựng lỗi", "Web cũ vẫn chạy bình thường. Mở lại chỗ vừa sửa, bỏ phần vừa thêm rồi lưu lại."],
      ["Báo “chưa có GitHub token”", "Khoá nối với GitHub có hạn khoảng một năm. Trang tự hiện các bước tạo khoá mới, anh làm theo. Khoá chỉ dán vào Supabase, không gửi cho ai."],
      ["Không vào được bằng mã 6 số", "Kiểm tra giờ trên điện thoại có đúng tự động không. Mất điện thoại thì vào Supabase → Authentication → Users để gỡ lớp 2 của tài khoản mình."],
    ]],
  ];
  return `<div class="page-head"><h1>Hướng dẫn tự làm</h1></div><p class="hint">Bấm vào việc anh muốn làm.</p>${muc.map(([t, ds]) => `<div class="card hd-m"><h2>${t}</h2>${ds.map(([v, c]) => `<details><summary>${v}</summary><p>${c}</p></details>`).join("")}</div>`).join("")}
  <style>.hd-m{padding:14px 18px;margin-bottom:12px}.hd-m h2{margin:0 0 6px;font-size:18px}.hd-m details{border-top:1px solid #0001;padding:9px 0}.hd-m summary{cursor:pointer;font-weight:500}.hd-m p{margin:8px 0 2px 16px}</style>`;
})();
