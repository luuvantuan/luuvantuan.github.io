// 64 quẻ của ô Bánh xe cuộc đời, đọc từ chính mã của ô đó (biến QUE64) để anh Tuấn sửa lời ở Quản trị là trang chia sẻ đổi theo.
import data from "./data/trang-chu.json";
import { linkTrang, type Khoi } from "./trang-chu";

const QUAI = ["111", "100", "010", "001", "000", "011", "101", "110"], TEN = ["Thiên", "Lôi", "Thủy", "Sơn", "Địa", "Phong", "Hỏa", "Trạch"];
// hàng: quái dưới, cột: quái trên
const BANG = [[1,34,5,26,11,9,14,43],[25,51,3,27,24,42,21,17],[6,40,29,4,7,59,64,47],[33,62,39,52,15,53,56,31],[12,16,8,23,2,20,35,45],[44,32,48,18,46,57,50,28],[13,55,63,22,36,37,30,49],[10,54,60,41,19,61,38,58]];
const o = (data.khoi as Khoi[]).find((k) => k.chu?.includes("var QUE64 = ["));
export const trangBanhXe = o && !o.an ? linkTrang(o) : "/";
function doc(ten = "QUE64"): string[] {
  try { return JSON.parse(o?.chu?.match(new RegExp(`var ${ten} = (\\[[\\s\\S]*?\\n\\s*\\]);`))?.[1] ?? "[]"); } catch { return []; }
}
/** hao: 6 vạch từ dưới lên, "1" là liền, "0" là đứt. */
const CHUC = doc("CHUC64");
export const QUE = doc().map((q, i) => {
  const d = BANG.findIndex((h) => h.includes(i + 1)), t = BANG[d].indexOf(i + 1), [ten, loi] = q.split("|");
  return { so: i + 1, ten: `${d === t ? "Thuần" : `${TEN[t]} ${TEN[d]}`} ${ten}`, loi, chuc: CHUC[i] ?? "", hao: QUAI[d] + QUAI[t] };
});
