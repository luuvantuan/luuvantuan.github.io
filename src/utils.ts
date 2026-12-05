import { getCollection, type CollectionEntry } from "astro:content";

export type Post = CollectionEntry<"blog">;

export type Translation = CollectionEntry<"dich">;

/** Ngày hôm nay theo giờ Việt Nam, dạng 2026-12-06. */
const todayVN = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

// Bài đã đăng: không phải nháp và ngày đăng không ở tương lai (bài hẹn giờ tự hiện khi tới ngày,
// GitHub Actions dựng lại web mỗi sáng). Chạy trên máy (npm run dev) thì hiện tất cả.
export async function getPosts(): Promise<Post[]> {
  const today = todayVN();
  const posts = await getCollection(
    "blog",
    ({ data }) => import.meta.env.DEV || (!data.draft && data.date.toISOString().slice(0, 10) <= today),
  );
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// "Đời sống" -> "doi-song"
export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function readingTime(body = ""): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/** Bản dịch của một bài ("en", "ten-bai") hoặc undefined. */
export async function getTranslation(lang: string, slug: string): Promise<Translation | undefined> {
  if (lang === "vi") return undefined;
  const all = await getCollection("dich");
  return all.find((t) => t.id === `${lang}/${slug}`);
}

/** Các ngôn ngữ đã có bản dịch của bài. */
export async function translatedLangs(slug: string): Promise<string[]> {
  const all = await getCollection("dich");
  return all.filter((t) => t.id.endsWith(`/${slug}`)).map((t) => t.id.split("/")[0]);
}
