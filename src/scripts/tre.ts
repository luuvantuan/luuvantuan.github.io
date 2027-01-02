// Phong cách trẻ: chú nghé, sao bắn khi chạm, lời khen trong trò chơi, sổ hình dán, thanh đọc bài. Món nào bật là do data-tre trên <html> (src/tre.ts).
// Không đụng vào mã trò chơi hay lưu bút: chỉ nghe cú bấm, nghe tiếng báo của game-sound.js. Không gửi gì lên mạng.
import type { PixelArt } from "../retro";
import { DIEU, NGHE, SAO, SET, TIM } from "../tre-hinh";
import { TRE } from "../tre";
import type { Lang } from "../i18n";

const goc = document.documentElement, D = goc.dataset;
const co = (mon: string) => !!D.tre?.split(" ").includes(mon);
const dong = () => D.treDong !== undefined && co("cham");
const duong = location.pathname, lang = (duong.match(/^\/(en|zh-hans|zh-hant|es)\//)?.[1] ?? "vi") as Lang, s = TRE[lang];
const ngau = (a: number, b: number) => a + Math.random() * (b - a);
const $ = <T extends Element = HTMLElement>(c: string, g: ParentNode = document) => g.querySelector<T>(c);
/** Cửa sổ trò chơi đang mở nằm trên mọi thứ, nên sao và lời khen phải đặt vào trong đó. */
const lopTren = () => $("dialog:modal") ?? document.body;

function svg(art: PixelArt, cao: number, lop = ""): string {
  const w = art.rows[0].length, h = art.rows.length;
  let o = "";
  art.rows.forEach((r, y) => {
    for (let x = 0; x < w; ) { let n = 1; while (r[x + n] === r[x]) n++; if (r[x] !== ".") o += `<path fill="${art.colors[r[x]]}" d="M${x} ${y}h${n}v1h-${n}z"/>`; x += n; }
  });
  return `<svg class="${lop}" width="${Math.round((cao * w) / h)}" height="${cao}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${o}</svg>`;
}
function them(the: string, lop: string, cha: Element): HTMLElement {
  const e = document.createElement(the);
  e.className = lop; e.setAttribute("data-nosnippet", "");
  cha.append(e);
  return e;
}

// ---------- Sao, tim pixel bắn ra rồi rơi ----------
const KEO = ["#ff4fa8", "#ffd92e", "#25c7f5", "#9b6bff", "#3ddc84"];
const HINH = [["..#..", "#####", ".###.", "##.##"], [".#.#.", "#####", ".###.", "..#.."], ["##", "##"], ["###"]];
type Hat = { x: number; y: number; vx: number; vy: number; c: number; mau: string; hinh: string[]; t: number };
let hat: Hat[] = [], man: HTMLCanvasElement | null = null;
function phao(x: number, y: number, n: number, suc = 1) {
  if (!dong()) return;
  for (let i = 0; i < n && hat.length < 160; i++) {
    const g = (i / n) * Math.PI * 2 + ngau(-0.4, 0.4), v = ngau(70, 200) * suc;
    hat.push({ x, y, vx: Math.cos(g) * v, vy: Math.sin(g) * v - 110 * suc, c: ngau(2, 3.4) * Math.min(suc, 1.35), mau: KEO[Math.floor(Math.random() * KEO.length)], hinh: HINH[Math.floor(Math.random() * HINH.length)], t: ngau(0, 0.15) });
  }
  const cha = lopTren();
  if (man) { if (man.parentElement !== cha) cha.append(man); return; }
  man = document.createElement("canvas"); man.className = "tre-phao"; man.setAttribute("aria-hidden", "true"); cha.append(man);
  const k = Math.min(devicePixelRatio || 1, 2), c = man.getContext("2d")!;
  man.width = innerWidth * k; man.height = innerHeight * k; c.scale(k, k);
  let truoc = performance.now();
  const ve = (t: number) => {
    const dt = Math.min((t - truoc) / 1000, 0.05); truoc = t;
    c.clearRect(0, 0, innerWidth, innerHeight);
    hat = hat.filter((h) => (h.t += dt) < 1.5 && h.y < innerHeight + 20);
    for (const h of hat) {
      h.vy += 620 * dt; h.vx *= 1 - dt; h.x += h.vx * dt; h.y += h.vy * dt;
      const o = Math.max(1, Math.round(h.t > 1.1 ? h.c * 0.6 : h.c)); // nhỏ dần thay vì mờ dần, đúng kiểu pixel
      c.fillStyle = h.mau;
      h.hinh.forEach((r, i) => [...r].forEach((ch, j) => ch === "#" && c.fillRect(Math.round(h.x) + (j - r.length / 2) * o, Math.round(h.y) + (i - h.hinh.length / 2) * o, o, o)));
    }
    if (hat.length) requestAnimationFrame(ve); else { man?.remove(); man = null; }
  };
  requestAnimationFrame(ve);
}
const phaoO = (e: Element, n: number, suc = 1.3) => { const r = e.getBoundingClientRect(); phao(r.left + r.width / 2, r.top + r.height / 2, n, suc); };
const phaoTo = () => [0.2, 0.5, 0.8].forEach((p, i) => setTimeout(() => phao(innerWidth * p, innerHeight * 0.38, 26, 2), i * 180));

// Tiếng nhỏ khi chạm chú nghé, lên dần theo ngũ cung. Trò chơi đang tắt tiếng thì nghé cũng im.
let am: AudioContext | null = null;
function tieng(n: number) {
  try {
    if (localStorage.getItem("game-muted") === "1") return;
    am ??= new AudioContext(); void am.resume();
    const o = am.createOscillator(), g = am.createGain(), t = am.currentTime, f = 330 * [1, 1.125, 1.25, 1.5, 1.667, 2][(n - 1) % 6];
    o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.09);
    g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(am.destination); o.start(t); o.stop(t + 0.22);
  } catch { /* máy không phát được tiếng thì thôi */ }
}

// ---------- Sổ hình dán ----------
const SO = "hinh-dan", TEN = Object.keys(s.dan) as (keyof typeof s.dan)[];
const daCo = (): string[] => { try { return (JSON.parse(localStorage.getItem(SO) || "[]") as string[]).filter((x) => TEN.includes(x as never)); } catch { return []; } };
function veSo(moi = "") {
  const b = $("#so-dan"); if (!b) return;
  const l = daCo();
  b.querySelectorAll<HTMLElement>("[data-dan]").forEach((li) => { li.classList.toggle("co", l.includes(li.dataset.dan!)); li.classList.toggle("moi", li.dataset.dan === moi); });
  $(".so-dem", b)!.textContent = `${l.length}/${TEN.length}`;
}
const cho: (() => void)[] = []; // tin chờ: đang chơi thì đợi đóng cửa sổ trò chơi rồi mới báo
let dangBao = false;
function xa() {
  if (dangBao || !cho.length || $("dialog:modal")) return;
  dangBao = true; cho.shift()!();
}
/** Một dòng tin nhỏ ở cuối màn hình, tự đi sau vài giây. */
function tin(chu: string, dam = "", toLon = false) {
  cho.push(() => {
    const coSo = $("#so-dan"), e = them(coSo ? "div" : "a", "tre-tin", document.body);
    if (!coSo) (e as HTMLAnchorElement).href = (lang === "vi" ? "/" : `/${lang}/`) + "#so-dan";
    e.setAttribute("role", "status");
    e.innerHTML = svg(toLon ? TIM : SAO, 28) + "<span></span>";
    const c = $("span", e)!; c.textContent = chu;
    if (dam) { c.append(" "); const b = document.createElement("b"); b.textContent = dam; c.append(b); }
    toLon ? phaoTo() : phaoO($("svg", e)!, 12);
    setTimeout(() => { e.remove(); dangBao = false; xa(); }, toLon ? 4200 : 3000);
  });
  xa();
}
function duoc(ten: keyof typeof s.dan) {
  if (!co("so")) return;
  const l = daCo(); if (l.includes(ten)) return;
  l.push(ten);
  try { localStorage.setItem(SO, JSON.stringify(l)); } catch { return; }
  veSo(ten);
  tin(`${s.duoc}:`, `${s.dan[ten][0]} · ${l.length}/${TEN.length}`);
  if (l.length === TEN.length) tin(s.du, "", true);
}

// ---------- Chú nghé ----------
function thaNghe() {
  if ($(".tre-duong")) return;
  const nha = $(".win:has(.hero98)") ?? $("main :is(.win:not(dialog), dialog.ngay)");
  if (!nha || nha.id === "sos") return;
  nha.classList.add("tre-nha");
  const san = them("div", "tre-duong", nha), b = them("button", "tre-nghe", san) as HTMLButtonElement;
  b.type = "button"; b.setAttribute("aria-label", s.nghe);
  b.innerHTML = `<span class="than">${svg(NGHE.a, 42, "a")}${svg(NGHE.b, 42, "b")}${svg(NGHE.nham, 42, "nham")}${svg(NGHE.cuoi, 42, "cuoi")}</span>`;
  const than = $(".than", b)!;
  let x = 0, hen = 0, henNoi = 0, thay = true, n = 0, noi: HTMLElement | null = null;
  const toi = () => Math.max(0, san.clientWidth - 60);
  const dat = (v: number, ms = 0) => { x = v; b.style.transitionDuration = `${ms}ms`; b.style.setProperty("--x", `${Math.round(v)}px`); };
  /** Chỗ nghé đang đứng thật, kể cả khi đang đi giữa chừng. */
  const dangO = () => b.getBoundingClientRect().left - san.getBoundingClientRect().left;
  /** Lời nằm ngang cạnh nghé để không che chữ bên trên, luôn trọn trong sàn: bên phải hết chỗ thì sang trái. */
  function datNoi() {
    if (!noi) return;
    const p = Math.min(dangO(), toi()), rong = noi.offsetWidth, het = san.clientWidth - rong, tran = p + 66 > het && p - 6 > san.clientWidth - p - 66;
    noi.classList.toggle("phai", tran);
    noi.style.left = `${Math.max(0, Math.min(het, tran ? p - rong - 6 : p + 66))}px`;
  }
  // Phông chữ tải xong làm lời rộng ra, hay xoay máy, thì xếp lại
  const canh = "ResizeObserver" in window ? new ResizeObserver(datNoi) : null;
  canh?.observe(san);
  function noiGi(chu: string, lan: number, lau: number) {
    if (noi) { canh?.unobserve(noi); noi.remove(); } clearTimeout(henNoi);
    noi = them("span", "tre-noi", san); noi.setAttribute("aria-hidden", "true"); noi.textContent = chu;
    if (lan > 1) { const e = document.createElement("em"); e.textContent = `×${lan}`; noi.append(e); }
    datNoi(); canh?.observe(noi);
    henNoi = window.setTimeout(() => { if (noi) { canh?.unobserve(noi); noi.remove(); } noi = null; n = 0; delete b.dataset.mat; if (!b.classList.contains("di")) nghi(600); }, lau);
  }
  const nghi = (ms: number) => { clearTimeout(hen); hen = window.setTimeout(buoc, ms); };
  function buoc() {
    if (!co("nghe") || D.treDong === undefined || document.hidden || !thay || noi) return nghi(1500);
    b.classList.remove("di");
    if (Math.random() < 0.35) { b.dataset.mat = "nham"; setTimeout(() => { if (b.dataset.mat === "nham") delete b.dataset.mat; }, 170); return nghi(ngau(900, 2200)); }
    const den = ngau(0, toi()), xa = Math.abs(den - x); if (xa < 40) return nghi(300);
    const ms = (xa / 42) * 1000;
    b.dataset.huong = den < x ? "trai" : "phai"; b.classList.add("di"); dat(den, ms);
    hen = window.setTimeout(() => { b.classList.remove("di"); nghi(ngau(800, 2600)); }, ms);
  }
  const dung = () => { clearTimeout(hen); dat(Math.min(dangO(), toi())); b.classList.remove("di"); };
  b.addEventListener("click", () => {
    dung(); n++; tieng(n);
    b.dataset.mat = "cuoi";
    noiGi(s.khen.find(([m]) => n >= m)![1], n, 1500);
    if (D.treDong === undefined) return;
    than.animate([{ transform: "none" }, { transform: "scale(1.15,.8)", offset: 0.15 }, { transform: `translateY(-${Math.min(14 + n * 2, 30)}px) scale(.92,1.1)`, offset: 0.5 }, { transform: "scale(1.12,.86)", offset: 0.85 }, { transform: "none" }], { duration: 380 });
    phaoO(b, n % 5 ? 7 : 22, n % 5 ? 1 : 1.7);
  });
  new IntersectionObserver(([e]) => { thay = e.isIntersecting; }).observe(san);
  addEventListener("resize", () => { if (x > toi()) { dung(); dat(toi()); } });
  // Chào một câu hợp với trang, mỗi trang một lần trong phiên
  const moi = Number(localStorage.getItem("visits") || 1) < 2;
  const cau = $(".hero98") ? (moi ? s.chao : s.laiGhe) : $(".toys, .quan-dlg") ? s.choi : $(".gb") ? s.but : $("article .prose") || $(".year") ? s.doc : /hoc-truc-tuyen/.test(duong) ? s.hoc : "";
  let da = false; try { da = !!sessionStorage.getItem("nghe:" + duong); sessionStorage.setItem("nghe:" + duong, "1"); } catch { /* không sao */ }
  dat(cau && !da && san.clientWidth < 520 ? 0 : Math.min(toi() * 0.55, 340)); // màn hẹp: đứng mép trái cho đủ chỗ câu chào
  if (cau && !da) setTimeout(() => { if (!noi && co("nghe")) noiGi(cau, 1, 3600); }, 900);
  nghi(cau && !da ? 5000 : 1200);
}

// ---------- Trò chơi: nghe tiếng báo ăn mồi, kỷ lục của game-sound.js ----------
function gheGame() {
  const am2 = (window as unknown as { gameSound?: { sfx: Record<string, () => void>; tre?: boolean } }).gameSound;
  if (!am2 || am2.tre) return; am2.tre = true;
  const noi = (chu: string, lan: number) => {
    const d = $("dialog:modal") ?? $("dialog.ngay"); if (!co("cham") || !d) return;
    $(".tre-noi.game", d)?.remove();
    const e = them("span", "tre-noi game", d); e.setAttribute("aria-hidden", "true"); e.textContent = chu;
    if (lan > 1) { const m = document.createElement("em"); m.textContent = `×${lan}`; e.append(m); }
    setTimeout(() => e.remove(), 1100);
  };
  const an = am2.sfx.banana, nhat = am2.sfx.best;
  let n = 0, luc = 0;
  am2.sfx.banana = () => {
    an(); if (!$("dialog:modal") && !$("dialog.ngay")) return;
    const t = performance.now(); n = t - luc < 6000 ? n + 1 : 1; luc = t;
    noi(s.an[Math.min(s.an.length - 1, Math.floor((n - 1) / 3))], n);
  };
  am2.sfx.best = () => { nhat(); n = 0; noi($(".quan-dlg:modal, .quan-dlg.ngay") ? s.thang : s.kyLuc, 1); phaoTo(); };
}

// ---------- Thanh đọc bài, đọc xong có lời khen ----------
function docBai() {
  const bai = $("article .prose") ?? $(".muc-luc")?.closest<HTMLElement>(".win-body") ?? null, dau = $(".site-header");
  if (!bai || !dau || $(".tre-doc")) return;
  const vach = them("div", "tre-doc", dau), i = vach.appendChild(document.createElement("i")), vao = performance.now();
  vach.setAttribute("aria-hidden", "true");
  let xong = false, doi = false;
  const tinh = () => {
    doi = false;
    const het = scrollY + bai.getBoundingClientRect().bottom - innerHeight * 0.85, p = het <= 0 ? 1 : Math.max(0, Math.min(1, scrollY / het)); // đầu trang là 0, dòng cuối hiện ra là đầy
    i.style.width = `${(p * 100).toFixed(1)}%`;
    if (p < 1 || xong || performance.now() - vao < 15000) return; // lướt vèo xuống cuối thì chưa tính là đọc
    xong = true;
    if (co("doc")) tin(s.docXong);
    if ($("article .prose")) duoc("blog");
  };
  addEventListener("scroll", () => { if (!doi) { doi = true; requestAnimationFrame(tinh); } }, { passive: true });
  tinh();
}

// ---------- Lưu bút: thanh đầy dần, gửi xong thì bắn sao ----------
function luuBut() {
  const f = $<HTMLFormElement>(".gb .gb-form"), o = f && $<HTMLTextAreaElement>("textarea", f), dem = f && $(".gb-count", f), tt = f && $(".gb-status", f);
  const K = (window as unknown as { kiemLoiNhan?: { MIN: number; len: (t: string) => number } }).kiemLoiNhan;
  if (!f || !o || !dem || !tt || !K) return;
  let day = false;
  const tinh = () => {
    const p = Math.min(1, K.len(o.value) / K.MIN);
    dem.style.setProperty("--day", p.toFixed(3));
    if (p === 1 && !day && dem.classList.contains("ok")) phaoO(dem, 16);
    day = p === 1;
  };
  o.addEventListener("input", () => setTimeout(tinh)); f.addEventListener("click", () => setTimeout(tinh)); f.addEventListener("reset", () => setTimeout(tinh));
  new MutationObserver(() => { if (tt.textContent === f.closest<HTMLElement>(".gb")!.dataset.thanks) phaoTo(); }).observe(tt, { childList: true, characterData: true, subtree: true });
}

// ---------- Khởi động ----------
let chay = false;
function mo() {
  if (!D.tre || D.treEm !== undefined) return;
  if (co("nghe")) thaNghe();
  if (co("doc")) docBai();
  if (co("so")) { veSo(); if ($(".hero98")) duoc("nha"); }
  if (chay) return; chay = true;
  them("div", "tre-ben", document.body).innerHTML = [SAO, DIEU, TIM, SET, DIEU, SAO].map((h, i) => svg(h, i % 2 ? 50 : 42)).join("");
  $(".tre-ben")!.setAttribute("aria-hidden", "true");
  gheGame(); luuBut();

  // Bấm đâu có sao ở đó, trừ ô gõ chữ, nút gọi khẩn cấp và trong lúc chơi
  addEventListener("click", (e) => {
    const t = e.target as Element; if (!t.closest || !e.isTrusted || !e.detail) return;
    const g = t.closest("[data-tank-open], [data-game-open], [data-snake-open], [data-quan-open]");
    if (g) duoc(g.hasAttribute("data-tank-open") ? "tang" : g.hasAttribute("data-game-open") ? "teo" : g.hasAttribute("data-snake-open") ? "ran" : "quan");
    if (t.closest(".quan-dlg.ngay .q-cell")) duoc("quan");
    if (t.closest("[data-tape-open]")) duoc("bang");
    const nut = t.closest<HTMLElement>(".win-btns i"), cua = nut?.closest<HTMLElement>(".win:not(#sos)");
    if (cua && dong()) cua.animate([{ transform: "none" }, { transform: "scale(1.012,.985) rotate(.35deg)" }, { transform: "scale(.99,1.012) rotate(-.3deg)" }, { transform: "none" }], { duration: 380 }); // bấm ba nút trang trí thì cửa sổ rung như thạch
    if (t.closest("input, textarea, select, label, #sos, a[href^='tel'], .game-dlg, .tre-nghe, .lang-switch")) return;
    phao(e.clientX, e.clientY, 8);
  }, true);
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("close", () => setTimeout(xa, 250)));

  // Xem lời nhắn trong lưu bút một lúc thì được hình Lưu bút
  const ds = $(".gb-list"); let hen = 0;
  if (ds) new IntersectionObserver(([e], ob) => { clearTimeout(hen); if (e.isIntersecting) hen = window.setTimeout(() => { duoc("but"); ob.disconnect(); }, 1500); }, { rootMargin: "0px 0px -25% 0px" }).observe(ds);
}
const nut = $(".tre-nut");
const veNut = () => { if (nut) { const b = D.tre !== undefined; nut.title = b ? s.tat : s.bat; nut.setAttribute("aria-label", nut.title); nut.setAttribute("aria-pressed", String(b)); } };
nut?.addEventListener("click", () => {
  try { D.tre !== undefined ? localStorage.setItem("hieu-ung", "tat") : localStorage.removeItem("hieu-ung"); } catch { return; }
  (window as unknown as { treDat: () => void }).treDat();
  veNut(); mo();
});
veNut(); mo();
