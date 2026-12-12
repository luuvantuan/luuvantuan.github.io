// Chuyển ngữ toàn trang: tiếng Việt là mặc định (đường dẫn gốc "/"),
// các ngôn ngữ khác nằm dưới /en/, /zh-hans/, /zh-hant/, /es/.
// Thêm / sửa chữ hiển thị: sửa trong DICT bên dưới, đủ cả 5 ngôn ngữ.
// Tên chủ đề theo ngôn ngữ lấy từ src/data/topics.json.
import { SITE, TOPIC_DATA } from "./site";

export const LANGS = ["vi", "en", "zh-hans", "zh-hant", "es"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "vi";
export const OTHER_LANGS = LANGS.filter((l) => l !== DEFAULT_LANG);

export const LANG_INFO: Record<Lang, { label: string; short: string; html: string; og: string; date: string }> = {
  vi: { label: "Tiếng Việt", short: "VI", html: "vi", og: "vi_VN", date: "vi-VN" },
  en: { label: "English", short: "EN", html: "en", og: "en_US", date: "en-US" },
  "zh-hans": { label: "简体中文", short: "简", html: "zh-Hans", og: "zh_CN", date: "zh-CN" },
  "zh-hant": { label: "繁體中文", short: "繁", html: "zh-Hant", og: "zh_TW", date: "zh-TW" },
  es: { label: "Español", short: "ES", html: "es", og: "es_ES", date: "es-ES" },
};

/** "/blog/" + "en" -> "/en/blog/"; tiếng Việt giữ nguyên. */
export function localize(path: string, lang: Lang): string {
  return lang === DEFAULT_LANG ? path : `/${lang}${path}`;
}

/** Đường dẫn hiện tại -> { lang, path tiếng Việt tương ứng }. */
export function splitPath(pathname: string): { lang: Lang; path: string } {
  const m = pathname.match(/^\/(en|zh-hans|zh-hant|es)(\/.*)?$/);
  if (!m) return { lang: DEFAULT_LANG, path: pathname };
  return { lang: m[1] as Lang, path: m[2] || "/" };
}

export function formatDate(d: Date, lang: Lang): string {
  return d.toLocaleDateString(LANG_INFO[lang].date, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
}

const LANG_LIST = "Tiếng Việt, English, 简体中文, 繁體中文, Español";

type Dict = {
  tagline: string;
  homeTitle: string;
  description: string;
  homeDescription: string;
  nav: { main: string; blog: string; learn: string; shop: string; lang: string; theme: string };
  footerLearn: string;
  home: {
    youtubeBefore: string;
    youtubeAfter: string;
    ctaTitle: string;
    heroKicker: string;
    learnLine: string;
    blogTitle: string;
    blogText: string;
    postCount: (n: number) => string;
    noPostsYet: string;
    readBlog: string;
    areasTitle: string;
    areasSub: string;
    areaLabel: string;
    areaGo: string;
    areas: { key: string; name: string; text: string }[];
    channelsTitle: string;
    ytTitle: string;
    ytText: string;
    ytLink: string;
    shopKicker: string;
    shopTitle: string;
    shopText: string;
    shopLink: string;
    disclosure: string;
    latest: string;
    allPosts: string;
    writeAbout: string;
  };
  blog: { description: string; intro: (n: number) => string; topics: string; noPosts: string };
  post: {
    minRead: (n: number) => string;
    draft: string;
    back: string;
    prev: string;
    next: string;
    navLabel: string;
    onlyVi: string;
  };
  topics: Record<string, string>;
  notFound: { title: string; home: string; again: string; maybe: string; jokes: string[] };
};

const DICT: Record<Lang, Omit<Dict, "topics">> = {
  vi: {
    tagline: "Sứ giả ánh sáng",
    homeTitle: "Lưu Văn Tuấn | Sứ giả ánh sáng",
    description: "Ghi chép của mình về tư duy, kỹ năng sống và hành trình tự học mỗi ngày: ngoại ngữ, marketing, dưỡng sinh – Đông y, gym & yoga.",
    homeDescription: `Lưu Văn Tuấn — Sứ giả ánh sáng. Ghi chép về tư duy và kỹ năng sống; học cùng Tuấn miễn phí: phổ thông lớp 1–12, ngoại ngữ, marketing, Đông y, gym & yoga — bằng ${LANG_LIST}.`,
    nav: { main: "Điều hướng chính", blog: "Blog", learn: "Học cùng Tuấn", shop: "Shop", lang: "Ngôn ngữ", theme: "Đổi chế độ sáng / tối" },
    footerLearn: "Học cùng Tuấn",
    home: {
      youtubeBefore: "Mình cũng làm video trên",
      youtubeAfter: ".",
      ctaTitle: "Học cùng Tuấn",
      heroKicker: "Xin chào, mình là",
      learnLine: "Học miễn phí bằng",
      blogTitle: "Ghi chép của mình",
      blogText: "Ghi chép về tư duy, kỹ năng sống và những gì mình đang tự học mỗi ngày.",
      postCount: (n) => ` Đã có ${n} bài viết.`,
      noPostsYet: " Những bài đầu tiên sắp ra mắt.",
      readBlog: "Đọc blog →",
      areasTitle: "6 mảng học trên Học cùng Tuấn",
      areasSub: "Mình biến những gì mình đang học thành bài học ngắn, đi từng bước, có thẻ ghi nhớ và đề luyện.",
      areaLabel: "Mảng",
      areaGo: "Vào học →",
      areas: [
        { key: "pho-thong", name: "Phổ thông", text: "Tóm tắt kiến thức trọng tâm mọi môn từ lớp 1 đến lớp 12, theo chương trình 2018. Miễn phí toàn bộ." },
        { key: "tu-duy-ky-nang-song", name: "Tư duy & Kỹ năng sống", text: "Tư duy phản biện, học cách học, giao tiếp, làm việc nhóm và kỹ năng tự lập." },
        { key: "ngoai-ngu", name: "Ngoại ngữ", text: "Tiếng Anh, tiếng Trung và tiếng Tây Ban Nha từ con số 0 tới tự tin đi du lịch." },
        { key: "marketing", name: "Marketing & thương hiệu", text: "Truyền thông, viết nội dung, video ngắn và bán hàng online cho người mới." },
        { key: "duong-sinh", name: "Dưỡng sinh & Đông y", text: "Nền tảng y học cổ truyền, thói quen dưỡng sinh và khí công mỗi ngày." },
        { key: "gym-yoga", name: "Gym & Yoga", text: "Tăng cân lành mạnh, tăng cơ giảm mỡ, dáng thẳng — có hình minh hoạ động tác và nhịp thở." },
      ],
      channelsTitle: "Theo dõi mình",
      ytTitle: "Video trên YouTube",
      ytText: "Video về những gì mình đang học và luyện tập mỗi ngày.",
      ytLink: "Xem kênh ↗",
      shopKicker: "Sản phẩm liên kết",
      shopTitle: "Những thứ mình giới thiệu",
      shopText: "Bộ sưu tập sản phẩm chọn lọc, gom về một chỗ.",
      shopLink: "Ghé shop.luuvantuan.com ↗",
      disclosure: "Link liên kết: nếu bạn mua qua các link này, mình có thể nhận một khoản hoa hồng nhỏ, bạn không phải trả thêm đồng nào.",
      latest: "Bài mới nhất",
      allPosts: "Tất cả bài viết →",
      writeAbout: "Mình viết về",
    },
    blog: {
      description: "Tất cả bài viết trên blog.",
      intro: (n) => (n > 0 ? `${n} bài viết, bài mới nhất ở trên.` : "Những bài đầu tiên sắp ra mắt."),
      topics: "Chủ đề",
      noPosts: "Chưa có bài viết nào.",
    },
    post: {
      minRead: (n) => `${n} phút đọc`,
      draft: "BẢN NHÁP",
      back: "← Tất cả bài viết",
      prev: "Bài trước",
      next: "Bài sau",
      navLabel: "Bài trước và bài sau",
      onlyVi: "",
    },
    notFound: {
      title: "Không tìm thấy trang",
      home: "Về trang chủ",
      again: "Lý do khác 🔄",
      maybe: "Có thể bạn đang tìm",
      jokes: [
        "Trang này bỏ buổi tập chân nên không tới được.",
        "Trang này đi tập gym rồi không thấy về.",
        "Tìm khắp nơi rồi. Cả dưới ghế đẩy ngực cũng không thấy.",
        "Hôm nay trang này nghỉ tập. Phục hồi cũng quan trọng mà.",
        "Tìm 404 hiệp rồi. Vẫn chưa thấy.",
        "Trang này đọc xong một cuốn sách self-help rồi bỏ đi tìm chính mình.",
      ],
    },
  },

  en: {
    tagline: "Messenger of Light",
    homeTitle: "Lưu Văn Tuấn | Messenger of Light (Sứ giả ánh sáng)",
    description: "My notes on thinking, life skills and learning something every day: languages, marketing, wellness and Eastern medicine, gym & yoga.",
    homeDescription: `Lưu Văn Tuấn — Messenger of Light (Sứ giả ánh sáng). Notes on thinking and life skills; learn with Tuan for free: school subjects grades 1–12, languages, marketing, Eastern medicine, gym & yoga — in ${LANG_LIST}.`,
    nav: { main: "Main navigation", blog: "Blog", learn: "Learn with Tuan", shop: "Shop", lang: "Language", theme: "Toggle light / dark mode" },
    footerLearn: "Learn with Tuan",
    home: {
      youtubeBefore: "I also make videos on",
      youtubeAfter: ".",
      ctaTitle: "Learn with Tuan",
      heroKicker: "Hi, I'm",
      learnLine: "Learn for free in",
      blogTitle: "My notes",
      blogText: "Notes on thinking, life skills and what I'm teaching myself every day.",
      postCount: (n) => ` ${n} ${n === 1 ? "post" : "posts"} so far.`,
      noPostsYet: " The first posts are on their way.",
      readBlog: "Read the blog →",
      areasTitle: "6 learning areas on Learn with Tuan",
      areasSub: "I turn what I'm learning into short, step-by-step lessons with flashcards and practice tests.",
      areaLabel: "Area",
      areaGo: "Start learning →",
      areas: [
        { key: "pho-thong", name: "School subjects", text: "Key points of every subject from grade 1 to 12, following Vietnam's 2018 curriculum. Completely free." },
        { key: "tu-duy-ky-nang-song", name: "Thinking & Life skills", text: "Critical thinking, learning how to learn, communication, teamwork and independence." },
        { key: "ngoai-ngu", name: "Languages", text: "English, Chinese and Spanish from zero to travelling with confidence." },
        { key: "marketing", name: "Marketing & branding", text: "Communication, content writing, short video and selling online for beginners." },
        { key: "duong-sinh", name: "Wellness & Eastern medicine", text: "The basics of traditional medicine, daily wellness habits and qigong." },
        { key: "gym-yoga", name: "Gym & Yoga", text: "Healthy weight gain, building muscle, losing fat, better posture — with illustrated moves and breathing." },
      ],
      channelsTitle: "Follow along",
      ytTitle: "Videos on YouTube",
      ytText: "Videos about what I'm learning and practising every day.",
      ytLink: "Watch the channel ↗",
      shopKicker: "Affiliate products",
      shopTitle: "Things I recommend",
      shopText: "A hand-picked collection of products, all in one place.",
      shopLink: "Visit shop.luuvantuan.com ↗",
      disclosure: "Affiliate links: if you buy through them, I may earn a small commission at no extra cost to you.",
      latest: "Latest posts",
      allPosts: "All posts →",
      writeAbout: "What I write about",
    },
    blog: {
      description: "All posts on the blog.",
      intro: (n) => (n > 0 ? `${n} ${n === 1 ? "post" : "posts"}, newest first.` : "The first posts are on their way."),
      topics: "Topics",
      noPosts: "No posts yet.",
    },
    post: {
      minRead: (n) => `${n} min read`,
      draft: "DRAFT",
      back: "← All posts",
      prev: "Previous",
      next: "Next",
      navLabel: "Previous and next posts",
      onlyVi: "This post is only available in Vietnamese for now.",
    },
    notFound: {
      title: "Page not found",
      home: "Back to home",
      again: "Another excuse 🔄",
      maybe: "Maybe you were looking for",
      jokes: [
        "This page skipped leg day and couldn't make it.",
        "This page went to the gym and never came back.",
        "We looked everywhere. Even under the bench press.",
        "This page is on a rest day. Recovery matters.",
        "404 reps of searching. Still nothing.",
        "This page read one self-help book and left to find itself.",
      ],
    },
  },

  "zh-hans": {
    tagline: "光之使者",
    homeTitle: "Lưu Văn Tuấn | 光之使者（Sứ giả ánh sáng）",
    description: "我关于思维、生活技能和每天自学的笔记：外语、营销、养生与中医、健身与瑜伽。",
    homeDescription: `Lưu Văn Tuấn — 光之使者（Sứ giả ánh sáng）。关于思维与生活技能的笔记；与 Tuấn 一起免费学习：1–12 年级课程、外语、营销、中医、健身与瑜伽——可用 ${LANG_LIST}。`,
    nav: { main: "主导航", blog: "博客", learn: "与 Tuấn 一起学习", shop: "好物推荐", lang: "语言", theme: "切换浅色 / 深色模式" },
    footerLearn: "与 Tuấn 一起学习",
    home: {
      youtubeBefore: "我也在",
      youtubeAfter: "上做视频。",
      ctaTitle: "与 Tuấn 一起学习",
      heroKicker: "你好，我是",
      learnLine: "免费学习，可用",
      blogTitle: "我的笔记",
      blogText: "关于思维、生活技能以及我每天自学内容的笔记。",
      postCount: (n) => `已有 ${n} 篇文章。`,
      noPostsYet: "第一批文章即将发布。",
      readBlog: "阅读博客 →",
      areasTitle: "「与 Tuấn 一起学习」的 6 个学习领域",
      areasSub: "我把自己正在学的东西做成简短、循序渐进的课程，配有记忆卡和练习题。",
      areaLabel: "领域",
      areaGo: "开始学习 →",
      areas: [
        { key: "pho-thong", name: "中小学课程", text: "按越南 2018 年课程标准，总结 1 至 12 年级各科重点知识，全部免费。" },
        { key: "tu-duy-ky-nang-song", name: "思维与生活技能", text: "批判性思维、学会学习、沟通、团队合作与独立生活技能。" },
        { key: "ngoai-ngu", name: "外语", text: "英语、中文和西班牙语，从零开始到自信地出国旅行。" },
        { key: "marketing", name: "营销与品牌", text: "面向新手的传播、内容写作、短视频和网上销售。" },
        { key: "duong-sinh", name: "养生与中医", text: "传统中医基础、日常养生习惯和每天的气功练习。" },
        { key: "gym-yoga", name: "健身与瑜伽", text: "健康增重、增肌减脂、改善体态——每个动作都配有动作图解和呼吸节奏。" },
      ],
      channelsTitle: "关注我",
      ytTitle: "YouTube 视频",
      ytText: "记录我每天正在学习和练习的内容。",
      ytLink: "观看频道 ↗",
      shopKicker: "联盟推广商品",
      shopTitle: "我推荐的好物",
      shopText: "精选商品合集，都在一个地方。",
      shopLink: "逛逛 shop.luuvantuan.com ↗",
      disclosure: "联盟链接：如果你通过这些链接购买，我可能会获得一小笔佣金，你无需支付任何额外费用。",
      latest: "最新文章",
      allPosts: "全部文章 →",
      writeAbout: "我写的主题",
    },
    blog: {
      description: "博客上的全部文章。",
      intro: (n) => (n > 0 ? `共 ${n} 篇文章，最新的在前。` : "第一批文章即将发布。"),
      topics: "主题",
      noPosts: "暂无文章。",
    },
    post: {
      minRead: (n) => `阅读约 ${n} 分钟`,
      draft: "草稿",
      back: "← 全部文章",
      prev: "上一篇",
      next: "下一篇",
      navLabel: "上一篇和下一篇",
      onlyVi: "本文目前只有越南语版本。",
    },
    notFound: {
      title: "页面未找到",
      home: "返回首页",
      again: "换个借口 🔄",
      maybe: "你可能在找",
      jokes: [
        "这个页面逃了练腿日，来不了了。",
        "这个页面去了健身房，就再也没回来。",
        "我们到处都找过了，连卧推凳底下也找了。",
        "这个页面今天休息。恢复也很重要。",
        "找了 404 组，还是没找到。",
        "这个页面读了一本自我成长的书，就离开去寻找自我了。",
      ],
    },
  },

  "zh-hant": {
    tagline: "光之使者",
    homeTitle: "Lưu Văn Tuấn | 光之使者（Sứ giả ánh sáng）",
    description: "我關於思維、生活技能和每天自學的筆記：外語、行銷、養生與中醫、健身與瑜伽。",
    homeDescription: `Lưu Văn Tuấn — 光之使者（Sứ giả ánh sáng）。關於思維與生活技能的筆記；與 Tuấn 一起免費學習：1–12 年級課程、外語、行銷、中醫、健身與瑜伽——可用 ${LANG_LIST}。`,
    nav: { main: "主導覽", blog: "部落格", learn: "與 Tuấn 一起學習", shop: "好物推薦", lang: "語言", theme: "切換淺色 / 深色模式" },
    footerLearn: "與 Tuấn 一起學習",
    home: {
      youtubeBefore: "我也在",
      youtubeAfter: "上做影片。",
      ctaTitle: "與 Tuấn 一起學習",
      heroKicker: "你好，我是",
      learnLine: "免費學習，可用",
      blogTitle: "我的筆記",
      blogText: "關於思維、生活技能以及我每天自學內容的筆記。",
      postCount: (n) => `已有 ${n} 篇文章。`,
      noPostsYet: "第一批文章即將發布。",
      readBlog: "閱讀部落格 →",
      areasTitle: "「與 Tuấn 一起學習」的 6 個學習領域",
      areasSub: "我把自己正在學的東西做成簡短、循序漸進的課程，配有記憶卡和練習題。",
      areaLabel: "領域",
      areaGo: "開始學習 →",
      areas: [
        { key: "pho-thong", name: "中小學課程", text: "按越南 2018 年課程標準，總結 1 至 12 年級各科重點知識，全部免費。" },
        { key: "tu-duy-ky-nang-song", name: "思維與生活技能", text: "批判性思維、學會學習、溝通、團隊合作與獨立生活技能。" },
        { key: "ngoai-ngu", name: "外語", text: "英語、中文和西班牙語，從零開始到自信地出國旅行。" },
        { key: "marketing", name: "行銷與品牌", text: "面向新手的傳播、內容寫作、短影片和網路銷售。" },
        { key: "duong-sinh", name: "養生與中醫", text: "傳統中醫基礎、日常養生習慣和每天的氣功練習。" },
        { key: "gym-yoga", name: "健身與瑜伽", text: "健康增重、增肌減脂、改善體態——每個動作都配有動作圖解和呼吸節奏。" },
      ],
      channelsTitle: "關注我",
      ytTitle: "YouTube 影片",
      ytText: "記錄我每天正在學習和練習的內容。",
      ytLink: "觀看頻道 ↗",
      shopKicker: "聯盟推廣商品",
      shopTitle: "我推薦的好物",
      shopText: "精選商品合集，都在一個地方。",
      shopLink: "逛逛 shop.luuvantuan.com ↗",
      disclosure: "聯盟連結：如果你透過這些連結購買，我可能會獲得一小筆佣金，你無需支付任何額外費用。",
      latest: "最新文章",
      allPosts: "全部文章 →",
      writeAbout: "我寫的主題",
    },
    blog: {
      description: "部落格上的全部文章。",
      intro: (n) => (n > 0 ? `共 ${n} 篇文章，最新的在前。` : "第一批文章即將發布。"),
      topics: "主題",
      noPosts: "暫無文章。",
    },
    post: {
      minRead: (n) => `閱讀約 ${n} 分鐘`,
      draft: "草稿",
      back: "← 全部文章",
      prev: "上一篇",
      next: "下一篇",
      navLabel: "上一篇和下一篇",
      onlyVi: "本文目前只有越南語版本。",
    },
    notFound: {
      title: "頁面未找到",
      home: "返回首頁",
      again: "換個藉口 🔄",
      maybe: "你可能在找",
      jokes: [
        "這個頁面逃了練腿日，來不了了。",
        "這個頁面去了健身房，就再也沒回來。",
        "我們到處都找過了，連臥推凳底下也找了。",
        "這個頁面今天休息。恢復也很重要。",
        "找了 404 組，還是沒找到。",
        "這個頁面讀了一本自我成長的書，就離開去尋找自我了。",
      ],
    },
  },

  es: {
    tagline: "Mensajero de la Luz",
    homeTitle: "Lưu Văn Tuấn | Mensajero de la Luz (Sứ giả ánh sáng)",
    description: "Mis notas sobre pensamiento, habilidades para la vida y aprender algo cada día: idiomas, marketing, bienestar y medicina oriental, gym y yoga.",
    homeDescription: `Lưu Văn Tuấn — Mensajero de la Luz (Sứ giả ánh sáng). Notas sobre pensamiento y habilidades para la vida; aprende gratis con Tuan: materias escolares de 1.º a 12.º, idiomas, marketing, medicina oriental, gym y yoga — en ${LANG_LIST}.`,
    nav: { main: "Navegación principal", blog: "Blog", learn: "Aprende con Tuan", shop: "Tienda", lang: "Idioma", theme: "Cambiar modo claro / oscuro" },
    footerLearn: "Aprende con Tuan",
    home: {
      youtubeBefore: "También hago videos en",
      youtubeAfter: ".",
      ctaTitle: "Aprende con Tuan",
      heroKicker: "Hola, soy",
      learnLine: "Aprende gratis en",
      blogTitle: "Mis notas",
      blogText: "Notas sobre pensamiento, habilidades para la vida y lo que aprendo por mi cuenta cada día.",
      postCount: (n) => ` ${n} ${n === 1 ? "entrada" : "entradas"} hasta ahora.`,
      noPostsYet: " Las primeras entradas están en camino.",
      readBlog: "Leer el blog →",
      areasTitle: "6 áreas de estudio en Aprende con Tuan",
      areasSub: "Convierto lo que estoy aprendiendo en lecciones cortas, paso a paso, con tarjetas de memoria y exámenes de práctica.",
      areaLabel: "Área",
      areaGo: "Empezar →",
      areas: [
        { key: "pho-thong", name: "Materias escolares", text: "Lo esencial de cada materia del 1.º al 12.º grado, según el currículo vietnamita de 2018. Totalmente gratis." },
        { key: "tu-duy-ky-nang-song", name: "Pensamiento y habilidades para la vida", text: "Pensamiento crítico, aprender a aprender, comunicación, trabajo en equipo e independencia." },
        { key: "ngoai-ngu", name: "Idiomas", text: "Inglés, chino y español desde cero hasta viajar con confianza." },
        { key: "marketing", name: "Marketing y marca", text: "Comunicación, redacción de contenidos, video corto y ventas en línea para principiantes." },
        { key: "duong-sinh", name: "Bienestar y medicina oriental", text: "Fundamentos de la medicina tradicional, hábitos diarios de bienestar y qigong." },
        { key: "gym-yoga", name: "Gym y Yoga", text: "Ganar peso sano, ganar músculo y perder grasa, mejor postura — con movimientos ilustrados y respiración." },
      ],
      channelsTitle: "Sígueme",
      ytTitle: "Videos en YouTube",
      ytText: "Videos sobre lo que estoy aprendiendo y practicando cada día.",
      ytLink: "Ver el canal ↗",
      shopKicker: "Productos afiliados",
      shopTitle: "Lo que recomiendo",
      shopText: "Una colección de productos seleccionados, todo en un solo lugar.",
      shopLink: "Visita shop.luuvantuan.com ↗",
      disclosure: "Enlaces de afiliado: si compras a través de ellos, puedo recibir una pequeña comisión sin costo adicional para ti.",
      latest: "Últimas entradas",
      allPosts: "Todas las entradas →",
      writeAbout: "Sobre qué escribo",
    },
    blog: {
      description: "Todas las entradas del blog.",
      intro: (n) => (n > 0 ? `${n} ${n === 1 ? "entrada" : "entradas"}, las más recientes primero.` : "Las primeras entradas están en camino."),
      topics: "Temas",
      noPosts: "Aún no hay entradas.",
    },
    post: {
      minRead: (n) => `${n} min de lectura`,
      draft: "BORRADOR",
      back: "← Todas las entradas",
      prev: "Anterior",
      next: "Siguiente",
      navLabel: "Entradas anterior y siguiente",
      onlyVi: "Por ahora esta entrada solo está disponible en vietnamita.",
    },
    notFound: {
      title: "Página no encontrada",
      home: "Volver al inicio",
      again: "Otra excusa 🔄",
      maybe: "Quizás buscabas",
      jokes: [
        "Esta página se saltó el día de pierna y no pudo venir.",
        "Esta página se fue al gimnasio y nunca volvió.",
        "Buscamos por todas partes. Hasta debajo del banco de press.",
        "Esta página está en su día de descanso. La recuperación importa.",
        "404 repeticiones buscando. Nada todavía.",
        "Esta página leyó un libro de autoayuda y se fue a encontrarse a sí misma.",
      ],
    },
  },
};

// Gộp tên chủ đề (từ src/data/topics.json) vào từ điển từng ngôn ngữ.
// Tên, slogan, mô tả đặt ở trang quản trị → Cài đặt đè lên chữ có sẵn.
// Slogan còn nguyên mặc định thì các ngôn ngữ khác giữ bản dịch của chúng; đã đổi thì mọi ngôn ngữ dùng slogan mới.
import settings from "./data/settings.json";

function fromSettings(l: Lang) {
  // Bản dịch anh lưu ở Cài đặt (settings.i18n.<ngôn ngữ>) được ưu tiên.
  const tr = (settings as { i18n?: Record<string, Record<string, string>> }).i18n?.[l];
  if (l !== "vi" && (tr?.tagline || tr?.description)) {
    const tagline = tr.tagline || DICT[l].tagline;
    return { tagline, homeTitle: `${SITE.title} | ${tagline}`, ...(tr.description ? { description: tr.description } : {}) };
  }
  const changed = SITE.tagline !== DICT.vi.tagline;
  const tagline = l === "vi" || changed ? SITE.tagline : DICT[l].tagline;
  const homeTitle = changed || l === "vi" ? `${SITE.title} | ${tagline}` : DICT[l].homeTitle.replace("Lưu Văn Tuấn", SITE.title);
  return { tagline, homeTitle, ...(l === "vi" ? { description: SITE.description } : {}) };
}

export const T = Object.fromEntries(
  LANGS.map((l) => [
    l,
    { ...DICT[l], ...fromSettings(l), topics: Object.fromEntries(TOPIC_DATA.map((t) => [t.key, t.names[l] || t.names.vi || t.key])) },
  ]),
) as Record<Lang, Dict>;
