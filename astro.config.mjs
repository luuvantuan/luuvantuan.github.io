import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { existsSync } from "node:fs";
import logo from "./scripts/logo.mjs";

// Trang bài ở ngôn ngữ khác chỉ vào sitemap khi đã có bản dịch (src/content/dich/<ngôn ngữ>/<bài>.md).
const untranslated = (page) => {
  const m = page.match(/\/(en|zh-hans|zh-hant|es)\/([^/]+)\/?$/);
  if (m && ["blog", "tag", "404"].includes(m[2])) return false;
  return m && !existsSync(`./src/content/dich/${m[1]}/${m[2]}.md`) && !existsSync(`./src/content/dich/${m[1]}/${m[2]}.mdx`);
};

export default defineConfig({
  site: "https://luuvantuan.com",
  integrations: [
    logo(),
    sitemap({
      // Không đưa vào sitemap: trang 404 các ngôn ngữ, bài chưa dịch, trang duyệt lưu bút của admin.
      filter: (page) => !/\/(404|sos)\/?$|\/que\/\d+\/?$/.test(page) && !untranslated(page),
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
