// Chức năng kiểu "trường xưa" cho trang 9x: lưu bút, bạn bè, nhạc, hồ sơ, trường cũ, album ảnh xưa.
// Chữ giao diện đủ 5 ngôn ngữ. Nội dung hồ sơ, trường, ảnh nằm trong src/data/hoso9x.json (anh Tuấn điền).
import type { Lang } from "./i18n";
import { HOC } from "./dia-chi-hoc.mjs";

// Supabase của anh Tuấn (dùng chung với truongxua.luuvantuan.com). Đây là khoá công khai (publishable),
// được thiết kế để nằm trong trình duyệt; quyền bị giới hạn bởi RLS của bảng luu_but:
// khách chỉ ghi được lời nhắn chưa duyệt và chỉ đọc được lời nhắn đã duyệt.
export const SUPABASE_URL = "https://gncrtwkdjihtwyfnudxw.supabase.co";
export const SUPABASE_KEY = "sb_publishable_CalCguWulrTSyAtjUXIuuQ_XISp9dnI";

export const HOC_REGISTER = `${HOC}/register`;

type S = {
  gb: string; gbName: string; gbMsg: string; gbSend: string; gbThanks: string; gbEmpty: string; gbError: string; gbLoading: string;
  gbContact: string; gbEmail: string; gbPhone: string; gbLink: string; gbBad: string; gbOptin: string;
  gbRules: Record<string, string>;
  friends: string; friendsText: string; friendsBtn: string;
  tape: string; tapeHint: string; tapeHint1: string; sideA: string; sideB: string; tapePick: string; tapeNote: string; tapePlay: string; tapeNext: string; tapeEmpty: string;
  profile: string; schools: string; schoolsAsk: string; album: string;
  game: string; gameOpen: string; gameStart: string; gameScore: string; gameBest: string; gameOver: string; gameHelp: string; gameJump: string; close: string;
  tank: string; tankOpen: string; tankStart: string; tankScore: string; tankLives: string; tankWave: string; tankOver: string; tankHelp: string; tankFire: string;
  snake: string; snakeStart: string; snakeScore: string; snakeOver: string; snakeHelp: string;
};

export const TX: Record<Lang, S> = {
  vi: {
    gb: "Lưu bút", gbName: "Tên bạn", gbMsg: "Lời nhắn", gbSend: "Ghi lưu bút",
    gbThanks: "Cảm ơn bạn! Lời nhắn sẽ hiện sau khi Tuấn đọc.", gbEmpty: "Chưa có lời nhắn nào. Bạn ghi trang đầu nhé!",
    gbError: "Chưa gửi được, bạn thử lại sau nhé.", gbLoading: "Đang mở lưu bút…",
    gbContact: "Số điện thoại, email và link chỉ Tuấn xem, không hiện công khai.", gbEmail: "Email", gbPhone: "Số điện thoại", gbLink: "Blog, Facebook hoặc Instagram", gbBad: "Email, số điện thoại hoặc link chưa đúng, bạn xem lại nhé.", gbOptin: "Nhận thư từ Tuấn (bỏ nhận lúc nào cũng được)",
    gbRules: {"ngan": "Lời nhắn cần ít nhất 100 ký tự, không tính mặt cười và icon. Bạn đang có {n}, viết thêm một chút nhé.", "link": "Đừng để link, email hay số điện thoại trong lời nhắn nhé, các ô phía trên đã có chỗ cho chúng.", "spam": "Lời nhắn có nội dung giống quảng cáo hoặc cờ bạc nên không gửi được.", "lap": "Lời nhắn có chữ hoặc dấu lặp lại liên tục (như \"aaaaa\"). Bạn sửa lại giúp nhé.", "chu": "Lời nhắn cần là những câu có nghĩa, không chỉ là số, ký hiệu hay chữ gõ bừa.", "hoa": "Bạn viết chữ thường giúp nhé, đừng viết hoa cả lời nhắn.", "tu": "Lời nhắn đang lặp đi lặp lại vài chữ. Bạn viết thành câu có nghĩa giúp nhé.", "trung": "Lời nhắn này đã có người gửi rồi. Bạn viết lời của riêng mình nhé.", "nhanh": "Bạn vừa ghi lưu bút xong. Đợi 10 phút rồi hãy gửi tiếp nhé.", "nhieu": "Mỗi người ghi tối đa 3 lưu bút một ngày. Mai bạn ghé lại nhé.", "ban": "Lưu bút đang nhận quá nhiều lời nhắn. Bạn thử lại sau ít phút nhé.", "dem": "Còn {con} ký tự nữa là gửi được", "du": "✓ Đủ ký tự rồi, gửi được"},
    friends: "Bạn bè & học cùng", friendsText: "Muốn làm bạn và học cùng Tuấn? Tạo tài khoản miễn phí ở trang Học cùng Tuấn.", friendsBtn: "Đăng ký thành viên",
    tape: "Máy cát-xét", tapeHint: "Bấm băng là phát, bấm nữa là chuyển bài", tapeHint1: "Bấm băng là phát, bấm nữa là tắt", tapeEmpty: "Băng trắng, sắp có",
    profile: "Hồ sơ 9x", schools: "Trường xưa", schoolsAsk: "Bạn cũng học ở đây? Ghi lưu bút cho Tuấn nhé!", album: "Album ảnh xưa",
    game: "Tèo đi hái chuối", gameOpen: "Bấm để chơi game", gameStart: "Bấm ▶, phím cách hoặc chạm màn hình để chạy", gameSound: "Bật/tắt tiếng", gameScore: "Chuối", gameBest: "Kỷ lục", gameOver: "Vấp ngã rồi! Bấm ▶ chơi lại", gameHelp: "Giúp Tèo chạy qua làng, nhảy ăn chuối, tránh hòn đá và đống rơm. Nhảy: phím cách, ↑ hoặc chạm màn hình, nhảy được hai lần.", gameJump: "Nhảy",
    tank: "Xe tăng bút bi", tankOpen: "Bấm màn hình để chơi xe tăng", tankStart: "Bấm ▶ hoặc phím cách để vào trận", tankScore: "Hạ", tankLives: "Mạng", tankWave: "Đợt", tankOver: "Hết mạng rồi! Bấm ▶ chơi lại", tankHelp: "Trận xe tăng vẽ bằng bút bi trên giấy vở ô li: xe xanh của bạn bắn hạ xe đỏ. Cục tẩy và bút chì bắn vỡ được, thước kẻ thì không. Đi: phím mũi tên hoặc WASD, bắn: phím cách.", tankFire: "Bắn", snake: "Rắn săn mồi", snakeStart: "Bấm ▶ hoặc phím cách để thả rắn", snakeScore: "Mồi", snakeOver: "Rắn đâm rồi! Bấm ▶ chơi lại", snakeHelp: "Lái rắn đi ăn mận, mỗi quả dài thêm một khúc và bò nhanh hơn. Đừng đâm vào tường hay cắn đuôi. Lái: phím mũi tên, WASD, nút bấm hoặc vuốt màn hình.", close: "Đóng",
  },
  en: {
    gb: "Guestbook", gbName: "Your name", gbMsg: "Message", gbSend: "Sign the guestbook",
    gbThanks: "Thank you! Your message will appear after Tuan reads it.", gbEmpty: "No messages yet. Be the first to sign!",
    gbError: "Could not send, please try again later.", gbLoading: "Opening the guestbook…",
    gbContact: "Only Tuan sees your phone, email and link. They are never shown publicly.", gbEmail: "Email", gbPhone: "Phone number", gbLink: "Blog, Facebook or Instagram", gbBad: "The email, phone number or link doesn't look right, please check it.", gbOptin: "Get emails from Tuan (unsubscribe anytime)",
    gbRules: {"ngan": "Your message needs at least 100 characters, not counting smileys and emoji. You have {n} so far.", "link": "Please leave links, emails and phone numbers out of the message; the fields above are for them.", "spam": "This message looks like an ad or gambling, so it can't be sent.", "lap": "Your message repeats a letter or mark over and over (like \"aaaaa\"). Please fix it.", "chu": "Please write real sentences, not just numbers, symbols or random keys.", "hoa": "Please don't write the whole message in capital letters.", "tu": "Your message repeats the same few words. Please write real sentences.", "trung": "Someone has already sent this exact message. Please write your own.", "nhanh": "You just signed the guestbook. Please wait 10 minutes before sending another.", "nhieu": "You can sign up to 3 times a day. Please come back tomorrow.", "ban": "The guestbook is getting too many messages right now. Please try again in a few minutes.", "dem": "{con} more characters and you can send", "du": "✓ Long enough, you can send"},
    friends: "Friends & learning", friendsText: "Want to be friends and learn with Tuan? Create a free account on Learn with Tuan.", friendsBtn: "Sign up",
    tape: "Cassette player", tapeHint: "Click the tape to play, click again for the next track", tapeHint1: "Click the tape to play, click again to stop", tapeEmpty: "Blank tape, coming soon",
    profile: "90s profile", schools: "Old schools", schoolsAsk: "Did you study here too? Sign the guestbook!", album: "Old photo album",
    game: "Teo's banana run", gameOpen: "Click to play", gameStart: "Press ▶, space or tap to run", gameSound: "Sound on/off", gameScore: "Bananas", gameBest: "Best", gameOver: "Oops, tripped! Press ▶ to play again", gameHelp: "Help Teo run through the village, jump to eat bananas and avoid rocks and haystacks. Jump: space, ↑ or tap; you can jump twice.", gameJump: "Jump",
    tank: "Ballpoint tanks", tankOpen: "Tap the screen to play tanks", tankStart: "Press ▶ or space to start", tankScore: "Hits", tankLives: "Lives", tankWave: "Wave", tankOver: "Out of lives! Press ▶ to play again", tankHelp: "A tank battle drawn in ballpoint pen on a school notebook: your blue tank shoots the red ones. Erasers and pencils break, rulers don't. Move: arrow keys or WASD, fire: space.", tankFire: "Fire", snake: "Hungry snake", snakeStart: "Press ▶ or space to start", snakeScore: "Plums", snakeOver: "Crashed! Press ▶ to play again", snakeHelp: "Steer the snake to eat plums; each one makes it longer and faster. Don't hit the wall or your own tail. Steer: arrow keys, WASD, the buttons or swipe.", close: "Close",
  },
  "zh-hans": {
    gb: "留言簿", gbName: "你的名字", gbMsg: "留言", gbSend: "写留言",
    gbThanks: "谢谢你！留言在团读过后显示。", gbEmpty: "还没有留言，来写第一页吧！",
    gbError: "暂时无法发送，请稍后再试。", gbLoading: "正在打开留言簿…",
    gbContact: "电话、邮箱和链接只有团能看到，不会公开。", gbEmail: "电子邮箱", gbPhone: "电话号码", gbLink: "博客、Facebook 或 Instagram", gbBad: "邮箱、电话或链接格式不对，请检查一下。", gbOptin: "接收团的来信（随时可以退订）",
    gbRules: {"ngan": "留言至少需要 100 个字符，表情和图标不计。你现在有 {n} 个。", "link": "请不要在留言里写链接、邮箱或电话，上面有专门的栏位。", "spam": "这条留言像广告或赌博内容，无法发送。", "lap": "留言里有字母或符号一直重复（比如“aaaaa”），请修改一下。", "chu": "请写有意义的句子，不要只写数字、符号或乱打的字。", "hoa": "请不要把整段留言都写成大写字母。", "tu": "留言一直重复几个词，请写成有意义的句子。", "trung": "已经有人发过一模一样的留言了，请写你自己的话。", "nhanh": "你刚刚写过留言，请 10 分钟后再发。", "nhieu": "每人每天最多写 3 条留言，明天再来吧。", "ban": "留言簿现在收到的留言太多，请过几分钟再试。", "dem": "再输入 {con} 个字符就可以发送", "du": "✓ 字数够了，可以发送"},
    friends: "交朋友，一起学", friendsText: "想和团交朋友、一起学习？在“和团一起学”免费注册。", friendsBtn: "注册会员",
    tape: "卡带机", tapeHint: "点击磁带播放，再点切换下一首", tapeHint1: "点击磁带播放，再点停止", tapeEmpty: "空白磁带，敬请期待",
    profile: "90后档案", schools: "母校", schoolsAsk: "你也在这里读过书吗？给团留言吧！", album: "老照片",
    game: "小阿條摘香蕉", gameOpen: "点击开始游戏", gameStart: "按 ▶、空格键或点屏幕开始跑", gameSound: "开关声音", gameScore: "香蕉", gameBest: "最高分", gameOver: "摔倒了！按 ▶ 再玩一次", gameHelp: "帮阿條穿过村庄，跳起来吃香蕉，躲开石头和草堆。跳：空格、↑ 或点屏幕，可以连跳两次。", gameJump: "跳",
    tank: "圆珠笔坦克", tankOpen: "点屏幕玩坦克", tankStart: "按 ▶ 或空格开始", tankScore: "击毁", tankLives: "生命", tankWave: "波次", tankOver: "没命了！按 ▶ 再玩一次", tankHelp: "用圆珠笔画在作业本上的坦克大战：你的蓝坦克打红坦克。橡皮和铅笔能打碎，尺子打不碎。移动：方向键或 WASD，开火：空格。", tankFire: "开火", snake: "贪吃蛇", snakeStart: "按 ▶ 或空格键开始", snakeScore: "李子", snakeOver: "撞到了！按 ▶ 再玩一次", snakeHelp: "控制小蛇吃李子，每吃一个就变长一节、爬得更快。别撞墙，也别咬到自己。操作：方向键、WASD、按钮或滑动屏幕。", close: "关闭",
  },
  "zh-hant": {
    gb: "留言簿", gbName: "你的名字", gbMsg: "留言", gbSend: "寫留言",
    gbThanks: "謝謝你！留言在團讀過後顯示。", gbEmpty: "還沒有留言，來寫第一頁吧！",
    gbError: "暫時無法發送，請稍後再試。", gbLoading: "正在打開留言簿…",
    gbContact: "電話、郵件和連結只有團看得到，不會公開。", gbEmail: "電子郵件", gbPhone: "電話號碼", gbLink: "部落格、Facebook 或 Instagram", gbBad: "郵件、電話或連結格式不對，請檢查一下。", gbOptin: "接收團的來信（隨時可以退訂）",
    gbRules: {"ngan": "留言至少需要 100 個字元，表情和圖示不計。你現在有 {n} 個。", "link": "請不要在留言裡寫連結、郵件或電話，上面有專門的欄位。", "spam": "這則留言像廣告或賭博內容，無法送出。", "lap": "留言裡有字母或符號一直重複（例如「aaaaa」），請修改一下。", "chu": "請寫有意義的句子，不要只寫數字、符號或亂打的字。", "hoa": "請不要把整段留言都寫成大寫字母。", "tu": "留言一直重複幾個詞，請寫成有意義的句子。", "trung": "已經有人送出一模一樣的留言了，請寫你自己的話。", "nhanh": "你剛剛寫過留言，請 10 分鐘後再送出。", "nhieu": "每人每天最多寫 3 則留言，明天再來吧。", "ban": "留言簿現在收到的留言太多，請過幾分鐘再試。", "dem": "再輸入 {con} 個字元就可以送出", "du": "✓ 字數夠了，可以送出"},
    friends: "交朋友，一起學", friendsText: "想和團交朋友、一起學習？在「和團一起學」免費註冊。", friendsBtn: "註冊會員",
    tape: "卡帶機", tapeHint: "點擊磁帶播放，再點切換下一首", tapeHint1: "點擊磁帶播放，再點停止", tapeEmpty: "空白磁帶，敬請期待",
    profile: "90後檔案", schools: "母校", schoolsAsk: "你也在這裡讀過書嗎？給團留言吧！", album: "老照片",
    game: "小阿條摘香蕉", gameOpen: "點擊開始遊戲", gameStart: "按 ▶、空白鍵或點螢幕開始跑", gameSound: "開關聲音", gameScore: "香蕉", gameBest: "最高分", gameOver: "摔倒了！按 ▶ 再玩一次", gameHelp: "幫阿條穿過村莊，跳起來吃香蕉，躲開石頭和草堆。跳：空白鍵、↑ 或點螢幕，可以連跳兩次。", gameJump: "跳",
    tank: "原子筆坦克", tankOpen: "點螢幕玩坦克", tankStart: "按 ▶ 或空白鍵開始", tankScore: "擊毀", tankLives: "生命", tankWave: "波次", tankOver: "沒命了！按 ▶ 再玩一次", tankHelp: "用原子筆畫在作業簿上的坦克大戰：你的藍坦克打紅坦克。橡皮擦和鉛筆打得碎，尺打不碎。移動：方向鍵或 WASD，開火：空白鍵。", tankFire: "開火", snake: "貪吃蛇", snakeStart: "按 ▶ 或空白鍵開始", snakeScore: "李子", snakeOver: "撞到了！按 ▶ 再玩一次", snakeHelp: "控制小蛇吃李子，每吃一個就變長一節、爬得更快。別撞牆，也別咬到自己。操作：方向鍵、WASD、按鈕或滑動螢幕。", close: "關閉",
  },
  es: {
    gb: "Libro de visitas", gbName: "Tu nombre", gbMsg: "Mensaje", gbSend: "Firmar",
    gbThanks: "¡Gracias! Tu mensaje aparecerá cuando Tuan lo lea.", gbEmpty: "Aún no hay mensajes. ¡Firma el primero!",
    gbError: "No se pudo enviar, inténtalo más tarde.", gbLoading: "Abriendo el libro de visitas…",
    gbContact: "Solo Tuan ve tu teléfono, correo y enlace. Nunca se publican.", gbEmail: "Correo", gbPhone: "Teléfono", gbLink: "Blog, Facebook o Instagram", gbBad: "El correo, el teléfono o el enlace no parece correcto, revísalo.", gbOptin: "Recibir correos de Tuan (puedes darte de baja cuando quieras)",
    gbRules: {"ngan": "El mensaje necesita al menos 100 caracteres, sin contar caritas ni emojis. Llevas {n}.", "link": "No pongas enlaces, correos ni teléfonos en el mensaje; para eso están los campos de arriba.", "spam": "El mensaje parece publicidad o apuestas, así que no se puede enviar.", "lap": "Tu mensaje repite una letra o signo muchas veces seguidas (como \"aaaaa\"). Corrígelo, por favor.", "chu": "Escribe frases con sentido, no solo números, símbolos o teclas al azar.", "hoa": "No escribas todo el mensaje en mayúsculas, por favor.", "tu": "Tu mensaje repite las mismas palabras. Escribe frases con sentido, por favor.", "trung": "Alguien ya envió este mismo mensaje. Escribe el tuyo propio.", "nhanh": "Acabas de firmar el libro. Espera 10 minutos para enviar otro.", "nhieu": "Puedes firmar hasta 3 veces al día. Vuelve mañana.", "ban": "El libro está recibiendo demasiados mensajes ahora. Inténtalo de nuevo en unos minutos.", "dem": "Faltan {con} caracteres para poder enviar", "du": "✓ Ya puedes enviar"},
    friends: "Amigos y aprender", friendsText: "¿Quieres ser amigo y aprender con Tuan? Crea una cuenta gratis en Aprende con Tuan.", friendsBtn: "Registrarse",
    tape: "Radiocasete", tapeHint: "Pulsa la cinta para escuchar; otra vez, la siguiente", tapeHint1: "Pulsa la cinta para escuchar; otra vez, para parar", tapeEmpty: "Cinta virgen, muy pronto",
    profile: "Perfil de los 90", schools: "Mis escuelas", schoolsAsk: "¿También estudiaste aquí? ¡Firma el libro!", album: "Álbum de fotos antiguas",
    game: "Teo y los plátanos", gameOpen: "Pulsa para jugar", gameStart: "Pulsa ▶, espacio o toca para correr", gameSound: "Activar o silenciar", gameScore: "Plátanos", gameBest: "Récord", gameOver: "¡Tropezó! Pulsa ▶ para jugar otra vez", gameHelp: "Ayuda a Teo a cruzar el pueblo, salta para comer plátanos y esquiva piedras y pajares. Saltar: espacio, ↑ o toca; puedes saltar dos veces.", gameJump: "Saltar",
    tank: "Tanques de bolígrafo", tankOpen: "Toca la pantalla para jugar a tanques", tankStart: "Pulsa ▶ o espacio para empezar", tankScore: "Derribos", tankLives: "Vidas", tankWave: "Oleada", tankOver: "¡Sin vidas! Pulsa ▶ para jugar otra vez", tankHelp: "Una batalla de tanques dibujada con bolígrafo en un cuaderno escolar: tu tanque azul dispara a los rojos. Las gomas y los lápices se rompen, las reglas no. Mover: flechas o WASD, disparar: espacio.", tankFire: "Disparar", snake: "La serpiente glotona", snakeStart: "Pulsa ▶ o espacio para empezar", snakeScore: "Ciruelas", snakeOver: "¡Chocó! Pulsa ▶ para jugar otra vez", snakeHelp: "Guía a la serpiente para comer ciruelas; con cada una crece y va más rápido. No choques con la pared ni con tu cola. Mover: flechas, WASD, botones o desliza.", close: "Cerrar",
  },
};

// Cửa sổ Cửa hàng trên trang chủ.
export const SHOP_URL = "https://shop.luuvantuan.com";
export const SHOP: Record<Lang, { title: string; text: string; btn: string }> = {
  vi: { title: "Cửa hàng", text: "Ghé cửa hàng của Tuấn xem đang bán món gì nhé.", btn: "Vào cửa hàng" },
  en: { title: "Shop", text: "Drop by Tuan's shop and see what's on sale.", btn: "Visit the shop" },
  "zh-hans": { title: "商店", text: "来团的小店看看在卖什么吧。", btn: "进入商店" },
  "zh-hant": { title: "商店", text: "來團的小店看看在賣什麼吧。", btn: "進入商店" },
  es: { title: "Tienda", text: "Pasa por la tienda de Tuan y mira qué hay.", btn: "Ir a la tienda" },
};

// Chữ của game Ô ăn quan.
export const QUAN: Record<Lang, {name: string; you: string; bot: string; turn: string; pick: string; botTurn: string; win: string; lose: string; draw: string; again: string; help: string; two: string; one: string; p1: string; p2: string; turn1: string; turn2: string; win1: string; win2: string; }> = {
  "vi": { name: "Ô ăn quan", you: "Bạn", bot: "Máy", turn: "Lượt bạn: chạm một ô hàng dưới.", pick: "Chọn hướng rải: ◀ hay ▶", botTurn: "Máy đang đi…", win: "Bạn thắng!", lose: "Máy thắng.", draw: "Hoà!", again: "Ván mới", help: "Chạm một ô hàng dưới rồi chọn hướng. Rải mỗi ô một quân, ô kế còn quân thì bốc rải tiếp, gặp ô trống thì ăn ô phía sau. Quan tính 10 điểm. Hết cả hai quan là tàn ván.", two: "2 người chơi", one: "Chơi với máy", p1: "Người 1", p2: "Người 2", turn1: "Lượt người 1: chạm một ô hàng dưới.", turn2: "Lượt người 2: chạm một ô hàng trên.", win1: "Người 1 thắng!", win2: "Người 2 thắng!" },
  "en": { name: "Mandarin squares", you: "You", bot: "Computer", turn: "Your turn: tap a square in the bottom row.", pick: "Choose a direction: ◀ or ▶", botTurn: "Computer is moving…", win: "You win!", lose: "Computer wins.", draw: "Draw!", again: "New game", help: "A Vietnamese folk game (Ô ăn quan). Pick a bottom square and a direction, drop one stone per square; keep going if the next square has stones, and capture the square after an empty one. A big stone is worth 10. The game ends when both end squares are empty.", two: "2 players", one: "Play the computer", p1: "Player 1", p2: "Player 2", turn1: "Player 1: tap a square in the bottom row.", turn2: "Player 2: tap a square in the top row.", win1: "Player 1 wins!", win2: "Player 2 wins!" },
  "zh-hans": { name: "吃官格", you: "你", bot: "电脑", turn: "轮到你：点下排的一格。", pick: "选择方向：◀ 或 ▶", botTurn: "电脑在走…", win: "你赢了！", lose: "电脑赢了。", draw: "平局！", again: "新一局", help: "越南民间游戏 Ô ăn quan。选下排一格和方向，每格放一子；下一格有子就拿起继续放，下一格为空则吃掉空格后面那格。官子算 10 分。两个官格都空了就结束。", two: "双人对战", one: "和电脑玩", p1: "玩家 1", p2: "玩家 2", turn1: "玩家 1：点下排的一格。", turn2: "玩家 2：点上排的一格。", win1: "玩家 1 赢了！", win2: "玩家 2 赢了！" },
  "zh-hant": { name: "吃官格", you: "你", bot: "電腦", turn: "輪到你：點下排的一格。", pick: "選擇方向：◀ 或 ▶", botTurn: "電腦在走…", win: "你贏了！", lose: "電腦贏了。", draw: "平手！", again: "新一局", help: "越南民間遊戲 Ô ăn quan。選下排一格和方向，每格放一子；下一格有子就拿起繼續放，下一格為空則吃掉空格後面那格。官子算 10 分。兩個官格都空了就結束。", two: "雙人對戰", one: "和電腦玩", p1: "玩家 1", p2: "玩家 2", turn1: "玩家 1：點下排的一格。", turn2: "玩家 2：點上排的一格。", win1: "玩家 1 贏了！", win2: "玩家 2 贏了！" },
  "es": { name: "Casillas del mandarín", you: "Tú", bot: "Máquina", turn: "Tu turno: toca una casilla de abajo.", pick: "Elige la dirección: ◀ o ▶", botTurn: "La máquina está jugando…", win: "¡Ganaste!", lose: "Gana la máquina.", draw: "¡Empate!", again: "Nueva partida", help: "Juego popular vietnamita (Ô ăn quan). Elige una casilla de abajo y una dirección y reparte una ficha por casilla; si la siguiente tiene fichas, sigue; si está vacía, capturas la de detrás. La ficha grande vale 10. Acaba cuando las dos casillas de los extremos quedan vacías.", two: "2 jugadores", one: "Contra la máquina", p1: "Jugador 1", p2: "Jugador 2", turn1: "Jugador 1: toca una casilla de abajo.", turn2: "Jugador 2: toca una casilla de arriba.", win1: "¡Gana el jugador 1!", win2: "¡Gana el jugador 2!" },
};
