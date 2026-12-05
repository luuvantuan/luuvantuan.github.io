import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://luuvantuan.com",
  integrations: [
    sitemap({
      // Trang 404 các ngôn ngữ không đưa vào sitemap.
      filter: (page) => !/\/404\/?$/.test(page),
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
