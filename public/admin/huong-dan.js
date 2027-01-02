/* Quản trị → Hướng dẫn: cách tự làm mọi việc bằng tay. Sửa tính năng thì sửa luôn dòng tương ứng ở đây. */
window.HUONG_DAN_ADMIN = (() => {
  const muc = [
    ["Trang chủ luuvantuan.com", [
      ["Đổi chỗ các ô", `Mở <a href="#/trang-chu">Trang chủ</a>, nắm ⠿ kéo lên xuống.`],
      ["Ẩn một ô", "Bỏ tick <b>Hiện</b>. Tick lại là ô quay về."],
      ["Thêm ô mới", "Bấm <b>+ Thêm ô</b>, chọn Chữ, Ảnh, Video hoặc Nút mời rồi điền."],
      ["Biểu tượng bên trái", "Tự đi theo các ô bên phải: thêm, ẩn, xoá, đổi chỗ, đổi tên, đổi hình ô nào thì bên trái đổi theo."],
      ["Cho Google tìm thấy", "Ô có mã HTML, video hoặc bài dài tự có trang riêng với đường dẫn theo tên ô, ví dụ luuvantuan.com/banh-xe-cuoc-doi/. Muốn sửa tiêu đề, mô tả thì bấm tên ô, mở mục <b>Tìm trên Google</b>. Tiêu đề và mô tả của chính trang chủ nằm ở đầu trang, mục <b>Tên trang và logo</b>."],
      ["Trang làm riêng cho từ khoá Google", "Các ô ghi <b>Chỉ có trang riêng, không hiện ở trang chủ</b> (Ô ăn quan, Lưu bút lớp 12, SOS là gì...) là trang cho người tìm trên Google. Bấm tên ô, sửa chữ ở <b>Bài viết ở trang riêng</b>. Muốn thêm trang mới: thêm ô, đặt tên, viết bài, tick <b>Chỉ làm trang riêng cho Google</b>."],
      ["Trang riêng của Trò chơi, Lưu bút, Trường xưa", "Bấm tên ô Góc tuổi thơ, Lưu bút hoặc Trường xưa, mở mục <b>Tìm trên Google</b> để sửa tiêu đề, mô tả, bài viết và ảnh khi gửi link. Ẩn ô khỏi trang chủ thì trang riêng vẫn còn."],
      ["Thư gửi chính mình", `Khách viết thư cho mình của sau này, tới ngày thư tự về email của họ. Khách phải bấm nút xác nhận trong email thì thư mới được giữ, quá 7 ngày thì tự xoá; trên điện thoại chỉ cần một chạm. Ai còn tick <b>Nhận thư từ Tuấn</b> lúc xác nhận thì email vào <a href="/admin/tu-dong/#/khach">Khách</a>, nhãn <b>thu-gui-chinh-minh</b>. Chữ trên trang sửa ở <a href="#/trang-chu">Trang chủ</a>, ô <b>Thư gửi chính mình</b>; ẩn, đổi chỗ, xoá như các ô khác. Ẩn hay xoá ô thì thư đã nhận vẫn gửi đúng ngày. Số thư đang chờ xem ở Bảng tin; thư đã mã hoá nên không có chỗ nào mở ra đọc. Thư gửi về cho khách xong thì bản lưu còn 30 ngày rồi tự xoá hẳn. <b>Thư bị trả về</b> thì anh nhận một email, và <a href="#/">Bảng tin</a> hiện ngày, lý do, kèm nút <b>Gửi lại</b>; 30 ngày tính lại từ lúc bị trả. Thư chưa tới ngày mà khách tự bấm xoá trong email xác nhận thì còn giữ 30 ngày để họ lấy lại, rồi mất hẳn; mất email thì chỉ họ tới luuvantuan.com/thu-cua-toi/. Khoá <b>THU_MINH_KHOA</b> ở Supabase đừng đổi, đừng xoá: mất khoá là mọi thư đang chờ không mở được nữa.`],
      ["Đường dẫn ngắn", "Trong mục <b>Tìm trên Google</b> của ô, điền <b>Đường dẫn phụ</b>, ví dụ bxcd. Ai gõ luuvantuan.com/bxcd cũng tới đúng trang."],
      ["Bánh xe cuộc đời có miền riêng", "Trang chính là banhxecuocdoi.luuvantuan.com. Vẫn sửa ở ô Bánh xe cuộc đời trong mục Trang chủ, lưu xong khoảng 10 phút là miền đó đổi theo. Ô này cứ để nguyên, xoá hay ẩn đi là miền riêng hết trang."],
      ["Quẻ gửi về email và lời chúc sinh nhật", `Khách lắc quẻ, để lại email và bấm nút trong thư thì vào mục Khách của app Tự động, nhãn banh-xe-cuoc-doi. Tới sinh nhật, 8 giờ sáng thư chúc tự gửi theo quẻ của họ. Sửa 64 lời chúc ở <a href="#/sua-chu">Sửa chữ</a>, chọn Bánh xe cuộc đời (người đã lưu quẻ giữ lời cũ). Sửa khung thư hoặc tắt: app Tự động, mục Chiến dịch, <b>Chúc mừng sinh nhật theo quẻ</b>.`],
      ["Dán mã HTML", "Bấm <b>+ Thêm ô</b>, chọn <b>Mã HTML</b>, đặt tên, dán cả mã vào ô Nội dung rồi Lưu."],
      ["Đổi hình nhỏ", `Ô trên trang chủ: bấm tên ô, bấm vào <b>Hình nhỏ</b> rồi bấm hình mình thích, hoặc <b>+ Tải hình</b> (ảnh nào cũng được, kể cả hình anh tự làm sau này). Biểu tượng menu: mở <a href="#/trang-chu">Trang chủ</a>, mục <b>Hình trên trang chủ</b> của từng nút.`],
      ["Thêm trường, hồ sơ, ảnh xưa, nhạc", "Bấm tên ô Trường xưa, Hồ sơ 9x, Album ảnh xưa hoặc Góc tuổi thơ, bấm nút <b>+ Thêm</b> ở dưới."],
      ["Bật, tắt hiệu ứng trẻ (chú nghé, màu kẹo, sổ hình dán)", `Mở <a href="#/trang-chu">Trang chủ</a>, mục <b>Hiệu ứng trẻ</b> ở đầu trang, tick món nào thì món đó bật ở mọi trang. Bỏ hết tick là về giao diện 9x cũ.`],
      ["Đưa lên web", "Bấm <b>Lưu và đưa lên web</b>. Chưa bấm thì web chưa đổi, bản đang sửa vẫn giữ trên máy anh."],
      ["Sửa lời chào, menu, chân trang, logo", `Mở <a href="#/trang-chu">Trang chủ</a>, các mục ở đầu trang: Menu và chân trang, Lời chào, Tên trang và logo, Bản dịch. Nút menu sửa một lần, đầu trang và chân trang cùng đổi. Kéo ⠿ để đổi chỗ, bỏ tick <b>Hiện trên web</b> để ẩn.`],
    ]],
    ["Sửa chữ trên các trang có sẵn", [
      ["Chữ Bánh xe cuộc đời, lời quẻ, lời khuyên", `Mở <a href="#/sua-chu">Sửa chữ</a>, chọn Bánh xe cuộc đời, gõ vài chữ để tìm, sửa rồi bấm Lưu.`],
      ["Chữ trang SOS", `Mở <a href="#/sua-chu/sos">Sửa chữ → Trang SOS</a>. Muốn về chữ gốc thì bấm <b>Lấy lại bản cũ</b>.`],
      ["Điều khoản, chính sách quyền riêng tư, xoá dữ liệu", `Mở <a href="#/sua-chu/dieu-khoan">Sửa chữ</a>, chọn trang cần sửa.`],
      ["Lỡ sửa sai", "Trong mục Sửa chữ bấm <b>Lấy lại bản cũ</b>, chọn ngày."],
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
      ["Buổi tập Calisthenics", "Mở trang câu lạc bộ Calisthenics, bấm <b>✎ Sửa các buổi tập</b>. Thêm, xoá, đổi thứ tự buổi và bài tập ngay ở đó."],
      ["Giấu hoặc sửa câu tiếp sức có sẵn", "Bấm <b>⚙ Quản trị → Câu tiếp sức</b>, mở mục <b>Câu có sẵn</b>."],
      ["Xoá và lấy lại", "Bấm 🗑 Xoá. Lấy bài về ở cuối trang khoá, khoá ở chính trang khoá, câu lạc bộ ở cuối trang Câu lạc bộ, nút theo dõi ở <b>Nút đã xoá</b>."],
    ]],
    ["Khi có trục trặc", [
      ["Lưu rồi mà web chưa đổi", "Chờ 2 phút rồi tải lại trang bằng <b>Ctrl + F5</b>. Dòng trạng thái ở đầu trang quản trị báo web đang dựng hay đã xong."],
      ["Web báo dựng lỗi", "Web cũ vẫn chạy bình thường. Mở lại chỗ vừa sửa, bỏ phần vừa thêm rồi lưu lại."],
      ["Báo “chưa có GitHub token”", "Khoá nối với GitHub có hạn khoảng một năm. Trang tự hiện các bước tạo khoá mới, anh làm theo. Khoá chỉ dán vào Supabase, không gửi cho ai."],
      ["Không vào được bằng mã 6 số", "Kiểm tra giờ trên điện thoại có đúng tự động không. Mất điện thoại thì vào Supabase → Authentication → Users để gỡ lớp 2 của tài khoản mình."],
    ]],
  ];
  const khongDau = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase(), chu = (h) => h.replace(/<[^>]*>/g, "");
  const dong = ([v, c], nhom = "") => `<details><summary>${v}${nhom ? ` <span class="hint">${nhom}</span>` : ""}</summary><p>${c}</p></details>`;
  const kieu = `<style>.hd-m{padding:14px 18px;margin-bottom:12px}.hd-m h2,.hd-m h3{margin:0 0 6px;font-size:18px}.hd-m details{border-top:1px solid #0001;padding:9px 0}.hd-m summary{cursor:pointer;font-weight:500}.hd-m p{margin:8px 0 2px 16px}.hd-nut{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.hd-kq:not(:empty){margin-top:10px}</style>`;
  const nut = [["Trang chủ, menu, logo", "#/trang-chu"], ["Chữ trên các trang", "#/sua-chu"], ["Viết bài", "#/new"], ["Ảnh, nhạc", "#/media"], ["Trang học", "https://truongxua.luuvantuan.com/"], ["Cửa hàng", "/admin/tu-dong/#/san-pham/trang"], ["Chatbot", "/admin/tu-dong/#/bot"], ["Gửi thư hàng loạt", "/admin/tu-dong/#/hang-loat"], ["Lấy lại thứ đã xoá", "#/thung-rac"]];
  // Ô "Muốn sửa gì?": gõ không dấu cũng ra
  const oTim = `<input class="input hd-tim" type="search" placeholder="Gõ việc muốn làm, ví dụ: đổi logo" aria-label="Tìm cách làm"><div class="hd-kq" aria-live="polite"></div>`;
  const hopTim = `<div class="card hd-m"><h3>Anh muốn sửa gì?</h3>${oTim}<div class="hd-nut">${nut.map(([t, l]) => `<a class="btn" href="${l}"${/^https/.test(l) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`).join("")}</div></div>${kieu}`;
  const gan = (goc) => {
    const o = goc.querySelector(".hd-tim"), kq = goc.querySelector(".hd-kq"); if (!o) return;
    o.addEventListener("input", () => {
      const tu = khongDau(o.value).split(/\s+/).filter(Boolean); if (!tu.length) { kq.innerHTML = ""; return; }
      const ds = muc.flatMap(([nhom, l]) => l.map((x) => { const ten = khongDau(chu(x[0])), het = khongDau(`${nhom} ${chu(x[0])} ${chu(x[1])}`); return { x, nhom, d: tu.every((k) => het.includes(k)) ? 1 + tu.filter((k) => ten.includes(k)).length : 0 }; })).filter((k) => k.d).sort((a, b) => b.d - a.d).slice(0, 6);
      kq.innerHTML = ds.map((k) => dong(k.x, k.nhom)).join("") || `<p class="hint">Chưa thấy. Thử từ khác, ví dụ: menu, ảnh, bot, giá.</p>`; const d = kq.querySelector("details"); if (d) d.open = true;
    });
  };
  const trang = `<div class="page-head"><h1>Hướng dẫn tự làm</h1></div><div class="card hd-m">${oTim}</div>${muc.map(([t, ds]) => `<div class="card hd-m"><h2>${t}</h2>${ds.map((x) => dong(x)).join("")}</div>`).join("")}${kieu}`;
  return { trang, hopTim, gan };
})();
