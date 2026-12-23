// Dùng chung cho trang báo giá và hoá đơn (luuvantuan.com/go/bao-gia/, /go/hoa-don/)
window.PHIEU = (() => {
  const FN = "https://gncrtwkdjihtwyfnudxw.supabase.co/functions/v1/tu-dong/";
  const t = new URLSearchParams(location.search).get("t") || "";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => Math.round(Number(n) || 0).toLocaleString("vi-VN") + "đ";
  async function call(path, extra = "", body = {}, ham = "tu-dong") {
    if (!/^[0-9a-f-]{36}$/i.test(t)) return { error: "Link không đúng." };
    try {
      const r = await fetch(FN.replace("tu-dong", ham) + path + "?t=" + encodeURIComponent(t) + extra, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await r.json();
    } catch (_) { return { error: "Mạng đang chậm, bạn tải lại trang nhé." }; }
  }
  function itemsTable(items, discount, total) {
    const rows = (Array.isArray(items) ? items : []).map((it) => {
      const q = Number(it.qty) || 1, p = Number(it.price) || 0;
      return `<tr><td>${esc(it.name)}</td><td class="r">${q}</td><td class="r">${money(p)}</td><td class="r">${money(q * p)}</td></tr>`;
    }).join("");
    return `<table class="ph-t"><tr><th>Nội dung</th><th class="r">SL</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th></tr>${rows}
      ${Number(discount) ? `<tr><td colspan="3" class="r">Giảm</td><td class="r">−${money(discount)}</td></tr>` : ""}
      <tr class="tot"><td colspan="3" class="r">Tổng</td><td class="r">${money(total)}</td></tr></table>`;
  }
  function qrBox(p, amount, code) {
    if (!p) return `<p>Bạn liên hệ shop để thanh toán ${money(amount)}, nội dung chuyển khoản: <b>${esc(code)}</b>.</p>`;
    const img = `https://img.vietqr.io/image/${encodeURIComponent(p.bank_id)}-${encodeURIComponent(p.account)}-compact2.png?amount=${Math.round(amount)}&addInfo=${encodeURIComponent(code)}&accountName=${encodeURIComponent(p.holder || "")}`;
    return `<div class="ph-qr"><img src="${esc(img)}" alt="Mã QR chuyển khoản" width="260"><p>Quét mã bằng app ngân hàng: <b>${money(amount)}</b>, nội dung <b>${esc(code)}</b>.<br>${esc(p.holder)} · ${esc(p.account)}</p></div>`;
  }
  const box = (html) => { document.getElementById("ph").innerHTML = html; };
  return { t, call, esc, money, itemsTable, qrBox, box };
})();
