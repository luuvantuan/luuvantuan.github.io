// Lưu Văn Tuấn trong mắt Google (dữ liệu có cấu trúc): một chỗ duy nhất, trang chủ và trang /luu-van-tuan/ dùng chung.
// Chỉ ghi điều đã công khai ở trang Facebook, kênh YouTube và trang này. Thêm kênh mới thì thêm vào KENH.
import { SITE } from "./site";
export const KENH = [
  SITE.youtube.split("?")[0], "https://www.facebook.com/luuvantuandotcom",
  "https://www.tiktok.com/@luuvantuandotcom", "https://www.instagram.com/luuvantuandotcom/",
];
export const nguoiDay = (moTa: string) => ({
  "@type": "Person",
  "@id": "https://luuvantuan.com/#person",
  name: SITE.author,
  alternateName: ["Luu Van Tuan", "luuvantuandotcom", "Sứ giả ánh sáng"],
  description: moTa,
  url: "https://luuvantuan.com/",
  image: new URL(SITE.icon, "https://luuvantuan.com").href,
  homeLocation: { "@type": "Place", name: "Thanh Chương, Nghệ An, Việt Nam" },
  knowsAbout: ["marketing automation", "y học cổ truyền", "calisthenics", "làm video"],
  sameAs: KENH,
});
