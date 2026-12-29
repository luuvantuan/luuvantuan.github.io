// Thông tin chung của blog. Chữ hiển thị theo từng ngôn ngữ nằm ở src/i18n.ts. Sửa ở đây là đổi trên toàn trang.
// Tên trang, slogan, mô tả, biểu tượng: sửa ở trang quản trị → Trang chủ (lưu trong src/data/settings.json).
import settings from "./data/settings.json";

export const SITE = {
  tagline: settings.tagline,
  icon: settings.icon,
  title: settings.title,
  description: settings.description,
  author: settings.title,
  lang: "vi",
  youtube: "https://www.youtube.com/@luuvantuandotcom?sub_confirmation=1",
  shop: "https://shop.luuvantuan.com", // trang bán hàng của anh Tuấn (repo luuvantuan/shop)
};

// Ẩn / hiện các phần của trang.
// Đang ẩn: trang Giới thiệu và các trang Chủ đề. Muốn hiện lại: đổi thành true,
// và bỏ dấu "_" ở đầu tên file src/pages/_gioi-thieu.astro, src/pages/tag/_index.astro, src/pages/tag/_[tag].astro.
export const SHOW = { about: false, topics: false };

// Các chủ đề (tag) của blog nằm trong src/data/topics.json (sửa được ở trang quản trị → Chủ đề).
// "key" là giá trị ghi trong bài (tags), không đổi sau khi tạo; "names" là tên hiện trên web theo từng ngôn ngữ.
import topicsData from "./data/topics.json";
export type Topic = { key: string; description?: string; names: Record<string, string> };
export const TOPIC_DATA = topicsData as Topic[];
export const TOPICS = TOPIC_DATA.map((t) => ({ name: t.key, description: t.description ?? "" }));

export type TopicName = string;
