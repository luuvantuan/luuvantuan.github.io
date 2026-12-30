// Trang chuyển hướng, làm lúc build (GitHub Pages không có chuyển hướng ở máy chủ; thẻ refresh 0 giây được Google coi như chuyển hẳn):
// 1. Đường dẫn phụ của trang riêng ("bxcd, banhxecuocdoi" → /banh-xe-cuoc-doi/), sửa ở Quản trị → Trang chủ.
// 2. Link bài học cũ luuvantuan.com/posts/… (trước khi trang học dời sang hoc.luuvantuan.com) mà Google còn giữ, danh sách ở src/data/bai-hoc-cu.txt.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HOC } from "../src/dia-chi-hoc.mjs";

const SITE = "https://luuvantuan.com";
const CO_SAN = { "tuoi-tho": "game-tuoi-tho", "luu-but": "luu-but", "truong-xua": "hoc-truc-tuyen" }; // giống TRANG_RIENG ở src/trang-chu.ts
const slug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const trang = (u) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Đang chuyển trang</title><link rel="canonical" href="${esc(u)}"><meta http-equiv="refresh" content="0; url=${esc(u)}"></head><body><p><a href="${esc(u)}">Mở trang</a></p></body></html>\n`;

export default function chuyenHuong() {
  return {
    name: "chuyen-huong",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const goc = fileURLToPath(dir);
        let n = 0;
        // Trang thật luôn được giữ, không bao giờ bị trang chuyển hướng đè lên
        const ghi = (duong, toi) => {
          if (existsSync(`${goc}${duong}`)) return false;
          mkdirSync(`${goc}${duong}`, { recursive: true });
          writeFileSync(`${goc}${duong}/index.html`, trang(toi));
          n++;
          return true;
        };
        for (const k of JSON.parse(readFileSync("src/data/trang-chu.json", "utf8")).khoi) {
          const chinh = CO_SAN[k.id] || k.duong || slug(k.ten);
          if (!k.duongPhu || !existsSync(`${goc}${chinh}/index.html`)) continue;
          for (const p of k.duongPhu.split(/[,\n]/).map(slug).filter(Boolean)) if (!ghi(p, k.mien ? `https://${k.mien}/` : `${SITE}/${chinh}/`) && p !== chinh) logger.warn(`Đường dẫn phụ /${p}/ trùng trang có sẵn, bỏ qua`);
        }
        ghi("truong-xua", `${HOC}/`);
        for (const s of readFileSync("src/data/bai-hoc-cu.txt", "utf8").split("\n").map((x) => x.trim())) if (/^[a-z0-9-]+$/.test(s)) ghi(`posts/${s}`, `${HOC}/posts/${s}/`);
        logger.info(`${n} trang chuyển hướng`);
      },
    },
  };
}
