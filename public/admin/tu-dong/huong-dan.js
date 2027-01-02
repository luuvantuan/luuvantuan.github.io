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
      ...(chu ? [
        ["Khách mua rồi thì thôi nhắc", "Trong bảng vẽ chiến dịch, kéo khối <b>🎯 Dừng khi đạt mục tiêu</b> ra chỗ trống, không cần nối dây. Khách đặt mua, hoặc được gắn nhãn bạn chọn, là rời chiến dịch."],
        ["Nhắc khách lâu chưa mua lại, chúc sinh nhật, xin đánh giá", `Mở <a href="#/tu-dong">Chiến dịch</a>, bấm <b>+ Chiến dịch mới</b>, chọn mẫu cùng tên. Thay chữ trong ngoặc [ ] rồi bấm <b>Bật chạy</b>.`],
        ["Thư sinh nhật theo quẻ Bánh xe cuộc đời", `Mở <a href="#/tu-dong">Chiến dịch</a>, chọn <b>Chúc mừng sinh nhật theo quẻ</b>. Bấm khối Gửi email để sửa chữ quanh lời chúc. {que} là tên quẻ, {loi-chuc} là lời chúc riêng của quẻ đó. Muốn ngừng thì tắt chiến dịch.`],
        ["Để thư đỡ rơi vào mục Quảng cáo của Gmail", "Thư chúc mừng, hỏi thăm: bấm khối <b>Gửi email</b>, chọn Kiểu thư là <b>Thư riêng</b>. Thư gọn như người viết cho người, đổi lại là không đếm được lượt mở. Gmail vẫn tự quyết định xếp vào đâu."],
        ["Chờ tới đúng giờ, đúng ngày", "Bấm khối <b>Đồng hồ chờ</b>: chọn sau bao nhiêu ngày, một ngày cố định, hoặc một ngày trong hồ sơ khách, rồi chọn giờ đi tiếp."],
        ["Thử hai cách xem cách nào bán tốt hơn", "Thêm khối <b>Rẽ nhánh</b>, chọn <b>Chia ngẫu nhiên để so hai cách</b>. Cuối mỗi nhánh gắn một nhãn khác nhau rồi so ở Danh sách lưu."],
        ["Xem ai đang ở bước nào, cho một người ra", "Mở chiến dịch, số xanh trên khối là số khách đang ở đó. Bấm khối để xem tên và nút <b>Cho ra</b>. Trong hồ sơ khách cũng có, ở mục Email, chiến dịch."],
        ["Nhân bản, xếp nhóm chiến dịch", `Ở danh sách <a href="#/tu-dong">Chiến dịch</a>, mỗi dòng có nút <b>Nhân bản</b> và <b>Nhóm</b>.`],
        ["Dùng lại thư đã viết", `Dưới khung soạn thư nào cũng có ô <b>Mẫu thư</b>: chọn mẫu để chèn, hoặc <b>+ Lưu thư này thành mẫu</b>. Sửa, xoá mẫu ở <a href="#/tuy-chinh/thu">Tuỳ chỉnh → Mẫu thư</a>.`],
        ["Thêm ảnh, nút bấm vào thư", "Dưới khung soạn thư có nút <b>Ảnh</b>, <b>Nút bấm</b>, <b>Xem trước</b>. Chưa thấy nút Ảnh là máy chủ gửi thư chưa cập nhật."],
        ["Gửi lại cho người chưa mở thư", `Mở đợt đã gửi xong ở <a href="#/hang-loat">Gửi hàng loạt</a>, bấm <b>Gửi lại cho người chưa mở</b>, đổi tiêu đề rồi gửi.`],
      ] : []),
      ["Vì sao khách không nhận được thư", "Chỉ người đã đồng ý nhận thư mới nhận thư quảng cáo. Ai bấm huỷ nhận thì app không gửi nữa."],
    ]],
    ["Khách, lịch, nhiệm vụ", [
      ["Thêm khách, gắn nhãn", `Mở <a href="#/khach">Danh bạ</a>, bấm <b>+ Thêm khách</b>. Nhãn dùng để lọc và chạy chiến dịch.`],
      ...(chu ? [
        ["Thêm ô thông tin riêng cho khách (sinh nhật, size áo, đại lý…)", `Mở <a href="#/tuy-chinh">Tuỳ chỉnh</a>, bấm <b>+ Thêm</b>, đặt tên và chọn kiểu. Ô đó hiện trong hồ sơ từng khách, trong hộp Thêm khách và khi nhập file. Gõ dấu ngoặc nhọn kèm mã của ô (app ghi sẵn cạnh tên) để chèn vào lời nhắn.`],
        ["Lọc khách theo nhiều điều kiện, lưu lại dùng dần", `Mở <a href="#/danh-sach">Danh sách lưu</a>, bấm một mẫu có sẵn hoặc <b>+ Danh sách mới</b>. Tick <b>Hiện ở trang Hôm nay</b> để thấy số người mỗi ngày. Chọn <b>Gom theo</b> để xem từng đại lý hay từng nguồn mua bao nhiêu.`],
        ["Làm nhiều việc bằng một nút", `Mở <a href="#/tuy-chinh/bo">Bộ thao tác</a>, bấm <b>+ Thêm</b>, chọn các việc: gắn nhãn, giao nhiệm vụ, ghi chú, thêm thẻ Chốt đơn. Chạy bằng nút <b>Bộ thao tác</b> trong hồ sơ khách, hoặc tick nhiều khách ở Danh bạ.`],
        ["Khách mua đều hằng tháng, hằng tuần", `Mở <a href="#/dinh-ky">Đơn định kỳ</a>, bấm <b>+ Đơn định kỳ mới</b>; hoặc ở <a href="#/don">Đơn hàng</a> bấm <b>Đặt định kỳ</b> trên đơn cũ. Tới kỳ, 8 giờ sáng máy tự lên đơn, khách nhận email có mã QR, bạn có nhiệm vụ nhắn khách. Bấm <b>Tạm dừng</b> lúc nào cũng được.`],
        ["Xem khách đã xem trang nào", `Mở hồ sơ khách, mục <b>Hoạt động</b>, khối <b>Trang đã xem</b>. Khách đặt hàng hay đăng ký trên web rồi bấm Đồng ý thì mới ghi. Lọc nhiều người ở <a href="#/danh-sach">Danh sách lưu</a>. Tắt hẳn ở <a href="#/tuy-chinh/xem">Tuỳ chỉnh → Xem trang</a>.`],
        ["Khách xem hàng mà chưa mua thì nhắc tôi", `Mở <a href="#/tu-dong">Chiến dịch</a>, bấm <b>+ Chiến dịch mới</b>, chọn mẫu <b>Khách xem món mà chưa mua</b>. Khối đầu điền tên món, sửa chữ trong ngoặc [ ] rồi bật.`],
        ["Khách gọi điện, vừa nghe vừa điền", `Mở <a href="#/form">Form điền hộ</a>, tạo form một lần, lần sau bấm <b>Mở để điền</b>. Gõ số điện thoại là app báo ngay khách cũ hay mới.`],
      ] : []),
      ["Lịch hẹn", `Mở <a href="#/lich">Lịch hẹn</a>, bấm <b>+ Loại lịch</b>, gửi link cho khách tự chọn giờ.`],
      ["Nhiệm vụ", `Mở <a href="#/viec">Nhiệm vụ</a>, bấm <b>+ Nhiệm vụ</b>.`],
    ]],
    ...(chu ? [["Số liệu và trang Hôm nay", [
      ["Khách mua lại bao nhiêu, nguồn nào ra tiền, món nào bán chạy", `Mở <a href="#/bao-cao">Báo cáo</a>, kéo xuống dưới. Đơn thử không tính.`],
      ["Thư có bị dội hay bị báo rác không", `Cũng ở <a href="#/bao-cao">Báo cáo</a>, khối <b>Sức khoẻ email</b>.`],
      ["Đổi chỗ, ẩn bớt khối ở trang Hôm nay", `Mở <a href="#/">Hôm nay</a>, bấm <b>Xếp lại trang này</b>.`],
      ["Cài app lên màn hình điện thoại", "Mở trang này bằng Chrome trên điện thoại, bấm ba chấm, chọn <b>Thêm vào màn hình chính</b>. iPhone thì mở bằng Safari, bấm nút Chia sẻ rồi chọn <b>Thêm vào MH chính</b>."],
    ]]] : []),
    ["Lấy lại thứ đã xoá", [["Bot, món, khách, funnel, chiến dịch…", `Mở <a href="#/thung-rac">Thùng rác</a>, bấm <b>Khôi phục</b>.`]]],
    ...(chu ? [["Kết nối và trục trặc", [
      ["Facebook hoặc Gmail báo mất kết nối", `Mở <a href="#/ket-noi">Kết nối</a>, bấm nối lại rồi đăng nhập như lần đầu.`],
      ["Bot không trả lời", `Xem lần lượt: bot đã bật chưa, <a href="#/ket-noi">Kết nối</a> có hiện Trang đang nối không, khách đó có đang bị tạm dừng bot trong Hộp thư không.`],
      ["Trang chủ, blog, trang học", `Hướng dẫn ở <a href="/admin/#/huong-dan">Quản trị → Hướng dẫn</a>.`],
    ]]] : []),
  ];
  return `<h1>Hướng dẫn tự làm</h1><p class="muted">Bấm vào việc bạn muốn làm.</p>${muc.map(([t, ds]) => `<div class="panel"><h3>${t}</h3>${ds.map(([v, c]) => `<details class="hd"><summary>${v}</summary><p>${c}</p></details>`).join("")}</div>`).join("")}`;
};
