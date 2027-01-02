// Ô chọn hình nhỏ: bấm vào hình đang dùng thì mở lưới hình, bấm hình nào là chọn hình đó (anh dặn 3/1/2027, thay danh sách tên).
// Hình lấy từ /hinh-nho.json. Kết quả nằm trong ô ẩn, báo bằng sự kiện input và change như ô thường.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let ds = [];
  const hinh = (ma) => { const h = ds.find((x) => x.ma === ma); return h ? `<img src="data:image/svg+xml,${encodeURIComponent(h.svg)}" alt="">` : "<i>?</i>"; };
  const o = (v, chon, trong, ten) => `<button type="button" data-cho="${esc(v)}" title="${esc(ten)}" aria-label="${esc(ten)}" aria-pressed="${v === chon}">${trong}</button>`;
  /** thuoc: thuộc tính của ô ẩn; macDinh: mã hình mặc định (chuỗi rỗng: tự chọn theo link; null: không có); anh: địa chỉ xem được của ảnh anh tải lên */
  const ruot = (chon, macDinh, anh) => `<summary title="Bấm để đổi hình">${anh ? `<img src="${esc(anh)}" alt="">` : chon || macDinh ? hinh(chon || macDinh) : "<i>Tự chọn</i>"}<span>Đổi hình</span></summary>
    <div class="ch-luoi">${macDinh === null ? "" : o("", chon, `${macDinh ? hinh(macDinh) : ""}<i>${macDinh ? "Mặc định" : "Tự chọn"}</i>`, macDinh ? "Hình mặc định" : "Tự chọn theo link")}${anh ? o(chon, chon, `<img src="${esc(anh)}" alt="">`, "Ảnh của anh") : ""}${ds.map((h) => o(h.ma, chon, hinh(h.ma), h.ten)).join("")}<button type="button" data-hinh title="Tải hình của mình" aria-label="Tải hình của mình"><i>+ Tải hình</i></button></div>`;
  const html = ({ chon = "", thuoc, macDinh = null, anh = "" }) => `<details class="chon-hinh" data-md="${macDinh === null ? "-" : esc(macDinh)}" data-anh-rieng="${esc(anh)}"><input type="hidden" ${thuoc} value="${esc(chon)}"><div hidden></div>${ruot(chon, macDinh, anh)}</details>`;
  const veLai = (d, mo) => { const i = d.querySelector("input"), md = d.dataset.md, rieng = i.value.startsWith("/") ? d.dataset.anhRieng : ""; d.innerHTML = ""; d.append(i); d.insertAdjacentHTML("beforeend", ruot(i.value, md === "-" ? null : md, rieng)); d.open = mo; };
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".chon-hinh [data-cho]"); if (!b) return;
    const d = b.closest(".chon-hinh"), i = d.querySelector("input"); i.value = b.dataset.cho; veLai(d, false);
    for (const t of ["input", "change"]) i.dispatchEvent(new Event(t, { bubbles: true }));
  });
  document.head.insertAdjacentHTML("beforeend", `<style>
.chon-hinh summary { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; list-style: none; border: 1px solid var(--line-strong); border-radius: 8px; padding: 4px 10px 4px 4px; background: var(--panel); }
.chon-hinh summary::-webkit-details-marker { display: none; }
.chon-hinh[open] { flex-basis: 100%; }
.chon-hinh img { width: 48px; height: 48px; object-fit: contain; display: block; }
.chon-hinh i { font-style: normal; font-size: 11px; line-height: 1.2; }
.ch-luoi { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 6px; margin-top: 8px; max-height: 340px; overflow: auto; padding: 2px; }
.ch-luoi button { min-height: 62px; display: grid; place-items: center; padding: 4px; border: 2px solid transparent; border-radius: 8px; background: var(--bg); cursor: pointer; }
.ch-luoi button:hover, .ch-luoi button:focus-visible { border-color: var(--line-strong); }
.ch-luoi button[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
</style>`);
  fetch("/hinh-nho.json").then((r) => r.json()).then((x) => { ds = x; document.querySelectorAll(".chon-hinh").forEach((d) => veLai(d, d.open)); }).catch(() => {});
  window.chonHinh = html;
})();
