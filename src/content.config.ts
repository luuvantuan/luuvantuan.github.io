import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { TOPICS } from "./site";

const topicNames = TOPICS.map((t) => t.name) as [string, ...string[]];

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date(),
    // Chỉ nhận các chủ đề khai báo trong src/site.ts (TOPICS). Gõ sai tên sẽ báo lỗi khi build.
    tags: z.array(z.enum(topicNames)).default([]),
    draft: z.boolean().default(false),
    // Ảnh đại diện (hiện đầu bài và khi chia sẻ lên Facebook/Zalo), ví dụ "/images/anh.jpg"
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    // Tiêu đề hiện trên Google (để trống thì dùng tiêu đề bài)
    seoTitle: z.string().optional(),
    // Từ khoá chính (chỉ dùng trong trang quản trị để chấm SEO)
    keyword: z.string().optional(),
  }),
});

// Bản dịch bài viết: src/content/dich/<en|zh-hans|zh-hant|es>/<tên-bài>.md
// (tên file trùng với bài tiếng Việt trong src/content/blog/)
const dich = defineCollection({
  loader: glob({ pattern: "*/*.{md,mdx}", base: "./src/content/dich" }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    seoTitle: z.string().optional(),
    keyword: z.string().optional(),
  }),
});

export const collections = { blog, dich };
