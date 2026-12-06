// Thông tin chung của blog. Chữ hiển thị theo từng ngôn ngữ nằm ở src/i18n.ts. Sửa ở đây là đổi trên toàn trang.
export const SITE = {
  title: "Lưu Văn Tuấn",
  description: "Ghi chép của mình về tư duy, kỹ năng sống và hành trình tự học mỗi ngày: ngoại ngữ, marketing, dưỡng sinh – Đông y, gym & yoga.",
  author: "Lưu Văn Tuấn",
  lang: "vi",
  youtube: "https://www.youtube.com/@luuvantuandotcom?sub_confirmation=1",
  hoc: "https://hoc.luuvantuan.com", // members course site "Learn with Tuan"
  shop: "https://shop.luuvantuan.com", // sản phẩm liên kết (affiliate)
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
