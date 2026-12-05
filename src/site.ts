// Thông tin chung của blog. Chữ hiển thị theo từng ngôn ngữ nằm ở src/i18n.ts. Sửa ở đây là đổi trên toàn trang.
export const SITE = {
  title: "Lưu Văn Tuấn",
  description: "Ghi chép trên hành trình học ngoại ngữ, kinh doanh, học Đông y và rèn luyện cơ thể của mình.",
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

// Các chủ đề (tag) của blog. Bài viết chỉ được gắn các tên trong danh sách này.
// Muốn thêm chủ đề: thêm một dòng mới. Muốn đổi tên: sửa "name" và sửa luôn trong các bài đã dùng.
export const TOPICS = [
  { name: "Language Learning", description: "How I learn languages, the resources I use, and what I take away." },
  { name: "Business", description: "Lessons from running a business, selling, and building something of my own." },
  { name: "Becoming an Eastern Medicine Doctor", description: "My journey studying and practicing traditional Eastern medicine." },
  { name: "Fitness", description: "Training, eating well, and staying healthy every day." },
  { name: "Principles", description: "The principles I believe in and try to live by." },
  { name: "Book Summaries", description: "Summaries of the books I read, with takeaways I can apply." },
] as const;

export type TopicName = (typeof TOPICS)[number]["name"];
