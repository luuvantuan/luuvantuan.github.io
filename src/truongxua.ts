// Chức năng kiểu "trường xưa" cho trang 9x: lưu bút, bạn bè, nhạc, hồ sơ, trường cũ, album ảnh xưa.
// Chữ giao diện đủ 5 ngôn ngữ. Nội dung hồ sơ, trường, ảnh nằm trong src/data/hoso9x.json (anh Tuấn điền).
import type { Lang } from "./i18n";

// Supabase của anh Tuấn (dùng chung với hoc.luuvantuan.com). Đây là khoá công khai (publishable),
// được thiết kế để nằm trong trình duyệt; quyền bị giới hạn bởi RLS của bảng luu_but:
// khách chỉ ghi được lời nhắn chưa duyệt và chỉ đọc được lời nhắn đã duyệt.
export const SUPABASE_URL = "https://gncrtwkdjihtwyfnudxw.supabase.co";
export const SUPABASE_KEY = "sb_publishable_CalCguWulrTSyAtjUXIuuQ_XISp9dnI";

export const HOC_REGISTER = "https://hoc.luuvantuan.com/register";

type S = {
  gb: string; gbName: string; gbMsg: string; gbSend: string; gbThanks: string; gbEmpty: string; gbError: string; gbLoading: string;
  friends: string; friendsText: string; friendsBtn: string;
  tape: string; tapeHint: string; sideA: string; sideB: string; tapePick: string; tapeNote: string; tapePlay: string; tapeNext: string; tapeEmpty: string;
  profile: string; schools: string; schoolsAsk: string; album: string;
  game: string; gameOpen: string; gameStart: string; gameScore: string; gameBest: string; gameOver: string; gameHelp: string; gameJump: string; close: string;
  tank: string; tankOpen: string; tankStart: string; tankScore: string; tankLives: string; tankWave: string; tankOver: string; tankHelp: string; tankFire: string;
};

export const TX: Record<Lang, S> = {
  vi: {
    gb: "Lưu bút", gbName: "Tên bạn", gbMsg: "Lời nhắn", gbSend: "Ghi lưu bút",
    gbThanks: "Cảm ơn bạn! Lời nhắn sẽ hiện sau khi Tuấn đọc.", gbEmpty: "Chưa có lời nhắn nào. Bạn ghi trang đầu nhé!",
    gbError: "Chưa gửi được, bạn thử lại sau nhé.", gbLoading: "Đang mở lưu bút…",
    friends: "Bạn bè & học cùng", friendsText: "Muốn làm bạn và học cùng Tuấn? Tạo tài khoản miễn phí ở trang Học cùng Tuấn.", friendsBtn: "Đăng ký thành viên",
    tape: "Máy cát-xét", tapeHint: "Bấm băng là phát, bấm nữa là chuyển bài", sideA: "Mặt A · Nhạc NCS kinh điển", sideB: "Mặt B · Đài ngày xưa", tapePick: "Bấm băng là phát, hết bài tự chuyển.", tapeNote: "Music provided by NoCopyrightSounds, phát từ kênh YouTube chính thức của NCS.", tapePlay: "Nghe", tapeNext: "Bài tiếp", tapeEmpty: "Băng trắng, sắp có",
    profile: "Hồ sơ 9x", schools: "Trường xưa", schoolsAsk: "Bạn cũng học ở đây? Ghi lưu bút cho Tuấn nhé!", album: "Album ảnh xưa",
    game: "Tèo đi hái chuối", gameOpen: "Bấm để chơi game", gameStart: "Bấm ▶, phím cách hoặc chạm màn hình để chạy", gameScore: "Chuối", gameBest: "Kỷ lục", gameOver: "Vấp ngã rồi! Bấm ▶ chơi lại", gameHelp: "Giúp Tèo chạy qua làng, nhảy ăn chuối, tránh hòn đá và đống rơm. Nhảy: phím cách, ↑ hoặc chạm màn hình, nhảy được hai lần.", gameJump: "Nhảy",
    tank: "Xe tăng bút bi", tankOpen: "Bấm màn hình để chơi xe tăng", tankStart: "Bấm ▶ hoặc phím cách để vào trận", tankScore: "Hạ", tankLives: "Mạng", tankWave: "Đợt", tankOver: "Hết mạng rồi! Bấm ▶ chơi lại", tankHelp: "Trận xe tăng vẽ bằng bút bi trên giấy vở ô li: xe xanh của bạn bắn hạ xe đỏ. Cục tẩy và bút chì bắn vỡ được, thước kẻ thì không. Đi: phím mũi tên hoặc WASD, bắn: phím cách.", tankFire: "Bắn", close: "Đóng",
  },
  en: {
    gb: "Guestbook", gbName: "Your name", gbMsg: "Message", gbSend: "Sign the guestbook",
    gbThanks: "Thank you! Your message will appear after Tuan reads it.", gbEmpty: "No messages yet. Be the first to sign!",
    gbError: "Could not send, please try again later.", gbLoading: "Opening the guestbook…",
    friends: "Friends & learning", friendsText: "Want to be friends and learn with Tuan? Create a free account on Learn with Tuan.", friendsBtn: "Sign up",
    tape: "Cassette player", tapeHint: "Click the tape to play, click again for the next track", sideA: "Side A · NCS classics", sideB: "Side B · Old radio", tapePick: "Press play; the next track starts by itself.", tapeNote: "Music provided by NoCopyrightSounds, played from the official NCS YouTube channel.", tapePlay: "Play", tapeNext: "Next", tapeEmpty: "Blank tape, coming soon",
    profile: "90s profile", schools: "Old schools", schoolsAsk: "Did you study here too? Sign the guestbook!", album: "Old photo album",
    game: "Teo's banana run", gameOpen: "Click to play", gameStart: "Press ▶, space or tap to run", gameScore: "Bananas", gameBest: "Best", gameOver: "Oops, tripped! Press ▶ to play again", gameHelp: "Help Teo run through the village, jump to eat bananas and avoid rocks and haystacks. Jump: space, ↑ or tap; you can jump twice.", gameJump: "Jump",
    tank: "Ballpoint tanks", tankOpen: "Tap the screen to play tanks", tankStart: "Press ▶ or space to start", tankScore: "Hits", tankLives: "Lives", tankWave: "Wave", tankOver: "Out of lives! Press ▶ to play again", tankHelp: "A tank battle drawn in ballpoint pen on a school notebook: your blue tank shoots the red ones. Erasers and pencils break, rulers don't. Move: arrow keys or WASD, fire: space.", tankFire: "Fire", close: "Close",
  },
  "zh-hans": {
    gb: "留言簿", gbName: "你的名字", gbMsg: "留言", gbSend: "写留言",
    gbThanks: "谢谢你！留言在团读过后显示。", gbEmpty: "还没有留言，来写第一页吧！",
    gbError: "暂时无法发送，请稍后再试。", gbLoading: "正在打开留言簿…",
    friends: "交朋友，一起学", friendsText: "想和团交朋友、一起学习？在“和团一起学”免费注册。", friendsBtn: "注册会员",
    tape: "卡带机", tapeHint: "点击磁带播放，再点切换下一首", sideA: "A 面 · NCS 经典", sideB: "B 面 · 老电台", tapePick: "按下播放，自动播放下一首。", tapeNote: "Music provided by NoCopyrightSounds，通过 NCS 官方 YouTube 频道播放。", tapePlay: "收听", tapeNext: "下一首", tapeEmpty: "空白磁带，敬请期待",
    profile: "90后档案", schools: "母校", schoolsAsk: "你也在这里读过书吗？给团留言吧！", album: "老照片",
    game: "小阿條摘香蕉", gameOpen: "点击开始游戏", gameStart: "按 ▶、空格键或点屏幕开始跑", gameScore: "香蕉", gameBest: "最高分", gameOver: "摔倒了！按 ▶ 再玩一次", gameHelp: "帮阿條穿过村庄，跳起来吃香蕉，躲开石头和草堆。跳：空格、↑ 或点屏幕，可以连跳两次。", gameJump: "跳",
    tank: "圆珠笔坦克", tankOpen: "点屏幕玩坦克", tankStart: "按 ▶ 或空格开始", tankScore: "击毁", tankLives: "生命", tankWave: "波次", tankOver: "没命了！按 ▶ 再玩一次", tankHelp: "用圆珠笔画在作业本上的坦克大战：你的蓝坦克打红坦克。橡皮和铅笔能打碎，尺子打不碎。移动：方向键或 WASD，开火：空格。", tankFire: "开火", close: "关闭",
  },
  "zh-hant": {
    gb: "留言簿", gbName: "你的名字", gbMsg: "留言", gbSend: "寫留言",
    gbThanks: "謝謝你！留言在團讀過後顯示。", gbEmpty: "還沒有留言，來寫第一頁吧！",
    gbError: "暫時無法發送，請稍後再試。", gbLoading: "正在打開留言簿…",
    friends: "交朋友，一起學", friendsText: "想和團交朋友、一起學習？在「和團一起學」免費註冊。", friendsBtn: "註冊會員",
    tape: "卡帶機", tapeHint: "點擊磁帶播放，再點切換下一首", sideA: "A 面 · NCS 經典", sideB: "B 面 · 老電台", tapePick: "按下播放，自動播放下一首。", tapeNote: "Music provided by NoCopyrightSounds，透過 NCS 官方 YouTube 頻道播放。", tapePlay: "收聽", tapeNext: "下一首", tapeEmpty: "空白磁帶，敬請期待",
    profile: "90後檔案", schools: "母校", schoolsAsk: "你也在這裡讀過書嗎？給團留言吧！", album: "老照片",
    game: "小阿條摘香蕉", gameOpen: "點擊開始遊戲", gameStart: "按 ▶、空白鍵或點螢幕開始跑", gameScore: "香蕉", gameBest: "最高分", gameOver: "摔倒了！按 ▶ 再玩一次", gameHelp: "幫阿條穿過村莊，跳起來吃香蕉，躲開石頭和草堆。跳：空白鍵、↑ 或點螢幕，可以連跳兩次。", gameJump: "跳",
    tank: "原子筆坦克", tankOpen: "點螢幕玩坦克", tankStart: "按 ▶ 或空白鍵開始", tankScore: "擊毀", tankLives: "生命", tankWave: "波次", tankOver: "沒命了！按 ▶ 再玩一次", tankHelp: "用原子筆畫在作業簿上的坦克大戰：你的藍坦克打紅坦克。橡皮擦和鉛筆打得碎，尺打不碎。移動：方向鍵或 WASD，開火：空白鍵。", tankFire: "開火", close: "關閉",
  },
  es: {
    gb: "Libro de visitas", gbName: "Tu nombre", gbMsg: "Mensaje", gbSend: "Firmar",
    gbThanks: "¡Gracias! Tu mensaje aparecerá cuando Tuan lo lea.", gbEmpty: "Aún no hay mensajes. ¡Firma el primero!",
    gbError: "No se pudo enviar, inténtalo más tarde.", gbLoading: "Abriendo el libro de visitas…",
    friends: "Amigos y aprender", friendsText: "¿Quieres ser amigo y aprender con Tuan? Crea una cuenta gratis en Aprende con Tuan.", friendsBtn: "Registrarse",
    tape: "Radiocasete", tapeHint: "Pulsa la cinta para escuchar; otra vez, la siguiente", sideA: "Cara A · Clásicos de NCS", sideB: "Cara B · Radio de antes", tapePick: "Pulsa y suena; la siguiente pista empieza sola.", tapeNote: "Music provided by NoCopyrightSounds, desde el canal oficial de NCS en YouTube.", tapePlay: "Escuchar", tapeNext: "Siguiente", tapeEmpty: "Cinta virgen, muy pronto",
    profile: "Perfil de los 90", schools: "Mis escuelas", schoolsAsk: "¿También estudiaste aquí? ¡Firma el libro!", album: "Álbum de fotos antiguas",
    game: "Teo y los plátanos", gameOpen: "Pulsa para jugar", gameStart: "Pulsa ▶, espacio o toca para correr", gameScore: "Plátanos", gameBest: "Récord", gameOver: "¡Tropezó! Pulsa ▶ para jugar otra vez", gameHelp: "Ayuda a Teo a cruzar el pueblo, salta para comer plátanos y esquiva piedras y pajares. Saltar: espacio, ↑ o toca; puedes saltar dos veces.", gameJump: "Saltar",
    tank: "Tanques de bolígrafo", tankOpen: "Toca la pantalla para jugar a tanques", tankStart: "Pulsa ▶ o espacio para empezar", tankScore: "Derribos", tankLives: "Vidas", tankWave: "Oleada", tankOver: "¡Sin vidas! Pulsa ▶ para jugar otra vez", tankHelp: "Una batalla de tanques dibujada con bolígrafo en un cuaderno escolar: tu tanque azul dispara a los rojos. Las gomas y los lápices se rompen, las reglas no. Mover: flechas o WASD, disparar: espacio.", tankFire: "Disparar", close: "Cerrar",
  },
};
