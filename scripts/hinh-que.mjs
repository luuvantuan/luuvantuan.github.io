// Vẽ 64 hình quẻ cho Facebook vào public/images/que/. Chỉ chạy tay trên máy khi muốn đổi kiểu hình: node scripts/hinh-que.mjs <file json 64 quẻ {so,ten,hao}>
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
mkdirSync("public/images/que", { recursive: true });
for (const q of JSON.parse(readFileSync(process.argv[2], "utf8"))) {
  const vach = [...q.hao].map((h, i) => { const y = 470 - i * 62; return h === "1" ? `<rect x="90" y="${y}" width="330" height="36"/>` : `<rect x="90" y="${y}" width="138" height="36"/><rect x="282" y="${y}" width="138" height="36"/>`; }).join("");
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Tahoma, Arial, sans-serif"><rect width="1200" height="630" fill="#fffdf8"/><rect x="18" y="18" width="1164" height="594" fill="none" stroke="#b45309" stroke-width="6"/><rect x="30" y="30" width="1140" height="570" fill="none" stroke="#b45309" stroke-width="2"/><g fill="#b45309">${vach}</g>
<text x="490" y="190" font-size="38" fill="#555">Mình lắc được quẻ số ${q.so}</text><text x="490" y="285" font-size="${Math.min(74, Math.floor(1100 / q.ten.length))}" font-weight="700" fill="#b45309">${q.ten}</text>
<text x="490" y="385" font-size="38" fill="#222">Còn bạn, quẻ gì?</text><rect x="490" y="425" width="440" height="78" fill="#fde68a" stroke="#222" stroke-width="3"/><text x="710" y="477" font-size="36" font-weight="700" fill="#222" text-anchor="middle">Lắc thử miễn phí</text>
<text x="490" y="560" font-size="28" fill="#555">luuvantuan.com</text></svg>`)).png({ palette: true, colours: 32 }).toFile(`public/images/que/${q.so}.png`);
}
