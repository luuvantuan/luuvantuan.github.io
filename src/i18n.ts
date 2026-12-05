// Chuyển ngữ toàn trang: tiếng Việt là mặc định (đường dẫn gốc "/"),
// các ngôn ngữ khác nằm dưới /en/, /zh-hans/, /zh-hant/, /es/.
// Thêm / sửa chữ hiển thị: sửa trong T bên dưới, đủ cả 5 ngôn ngữ.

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
    ctaSmall: string;
    startHere: string;
    blogTitle: string;
    blogText: string;
    postCount: (n: number) => string;
    noPostsYet: string;
    readBlog: string;
    hocKicker: string;
    hocTitle: string;
    hocText: string;
    areas: [string, string][];
    hocLink: string;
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

export const T: Record<Lang, Dict> = {
  vi: {
    tagline: "Sứ giả ánh sáng",
    homeTitle: "Lưu Văn Tuấn | Sứ giả ánh sáng",
    description: "Ghi chép trên hành trình học ngoại ngữ, kinh doanh, học Đông y và rèn luyện cơ thể của mình.",
    homeDescription: `Lưu Văn Tuấn — Sứ giả ánh sáng. Ghi chép về học ngoại ngữ, kinh doanh, Đông y và tập luyện. Học cùng Tuấn bằng ${LANG_LIST}.`,
    nav: { main: "Điều hướng chính", blog: "Blog", learn: "Học cùng Tuấn", shop: "Shop", lang: "Ngôn ngữ", theme: "Đổi chế độ sáng / tối" },
    footerLearn: "Học cùng Tuấn",
    home: {
      youtubeBefore: "Mình cũng làm video trên",
      youtubeAfter: ".",
      ctaTitle: "Học cùng Tuấn",
      ctaSmall: `Bài học, thẻ ghi nhớ & đề luyện miễn phí · học bằng ${LANG_LIST} · hoc.luuvantuan.com`,
      startHere: "Bắt đầu từ đây",
      blogTitle: "Ghi chép của mình",
      blogText: "Những gì mình đang học về ngoại ngữ, kinh doanh, Đông y, tập luyện và sách hay.",
      postCount: (n) => ` Đã có ${n} bài viết.`,
      noPostsYet: " Những bài đầu tiên sắp ra mắt.",
      readBlog: "Đọc blog →",
      hocKicker: "Học cùng Tuấn · Khoá học",
      hocTitle: "Học cùng mình, từ con số 0",
      hocText: `Mình biến những gì mình đang học thành các khoá ngắn, đi từng bước, học được bằng ${LANG_LIST}. Khoá nào cũng có bài đầu miễn phí:`,
      areas: [
        ["Phổ thông", "tóm tắt miễn phí mọi môn, từ lớp 1 đến lớp 12."],
        ["Ngoại ngữ", "tiếng Anh, tiếng Trung và tiếng Tây Ban Nha, từ câu đầu tiên tới tự tin đi du lịch."],
        ["Marketing & thương hiệu", "thương hiệu cá nhân, viết nội dung, video ngắn, CapCut, bán hàng online."],
        ["Dưỡng sinh & Đông y", "kiến thức nền Đông y, thói quen dưỡng sinh hằng ngày, khí công."],
      ],
      hocLink: "Vào hoc.luuvantuan.com →",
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
    topics: {
      "Language Learning": "Học ngoại ngữ",
      Business: "Kinh doanh",
      "Becoming an Eastern Medicine Doctor": "Hành trình học Đông y",
      Fitness: "Tập luyện",
      Principles: "Nguyên tắc sống",
      "Book Summaries": "Tóm tắt sách",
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
    description: "Notes from my journey learning languages, building a business, studying Eastern medicine, and training my body.",
    homeDescription: `Lưu Văn Tuấn — Messenger of Light (Sứ giả ánh sáng). Notes on learning languages, business, Eastern medicine and training. Learn with Tuan in ${LANG_LIST}.`,
    nav: { main: "Main navigation", blog: "Blog", learn: "Learn with Tuan", shop: "Shop", lang: "Language", theme: "Toggle light / dark mode" },
    footerLearn: "Learn with Tuan",
    home: {
      youtubeBefore: "I also make videos on",
      youtubeAfter: ".",
      ctaTitle: "Learn with Tuan",
      ctaSmall: `Free lessons, flashcards & practice tests · learn in ${LANG_LIST} · hoc.luuvantuan.com`,
      startHere: "Start here",
      blogTitle: "My notes",
      blogText: "What I'm learning about languages, business, Eastern medicine, training, and good books.",
      postCount: (n) => ` ${n} ${n === 1 ? "post" : "posts"} so far.`,
      noPostsYet: " The first posts are on their way.",
      readBlog: "Read the blog →",
      hocKicker: "Learn with Tuan · Courses",
      hocTitle: "Learn with me, from zero",
      hocText: `I turn what I'm learning into short, step-by-step courses you can take in ${LANG_LIST}, each with a free first lesson:`,
      areas: [
        ["School subjects", "free summaries of every subject, grades 1 to 12."],
        ["Languages", "English, Chinese and Spanish, from your very first sentence to travelling with confidence."],
        ["Marketing & branding", "personal brand, writing, short video, CapCut, selling online."],
        ["Wellness & Eastern medicine", "the basics of traditional medicine, daily wellness routines, qigong."],
      ],
      hocLink: "Go to hoc.luuvantuan.com →",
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
    topics: {
      "Language Learning": "Language Learning",
      Business: "Business",
      "Becoming an Eastern Medicine Doctor": "Becoming an Eastern Medicine Doctor",
      Fitness: "Fitness",
      Principles: "Principles",
      "Book Summaries": "Book Summaries",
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
    description: "记录我学习语言、经营生意、研习中医和锻炼身体的旅程。",
    homeDescription: `Lưu Văn Tuấn — 光之使者（Sứ giả ánh sáng）。关于学语言、做生意、中医和健身的笔记。与 Tuấn 一起学习，可用 ${LANG_LIST}。`,
    nav: { main: "主导航", blog: "博客", learn: "与 Tuấn 一起学习", shop: "好物推荐", lang: "语言", theme: "切换浅色 / 深色模式" },
    footerLearn: "与 Tuấn 一起学习",
    home: {
      youtubeBefore: "我也在",
      youtubeAfter: "上做视频。",
      ctaTitle: "与 Tuấn 一起学习",
      ctaSmall: `免费课程、记忆卡和练习题 · 可用 ${LANG_LIST} 学习 · hoc.luuvantuan.com`,
      startHere: "从这里开始",
      blogTitle: "我的笔记",
      blogText: "我正在学习的语言、生意、中医、健身和好书。",
      postCount: (n) => `已有 ${n} 篇文章。`,
      noPostsYet: "第一批文章即将发布。",
      readBlog: "阅读博客 →",
      hocKicker: "与 Tuấn 一起学习 · 课程",
      hocTitle: "从零开始，和我一起学",
      hocText: `我把自己正在学的东西做成简短、循序渐进的课程，可用 ${LANG_LIST} 学习，每门课第一课免费：`,
      areas: [
        ["中小学课程", "1 至 12 年级各科知识要点，全部免费。"],
        ["外语", "英语、中文和西班牙语，从第一句话到自信地出国旅行。"],
        ["营销与品牌", "个人品牌、内容写作、短视频、CapCut、网上销售。"],
        ["养生与中医", "中医基础知识、日常养生习惯、气功。"],
      ],
      hocLink: "前往 hoc.luuvantuan.com →",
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
    topics: {
      "Language Learning": "语言学习",
      Business: "生意",
      "Becoming an Eastern Medicine Doctor": "学中医之路",
      Fitness: "健身",
      Principles: "人生原则",
      "Book Summaries": "读书摘要",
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
    description: "記錄我學習語言、經營生意、研習中醫和鍛鍊身體的旅程。",
    homeDescription: `Lưu Văn Tuấn — 光之使者（Sứ giả ánh sáng）。關於學語言、做生意、中醫和健身的筆記。與 Tuấn 一起學習，可用 ${LANG_LIST}。`,
    nav: { main: "主導覽", blog: "部落格", learn: "與 Tuấn 一起學習", shop: "好物推薦", lang: "語言", theme: "切換淺色 / 深色模式" },
    footerLearn: "與 Tuấn 一起學習",
    home: {
      youtubeBefore: "我也在",
      youtubeAfter: "上做影片。",
      ctaTitle: "與 Tuấn 一起學習",
      ctaSmall: `免費課程、記憶卡和練習題 · 可用 ${LANG_LIST} 學習 · hoc.luuvantuan.com`,
      startHere: "從這裡開始",
      blogTitle: "我的筆記",
      blogText: "我正在學習的語言、生意、中醫、健身和好書。",
      postCount: (n) => `已有 ${n} 篇文章。`,
      noPostsYet: "第一批文章即將發布。",
      readBlog: "閱讀部落格 →",
      hocKicker: "與 Tuấn 一起學習 · 課程",
      hocTitle: "從零開始，和我一起學",
      hocText: `我把自己正在學的東西做成簡短、循序漸進的課程，可用 ${LANG_LIST} 學習，每門課第一課免費：`,
      areas: [
        ["中小學課程", "1 至 12 年級各科知識要點，全部免費。"],
        ["外語", "英語、中文和西班牙語，從第一句話到自信地出國旅行。"],
        ["行銷與品牌", "個人品牌、內容寫作、短影片、CapCut、網路銷售。"],
        ["養生與中醫", "中醫基礎知識、日常養生習慣、氣功。"],
      ],
      hocLink: "前往 hoc.luuvantuan.com →",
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
    topics: {
      "Language Learning": "語言學習",
      Business: "生意",
      "Becoming an Eastern Medicine Doctor": "學中醫之路",
      Fitness: "健身",
      Principles: "人生原則",
      "Book Summaries": "讀書摘要",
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
    description: "Notas de mi camino aprendiendo idiomas, construyendo un negocio, estudiando medicina oriental y entrenando mi cuerpo.",
    homeDescription: `Lưu Văn Tuấn — Mensajero de la Luz (Sứ giả ánh sáng). Notas sobre idiomas, negocios, medicina oriental y entrenamiento. Aprende con Tuan en ${LANG_LIST}.`,
    nav: { main: "Navegación principal", blog: "Blog", learn: "Aprende con Tuan", shop: "Tienda", lang: "Idioma", theme: "Cambiar modo claro / oscuro" },
    footerLearn: "Aprende con Tuan",
    home: {
      youtubeBefore: "También hago videos en",
      youtubeAfter: ".",
      ctaTitle: "Aprende con Tuan",
      ctaSmall: `Lecciones, tarjetas de memoria y exámenes de práctica gratis · aprende en ${LANG_LIST} · hoc.luuvantuan.com`,
      startHere: "Empieza aquí",
      blogTitle: "Mis notas",
      blogText: "Lo que estoy aprendiendo sobre idiomas, negocios, medicina oriental, entrenamiento y buenos libros.",
      postCount: (n) => ` ${n} ${n === 1 ? "entrada" : "entradas"} hasta ahora.`,
      noPostsYet: " Las primeras entradas están en camino.",
      readBlog: "Leer el blog →",
      hocKicker: "Aprende con Tuan · Cursos",
      hocTitle: "Aprende conmigo, desde cero",
      hocText: `Convierto lo que estoy aprendiendo en cursos cortos, paso a paso, que puedes seguir en ${LANG_LIST}. Cada curso tiene la primera lección gratis:`,
      areas: [
        ["Materias escolares", "resúmenes gratuitos de cada materia, del 1.º al 12.º grado."],
        ["Idiomas", "inglés, chino y español, desde tu primera frase hasta viajar con confianza."],
        ["Marketing y marca", "marca personal, escritura, video corto, CapCut, ventas en línea."],
        ["Bienestar y medicina oriental", "fundamentos de la medicina tradicional, rutinas diarias de bienestar, qigong."],
      ],
      hocLink: "Ir a hoc.luuvantuan.com →",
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
    topics: {
      "Language Learning": "Aprender idiomas",
      Business: "Negocios",
      "Becoming an Eastern Medicine Doctor": "Mi camino en la medicina oriental",
      Fitness: "Entrenamiento",
      Principles: "Principios",
      "Book Summaries": "Resúmenes de libros",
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
