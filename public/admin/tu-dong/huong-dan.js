/* Hướng dẫn tự làm trong app Tự động. Đổi tính năng thì sửa luôn dòng tương ứng ở đây. HUONG_DAN_APP(chu): chu = true là trang của anh (có cửa hàng, kết nối). */
window.HUONG_DAN_APP = (chu) => {
  const muc = [
    ["Chatbot", [
      ["Tạo bot", `Mở <a href="#/bot">Chatbot</a>, bấm <b>+ Thêm bot</b>, chọn một mẫu. Thay hết chỗ trong ngoặc vuông [ ] bằng chữ của bạn.`],
      ["Thêm, đổi chỗ, xoá bước", "Trong bot, bấm loại bước cần thêm: Lời nhắn, Ảnh, Xin thông tin, Rẽ nhánh, Gắn nhãn, Gọi người thật. Nắm ⠿ kéo để đổi chỗ. Bước đã xoá nằm ở cuối, bấm lấy lại."],
      ["Thử trước khi cho chạy", "Khung <b>Thử bot</b> bên phải: gõ như khách, bot trả lời ngay tại đó, không gửi cho ai."],
      ["Bật, tắt bot", `Tick <b>Bật</b> ở danh sách, hoặc bấm <b>Bật bot</b> trong bot.${chu ? " Lần đầu bật bot nhiều bước, app hỏi có chuyển tin Facebook sang máy trả lời mới không, bấm OK là xong." : ""}`],
      ["Tự vào nói chuyện với khách", `Trả lời khách ở <a href="#/hop-thu">Hộp thư</a> thì bot im 30 phút. Muốn im hẳn với khách đó, bấm <b>Tạm dừng bot</b>.`],
      ["Trả lời bình luận", `Cuối trang <a href="#/bot">Chatbot</a> có phần trả lời bình luận: đặt từ khoá, câu trả lời công khai và tin nhắn riêng.`],
    ]],
    ...(chu ? [["Cửa hàng", [
      ["Thêm, sửa, xoá món", `Mở <a href="#/san-pham">Sản phẩm</a>, bấm <b>+ Thêm sản phẩm</b> hoặc <b>Sửa</b>. Tick <b>Bày ở cửa hàng</b> thì khách mới thấy.`],
      ["Đổi thứ tự món, ảnh bìa, chữ", `Mở <a href="#/san-pham/trang">Sửa trang cửa hàng</a>. Kéo ⠿ là lưu ngay.`],
      ["Hàng Theo dõi ở chân trang", `Cũng ở <a href="#/san-pham/trang">Sửa trang cửa hàng</a>: thêm nút, đổi link, đổi biểu tượng, kéo, ẩn, xoá, khôi phục.`],
      ["Mở hoặc đóng cửa hàng, phí giao, trả khi nhận", `<a href="#/san-pham">Sản phẩm</a> → <b>Cài đặt cửa hàng</b>.`],
      ["Xem và xử lý đơn", `Mở <a href="#/don">Đơn hàng</a>.`],
    ]]] : []),
    ["Funnel (trang mời khách)", [
      ["Tạo funnel", `Mở <a href="#/pheu">Funnel</a>, bấm <b>+ Tạo funnel</b>. App tạo sẵn các trang mẫu, bạn thay chữ và ảnh.`],
      ["Sửa trang", "Bấm vào khối để sửa, kéo để đổi chỗ, khung điện thoại bên cạnh hiện ngay kết quả. Nhớ bấm Lưu."],
      ["Đưa lên mạng", "Bấm <b>Cho chạy</b> rồi chép link gửi khách."],
    ]],
    ["Chiến dịch và thư", [
      ["Tạo chiến dịch tự chạy", `Mở <a href="#/tu-dong">Chiến dịch</a>, bấm <b>+ Chiến dịch mới</b>, chọn mẫu, sửa các bước rồi bấm <b>Bật chạy</b>.`],
      ["Gửi một thư cho nhiều người", `Mở <a href="#/hang-loat">Gửi hàng loạt</a>, bấm <b>+ Đợt gửi mới</b>. Thư về lớp học thì chọn <b>Học viên</b> ở ô Gửi cho. Gửi khách thì bấm vào nhãn để chọn nhóm, không chọn nhãn nào là gửi tất cả. Gửi thử cho mình trước.`],
      ["Vì sao khách không nhận được thư", "Chỉ người đã đồng ý nhận thư mới nhận thư quảng cáo. Ai bấm huỷ nhận thì app không gửi nữa."],
    ]],
    ["Khách, lịch, nhiệm vụ", [
      ["Thêm khách, gắn nhãn", `Mở <a href="#/khach">Danh bạ</a>, bấm <b>+ Thêm khách</b>. Nhãn dùng để lọc và chạy chiến dịch.`],
      ["Lịch hẹn", `Mở <a href="#/lich">Lịch hẹn</a>, bấm <b>+ Loại lịch</b>, gửi link cho khách tự chọn giờ.`],
      ["Nhiệm vụ", `Mở <a href="#/viec">Nhiệm vụ</a>, bấm <b>+ Nhiệm vụ</b>.`],
    ]],
    ["Lấy lại thứ đã xoá", [["Bot, món, khách, funnel, chiến dịch…", `Mở <a href="#/thung-rac">Thùng rác</a>, bấm <b>Khôi phục</b>.`]]],
    ...(chu ? [["Kết nối và trục trặc", [
      ["Facebook hoặc Gmail báo mất kết nối", `Mở <a href="#/ket-noi">Kết nối</a>, bấm nối lại rồi đăng nhập như lần đầu.`],
      ["Bot không trả lời", `Xem lần lượt: bot đã bật chưa, <a href="#/ket-noi">Kết nối</a> có hiện Trang đang nối không, khách đó có đang bị tạm dừng bot trong Hộp thư không.`],
      ["Trang chủ, blog, trang học", `Hướng dẫn ở <a href="/admin/#/huong-dan">Quản trị → Hướng dẫn</a>.`],
    ]]] : []),
  ];
  return `<h1>Hướng dẫn tự làm</h1><p class="muted">Bấm vào việc bạn muốn làm.</p>${muc.map(([t, ds]) => `<div class="panel"><h3>${t}</h3>${ds.map(([v, c]) => `<details class="hd"><summary>${v}</summary><p>${c}</p></details>`).join("")}</div>`).join("")}`;
};
