// Nút mở thẳng hộp thư cho "Thư gửi chính mình" (ThuMinh.astro, thu-cua-toi.astro). Chạy trên trình duyệt của khách.
// Điện thoại: mở ứng dụng thư (iPhone: Mail hoặc Gmail; Android: Gmail). Máy tính: mở trang web của hộp thư. Không mở được thì hiện lời chỉ.
const WEB: Record<string, [string, string]> = { gmail: ["Gmail", "https://mail.google.com/mail/"], outlook: ["Outlook", "https://outlook.live.com/mail/"], yahoo: ["Yahoo Mail", "https://mail.yahoo.com/"], icloud: ["iCloud Mail", "https://www.icloud.com/mail"] };
const loaiThu = (email: string) => { const d = email.split("@")[1]?.toLowerCase() ?? ""; return /^(gmail|googlemail)\.com$/.test(d) ? "gmail" : /^(outlook|hotmail|live|msn)\./.test(d) ? "outlook" : /^(yahoo|ymail)\./.test(d) ? "yahoo" : /^(icloud|me|mac)\.com$/.test(d) ? "icloud" : ""; };
export const mayGi = () => { const u = navigator.userAgent; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(u) ? "android" : "may-tinh"; };

/** [chữ trên nút, địa chỉ, tên ứng dụng] */
export function duongMo(email: string, may = mayGi()): [string, string, string][] {
  const l = loaiThu(email);
  if (may === "ios") {
    const mail: [string, string, string] = ["Mở Mail của iPhone", "message://", "Mail"], gm: [string, string, string] = ["Mở Gmail", "googlegmail://", "Gmail"];
    return l === "outlook" ? [["Mở Outlook", "ms-outlook://", "Outlook"], mail] : l === "gmail" ? [gm, mail] : l ? [mail] : [mail, gm];
  }
  if (may === "android") {
    if (l && l !== "gmail") return [[`Mở ${WEB[l][0]}`, WEB[l][1], ""], ["Mở ứng dụng Gmail", GMAIL_ANDROID, ""]];
    return [["Mở Gmail", GMAIL_ANDROID, ""]];
  }
  return l ? [[`Mở ${WEB[l][0]}`, WEB[l][1], ""]] : [];
}
// Mở ứng dụng Gmail; máy không có ứng dụng thì Chrome mở trang web Gmail
const GMAIL_ANDROID = `intent://mail.google.com/mail/#Intent;scheme=https;action=android.intent.action.VIEW;package=com.google.android.gm;S.browser_fallback_url=${encodeURIComponent(WEB.gmail[1])};end`;

export function gan(cho: HTMLElement, email = "") {
  cho.replaceChildren();
  const may = mayGi(), loi = document.createElement("p"); loi.className = "mt-loi"; loi.setAttribute("role", "status");
  const hang = document.createElement("p"); hang.className = "mt-nut";
  for (const [i, [chu, url, app]] of duongMo(email, may).entries()) {
    const a = document.createElement("a"); a.className = "btn98" + (i ? "" : " btn98-big"); a.href = url; a.textContent = `✉ ${chu}`;
    if (may === "may-tinh") { a.target = "_blank"; a.rel = "noopener"; }
    // iPhone không báo cho trang biết là thiếu ứng dụng: đợi một chút mà trang vẫn đang hiện thì chỉ cách khác
    if (app) a.addEventListener("click", () => { loi.textContent = ""; setTimeout(() => { if (!document.hidden) loi.textContent = `Chưa thấy ${app} mở lên? Máy này có thể chưa cài. Bạn chọn nút kia, hoặc tự mở ứng dụng thư bạn hay dùng.`; }, 2500); });
    hang.append(a, " ");
  }
  if (hang.childElementCount) cho.append(hang, loi);
}

// Trình duyệt nhớ mã lá thư vừa viết, để mở link từ email ngay trên trình duyệt này thì xác nhận luôn. Chỉ có mã, không có lời thư hay email.
const KHO = "lvt-thu-minh";
type Nho = Record<string, { luc: number; xong?: boolean }>;
export const docNho = (): Nho => { try { return JSON.parse(localStorage.getItem(KHO) || "{}") || {}; } catch { return {}; } };
export function ghiNho(id: string, x: { xong?: boolean } = {}) {
  try { const n = docNho(), moc = Date.now() - 8 * 86400e3; for (const k of Object.keys(n)) if (!(n[k].luc > moc)) delete n[k]; n[id] = { luc: Date.now(), ...x }; localStorage.setItem(KHO, JSON.stringify(n)); } catch { /* trình duyệt không cho nhớ thì thôi */ }
}
