// Phong cách trẻ (Gen Alpha) trên nền 9x, anh nhờ 02/01/2027: "lam hieu ung gen anpha cho toan bo trang luuvantuan.com luon nhe".
// Anh bật, tắt từng món ở Quản trị → Trang chủ → Hiệu ứng trẻ (hieuUng.tat trong settings.json). Người xem tự tắt bằng nút ✨ ở thanh dưới (localStorage "hieu-ung").
// Kiểu dáng: src/styles/tre.css. Mã chạy: src/scripts/tre.ts. Hình: src/tre-hinh.ts.
import type { Lang } from "./i18n";

/** Các món. Thêm món thì thêm ở TRE_MON trong public/admin/admin.js. */
export const MON = ["mau", "nghe", "cham", "so", "doc"] as const;

// true: chỉ ai mở trang kèm ?hieu-ung=thu mới thấy (xem thử trên web thật trước khi mở cho mọi người).
const DANG_THU = false;

/** Chạy trong <head> trước khi vẽ trang để không nháy: data-tre = các món đang bật, data-tre-dong = máy cho phép chuyển động, data-tre-em = trang cần yên. */
export function maDau(tat: string[], em: boolean): string {
  const co = MON.filter((m) => !tat.includes(m) && (!em || m === "mau"));
  return `window.treDat=function(){var s=document.documentElement.dataset;delete s.tre;delete s.treDong;delete s.treCo;${em ? 's.treEm="";' : ""}try{var L=localStorage;`
    + (DANG_THU ? `if(/[?&]hieu-ung=thu/.test(location.search))L.setItem("tre-thu","1");if(!L.getItem("tre-thu"))return;` : "")
    + `if(${MON.every((m) => tat.includes(m))})return;s.treCo="";if(L.getItem("hieu-ung")==="tat")return;s.tre=${JSON.stringify(co.join(" "))};`
    + `if(!matchMedia("(prefers-reduced-motion: reduce)").matches${DANG_THU ? '&&!/[?&]tinh=1/.test(location.search)' : ""})s.treDong=""}catch(e){}};treDat()`;
}

type Dan = "nha" | "bang" | "tang" | "teo" | "ran" | "quan" | "but" | "blog";
type S = {
  /** Lời khen khi chạm chú nghé liên tiếp, [từ lần thứ mấy, lời], xếp từ cao xuống. */
  khen: [number, string][];
  chao: string; laiGhe: string; choi: string; but: string; doc: string; hoc: string; nghe: string;
  kyLuc: string; thang: string; an: string[]; docXong: string;
  so: string; soMo: string; dan: Record<Dan, [string, string]>; duoc: string; du: string;
  bat: string; tat: string;
};
export const TRE: Record<Lang, S> = {
  vi: {
    khen: [[20, "Nghé chóng mặt rồi!"], [14, "Hết nước chấm!"], [9, "Đỉnh luôn!"], [6, "Cháy quá!"], [3, "Xịn xò!"], [2, "Nữa đi!"], [1, "Nghé ọ!"]],
    chao: "Chào bạn mới!", laiGhe: "Lại ghé à, quý quá!", choi: "Làm một ván đi!", but: "Ghi vài dòng nha!", doc: "Đọc cùng nha!", hoc: "Vào học thôi!", nghe: "Chú nghé, chạm để chơi",
    kyLuc: "Kỷ lục mới!", thang: "Thắng rồi!", an: ["Ngon!", "Xịn xò!", "Cháy quá!", "Đỉnh luôn!"], docXong: "Đọc xong rồi, giỏi quá!",
    so: "Sổ hình dán", soMo: "Chơi, đọc, nghe là có hình. Chạm vào ô để đi tìm.",
    dan: { nha: ["Ghé nhà", "Mở trang chủ"], bang: ["Băng cát-xét", "Bấm băng cát-xét để nghe"], tang: ["Xe tăng", "Chơi Xe tăng bút bi"], teo: ["Hái chuối", "Chơi Tèo đi hái chuối"], ran: ["Rắn", "Chơi Rắn săn mồi"], quan: ["Ô ăn quan", "Chơi Ô ăn quan"], but: ["Lưu bút", "Ghé trang Lưu bút"], blog: ["Mọt sách", "Đọc hết một bài viết"] },
    duoc: "Được hình dán", du: "Đủ bộ hình dán! Đỉnh luôn!", bat: "Bật hiệu ứng", tat: "Tắt hiệu ứng",
  },
  en: {
    khen: [[20, "I'm dizzy!"], [14, "Unreal!"], [9, "Legend!"], [6, "On fire!"], [3, "So good!"], [2, "Again!"], [1, "Moo!"]],
    chao: "Hi there!", laiGhe: "You're back, yay!", choi: "Play a round!", but: "Leave a note!", doc: "Let's read!", hoc: "Time to learn!", nghe: "Little buffalo, tap to play",
    kyLuc: "New record!", thang: "You win!", an: ["Yum!", "So good!", "On fire!", "Legend!"], docXong: "All done, nice reading!",
    so: "Sticker book", soMo: "Play, read or listen to collect them. Tap a slot to find one.",
    dan: { nha: ["Home", "Open the home page"], bang: ["Cassette", "Tap the cassette to listen"], tang: ["Tanks", "Play the tank game"], teo: ["Bananas", "Play the banana game"], ran: ["Snake", "Play the snake game"], quan: ["Mandarin", "Play the Vietnamese board game"], but: ["Guestbook", "Visit the guestbook"], blog: ["Bookworm", "Read a post to the end"] },
    duoc: "New sticker", du: "Full sticker book! Legend!", bat: "Turn effects on", tat: "Turn effects off",
  },
  "zh-hans": {
    khen: [[20, "头晕啦！"], [14, "太神了！"], [9, "绝了！"], [6, "燃起来了！"], [3, "真棒！"], [2, "再来！"], [1, "哞！"]],
    chao: "你好呀！", laiGhe: "又来啦，真好！", choi: "来一局吧！", but: "留句话吧！", doc: "一起读吧！", hoc: "上课啦！", nghe: "小水牛，点一点",
    kyLuc: "新纪录！", thang: "你赢了！", an: ["好吃！", "真棒！", "燃起来了！", "绝了！"], docXong: "读完啦，真棒！",
    so: "贴纸本", soMo: "玩一玩、读一读、听一听就能收集。点格子去找。",
    dan: { nha: ["回家", "打开首页"], bang: ["磁带", "点磁带听音乐"], tang: ["坦克", "玩坦克游戏"], teo: ["香蕉", "玩摘香蕉"], ran: ["贪吃蛇", "玩贪吃蛇"], quan: ["播棋", "玩越南播棋"], but: ["留言簿", "看看留言簿"], blog: ["书虫", "读完一篇文章"] },
    duoc: "获得贴纸", du: "贴纸集齐了！绝了！", bat: "打开特效", tat: "关闭特效",
  },
  "zh-hant": {
    khen: [[20, "頭暈啦！"], [14, "太神了！"], [9, "絕了！"], [6, "燃起來了！"], [3, "真棒！"], [2, "再來！"], [1, "哞！"]],
    chao: "你好呀！", laiGhe: "又來啦，真好！", choi: "來一局吧！", but: "留句話吧！", doc: "一起讀吧！", hoc: "上課啦！", nghe: "小水牛，點一點",
    kyLuc: "新紀錄！", thang: "你贏了！", an: ["好吃！", "真棒！", "燃起來了！", "絕了！"], docXong: "讀完啦，真棒！",
    so: "貼紙本", soMo: "玩一玩、讀一讀、聽一聽就能收集。點格子去找。",
    dan: { nha: ["回家", "打開首頁"], bang: ["卡帶", "點卡帶聽音樂"], tang: ["坦克", "玩坦克遊戲"], teo: ["香蕉", "玩摘香蕉"], ran: ["貪吃蛇", "玩貪吃蛇"], quan: ["播棋", "玩越南播棋"], but: ["留言簿", "看看留言簿"], blog: ["書蟲", "讀完一篇文章"] },
    duoc: "獲得貼紙", du: "貼紙集齊了！絕了！", bat: "打開特效", tat: "關閉特效",
  },
  es: {
    khen: [[20, "¡Qué mareo!"], [14, "¡Increíble!"], [9, "¡Leyenda!"], [6, "¡En llamas!"], [3, "¡Genial!"], [2, "¡Otra vez!"], [1, "¡Muu!"]],
    chao: "¡Hola!", laiGhe: "¡Has vuelto!", choi: "¡Juega una!", but: "¡Deja un mensaje!", doc: "¡A leer!", hoc: "¡A estudiar!", nghe: "Bufalito, toca para jugar",
    kyLuc: "¡Nuevo récord!", thang: "¡Ganaste!", an: ["¡Ñam!", "¡Genial!", "¡En llamas!", "¡Leyenda!"], docXong: "¡Terminaste, bravo!",
    so: "Álbum de pegatinas", soMo: "Juega, lee o escucha para reunirlas. Toca una casilla para buscarla.",
    dan: { nha: ["Casa", "Abre el inicio"], bang: ["Casete", "Toca el casete para escuchar"], tang: ["Tanques", "Juega a los tanques"], teo: ["Plátanos", "Juega a los plátanos"], ran: ["Serpiente", "Juega a la serpiente"], quan: ["Mandarín", "Juega al tablero vietnamita"], but: ["Visitas", "Visita el libro de visitas"], blog: ["Lector", "Lee un artículo entero"] },
    duoc: "Nueva pegatina", du: "¡Álbum completo! ¡Leyenda!", bat: "Activar efectos", tat: "Quitar efectos",
  },
};
