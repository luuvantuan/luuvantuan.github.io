import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import logo from "./scripts/logo.mjs";
import chuyenHuong from "./scripts/chuyen-huong.mjs";

// Trang bài ở ngôn ngữ khác chỉ vào sitemap khi đã có bản dịch (src/content/dich/<ngôn ngữ>/<bài>.md).
const untranslated = (page) => {
  const m = page.match(/\/(en|zh-hans|zh-hant|es)\/([^/]+)\/?$/);
  if (m && ["blog", "tag", "404"].includes(m[2])) return false;
  return m && !existsSync(`./src/content/dich/${m[1]}/${m[2]}.md`) && !existsSync(`./src/content/dich/${m[1]}/${m[2]}.mdx`);
};

// Blog chưa có bài nào đã đăng thì trang /blog/ còn trống: chưa mời Google vào (src/views/BlogIndex.astro cũng đặt noindex).
const homNay = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
// Trang có miền riêng thì chỉ miền đó nằm trên Google.
const khoi = JSON.parse(readFileSync("./src/data/trang-chu.json", "utf8")).khoi;
const DUONG_SAN = { "tuoi-tho": "game-tuoi-tho", "luu-but": "luu-but", "truong-xua": "hoc-truc-tuyen" }; // giống TRANG_RIENG ở src/trang-chu.ts
const ngaySua = Object.fromEntries(khoi.filter((k) => k.capNhat).map((k) => [`https://luuvantuan.com/${DUONG_SAN[k.id] || k.duong}/`, k.capNhat]));
const mienRieng = khoi.filter((k) => k.mien).map((k) => `/${k.duong}/`);
const coBai = readdirSync("./src/content/blog").some((f) => {
  const dau = /\.mdx?$/.test(f) ? readFileSync(`./src/content/blog/${f}`, "utf8").split(/^---\s*$/m)[1] || "" : "";
  return dau && !/^draft:\s*true/m.test(dau) && (dau.match(/^date:\s*["']?(\d{4}-\d\d-\d\d)/m)?.[1] ?? "9999") <= homNay;
});

export default defineConfig({
  site: "https://luuvantuan.com",
  integrations: [
    logo(),
    chuyenHuong(),
    sitemap({
      // Không đưa vào sitemap: trang 404 các ngôn ngữ, bài chưa dịch, trang duyệt lưu bút của admin.
      filter: (page) => !/\/(404|sos|huy-thu|thu-cua-toi|giu-que)\/?$|\/que\/\d+\/?$/.test(page) && !mienRieng.some((d) => page.endsWith(d)) && (coBai || !/\/blog\/?$/.test(page)) && !untranslated(page),
      serialize: (m) => (ngaySua[m.url] ? { ...m, lastmod: ngaySua[m.url] } : m),
      // Khai báo các bản ngôn ngữ của cùng một trang (hreflang) cho Google.
      i18n: {
        defaultLocale: "vi",
        locales: { vi: "vi", en: "en", "zh-hans": "zh-Hans", "zh-hant": "zh-Hant", es: "es" },
      },
    }),
  ],
  markdown: {
    shikiConfig: { theme: "github-light" },
  },
});
