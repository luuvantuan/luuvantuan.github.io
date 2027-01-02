// Hình pixel tự vẽ cho phong cách trẻ (02/01/2027). Mỗi chữ là một ô màu, "." là trống. Không dùng nhân vật hay logo của ai.
import type { PixelArt } from "./retro";

const NGHE_MAU = { K: "#2b1a10", B: "#9a7560", L: "#d3ab90", H: "#fff3cf", P: "#ff3fa4", C: "#14c8e8", M: "#ffb3c4", N: "#7d3f4c", R: "#d21f5b", W: "#ffffff" };
const NGHE_DAU = [
  "...........PPPPPP...",
  ".......H.PPKKKKKPP.H",
  ".......HHKBBBBBBBKHH",
  "........KBBBBBBBBBK.",
  ".......CCBBBBBBBBBCC",
];
const MAT = { mo: ["KK.....CCBWKBBBWKBCC", ".KKKKKKCCBKKBBBKKBCC"], nham: ["KK.....CCBBBBBBBBBCC", ".KKKKKKCCBKKBBBKKBCC"], cuoi: ["KK.....CCBBKBBBKBBCC", ".KKKKKKCCBKBKBKBKBCC"] };
const THAN = [
  "..KBBBBBKMMMMMMMMMK.",
  "..KBBBBBKMNMMMMMNMK.",
  "..KBBBBBKMMMRRRMMMK.",
  "..KBBBBBBKKKKKKKKK..",
  "..KBLLLLBBBLLLBBK...",
];
const CHAN = [["..KBK.KBK.KBK.KBK...", "..KKK.KKK.KKK.KKK..."], ["...KBKBK...KBKBK....", "...KKKKK...KKKKK...."]];
const nghe = (mat: keyof typeof MAT, chan: 0 | 1): PixelArt => ({ colors: NGHE_MAU, rows: [...NGHE_DAU, ...MAT[mat], ...THAN, ...CHAN[chan]] });
/** Chú nghé đeo tai nghe: hai bước chân, nhắm mắt, cười. */
export const NGHE = { a: nghe("mo", 0), b: nghe("mo", 1), nham: nghe("nham", 0), cuoi: nghe("cuoi", 0) };

// Hình dán của bốn trò chơi trong Sổ hình dán
export const DAN_TANG: PixelArt = { colors: { K: "#23305c", B: "#5b7cff", L: "#a9bcff", Y: "#ffd400", D: "#151d3a" }, rows: [
  "................", "................", "......KKKK......", ".....KBLLBK.....", "....KBLBBBBKKKKK", "....KBBYYBBYYYYK", "....KBBBBBBKKKKK", "..KKKKKKKKKKKK..", ".KBLLBBBBBBBBBK.", "KBBBBBBBBBBBBBBK", "KKKKKKKKKKKKKKKK", "KDLDDLDDLDDLDDDK", ".KDDDDDDDDDDDDK.", "..KKKKKKKKKKKK..", "................", "................" ] };
export const DAN_CHUOI: PixelArt = { colors: { K: "#6b4a00", Y: "#ffd92e", H: "#fff3a0", O: "#f0a400", G: "#5d8f1f" }, rows: [
  "................", "..........KKK...", ".........KGGK...", ".........KGOK...", ".........KYYK...", "........KHYYK...", "........KHYYK...", ".......KHYYOK...", "..KK..KHYYYOK...", ".KOYKKHYYYOK....", ".KHYYYYYYOOK....", "..KHYYYYOOK.....", "...KKOOOKK......", ".....KKK........", "................", "................" ] };
export const DAN_RAN: PixelArt = { colors: { K: "#0c4a2f", G: "#27c96f", L: "#b6f7c8", W: "#ffffff", R: "#ff3f6e" }, rows: [
  "................", ".........KKKKK..", "........KGGGGGK.", "........KGWKGGK.", "........KGKKGGKR", "........KGGGGGKR", "..KKKKK.KLLGKK..", ".KGGLGGKKGLK....", ".KGKKKGGKGGK....", ".KGK.KKGLGGK....", ".KLK...KKKK.....", ".KGGKKKKKKKKK...", "..KGGLGGLGGLGK..", "...KKKKKKKKKKK..", "................", "................" ] };
export const DAN_QUAN: PixelArt = { colors: { K: "#3a2a5e", A: "#ff8a3d", B: "#ffc48f", C: "#8d5bff", D: "#c9b0ff", E: "#14b8a6", F: "#99f0e4" }, rows: [
  "................", "................", ".....KKKKK......", "....KBBAAAK.....", "...KBBAAAAAK....", "...KBAAAAAAK....", "...KAAAAAAAK....", "..KKKAAAAAKKK...", ".KDDCKKKKKFFEK..", "KDDCCCCKFFEEEEK.", "KDCCCCCKFEEEEEEK", "KCCCCCCKEEEEEEEK", ".KCCCCK.KEEEEEK.", "..KKKK...KKKKK..", "................", "................" ] };

// Hình dán trôi hai bên trang (chỉ trên màn hình rộng)
export const SAO: PixelArt = { colors: { K: "#7a4b00", Y: "#ffd92e", H: "#fff6b0" }, rows: ["......K......", ".....KYK.....", ".....KHK.....", "....KYHYK....", "KKKKKYHYKKKKK", "KYHHHYYYYYYYK", ".KYHYYYYYYYK.", "..KYYYYYYYK..", "...KYYYYYK...", "..KYYYKYYYK..", "..KYYK.KYYK..", ".KYKK...KKYK.", ".KK.......KK."] };
export const TIM: PixelArt = { colors: { K: "#7d0f45", P: "#ff4fa8", H: "#ffd0e6" }, rows: ["..KKK...KKK..", ".KPPPK.KPPPK.", "KPHHPPKPPPPPK", "KPHPPPPPPPPPK", "KPPPPPPPPPPPK", "KPPPPPPPPPPPK", ".KPPPPPPPPPK.", "..KPPPPPPPK..", "...KPPPPPK...", "....KPPPK....", ".....KPK.....", "......K......"] };
export const SET: PixelArt = { colors: { K: "#123c6b", B: "#25c7f5", H: "#c9f5ff" }, rows: [".....KKKKKK", "....KHBBBK.", "...KHBBBK..", "..KHBBBK...", ".KHBBBKKKK.", ".KBBBBBBBK.", "..KKKBBBK..", "....KBBK...", "...KBBK....", "...KBK.....", "..KBK......", "..KK......."] };
/** Cánh diều giấy. */
export const DIEU: PixelArt = { colors: { K: "#5a2a00", O: "#ff8a3d", Y: "#ffd92e", P: "#ff4fa8", C: "#25c7f5", T: "#9b6bff" }, rows: ["......K......", ".....KOK.....", "....KOOYK....", "...KOOOYYK...", "..KOOOOYYYK..", ".KPPPPPCCCCK.", "..KPPPPCCCK..", "...KPPPCCK...", "....KPPCK....", ".....KPK.....", "......K......", ".....TT......", "......TT.....", ".....TT......"] };
