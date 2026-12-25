/*
 * Kéo đổi thứ tự, dùng chung cho /admin/ và /admin/tu-dong/. Chuột, touchpad và ngón tay đều kéo được; mũi tên ↑ ↓ trên bàn phím cũng đổi chỗ.
 * keoXep(khung, { item: ".dong", tay: ".tay", xong: (tu, den) => … }): den là vị trí sau khi đã nhấc mục ra khỏi danh sách.
 * doiCho(ds, tu, den) đổi chỗ ngay trong mảng.
 */
(() => {
  "use strict";
  window.doiCho = (ds, tu, den) => { const [x] = ds.splice(tu, 1); ds.splice(den, 0, x); return ds; };
  // Gắn một lần cho mỗi khung, khung vẽ lại bên trong bao nhiêu lần cũng vẫn chạy
  window.keoXep = (box, { item, tay, xong }) => {
    const ds = () => [...box.querySelectorAll(item)].filter((x) => x.closest("[data-keo-khung]") === box);
    box.dataset.keoKhung = "1";
    box.addEventListener("keydown", (e) => {
      if (!e.target.matches?.(tay) || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
      const l = ds(), i = l.indexOf(e.target.closest(item)), j = i + (e.key === "ArrowUp" ? -1 : 1);
      if (i < 0 || j < 0 || j >= l.length) return; e.preventDefault(); xong(i, j); ds()[j]?.querySelector(tay)?.focus();
    });
    box.addEventListener("pointerdown", (e) => {
      const t = e.target.closest?.(tay), it = t?.closest(item); if (!it || e.button > 0) return;
      const l = ds(), tu = l.indexOf(it); if (tu < 0) return;
      e.preventDefault(); t.focus?.({ preventScroll: true });
      const vach = document.createElement("div"); vach.className = "keo-vach"; let den = tu, chay = false, y = e.clientY, khung = 0;
      const cuon = (() => { for (let p = box; p && p !== document.body; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p; return null; })();
      const tinh = () => {
        const con = l.filter((x) => x !== it); let k = con.findIndex((x) => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
        if (k < 0) k = con.length; den = k;
        const moc = con[k] || con[k - 1]; if (!moc) return; con[k] ? moc.before(vach) : moc.after(vach);
      };
      const lan = () => { // kéo sát mép thì tự cuộn
        const r = cuon ? cuon.getBoundingClientRect() : { top: 0, bottom: innerHeight }, d = y < r.top + 50 ? -10 : y > r.bottom - 50 ? 10 : 0;
        if (d) { (cuon || window).scrollBy(0, d); tinh(); } khung = requestAnimationFrame(lan);
      };
      const di = (ev) => { if (ev.pointerId !== e.pointerId) return; y = ev.clientY; if (!chay) { if (Math.abs(y - e.clientY) < 5) return; chay = true; it.classList.add("keo-dang"); document.body.classList.add("keo-bat"); khung = requestAnimationFrame(lan); } tinh(); };
      const dung = (luu) => { removeEventListener("pointermove", di); removeEventListener("pointerup", tha); removeEventListener("pointercancel", bo); removeEventListener("keydown", esc, true); cancelAnimationFrame(khung); vach.remove(); it.classList.remove("keo-dang"); document.body.classList.remove("keo-bat"); if (luu && chay && den !== tu) xong(tu, den); };
      const tha = (ev) => { if (ev.pointerId === e.pointerId) dung(true); }, bo = () => dung(false), esc = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); dung(false); } };
      addEventListener("pointermove", di); addEventListener("pointerup", tha); addEventListener("pointercancel", bo); addEventListener("keydown", esc, true);
    });
  };
  const st = document.createElement("style");
  st.textContent = ".keo-tay{touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;border:0;background:none;font:inherit;font-size:16px;line-height:1;padding:6px 7px;color:#7a8290;flex:none}.keo-tay:hover{color:#1f7a3a}.keo-bat,.keo-bat *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}.keo-dang{opacity:.45}.keo-vach{height:0;border-top:3px solid #1f7a3a;border-radius:3px;margin:-2px 0 -1px;pointer-events:none;grid-column:1/-1}";
  document.head.append(st);
})();
