// Giao diện "thế giới 9x": chữ giao diện riêng của phong cách này (đủ 5 ngôn ngữ) và hình pixel vẽ tay.
// Hình pixel: mỗi chuỗi là một hàng, mỗi ký tự là một ô; "." là trong suốt, chữ cái tra màu trong bảng màu.
import type { Lang } from "./i18n";

export const RETRO: Record<Lang, { toys: string; online: string; visits: string; feed: string; posts: string }> = {
  vi: { toys: "Góc tuổi thơ", online: "đang trực tuyến", visits: "Lượt ghé của bạn", feed: "Cho thú cưng ăn", posts: "Bài viết" },
  en: { toys: "Childhood corner", online: "online", visits: "Your visits", feed: "Feed the pet", posts: "Posts" },
  "zh-hans": { toys: "童年角落", online: "在线", visits: "你的访问次数", feed: "喂宠物", posts: "文章" },
  "zh-hant": { toys: "童年角落", online: "線上", visits: "你的造訪次數", feed: "餵寵物", posts: "文章" },
  es: { toys: "Rincón de la infancia", online: "en línea", visits: "Tus visitas", feed: "Alimentar a la mascota", posts: "Artículos" },
};

import { HINH_NHO, MAU_HINH } from "./hinh-nho";

export type PixelArt = { rows: string[]; colors: Record<string, string> };

export const ICONS: Record<string, PixelArt> = {
  // Đèn dầu: logo trang (favicon.svg và public/icons/ vẽ từ hình này)
  lamp: {
    colors: { K: "#2b1a10", H: "#fff3b8", R: "#e2531b", O: "#ff9d2e", Y: "#ffd84a", W: "#fffdf0", G: "#e0a92e", D: "#9a6a12", B: "#2f8f86", C: "#8fd6cc", N: "#1d625c" },
    rows: [
      "......KKKK......",
      ".....KHHHHK.....",
      ".....KHRHHK.....",
      "....KHHRRHHK....",
      "....KHROORHK....",
      "....KHROYRHK....",
      "....KHOYYOHK....",
      "....KHOWYOHK....",
      ".....KHWWHK.....",
      "....KKKKKKKK....",
      "....KDGGGGDKKK..",
      ".....KKKKKK.KDK.",
      "...KKBCBBBBKK...",
      "..KBCCBBBBBBNK..",
      "..KBBBBBBBBNNK..",
      "...KKKKKKKKKK...",
    ],
  },
  // Quyển vở và bút chì: blog, bài viết
  notebook: {
    colors: { R: "#c62f2f", G: "#7a1c1c", W: "#fffdf0", L: "#8fa6dc", K: "#2b1a10", Y: "#ffd34d", O: "#e89a1c", P: "#f08aa0", S: "#f1c79b" },
    rows: [
      "..............KK",
      ".RRRRRRRRRRR.KPK",
      "GRWWWWWWWWWRKYOK",
      "GRWWWWWWWWWKYOK.",
      "GRWLLLLLLLKYOK..",
      "GRWWWWWWWKYOK...",
      "GRWLLLLLKYOK....",
      "GRWWWWWKYOKR....",
      "GRWLLLLKSKWR....",
      "GRWWWWWKKWWR....",
      "GRWLLLLLLLWR....",
      "GRWWWWWWWWWR....",
      "GRWLLLLLLWWR....",
      "GRWWWWWWWWWR....",
      ".RRRRRRRRRRR....",
      "................",
    ],
  },
  // Đĩa mềm: phần mềm
  floppy: {
    colors: { B: "#1f3f9a", S: "#c8c8c8", K: "#3a3a3a", W: "#fffdf0", L: "#9aa0c8" },
    rows: [
      "BBBBBBBBBBBBBB..",
      "BBSSSSSSSSSBBBB.",
      "BBSSSKKSSSSBBBBB",
      "BBSSSKKSSSSBBBBB",
      "BBSSSKKSSSSBBBBB",
      "BBSSSSSSSSSBBBBB",
      "BBBBBBBBBBBBBBBB",
      "BBWWWWWWWWWWWWBB",
      "BBWLLLLLLLLLLWBB",
      "BBWWWWWWWWWWWWBB",
      "BBWLLLLLLLLLLWBB",
      "BBWWWWWWWWWWWWBB",
      "BBWLLLLLLLLLLWBB",
      "BBWWWWWWWWWWWWBB",
      "BBWWWWWWWWWWWWBB",
      "BBBBBBBBBBBBBBBB",
    ],
  },
  // Băng cát xét: video
  cassette: {
    colors: { D: "#2b2b2b", O: "#e2531b", W: "#f5ecd6", R: "#d33333", K: "#222", C: "#bbbbbb", G: "#888" },
    rows: [
      "................",
      "................",
      "DDDDDDDDDDDDDDDD",
      "DOOOOOOOOOOOOOOD",
      "DOWWWWWWWWWWWWOD",
      "DOWRRRRRRRRRRWOD",
      "DOWKKWWWWWWKKWOD",
      "DOWKCKWWWWKCKWOD",
      "DOWKKWWWWWWKKWOD",
      "DOWWWWWWWWWWWWOD",
      "DOOOODDDDDDOOOOD",
      "DOOODGDGGDGDOOOD",
      "DDDDDDDDDDDDDDDD",
      "................",
      "................",
      "................",
    ],
  },
  // Túi mua sắm: shop
  bag: {
    colors: { O: "#b83f10", Y: "#ff8a3d", K: "#2b1a10" },
    rows: [
      "................",
      ".....KKKKKK.....",
      "....K......K....",
      "....K......K....",
      "..OOOOOOOOOOOO..",
      "..OYYYYYYYYYYO..",
      "..OYYYYYYYYYYO..",
      "..OYYYKYYKYYYO..",
      "..OYYYYYYYYYYO..",
      "..OYYKYYYYKYYO..",
      "..OYYYKKKKYYYO..",
      "..OYYYYYYYYYYO..",
      "..OYYYYYYYYYYO..",
      "..OOOOOOOOOOOO..",
      "................",
      "................",
    ],
  },
  // Cửa hàng: giống icon "Shop LVT" ở trang học và logo shop.luuvantuan.com
  shop: {
    colors: { G: "#1f5a3a", W: "#ffffff" },
    rows: [
      ".GGGGGGGGGGGGGG.",
      "GGGGGGGGGGGGGGGG",
      "GGWWWWWWWWWWWWGG",
      "GWWWWWWWWWWWWWWG",
      "GWWWWWWWWWWWWWWG",
      "GWWGGWWGGWWGGWWG",
      "GGGGGGGGGGGGGGGG",
      "GGGGGGGGGGGGGGGG",
      "GWGGGWGGGGWGWWWG",
      "GWGGGWGGGGWGGWGG",
      "GWGGGGWGGWGGGWGG",
      "GWGGGGWGGWGGGWGG",
      "GWWWGGGWWGGGGWGG",
      "GGGGGGGGGGGGGGGG",
      "GGGGGGGGGGGGGGGG",
      ".GGGGGGGGGGGGGG.",
    ],
  },
  // Phong thư: nhắn tin, mạng xã hội
  letter: {
    colors: { B: "#3b5ba5", W: "#fffdf0", R: "#d33333" },
    rows: [
      "................",
      "................",
      "................",
      "BBBBBBBBBBBBBBBB",
      "BWWWWWWWWWWWRRWB",
      "BBWWWWWWWWWWRRBB",
      "BWBWWWWWWWWWWBWB",
      "BWWBWWWWWWWWBWWB",
      "BWWWBWWWWWWBWWWB",
      "BWWWWBWWWWBWWWWB",
      "BWWWWWBBBBWWWWWB",
      "BWWWWWWWWWWWWWWB",
      "BWWWWWWWWWWWWWWB",
      "BBBBBBBBBBBBBBBB",
      "................",
      "................",
    ],
  },
  // Nốt nhạc: video ngắn
  note: {
    colors: { K: "#c2185b" },
    rows: [
      "................",
      "......KKKKKKKK..",
      "......KKKKKKKK..",
      "......K......K..",
      "......K......K..",
      "......K......K..",
      "......K......K..",
      "......K......K..",
      "......K......K..",
      "...KKKK...KKKK..",
      "..KKKKK..KKKKK..",
      "..KKKKK..KKKKK..",
      "...KKK....KKK...",
      "................",
      "................",
      "................",
    ],
  },
  // Máy ảnh phim: ảnh
  camera: {
    colors: { K: "#222", G: "#9a8c78", C: "#3a7bd5", W: "#ffffff", R: "#e33333" },
    rows: [
      "................",
      "................",
      "....KKK.........",
      "..KKKKKKKKKKKK..",
      ".KGGGGGGGGGGGGK.",
      ".KGGGGKKKKGGRGK.",
      ".KGGGKCCCCKGGGK.",
      ".KGGKCWCCCCKGGK.",
      ".KGGKCCCCCCKGGK.",
      ".KGGKCCCCCCKGGK.",
      ".KGGGKCCCCKGGGK.",
      ".KGGGGKKKKGGGGK.",
      ".KGGGGGGGGGGGGK.",
      "..KKKKKKKKKKKK..",
      "................",
      "................",
    ],
  },
  // Hai bạn nắm tay: kết bạn
  friends: {
    colors: { K: "#2a1d14", S: "#f1c79b", W: "#fbfbf6", R: "#d6262b", B: "#2c4fa3" },
    rows: [
      "................",
      "..KKK.....KKK...",
      ".KKKKK...KKKKK..",
      ".KSSSK...KSSSK..",
      ".SSSSS...SSSSS..",
      "..SSS.....SSS...",
      ".WRRRW...WRRRW..",
      "WWWRWWW.WWWRWWW.",
      "SWWWWWSSSWWWWWS.",
      "..WWW.....WWW...",
      "..BBB.....BBB...",
      "..BBB.....BBB...",
      "..S.S.....S.S...",
      "..S.S.....S.S...",
      ".KK.KK...KK.KK..",
      "................",
    ],
  },
  // Bộ hình 24×24 (src/hinh-nho.ts), có cả sos và game
  ...Object.fromEntries(Object.entries(HINH_NHO).map(([k, [, rows]]) => [k, { colors: MAU_HINH, rows }])),
};
/** Mọi hình để chọn trong Quản trị, kèm tên: bộ mới trước, hình cũ sau. */
export const TEN_HINH: [string, string][] = [
  ...Object.entries(HINH_NHO).map(([k, [ten]]) => [k, ten] as [string, string]),
  ["lamp", "Đèn dầu"], ["notebook", "Quyển vở"], ["letter", "Lá thư"], ["bag", "Túi cười"], ["shop", "Cửa hàng"], ["camera", "Máy ảnh phim"], ["cassette", "Băng cát-xét"], ["note", "Nốt nhạc"], ["friends", "Bạn bè"], ["floppy", "Đĩa mềm"],
];

/** Chọn hình cho một link trong menu (theo địa chỉ). */
export function iconFor(url: string): string {
  if (/^https:\/\/(hoc|truongxua)\.luuvantuan\.com/.test(url)) return "bag";
  // Các mục trên trang chủ (menu "/#...")
  if (url === "/sos/") return "sos";
  if (url === "/#luu-but" || url === "/luu-but/") return "luubut";
  if (url === "/#choi-game" || url === "/game-tuoi-tho/") return "game";
  if (url === "/#truong-xua" || url === "/hoc-truc-tuyen/") return "bag";
  if (url.startsWith("/#")) return "letter";
  if (url === "/" || url.startsWith("/blog")) return "blog";
  if (url.startsWith("/")) return "floppy";
  if (/youtube|youtu\.be/i.test(url)) return "cassette";
  if (/shop|shopee/i.test(url)) return "shop";
  if (/tiktok/i.test(url)) return "note";
  if (/instagram/i.test(url)) return "camera";
  return "letter";
}

// Thú cưng nuôi trong máy (2 khung: mở mắt, chớp mắt)
const PET_A = [
  "....KKKK....",
  "..KK....KK..",
  ".K........K.",
  ".K.K....K.K.",
  "K..K....K..K",
  "K..........K",
  "K....KK....K",
  ".K........K.",
  "..KK....KK..",
  "..K.K..K.K..",
];
const PET_B = PET_A.map((r, i) => (i === 3 ? ".K........K." : i === 4 ? "K.KK....KK.K" : r));
export const PET: PixelArt[] = [
  { rows: PET_A, colors: { K: "currentColor" } },
  { rows: PET_B, colors: { K: "currentColor" } },
];
export const HEART: PixelArt = {
  colors: { K: "currentColor" },
  rows: [".KK.KK.", "KKKKKKK", "KKKKKKK", ".KKKKK.", "..KKK..", "...K..."],
};

// Hình nhỏ trên màn hình LCD của các máy ở Góc tuổi thơ (một màu, theo màu mực màn hình)
export const LCD_TANK: PixelArt = { colors: { K: "currentColor" }, rows: [
  ".....K.....", ".....K.....", "KK...K...KK", "KKKKKKKKKKK", "KK.KKKKK.KK", "KKKK...KKKK",
  "KK.K...K.KK", "KKKK...KKKK", "KK.KKKKK.KK", "KKKKKKKKKKK", "KK.......KK"] };
export const LCD_TEO: PixelArt = { colors: { K: "currentColor" }, rows: [
  "..KKK...", ".KKKKK..", ".K.K.K..", ".KKKKK..", "..KKK...", ".KKKKK..", "K.KKK.K.", "..K.K...", ".K...K..", "KK...KK."] };
export const LCD_BANANA: PixelArt = { colors: { K: "currentColor" }, rows: [
  "......K", ".....K.", "....KK.", "K..KKK.", ".KKKK..", "..KK..."] };
