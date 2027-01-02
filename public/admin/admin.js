/*
 * Trang quản trị blog luuvantuan.com (học theo WordPress)
 * --------------------------------------------------------------
 * Đăng nhập: email + mật khẩu, rồi mã 6 số từ Google Authenticator (bảo mật 2 lớp).
 *   Tài khoản và mã 2 lớp do Supabase quản lý (cùng hệ thống tài khoản với truongxua.luuvantuan.com).
 *   Mọi lệnh đọc / ghi GitHub đi qua hàm Supabase "blog-admin" (supabase/functions/blog-admin),
 *   hàm chỉ cho qua khi tài khoản là admin VÀ đã nhập đúng mã 2 lớp. GitHub token nằm trên Supabase.
 * Bài viết: src/content/blog/*.md · Bản dịch: src/content/dich/<ngôn ngữ>/*.md
 * Mỗi lần lưu = 1 commit lên nhánh main, GitHub Actions tự dựng lại web.
 */
(() => {
  "use strict";

  // ===== Cấu hình =====
  const OWNER = "luuvantuan";
  const REPO = "luuvantuan.github.io";
  const BRANCH = "main";
  const POSTS_DIR = "src/content/blog";
  const DICH_DIR = "src/content/dich";
  const IMAGES_DIR = "public/images";
  const VIDEOS_DIR = "public/videos";
  const MUSIC_DIR = "public/music";
  const TAPE_FILE = "src/data/cat-xet.json"; // bài của băng cát-xét ở trang chủ
  const TOPICS_FILE = "src/data/topics.json";
  const SITE_URL = "https://luuvantuan.com";
  const SITE_NAME = "Lưu Văn Tuấn";
  const SB_URL = "https://gncrtwkdjihtwyfnudxw.supabase.co";
  const PROXY = SB_URL + "/functions/v1/blog-admin";
  const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImduY3J0d2tkamlodHd5Zm51ZHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDc1MjcsImV4cCI6MjExMTY4MzUyN30.db7Cbd3BjPvZ2wIsCGtsZ8mW-HIe3nKZZbI1KD1nWcw";
  const SECRETS_URL = "https://supabase.com/dashboard/project/gncrtwkdjihtwyfnudxw/functions/secrets";
  const FORGOT_URL = "https://truongxua.luuvantuan.com/forgot-password";
  const MAX_UPLOAD_MB = 3; // giữ nhỏ cho nhanh (file đi qua hàm Supabase dưới dạng base64)
  const MAX_MUSIC_MB = 6; // một bài nhạc 128 kbps dài khoảng 6 phút
  const MAX_IMAGE_SIDE = 2000; // ảnh lớn hơn sẽ được thu nhỏ trước khi tải lên
  const OLD_TOKEN_KEY = "lvt-admin-token"; // cách đăng nhập cũ (token trên trình duyệt) — tự chuyển lên máy chủ rồi xoá
  const LANGS = [
    { code: "en", label: "English", short: "EN" },
    { code: "zh-hans", label: "简体中文", short: "简" },
    { code: "zh-hant", label: "繁體中文", short: "繁" },
    { code: "es", label: "Español", short: "ES" },
  ];
  const langLabel = (code) => (code === "vi" ? "Tiếng Việt" : LANGS.find((l) => l.code === code)?.label || code);

  const sb = supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "lvt-admin-auth" },
  });

  // ===== Trạng thái =====
  const state = {
    ready: false,
    email: "",
    posts: null, // [{ slug, path, sha, data, body, extra }]
    trans: {}, // slug -> { lang: { path, sha } }
    media: [], // [{ path, public, sha, size, kind }]
    topics: [], // khoá chủ đề (giá trị ghi trong bài)
    topicData: [], // [{ key, description, names: { vi, en, ... } }]
    topicsSha: null,
    filter: "all",
    topic: "",
    search: "",
    mediaFilter: "all",
    selected: new Set(), // bài đang được tick để làm hàng loạt
    deploy: null,
  };
  const localMedia = new Map(); // "/images/x.jpg" -> blob URL (xem trước ảnh vừa tải lên)
  let editor = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const app = $("#app");

  // ===== Tiện ích =====
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const slugify = (s) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "");

  const pad = (n) => String(n).padStart(2, "0");
  // Ngày hôm nay theo giờ Việt Nam (khớp với cách web quyết định bài hẹn giờ)
  const today = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const fmtDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  };
  const fmtTime = (iso) => {
    const d = new Date(iso);
    return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  };
  const ago = (iso) => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "vừa xong";
    if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
    if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
    if (s < 30 * 86400) return `${Math.floor(s / 86400)} ngày trước`;
    return fmtTime(iso).slice(6);
  };
  const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

  const textToB64 = (text) => bytesToB64(new TextEncoder().encode(text));
  const bytesToB64 = (bytes) => {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const b64ToText = (b64) =>
    new TextDecoder().decode(Uint8Array.from(atob(String(b64).replace(/\s/g, "")), (c) => c.charCodeAt(0)));

  const postStatus = (d) => (d.draft ? "draft" : d.date > today() ? "scheduled" : "published");
  const STATUS = {
    draft: ['<span class="pill draft">Nháp</span>', "Nháp"],
    scheduled: ['<span class="pill scheduled">Hẹn giờ</span>', "Hẹn giờ"],
    published: ['<span class="pill published">Đã đăng</span>', "Đã đăng"],
  };
  const postUrl = (slug, lang = "vi") => `${SITE_URL}${lang === "vi" ? "" : "/" + lang}/${encodeURIComponent(slug)}/`;

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $("#toast");
    el.textContent = msg;
    el.className = "show" + (isError ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.className = ""), isError ? 6000 : 3000);
  }

  const svg = (d) =>
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    dash: svg('<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>'),
    posts: svg('<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    media: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'),
    tag: svg('<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    web: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>'),
    out: svg('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
    book: svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h7M8 11h5"/>'),
    zap: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  };

  // ===== Máy chủ trung gian (GitHub API) =====
  class ApiError extends Error {
    constructor(status, message, code) { super(message); this.status = status; this.code = code; }
  }

  async function accessToken() {
    const { data } = await sb.auth.getSession();
    return data.session?.access_token || "";
  }

  async function api(path, { method = "GET", body } = {}) {
    let res;
    try {
      res = await fetch(PROXY + path, {
        method,
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${await accessToken()}`,
          apikey: SB_KEY,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, "Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.");
    }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 413) throw new ApiError(413, `File quá lớn. Tối đa khoảng ${MAX_UPLOAD_MB}MB mỗi lần tải lên.`);
      if (res.status === 401 && state.ready) {
        state.ready = false;
        renderLogin(data?.message || "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      }
      throw new ApiError(res.status, data?.message || `Lỗi (${res.status})`, data?.code);
    }
    return data;
  }
  const gh = api;

  const repoPath = (p) => `/repos/${OWNER}/${REPO}/contents/${p.split("/").map(encodeURIComponent).join("/")}`;
  const getFile = (p, ref = BRANCH) => gh(`${repoPath(p)}?ref=${encodeURIComponent(ref)}`);
  const putFile = (p, contentB64, message, sha) =>
    gh(repoPath(p), { method: "PUT", body: { message, content: contentB64, branch: BRANCH, ...(sha ? { sha } : {}) } });

  // Lưu nhiều thay đổi trong 1 commit (web chỉ dựng lại 1 lần).
  // changes: [{ path, content }] để ghi, [{ path, sha }] để đặt lại một file đã có (chuyển chỗ), [{ path, delete: true }] để xoá.
  async function commitChanges(changes, message) {
    const R = `/repos/${OWNER}/${REPO}`;
    const ref = await gh(`${R}/git/ref/heads/${BRANCH}`);
    const head = await gh(`${R}/git/commits/${ref.object.sha}`);
    const tree = await gh(`${R}/git/trees`, {
      method: "POST",
      body: {
        base_tree: head.tree.sha,
        tree: changes.map((c) =>
          c.delete
            ? { path: c.path, mode: "100644", type: "blob", sha: null }
            : { path: c.path, mode: "100644", type: "blob", ...(c.sha ? { sha: c.sha } : { content: c.content }) },
        ),
      },
    });
    const commit = await gh(`${R}/git/commits`, { method: "POST", body: { message, tree: tree.sha, parents: [ref.object.sha] } });
    await gh(`${R}/git/refs/heads/${BRANCH}`, { method: "PATCH", body: { sha: commit.sha } });
    return commit.sha;
  }

  // ===== Thùng rác: xoá là chuyển file sang thung-rac/<lúc xoá>/<đường dẫn cũ> (không lên web), khôi phục là chuyển về =====
  const RAC_DIR = "thung-rac";
  const treeNow = async () => Object.fromEntries((await gh(`/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`)).tree.filter((f) => f.type === "blob").map((f) => [f.path, f.sha]));
  // paths: đường dẫn cần bỏ vào thùng rác; them: thay đổi khác cùng commit, nhận thư mục rác của đợt này
  async function moveToTrash(paths, message, them = () => []) {
    const now = await treeNow(), dir = `${RAC_DIR}/${Date.now()}`;
    const co = paths.filter((p) => now[p]);
    return commitChanges([...co.flatMap((p) => [{ path: `${dir}/${p}`, sha: now[p] }, { path: p, delete: true }]), ...them(dir)], message);
  }

  async function fileExists(p) {
    try { await getFile(p); return true; } catch (e) { if (e.status === 404) return false; throw e; }
  }

  // ===== Đọc / ghi bài =====
  const FIELDS = ["title", "description", "date", "tags", "draft", "image", "imageAlt", "seoTitle", "keyword"];

  function parsePost(text) {
    const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    let fm = {};
    let body = text;
    if (m) {
      try { fm = jsyaml.load(m[1]) || {}; } catch { fm = {}; }
      body = m[2].replace(/^\r?\n/, "");
    }
    const extra = Object.fromEntries(Object.entries(fm).filter(([k]) => !FIELDS.includes(k)));
    const date = fm.date instanceof Date ? fm.date.toISOString().slice(0, 10) : String(fm.date || "").slice(0, 10);
    const str = (v) => String(v ?? "");
    return {
      data: {
        title: str(fm.title),
        description: str(fm.description),
        date,
        tags: Array.isArray(fm.tags) ? fm.tags.map(String) : [],
        draft: fm.draft === true,
        image: str(fm.image),
        imageAlt: str(fm.imageAlt),
        seoTitle: str(fm.seoTitle),
        keyword: str(fm.keyword),
      },
      body,
      extra,
    };
  }

  // isTr: bản dịch (chỉ có tiêu đề, mô tả, tiêu đề SEO, từ khoá)
  function serializePost({ data, body, extra }, isTr = false) {
    const q = (s) => JSON.stringify(String(s)); // chuỗi JSON cũng là chuỗi YAML hợp lệ
    const lines = ["---", `title: ${q(data.title)}`];
    if (data.description.trim()) lines.push(`description: ${q(data.description.trim())}`);
    if (!isTr) {
      lines.push(`date: ${data.date}`);
      lines.push(`tags: [${data.tags.map(q).join(", ")}]`);
      lines.push(`draft: ${data.draft ? "true" : "false"}`);
      if (data.image.trim()) lines.push(`image: ${q(data.image.trim())}`);
      if (data.image.trim() && data.imageAlt.trim()) lines.push(`imageAlt: ${q(data.imageAlt.trim())}`);
    }
    if (data.seoTitle.trim()) lines.push(`seoTitle: ${q(data.seoTitle.trim())}`);
    if (data.keyword.trim()) lines.push(`keyword: ${q(data.keyword.trim())}`);
    if (extra && Object.keys(extra).length) lines.push(jsyaml.dump(extra, { lineWidth: -1 }).trimEnd());
    lines.push("---", "", body.replace(/\s+$/, "") + "\n");
    return lines.join("\n");
  }

  // Đọc cả repo một lần (cây thư mục): bài, bản dịch, ảnh, video.
  async function loadAll() {
    const tree = await gh(`/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`);
    const files = tree.tree.filter((f) => f.type === "blob");
    const postFiles = files.filter((f) => new RegExp(`^${POSTS_DIR}/[^/]+\\.mdx?$`).test(f.path));
    state.trans = {};
    for (const f of files) {
      const m = f.path.match(new RegExp(`^${DICH_DIR}/([a-z-]+)/([^/]+)\\.mdx?$`));
      if (m) (state.trans[m[2]] ||= {})[m[1]] = { path: f.path, sha: f.sha };
    }
    state.media = files
      .filter((f) => f.path.startsWith(IMAGES_DIR + "/") || f.path.startsWith(VIDEOS_DIR + "/") || f.path.startsWith(MUSIC_DIR + "/"))
      .filter((f) => !f.path.startsWith(IMAGES_DIR + "/que/")) // 64 hình quẻ do máy vẽ, không để lẫn vào thư viện
      .filter((f) => !/\/\.gitkeep$/.test(f.path))
      .map((f) => ({
        path: f.path,
        public: f.path.replace(/^public/, ""),
        sha: f.sha,
        size: f.size,
        kind: f.path.startsWith(VIDEOS_DIR) ? "video" : f.path.startsWith(MUSIC_DIR) ? "audio" : "image",
      }));
    state.rac = files.map((f) => ({ ...f, m: f.path.match(/^thung-rac\/(\d+)\/(.+)$/) })).filter((f) => f.m).map((f) => ({ path: f.path, sha: f.sha, size: f.size, luc: Number(f.m[1]), cu: f.m[2] })).sort((a, b) => b.luc - a.luc);
    const posts = await Promise.all(
      postFiles.map(async (f) => {
        const file = await getFile(f.path);
        const parsed = parsePost(b64ToText(file.content));
        return { slug: f.path.split("/").pop().replace(/\.mdx?$/, ""), path: f.path, sha: file.sha, ...parsed };
      }),
    );
    state.posts = sortPosts(posts);
  }
  const sortPosts = (list) =>
    list.sort((a, b) => (b.data.date || "").localeCompare(a.data.date || "") || a.data.title.localeCompare(b.data.title));

  async function loadTopics() {
    try {
      const file = await getFile(TOPICS_FILE);
      state.topicData = JSON.parse(b64ToText(file.content));
      state.topicsSha = file.sha;
    } catch {
      state.topicData = [];
      state.topicsSha = null;
    }
    state.topics = state.topicData.map((t) => t.key);
  }
  // Tên tiếng Việt của chủ đề
  const topicName = (key) => state.topicData.find((t) => t.key === key)?.names?.vi || key;

  async function saveTopics(message) {
    const text = JSON.stringify(state.topicData, null, 2) + "\n";
    const res = await putFile(TOPICS_FILE, textToB64(text), message, state.topicsSha);
    state.topicsSha = res.content.sha;
    state.topics = state.topicData.map((t) => t.key);
    return res;
  }

  // ===== Theo dõi cập nhật web (GitHub Actions) =====
  let deployTimer;
  function watchDeploy(commitSha) {
    state.deploy = { sha: commitSha, status: "running" };
    renderDeploy();
    clearTimeout(deployTimer);
    const started = Date.now();
    const tick = async () => {
      try {
        const data = await gh(`/repos/${OWNER}/${REPO}/actions/runs?branch=${BRANCH}&per_page=5`);
        const run = data.workflow_runs.find((r) => r.head_sha === commitSha);
        if (run && run.status === "completed") {
          state.deploy.status = run.conclusion === "success" ? "ok" : "fail";
          state.deploy.url = run.html_url;
          renderDeploy();
          return;
        }
      } catch (e) {
        if (e.status === 403 || e.status === 404) {
          state.deploy.status = "unknown";
          renderDeploy();
          return;
        }
      }
      if (Date.now() - started > 8 * 60 * 1000) {
        state.deploy.status = "unknown";
        renderDeploy();
        return;
      }
      deployTimer = setTimeout(tick, 8000);
    };
    deployTimer = setTimeout(tick, 6000);
  }

  function deployHtml() {
    const d = state.deploy;
    if (!d) return "";
    const map = {
      running: ["running", "Đang cập nhật web… (thường mất 1–2 phút)"],
      ok: ["ok", "Web đã cập nhật xong. Mở web và nhấn Ctrl+F5 nếu chưa thấy thay đổi."],
      fail: ["fail", `Cập nhật web bị lỗi. <a href="${esc(d.url)}" target="_blank" rel="noopener">Xem chi tiết</a>`],
      unknown: ["", "Đã lưu. Web sẽ tự cập nhật sau khoảng 1–2 phút."],
    };
    const [cls, msg] = map[d.status];
    return `<div class="deploy ${cls}"><span class="dot"></span><span>${msg}</span></div>`;
  }
  function renderDeploy() {
    const slot = $("#deploy-slot");
    if (slot) slot.innerHTML = deployHtml();
  }

  // ===== Đăng nhập: mật khẩu → Google Authenticator → kết nối GitHub =====
  function authCard(inner) {
    editor = null;
    app.innerHTML = `<div class="login"><div class="login-card">${inner}</div></div>`;
  }

  function renderLogin(error = "") {
    state.ready = false;
    authCard(`
      <form id="login-form">
        <img class="logo" src="/favicon.svg" alt="" />
        <h1>Quản trị blog</h1>
        <p>Đăng nhập bằng email và mật khẩu, sau đó nhập mã từ Google Authenticator.</p>
        <div class="field">
          <label class="label" for="email">Email</label>
          <input class="input" id="email" type="email" autocomplete="username" required value="${esc(state.email)}" />
        </div>
        <div class="field">
          <label class="label" for="password">Mật khẩu</label>
          <input class="input" id="password" type="password" autocomplete="current-password" required />
        </div>
        ${error ? `<div class="error-text">${esc(error)}</div>` : ""}
        <div class="field"><button class="btn primary" style="width:100%" type="submit">Đăng nhập</button></div>
        <details>
          <summary>Chưa có mật khẩu hoặc quên mật khẩu?</summary>
          <ol>
            <li>Mở <a href="${FORGOT_URL}" target="_blank" rel="noopener">trang tạo / đặt lại mật khẩu</a>, nhập email tài khoản admin.</li>
            <li>Mở thư vừa nhận, bấm link và đặt mật khẩu mới (ít nhất 8 ký tự, nên dài và khó đoán).</li>
            <li>Quay lại đây đăng nhập. Lần đầu sẽ được hướng dẫn cài Google Authenticator.</li>
          </ol>
        </details>
      </form>`);
    $("#login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#login-form button[type=submit]");
      btn.disabled = true;
      btn.textContent = "Đang kiểm tra…";
      state.email = $("#email").value.trim();
      const { error } = await sb.auth.signInWithPassword({ email: state.email, password: $("#password").value });
      if (error) {
        const msg = /invalid login/i.test(error.message)
          ? "Email hoặc mật khẩu không đúng."
          : /email not confirmed/i.test(error.message)
            ? "Email chưa được xác nhận. Mở thư xác nhận trước."
            : error.message;
        return renderLogin(msg);
      }
      afterPassword();
    });
    $(state.email ? "#password" : "#email").focus();
  }

  async function afterPassword() {
    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel === "aal2") return finishLogin();
    const { data: f, error } = await sb.auth.mfa.listFactors();
    if (error) return renderLogin(error.message);
    const totp = (f.totp || []).find((x) => x.status === "verified");
    if (totp) renderMfaChallenge(totp.id);
    else renderMfaEnroll();
  }

  function codeField(id = "code") {
    return `<div class="field">
        <label class="label" for="${id}">Mã 6 số trong Google Authenticator</label>
        <input class="input code-input" id="${id}" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="123456" />
      </div>`;
  }
  const cleanCode = (v) => v.replace(/\D/g, "").slice(0, 6);

  function renderMfaChallenge(factorId, error = "") {
    authCard(`
      <form id="mfa-form">
        <div class="logo">2</div>
        <h1>Bảo mật 2 lớp</h1>
        <p>Mở ứng dụng <b>Google Authenticator</b> trên điện thoại, nhập mã 6 số của mục <i>luuvantuan.com</i>.</p>
        ${codeField()}
        ${error ? `<div class="error-text">${esc(error)}</div>` : ""}
        <div class="field"><button class="btn primary" style="width:100%" type="submit">Xác nhận</button></div>
        <div class="field"><button class="link-btn" type="button" id="mfa-cancel">← Đăng nhập tài khoản khác</button></div>
        <details>
          <summary>Mất điện thoại hoặc xoá nhầm ứng dụng?</summary>
          <p style="margin-top:8px">Vào trang quản trị tài khoản Supabase của truongxua.luuvantuan.com (Authentication → Users → chọn tài khoản → xoá yếu tố MFA), rồi đăng nhập lại để cài mã mới.</p>
        </details>
      </form>`);
    const input = $("#code");
    input.addEventListener("input", () => {
      input.value = cleanCode(input.value);
      if (input.value.length === 6) $("#mfa-form").requestSubmit();
    });
    $("#mfa-cancel").addEventListener("click", async () => { await sb.auth.signOut(); renderLogin(); });
    $("#mfa-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#mfa-form button[type=submit]");
      btn.disabled = true;
      btn.textContent = "Đang kiểm tra…";
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: cleanCode(input.value) });
      if (error) return renderMfaChallenge(factorId, "Mã không đúng hoặc đã hết hạn. Thử mã mới.");
      finishLogin();
    });
    input.focus();
  }

  // Cài Google Authenticator. replaceId: mã cũ sẽ bị xoá sau khi cài mã mới thành công (đổi điện thoại).
  async function renderMfaEnroll(replaceId = null) {
    authCard('<p class="boot">Đang tạo mã QR…</p>');
    const { data: list } = await sb.auth.mfa.listFactors();
    for (const f of list?.all || []) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `luuvantuan.com ${today()} ${Date.now() % 10000}`, issuer: "luuvantuan.com" });
    if (error) {
      return authCard(`<h1>Chưa bật được bảo mật 2 lớp</h1><p class="error-text">${esc(error.message)}</p>
        <p class="hint">Nếu lỗi nói MFA chưa bật: vào Supabase → Authentication → Multi-Factor → bật TOTP.</p>
        <button class="btn" id="back" type="button">← Quay lại</button>`), $("#back").addEventListener("click", () => (replaceId ? route() : renderLogin()));
    }
    const enrollId = data.id;
    const draw = (err = "") => {
      authCard(`
        <form id="enroll-form" class="enroll">
          <h1>${replaceId ? "Cài Google Authenticator trên điện thoại mới" : "Bật bảo mật 2 lớp"}</h1>
          <ol class="steps">
            <li>Cài ứng dụng <b>Google Authenticator</b> trên điện thoại (App Store / CH Play).</li>
            <li>Mở ứng dụng, bấm <b>+</b> → <b>Quét mã QR</b> và quét mã dưới đây.</li>
            <li>Nhập mã 6 số ứng dụng hiện ra.</li>
          </ol>
          <div class="qr"><img id="qr-img" alt="Mã QR cho Google Authenticator" /></div>
          <details><summary>Không quét được? Nhập mã thủ công</summary>
            <p style="margin-top:8px">Chọn <i>Nhập khoá thiết lập</i>, tên: <b>luuvantuan.com</b>, khoá:</p>
            <code class="secret">${esc(data.totp.secret.replace(/(.{4})/g, "$1 ").trim())}</code>
          </details>
          ${codeField()}
          ${err ? `<div class="error-text">${esc(err)}</div>` : ""}
          <div class="field"><button class="btn primary" style="width:100%" type="submit">Bật bảo mật 2 lớp</button></div>
          ${replaceId ? '<div class="field"><button class="link-btn" type="button" id="enroll-cancel">Huỷ</button></div>' : ""}
        </form>`);
      // Mã QR của Supabase là SVG dạng chữ (có dấu ngoặc kép) — gán qua thuộc tính, không ghép vào HTML.
      const qr = String(data.totp.qr_code || "");
      const svgText = qr.startsWith("data:") ? (/;base64,/.test(qr.slice(0, 40)) ? null : qr.slice(qr.indexOf(",") + 1)) : qr;
      $("#qr-img").src = svgText === null ? qr : "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText.startsWith("%3C") ? decodeURIComponent(svgText) : svgText);
      const input = $("#code");
      input.addEventListener("input", () => (input.value = cleanCode(input.value)));
      $("#enroll-cancel")?.addEventListener("click", async () => { await sb.auth.mfa.unenroll({ factorId: enrollId }); route(); });
      $("#enroll-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const { error: vErr } = await sb.auth.mfa.challengeAndVerify({ factorId: enrollId, code: cleanCode(input.value) });
        if (vErr) return draw("Mã không đúng. Kiểm tra giờ trên điện thoại đã đúng chưa rồi thử mã mới.");
        if (replaceId) {
          await sb.auth.mfa.unenroll({ factorId: replaceId });
          await sb.auth.refreshSession();
          toast("Đã chuyển Google Authenticator sang điện thoại mới.");
          return route();
        }
        toast("Đã bật bảo mật 2 lớp.");
        finishLogin();
      });
      input.focus();
    };
    draw();
  }

  async function finishLogin() {
    authCard('<p class="boot">Đang tải bài viết…</p>');
    try {
      const st = await api("/_status");
      if (!st.hasToken) return renderConnectGithub();
      try { localStorage.removeItem(OLD_TOKEN_KEY); sessionStorage.removeItem(OLD_TOKEN_KEY); } catch {}
      const { data } = await sb.auth.getUser();
      state.email = data.user?.email || state.email;
      await Promise.all([loadAll(), loadTopics()]);
      state.ready = true;
      route();
    } catch (e) {
      if (e.status === 401) {
        await sb.auth.signOut();
        return renderLogin(e.message);
      }
      authCard(`<h1>Không tải được dữ liệu</h1><p class="error-text">${esc(e.message)}</p><button class="btn" id="retry" type="button">Thử lại</button>`);
      $("#retry").addEventListener("click", finishLogin);
    }
  }

  function githubTokenSteps() {
    const tokenUrl =
      "https://github.com/settings/personal-access-tokens/new?" +
      new URLSearchParams({
        name: "Quan tri blog luuvantuan.com (may chu)",
        description: "Trang luuvantuan.com/admin dang bai qua Supabase",
        target_name: OWNER,
        expires_in: "366",
        contents: "write",
        actions: "read",
      });
    return `<ol>
        <li>Mở <a href="${esc(tokenUrl)}" target="_blank" rel="noopener">trang tạo token của GitHub</a>.</li>
        <li><b>Repository access</b>: <i>Only select repositories</i> → <b>${esc(REPO)}</b>.</li>
        <li><b>Permissions</b>: <i>Contents</i> = <b>Read and write</b>, <i>Actions</i> = <b>Read-only</b>.</li>
        <li>Bấm <b>Generate token</b>, copy mã <code>github_pat_…</code>.</li>
        <li>Mở <a href="${esc(SECRETS_URL)}" target="_blank" rel="noopener">Supabase → Edge Functions → Secrets</a>, thêm tên <code>BLOG_GITHUB_TOKEN</code>, dán mã vào ô giá trị, bấm <b>Save</b>. Đã có tên này thì sửa giá trị.</li>
        <li>Quay lại đây bấm <b>Thử lại</b>. Token cũ trên GitHub thì xoá ở trang token của GitHub.</li>
      </ol>`;
  }

  function renderConnectGithub(error = "") {
    authCard(`
      <div>
        <h1>Kết nối GitHub (làm 1 lần)</h1>
        <p>Máy chủ cần một GitHub token để lưu bài. Token cất trong Secrets của Supabase, không nằm trên trình duyệt.</p>
        ${githubTokenSteps()}
        ${error ? `<div class="error-text">${esc(error)}</div>` : ""}
        <div class="field"><button class="btn primary" style="width:100%" type="button" id="gh-retry">Thử lại</button></div>
      </div>`);
    $("#gh-retry").addEventListener("click", () => finishLogin());
  }

  // ===== Khung chính =====
  function shell(active, content) {
    const nav = (key, href, icon, label) => `<a class="nav ${active === key ? "active" : ""}" href="${href}">${icon}${label}</a>`;
    return `
      <div class="shell">
        <aside class="sidebar" id="sidebar">
          <a class="brand" href="#/"><img class="logo" src="/favicon.svg" alt="" /><span>Quản trị blog</span></a>
          <div class="nav-list" id="nav-list">
          ${nav("dash", "#/", ICONS.dash, "Bảng tin")}
          ${nav("trangchu", "#/trang-chu", ICONS.web, "Trang chủ")}
          ${nav("suachu", "#/sua-chu", ICONS.posts, "Sửa chữ")}
          ${nav("posts", "#/posts", ICONS.posts, "Bài viết")}
          ${nav("topics", "#/topics", ICONS.tag, "Chủ đề")}
          <a class="nav ${active === "luubut" ? "active" : ""}" href="#/luu-but">${ICONS.book}Lưu bút<span class="nav-badge" id="lb-count" ${state.lbPending ? "" : "hidden"}>${state.lbPending || ""}</span></a>
          ${nav("hocvien", "#/hoc-vien", ICONS.book, "Học viên")}
          <a class="nav" href="/admin/tu-dong/">${ICONS.zap}Tự động hoá</a>
          ${nav("media", "#/media", ICONS.media, "Thư viện Media")}
          ${nav("rac", "#/thung-rac", ICONS.media, "Thùng rác")}
          ${nav("huongdan", "#/huong-dan", ICONS.book, "Hướng dẫn")}
          ${nav("security", "#/security", ICONS.lock, "Bảo mật")}
          <a class="nav" href="${SITE_URL}" target="_self">${ICONS.web}Xem web</a>
          <div class="spacer"></div>
          <button class="nav" id="logout" type="button">${ICONS.out}Đăng xuất</button>
          ${state.email ? `<div class="who">🔒 ${esc(state.email)}</div>` : ""}
          </div>
        </aside>
        <a class="nav-mini" id="nav-mini" href="#" hidden aria-label="Mở menu"></a>
        <main class="main">${content}</main>
      </div>`;
  }
  // Điện thoại: kéo xuống quá menu 3 cột thì chỉ còn một ô (mục đang mở) dính trên cùng; bấm ô đó để lên lại menu.
  let navObserver = null;
  function bindMiniNav() {
    navObserver?.disconnect();
    const list = $("#nav-list"), mini = $("#nav-mini");
    if (!list || !mini || !("IntersectionObserver" in window)) return;
    const active = list.querySelector("a.nav.active");
    mini.innerHTML = active ? active.innerHTML : `${ICONS.dash}Menu`;
    mini.querySelector(".nav-badge")?.removeAttribute("id");
    mini.onclick = (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); };
    navObserver = new IntersectionObserver(([en]) => {
      const show = !en.isIntersecting && matchMedia("(max-width: 800px)").matches;
      mini.hidden = !show;
      document.body.classList.toggle("mini-nav-on", show);
    });
    navObserver.observe(list);
  }
  function bindShell() {
    refreshLbCount();
    bindMiniNav();
    $("#logout")?.addEventListener("click", async () => {
      if (!confirmLeave()) return;
      await sb.auth.signOut();
      Object.assign(state, { ready: false, posts: null });
      editor = null;
      location.hash = "#/";
      renderLogin();
    });
  }

  // Thư gửi chính mình bị hộp thư của khách trả về: ngày, lý do, nút Gửi lại. Không có email hay lời thư của khách.
  const TRA = {
    hong: "Hộp thư này không còn hoặc từ chối nhận. Amazon cũng chặn địa chỉ này, nên gửi lại thường vẫn bị trả về.",
    day: "Hộp thư của khách đang đầy. Chờ vài ngày rồi gửi lại.",
    chan: "Amazon đang chặn địa chỉ này vì từng trả thư về, nên gửi lại chưa tới được. Muốn gửi thì gỡ địa chỉ khỏi Suppression list trong Amazon SES trước.",
    tam: "Hộp thư báo lại một lỗi tạm thời, có khi chỉ là thư trả lời tự động và lá thư đã tới. Gửi lại thì khách có thể nhận hai lá.",
  };
  async function thuTraVe() {
    const { data, error } = await sb.rpc("thu_minh_tra_ve"), o = $("#tm-tra"); if (!o) return;
    if (error || !data?.length) { o.style.display = "none"; return; }
    o.style.display = "";
    o.innerHTML = `<h3>Thư gửi chính mình bị trả về (${data.length})</h3><ul class="mini-list">${data.map((r) => `<li style="align-items:center;gap:12px"><div>Thư hẹn ngày ${fmtDate(r.ngay)}, trả về lúc ${fmtTime(r.tra_at)}${r.so > 1 ? `, lần thứ ${Number(r.so)}` : ""}<br><small class="hint">${TRA[r.loai] || TRA.tam}</small></div><button class="btn" type="button" data-gui-lai="${esc(r.id)}">Gửi lại</button></li>`).join("")}</ul><p class="hint">Lời thư và email của khách đã mã hoá nên không hiện ở đây. Để yên thì bản lưu tự xoá sau 30 ngày kể từ lúc bị trả về.</p>`;
    o.querySelectorAll("[data-gui-lai]").forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true;
      const r = await sb.rpc("thu_minh_gui_lai", { p_id: b.dataset.guiLai });
      if (r.error) { b.disabled = false; return toast("Chưa gửi lại được, anh thử lại sau.", true); }
      toast(r.data ? "Đang gửi lại. Nếu lại bị trả về, lá thư sẽ hiện lại ở đây." : "Lá thư này không còn gửi lại được, khách đã xoá hoặc đã hết hạn giữ.", !r.data); thuTraVe();
    }));
  }

  // ===== Bảng tin (Dashboard) =====
  function renderDashboard() {
    editor = null;
    const posts = state.posts || [];
    const by = (s) => posts.filter((p) => postStatus(p.data) === s);
    const nTrans = Object.values(state.trans).reduce((n, o) => n + Object.keys(o).length, 0);
    const scheduled = by("scheduled").sort((a, b) => a.data.date.localeCompare(b.data.date));
    const weak = posts.filter((p) => analyze(p, "vi").score === "bad");
    app.innerHTML = shell(
      "dash",
      `
      <div id="deploy-slot">${deployHtml()}</div>
      <div class="page-head"><h1>Bảng tin</h1><a class="btn primary" href="#/new">${ICONS.plus}Viết bài mới</a></div>
      ${window.HUONG_DAN_ADMIN.hopTim}
      <div class="card side-card" id="tm-tra" style="display:none;margin-bottom:16px"></div>
      <div class="dash-grid">
        <div class="card side-card">
          <h3>Tổng quan</h3>
          <div class="glance">
            <a href="#/posts?published"><b>${by("published").length}</b>bài đã đăng</a>
            <a href="#/posts?draft"><b>${by("draft").length}</b>bản nháp</a>
            <a href="#/posts?scheduled"><b>${scheduled.length}</b>bài hẹn giờ</a>
            <a href="#/media"><b>${state.media.length}</b>ảnh, video, nhạc</a>
            <a href="#/luu-but" id="lb-dash"><b>${state.lbPending ?? "…"}</b>lưu bút chờ duyệt</a>
            <a href="#/trang-chu" id="tm-dash" style="display:none"></a>
            <a href="#/posts"><b>${nTrans}</b>bản dịch</a>
          </div>
        </div>
        <div class="card side-card">
          <h3>Bản nháp nhanh</h3>
          <form id="quick">
            <input class="input" id="q-title" placeholder="Tiêu đề" required />
            <textarea class="textarea" id="q-body" rows="4" placeholder="Ý tưởng của bạn…" style="margin-top:8px"></textarea>
            <button class="btn primary" type="submit" style="margin-top:8px">Lưu nháp</button>
          </form>
        </div>
        <div class="card side-card">
          <h3>Sắp đăng</h3>
          ${
            scheduled.length
              ? `<ul class="mini-list">${scheduled.map((p) => `<li><a href="#/edit/${encodeURIComponent(p.slug)}">${esc(p.data.title)}</a><span>${fmtDate(p.data.date)}</span></li>`).join("")}</ul>`
              : '<p class="hint">Chưa có bài hẹn giờ. Chọn ngày đăng trong tương lai rồi bấm <b>Lên lịch</b>.</p>'
          }
          <h3 style="margin-top:18px">Cần cải thiện SEO</h3>
          ${
            weak.length
              ? `<ul class="mini-list">${weak.slice(0, 6).map((p) => `<li><a href="#/edit/${encodeURIComponent(p.slug)}">${esc(p.data.title || "(Chưa có tiêu đề)")}</a>${seoDot("bad")}</li>`).join("")}</ul>`
              : '<p class="hint">Không có bài nào bị chấm đỏ. 👍</p>'
          }
        </div>
        <div class="card side-card">
          <h3>Hoạt động gần đây</h3>
          <ul class="mini-list" id="activity"><li class="hint">Đang tải…</li></ul>
        </div>
      </div>`,
    );
    bindShell(); window.HUONG_DAN_ADMIN.gan(app);
    // Thư gửi chính mình: chỉ có con số, không có chữ nào của khách (supabase/2027-01-01-thu-minh.sql)
    sb.rpc("thu_minh_dem").then(({ data: t }) => {
      const o = $("#tm-dash"); if (!o || !t) return;
      o.style.display = ""; o.innerHTML = `<b>${Number(t.cho)}</b>thư gửi chính mình đang chờ`;
      o.title = `${t.chua_xac_nhan ? `Chưa xác nhận ${t.chua_xac_nhan}, ` : ""}Đã gửi ${t.da_gui}${t.gan_nhat ? `, thư gần nhất ngày ${fmtDate(t.gan_nhat)}` : ""}`;
      if (t.loi) o.insertAdjacentHTML("beforeend", `<br><small style="color:#b3261e">${Number(t.loi)} thư gửi chưa được, máy đang thử lại</small>`);
      if (t.tra) thuTraVe();
    }, () => {});
    $("#quick").addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = $("#q-title").value.trim();
      let slug = slugify(title) || "bai-moi";
      while (state.posts.some((p) => p.slug === slug)) slug += "-2";
      const post = { data: { title, description: "", date: today(), tags: [], draft: true, image: "", imageAlt: "", seoTitle: "", keyword: "" }, body: $("#q-body").value, extra: {} };
      try {
        const path = `${POSTS_DIR}/${slug}.md`;
        const res = await putFile(path, textToB64(serializePost(post)), `Bản nháp nhanh: ${title}`);
        state.posts = sortPosts([{ slug, path, sha: res.content.sha, ...post }, ...state.posts]);
        toast("Đã lưu nháp.");
        renderDashboard();
      } catch (err) {
        toast(err.message, true);
      }
    });
    gh(`/repos/${OWNER}/${REPO}/commits?sha=${BRANCH}&per_page=8`)
      .then((list) => {
        const box = $("#activity");
        if (box) box.innerHTML = list.map((c) => {
          const subject = c.commit.message.split("\n")[0];
          const labels = {
            "Fix admin topic deletion and activity layout": "Sửa giao diện hoạt động và thêm nút xóa chủ đề",
          };
          return `<li><span class="act-msg" title="${esc(labels[subject] || subject)}">${esc(labels[subject] || subject)}</span><span>${ago(c.commit.author.date)}</span></li>`;
        }).join("");
      })
      .catch(() => { const box = $("#activity"); if (box) box.innerHTML = '<li class="hint">Không tải được.</li>'; });
  }

  // ===== Danh sách bài =====
  function renderList() {
    editor = null;
    const posts = state.posts || [];
    const counts = { all: posts.length, published: 0, draft: 0, scheduled: 0 };
    posts.forEach((p) => counts[postStatus(p.data)]++);
    app.innerHTML = shell(
      "posts",
      `
      <div id="deploy-slot">${deployHtml()}</div>
      <div class="page-head">
        <h1>Bài viết</h1>
        <a class="btn primary" href="#/new">${ICONS.plus}Viết bài mới</a>
      </div>
      <div class="toolbar-row">
        <div class="tabs" role="tablist">
          ${[["all", "Tất cả"], ["published", "Đã đăng"], ["scheduled", "Hẹn giờ"], ["draft", "Bản nháp"]]
            .map(
              ([k, label]) =>
                `<button class="tab ${state.filter === k ? "active" : ""}" data-filter="${k}" type="button">${label}<span class="count">(${counts[k]})</span></button>`,
            )
            .join("")}
        </div>
        <div class="toolbar-right">
          <select class="input" id="topic-filter" aria-label="Lọc theo chủ đề">
            <option value="">Mọi chủ đề</option>
            ${state.topics.map((t) => `<option value="${esc(t)}" ${state.topic === t ? "selected" : ""}>${esc(topicName(t))}</option>`).join("")}
          </select>
          <input class="input search" id="search" type="search" placeholder="Tìm bài…" value="${esc(state.search)}" />
        </div>
      </div>
      <div class="bulk-bar" id="bulk-bar">
        <select class="input" id="bulk-action" aria-label="Hành động hàng loạt">
          <option value="">Hành động hàng loạt</option>
          <option value="publish">Đăng</option>
          <option value="draft">Chuyển về nháp</option>
          <option value="delete">Xóa</option>
        </select>
        <button class="btn" id="bulk-apply" type="button">Áp dụng</button>
        <span class="hint" id="bulk-count"></span>
      </div>
      <div class="card table-wrap" id="post-table"></div>`,
    );
    bindShell();
    $$(".tab").forEach((b) =>
      b.addEventListener("click", () => {
        state.filter = b.dataset.filter;
        state.selected.clear();
        renderList();
      }),
    );
    $("#bulk-apply").addEventListener("click", applyBulk);
    $("#topic-filter").addEventListener("change", (e) => { state.topic = e.target.value; renderTable(); });
    $("#search").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderTable();
    });
    renderTable();
  }

  function renderTable() {
    const q = slugify(state.search).replace(/-/g, " ");
    const rows = (state.posts || []).filter((p) => {
      if (state.filter !== "all" && postStatus(p.data) !== state.filter) return false;
      if (state.topic && !p.data.tags.includes(state.topic)) return false;
      if (q && !slugify(p.data.title + " " + p.data.description).replace(/-/g, " ").includes(q)) return false;
      return true;
    });
    const box = $("#post-table");
    if (!rows.length) {
      box.innerHTML = `<div class="empty">${
        state.posts?.length ? "Không có bài nào khớp." : 'Chưa có bài nào. <a href="#/new">Viết bài đầu tiên</a>.'
      }</div>`;
      return;
    }
    box.innerHTML = `
      <table class="post-table">
        <thead><tr><th class="col-check"><input type="checkbox" id="sel-all" aria-label="Chọn tất cả" /></th><th>Tiêu đề</th><th>Chủ đề</th><th>Bản dịch</th><th title="Điểm SEO">SEO</th><th>Ngày đăng</th><th>Trạng thái</th></tr></thead>
        <tbody>
          ${rows
            .map((p) => {
              const st = postStatus(p.data);
              const tr = state.trans[p.slug] || {};
              return `
            <tr class="${state.selected.has(p.slug) ? "selected" : ""}">
              <td class="col-check"><input type="checkbox" data-sel="${esc(p.slug)}" ${state.selected.has(p.slug) ? "checked" : ""} aria-label="Chọn bài ${esc(p.data.title)}" /></td>
              <td class="title-cell">
                ${p.data.image ? `<img class="list-thumb" src="${esc(mediaSrc(p.data.image))}" alt="" loading="lazy" />` : '<span class="list-thumb empty" title="Chưa có ảnh thu nhỏ"></span>'}
                <div class="title-main">
                <a class="post-title" href="#/edit/${encodeURIComponent(p.slug)}">${esc(p.data.title || "(Chưa có tiêu đề)")}</a>
                ${p.data.description ? `<div class="post-desc">${esc(p.data.description)}</div>` : ""}
                <div class="row-actions">
                  <a class="link-btn" href="#/edit/${encodeURIComponent(p.slug)}">Sửa</a>
                  ${st === "published" ? `<a class="link-btn" href="${postUrl(p.slug)}" target="_blank" rel="noopener">Xem trên web</a>` : ""}
                  <a class="link-btn" href="#/new/copy/${encodeURIComponent(p.slug)}">Nhân bản</a>
                  <button class="link-btn danger" type="button" data-delete="${esc(p.slug)}">Xóa</button>
                </div>
                </div>
              </td>
              <td><div class="chips">${p.data.tags.map((t) => `<span class="chip">${esc(topicName(t))}</span>`).join("")}</div></td>
              <td><div class="langs">${LANGS.map((l) =>
                `<a class="lang ${tr[l.code] ? "has" : ""}" href="#/dich/${l.code}/${encodeURIComponent(p.slug)}" title="${esc(l.label)}: ${tr[l.code] ? "đã có bản dịch — sửa" : "chưa dịch — thêm"}">${l.short}</a>`).join("")}</div></td>
              <td>${seoDot(analyze(p, "vi").score)}</td>
              <td class="col-date">${esc(fmtDate(p.data.date))}</td>
              <td>${STATUS[st][0]}</td>
            </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;
    $$("[data-delete]", box).forEach((b) => b.addEventListener("click", () => removePost(b.dataset.delete)));
    $$(".list-thumb", box).forEach((img) => img.tagName === "IMG" && img.addEventListener("error", mediaFallback, { once: true }));
    // Chọn nhiều bài
    const visible = rows.map((p) => p.slug);
    // Bỏ chọn các bài không còn hiện (đổi bộ lọc / tìm kiếm)
    for (const slug of [...state.selected]) if (!visible.includes(slug)) state.selected.delete(slug);
    const all = $("#sel-all");
    const syncSel = () => {
      const n = state.selected.size;
      all.checked = n > 0 && n === visible.length;
      all.indeterminate = n > 0 && n < visible.length;
      $("#bulk-count").textContent = n ? `Đã chọn ${n} bài` : "";
      $("#bulk-bar").classList.toggle("active", n > 0);
    };
    $$("[data-sel]", box).forEach((c) =>
      c.addEventListener("change", () => {
        c.checked ? state.selected.add(c.dataset.sel) : state.selected.delete(c.dataset.sel);
        c.closest("tr").classList.toggle("selected", c.checked);
        syncSel();
      }),
    );
    all.addEventListener("change", () => {
      $$("[data-sel]", box).forEach((c) => {
        c.checked = all.checked;
        all.checked ? state.selected.add(c.dataset.sel) : state.selected.delete(c.dataset.sel);
        c.closest("tr").classList.toggle("selected", all.checked);
      });
      syncSel();
    });
    syncSel();
  }

  async function applyBulk() {
    const action = $("#bulk-action").value;
    const posts = state.posts.filter((p) => state.selected.has(p.slug));
    if (!action) return toast("Chọn một hành động.", true);
    if (!posts.length) return toast("Chưa chọn bài nào.", true);
    const list = posts.map((p) => "• " + (p.data.title || p.slug)).join("\n");
    let changes, message, done;
    if (action === "delete") {
      const nTr = posts.reduce((n, p) => n + Object.keys(state.trans[p.slug] || {}).length, 0);
      if (!confirm(`Bỏ ${posts.length} bài vào thùng rác?${nTr ? ` (kèm ${nTr} bản dịch)` : ""}\n\n${list}\n\nLấy lại được ở mục Thùng rác.`)) return;
      message = `Xóa ${posts.length} bài`;
      done = `Đã bỏ ${posts.length} bài vào thùng rác.`;
    } else {
      const draft = action === "draft";
      const targets = posts.filter((p) => p.data.draft !== draft);
      if (!targets.length) return toast(draft ? "Các bài đã chọn đều đang là nháp." : "Các bài đã chọn đều đã đăng.", true);
      if (!draft) {
        const empty = targets.filter((p) => !p.body.trim() || !p.data.title.trim());
        if (empty.length) return toast(`Có ${empty.length} bài chưa có tiêu đề hoặc nội dung, chưa đăng được.`, true);
      }
      if (!confirm(`${draft ? "Chuyển về nháp" : "Đăng"} ${targets.length} bài?\n\n${targets.map((p) => "• " + p.data.title).join("\n")}`)) return;
      changes = targets.map((p) => ({ path: p.path, content: serializePost({ ...p, data: { ...p.data, draft } }) }));
      message = `${draft ? "Chuyển về nháp" : "Đăng"} ${targets.length} bài`;
      done = draft ? `Đã chuyển ${targets.length} bài về nháp.` : `Đã đăng ${targets.length} bài. Web cập nhật sau 1–2 phút.`;
    }
    const btn = $("#bulk-apply");
    btn.disabled = true;
    btn.textContent = "Đang làm…";
    try {
      const sha = action === "delete"
        ? await moveToTrash(posts.flatMap((p) => [p.path, ...Object.values(state.trans[p.slug] || {}).map((f) => f.path)]), message)
        : await commitChanges(changes, message);
      if (action === "delete") for (const p of posts) clearAutosave("vi", p.slug);
      state.selected.clear();
      await loadAll();
      watchDeploy(sha);
      toast(done);
      renderList();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = "Áp dụng";
      toast(e.message, true);
    }
  }

  async function removePost(slug) {
    const post = state.posts.find((p) => p.slug === slug);
    if (!post) return;
    const tr = Object.entries(state.trans[slug] || {});
    const extra = tr.length ? `\nCác bản dịch (${tr.map(([l]) => langLabel(l)).join(", ")}) đi cùng.` : "";
    if (!confirm(`Bỏ bài "${post.data.title}" vào thùng rác?${extra}\n\nBài sẽ gỡ khỏi web, lấy lại được ở mục Thùng rác.`)) return;
    try {
      const sha = await moveToTrash([post.path, ...tr.map(([, f]) => f.path)], `Xóa bài: ${post.data.title}`);
      clearAutosave("vi", slug);
      await loadAll();
      toast("Đã bỏ bài vào thùng rác.");
      watchDeploy(sha);
      if (location.hash.startsWith("#/edit/")) location.hash = "#/posts";
      else renderList();
    } catch (e) {
      toast(e.message, true);
    }
  }

  // ===== Chấm SEO & dễ đọc (kiểu Yoast) =====
  const seoDot = (score) =>
    `<span class="seo-dot ${score}" title="${{ good: "SEO tốt", ok: "SEO tạm được", bad: "SEO cần sửa" }[score]}"></span>`;

  function analyze(p, lang, slug) {
    const d = p.data;
    const zh = lang.startsWith("zh");
    const body = p.body || "";
    const plain = body
      .replace(/<[^>]+>/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[#>*_`|-]+/g, " ");
    const words = zh ? (plain.match(/[㐀-鿿]/g) || []).length : plain.split(/\s+/).filter(Boolean).length;
    const unit = zh ? "chữ" : "từ";
    const kw = (d.keyword || "").trim().toLowerCase();
    const has = (s) => kw && String(s || "").toLowerCase().includes(kw);
    const seoTitle = d.seoTitle.trim() || `${d.title} · ${SITE_NAME}`;
    const paras = body.split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x && !/^(#|!\[|<|---|>|[-*] |\d+\. )/.test(x));
    const headings = body.match(/^#{2,3}\s+.+$/gm) || [];
    const images = [...body.matchAll(/!\[([^\]]*)\]\(/g)];
    const links = [...body.matchAll(/\]\(([^)\s]+)/g)].map((m) => m[1]).filter((u) => !/\.(jpe?g|png|webp|gif|svg)$/i.test(u));
    const internal = links.filter((u) => u.startsWith("/") || /luuvantuan\.com/.test(u));
    const external = links.filter((u) => /^https?:/.test(u) && !/luuvantuan\.com/.test(u));
    const sentences = plain.split(zh ? /[。！？!?]+/ : /[.!?…]+\s/).map((s) => s.trim()).filter(Boolean);
    const sLen = (s) => (zh ? (s.match(/[㐀-鿿]/g) || []).length : s.split(/\s+/).length);
    const longS = sentences.filter((s) => sLen(s) > (zh ? 50 : 25)).length;
    const longP = paras.filter((x) => (zh ? (x.match(/[㐀-鿿]/g) || []).length > 300 : x.split(/\s+/).length > 150)).length;
    const kwCount = kw ? (plain.toLowerCase().split(kw).length - 1) : 0;
    const density = words ? (kwCount * (zh ? kw.length : kw.split(/\s+/).length) * 100) / words : 0;
    // Đoạn dài không có tiêu đề phụ
    let gap = 0, maxGap = 0;
    for (const line of body.split("\n")) {
      if (/^#{2,3}\s/.test(line)) gap = 0;
      else gap += zh ? (line.match(/[㐀-鿿]/g) || []).length / 2 : line.split(/\s+/).filter(Boolean).length;
      maxGap = Math.max(maxGap, gap);
    }

    const seo = [];
    const add = (list, ok, text) => list.push({ ok, text });
    if (!kw) add(seo, "bad", "Chưa đặt <b>từ khoá chính</b> — cụm từ bạn muốn người ta gõ trên Google để tìm ra bài này.");
    else {
      add(seo, has(seoTitle) ? "good" : "bad", has(seoTitle) ? "Tiêu đề SEO có từ khoá." : "Tiêu đề SEO chưa có từ khoá.");
      add(seo, has(d.description) ? "good" : "bad", has(d.description) ? "Mô tả có từ khoá." : "Mô tả chưa có từ khoá.");
      add(seo, has(paras[0]) ? "good" : "ok", has(paras[0]) ? "Đoạn mở đầu có từ khoá." : "Nên nhắc từ khoá trong đoạn mở đầu.");
      if (lang === "vi") {
        const sk = slugify(kw);
        const s = slug ?? "";
        add(seo, s.includes(sk) ? "good" : "ok", s.includes(sk) ? "Đường dẫn có từ khoá." : "Đường dẫn chưa có từ khoá (đặt khi tạo bài).");
      }
      add(seo, headings.some(has) ? "good" : "ok", headings.some(has) ? "Có tiêu đề phụ (H2/H3) chứa từ khoá." : "Nên có ít nhất một tiêu đề phụ chứa từ khoá.");
      if (density > 3) add(seo, "bad", `Từ khoá lặp quá nhiều (${density.toFixed(1)}%). Google coi là nhồi từ khoá.`);
      else if (kwCount < 2) add(seo, "ok", `Từ khoá mới xuất hiện ${kwCount} lần trong bài. Nên nhắc 2–5 lần một cách tự nhiên.`);
      else add(seo, "good", `Từ khoá xuất hiện ${kwCount} lần (${density.toFixed(1)}%), vừa phải.`);
    }
    add(seo, words >= (zh ? 900 : 600) ? "good" : words >= (zh ? 450 : 300) ? "ok" : "bad",
      `Bài dài ${words.toLocaleString("vi-VN")} ${unit}${words < (zh ? 900 : 600) ? ` — bài trên ${zh ? 900 : 600} ${unit} thường lên Google tốt hơn` : ""}.`);
    const tl = seoTitle.length;
    add(seo, tl >= (zh ? 15 : 30) && tl <= (zh ? 32 : 60) ? "good" : "ok",
      tl > (zh ? 32 : 60) ? `Tiêu đề SEO dài ${tl} ký tự, Google sẽ cắt bớt (nên dưới ${zh ? 32 : 60}).` : tl < (zh ? 15 : 30) ? `Tiêu đề SEO hơi ngắn (${tl} ký tự).` : `Tiêu đề SEO dài vừa (${tl} ký tự).`);
    const dl = d.description.trim().length;
    add(seo, !dl ? "bad" : dl > (zh ? 80 : 160) ? "ok" : dl < (zh ? 40 : 100) ? "ok" : "good",
      !dl ? "Chưa có mô tả. Google sẽ tự cắt một đoạn trong bài." : dl > (zh ? 80 : 160) ? `Mô tả dài ${dl} ký tự, sẽ bị cắt (nên dưới ${zh ? 80 : 160}).` : dl < (zh ? 40 : 100) ? `Mô tả hơi ngắn (${dl} ký tự).` : `Mô tả dài vừa (${dl} ký tự).`);
    add(seo, internal.length ? "good" : "ok", internal.length ? `Có ${internal.length} link nội bộ.` : "Chưa có link tới bài khác trên luuvantuan.com hoặc truongxua.luuvantuan.com.");
    add(seo, external.length ? "good" : "ok", external.length ? `Có ${external.length} link ra ngoài.` : "Chưa có link ra nguồn bên ngoài.");
    if (images.length) {
      const noAlt = images.filter((m) => !m[1].trim()).length;
      add(seo, noAlt ? "bad" : "good", noAlt ? `${noAlt} ảnh chưa có mô tả (alt).` : "Ảnh đều có mô tả.");
    } else add(seo, "ok", "Bài chưa có ảnh nào.");
    if (lang === "vi") {
      if (!d.image) add(seo, "bad", "Chưa có ảnh thu nhỏ (hiện trên Google, Facebook, Zalo và danh sách bài).");
      else add(seo, d.imageAlt.trim() ? "good" : "ok", d.imageAlt.trim() ? "Có ảnh thu nhỏ kèm mô tả." : "Ảnh thu nhỏ chưa có mô tả (alt).");
    }

    const read = [];
    if (sentences.length > 3) {
      const share = Math.round((longS * 100) / sentences.length);
      add(read, share <= 25 ? "good" : "ok", share <= 25 ? "Câu văn ngắn gọn." : `${share}% số câu dài trên ${zh ? 50 : 25} ${unit}. Nên tách bớt.`);
    }
    add(read, longP ? "ok" : "good", longP ? `${longP} đoạn văn quá dài. Nên chia nhỏ.` : "Đoạn văn dài vừa phải.");
    if (words > 300) add(read, maxGap > 300 ? "ok" : "good", maxGap > 300 ? "Có phần dài hơn 300 từ không có tiêu đề phụ. Nên thêm H2/H3." : "Tiêu đề phụ chia bài đều.");

    const all = [...seo, ...read];
    const bad = all.filter((c) => c.ok === "bad").length;
    const ok = all.filter((c) => c.ok === "ok").length;
    const score = bad === 0 && ok <= 3 ? "good" : bad <= 2 ? "ok" : "bad";
    return { seo, read, score, seoTitle };
  }

  // ===== Tự lưu trên máy (giống autosave của WordPress) =====
  const autoKey = (lang, slug) => `lvt-autosave:${lang}:${slug || "new"}`;
  function writeAutosave() {
    if (!editor) return;
    const key = autoKey(editor.lang, editor.slug && !editor.isNew ? editor.slug : "");
    try {
      if (isDirty()) localStorage.setItem(key, JSON.stringify({ t: Date.now(), slug: editor.slug, text: serializePost(editor.post, editor.lang !== "vi") }));
      else localStorage.removeItem(key);
    } catch {}
  }
  function readAutosave(lang, slug) {
    try { return JSON.parse(localStorage.getItem(autoKey(lang, slug)) || "null"); } catch { return null; }
  }
  function clearAutosave(lang, slug) {
    try { localStorage.removeItem(autoKey(lang, slug)); } catch {}
  }

  // ===== Trình soạn bài (tiếng Việt và bản dịch) =====
  // lang = "vi" (bài gốc) hoặc mã ngôn ngữ bản dịch. copyFrom: nhân bản từ bài khác.
  // ===== Dịch bài viết bằng bộ dịch của Chrome =====
  // Dịch một dòng Markdown: giữ nguyên ký hiệu đầu dòng, link, ảnh, mã và thẻ HTML; chỉ dịch phần chữ.
  async function translateLine(translator, line) {
    if (!line.trim()) return line;
    const head = line.match(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+\.\s+)*/)[0];
    const parts = line.slice(head.length).split(/(!?\[[^\]]*\]\([^)]*\)|<[^>]+>|`[^`]*`|https?:\/\/\S+|\*\*|\|)/);
    let out = "";
    for (const part of parts) {
      const link = part.match(/^(!?)\[([^\]]*)\]\(([^)]*)\)$/);
      if (link) out += `${link[1]}[${link[2] ? await translator.translate(link[2]) : ""}](${link[3]})`;
      else if (/^(<[^>]+>|`[^`]*`|https?:\/\/\S+|\*\*|\|)$/.test(part) || !/\p{L}/u.test(part)) out += part;
      else {
        const [, before, text, after] = part.match(/^(\s*)([\s\S]*?)(\s*)$/);
        out += before + (await translator.translate(text)) + after;
      }
    }
    return head + out;
  }

  async function translatePost(translator, source, onProgress = () => {}) {
    const text = async (value) => (value && value.trim() ? translator.translate(value.trim()) : "");
    const lines = source.body.split("\n");
    const out = [];
    let fence = false;
    for (const [n, line] of lines.entries()) {
      if (/^\s*(```|~~~)/.test(line)) { fence = !fence; out.push(line); continue; }
      out.push(fence ? line : await translateLine(translator, line));
      if (n % 10 === 0) onProgress(Math.round((100 * n) / lines.length));
    }
    const d = source.data;
    return {
      data: { ...blankData(), date: "", tags: [], draft: false, title: await text(d.title), description: await text(d.description), seoTitle: await text(d.seoTitle), keyword: await text(d.keyword) },
      body: out.join("\n"),
      extra: {},
    };
  }

  // Nút ở bài tiếng Việt: dịch sang các ngôn ngữ còn thiếu (hoặc dịch lại tất cả) rồi lưu trong một lần.
  async function translateWholePost(button, status) {
    if (!editor.original || isDirty()) return toast("Bấm Lưu nháp hoặc Đăng bài trước, rồi mới dịch.", true);
    const slug = editor.slug;
    const source = structuredClone(editor.post);
    let targets = LANGS.map((l) => l.code).filter((code) => !state.trans[slug]?.[code]);
    if (!targets.length) {
      if (!confirm("Bài đã đủ 4 bản dịch. Dịch lại và ghi đè tất cả?")) return;
      targets = LANGS.map((l) => l.code);
    }
    let translators;
    try { translators = topicTranslators(); } catch (e) { return toast(e.message, true); }
    button.disabled = true;
    const changes = [], failed = [];
    for (const code of targets) {
      try {
        const translator = await translators[code];
        const result = await translatePost(translator, source, (p) => (status.textContent = `Đang dịch ${langLabel(code)}… ${p}%`));
        changes.push({ code, path: state.trans[slug]?.[code]?.path || `${DICH_DIR}/${code}/${slug}.md`, content: serializePost(result, true) });
      } catch (e) {
        failed.push(`${langLabel(code)}: ${trError(e)}`);
      }
    }
    try {
      if (changes.length) {
        status.textContent = "Đang lưu bản dịch…";
        const sha = await commitChanges(changes.map(({ path, content }) => ({ path, content })), `Dịch bài: ${source.data.title}`);
        state.trans[slug] = state.trans[slug] || {};
        for (const c of changes) state.trans[slug][c.code] = { path: c.path, sha: null };
        watchDeploy(sha);
      }
      status.textContent = [changes.length ? `Đã dịch và lưu ${changes.length} bản. Bấm từng ngôn ngữ để đọc lại.` : "", ...failed].filter(Boolean).join(" ");
    } catch (e) {
      status.textContent = `Chưa lưu được bản dịch: ${e.message}`;
    }
    button.disabled = false;
  }

  // Nút ở trang một bản dịch: điền bản dịch vào khung soạn để đọc lại rồi tự bấm lưu.
  async function translateIntoEditor(button) {
    const code = editor.lang;
    if ($("#f-body").value.trim() && !confirm("Ghi đè nội dung đang có bằng bản dịch máy?")) return;
    let translators;
    try { translators = topicTranslators(); } catch (e) { return toast(e.message, true); }
    button.disabled = true;
    try {
      const label = button.textContent;
      const result = await translatePost(await translators[code], editor.base, (p) => (button.textContent = `Đang dịch… ${p}%`));
      button.textContent = label;
      loadIntoEditor(result);
      toast("Đã dịch. Đọc lại rồi bấm lưu bản dịch.");
    } catch (e) {
      toast(trError(e), true);
    }
    button.disabled = false;
  }

  async function renderEditor(slug, lang = "vi", copyFrom = null) {
    const isTr = lang !== "vi";
    const base = slug ? state.posts.find((p) => p.slug === slug) : null;
    if (slug && !base) {
      app.innerHTML = shell("posts", `<div class="empty">Không tìm thấy bài này. <a href="#/posts">Về danh sách bài</a></div>`);
      bindShell();
      return;
    }
    let existing = base;
    let post;
    if (isTr) {
      const f = state.trans[slug]?.[lang];
      if (f) {
        app.innerHTML = shell("posts", '<div class="loading">Đang tải bản dịch…</div>');
        try {
          const file = await getFile(f.path);
          existing = { slug, path: f.path, sha: file.sha, ...parsePost(b64ToText(file.content)) };
        } catch (e) {
          toast(e.message, true);
          return;
        }
      } else existing = null;
      post = existing
        ? structuredClone({ data: existing.data, body: existing.body, extra: existing.extra })
        : { data: { ...blankData(), title: "", draft: false }, body: "", extra: {} };
    } else {
      const src = copyFrom ? state.posts.find((p) => p.slug === copyFrom) : existing;
      post = src
        ? structuredClone({ data: src.data, body: src.body, extra: src.extra })
        : { data: blankData(), body: "", extra: {} };
      if (copyFrom) Object.assign(post.data, { title: post.data.title + " (bản sao)", draft: true, date: today() });
    }
    editor = {
      lang,
      isTr,
      base,
      isNew: !existing || !!copyFrom,
      original: copyFrom ? null : existing,
      slug: isTr ? slug : copyFrom ? "" : existing?.slug || "",
      slugTouched: false,
      post,
      saved: copyFrom ? "" : serializePost(post, isTr),
      tab: "write",
      saving: false,
    };
    const status = isTr ? null : editor.original ? postStatus(editor.original.data) : null;
    const topics = [...new Set([...state.topics, ...post.data.tags])];
    const viewUrl = isTr ? (existing && base && postStatus(base.data) === "published" ? postUrl(slug, lang) : "") : status === "published" ? postUrl(existing.slug) : "";

    const auto = readAutosave(lang, editor.isNew ? "" : editor.slug);
    const autoBanner =
      auto && auto.text !== editor.saved && (!editor.isNew || auto.text)
        ? `<div class="notice" id="auto-notice">Có bản tự lưu lúc <b>${fmtTime(auto.t)}</b> chưa được lưu lên web.
            <button class="btn small" id="auto-restore" type="button">Khôi phục</button>
            <button class="btn small ghost" id="auto-drop" type="button">Bỏ</button></div>`
        : "";

    const head = isTr
      ? `<a class="btn ghost small" href="#/edit/${encodeURIComponent(slug)}">← Bài tiếng Việt</a>
         <span class="pill lang-pill">${esc(langLabel(lang))}</span>
         <span class="save-state" id="save-state"></span>
         <span class="grow"></span>
         ${viewUrl ? `<a class="btn small" href="${viewUrl}" target="_blank" rel="noopener">Xem trên web ↗</a>` : ""}
         <button class="btn primary" id="btn-publish" type="button">${existing ? "Cập nhật bản dịch" : "Lưu bản dịch"}</button>`
      : `<a class="btn ghost small" href="#/posts">← Bài viết</a>
         ${status ? STATUS[status][0] : '<span class="pill draft">Bài mới</span>'}
         <span class="save-state" id="save-state"></span>
         <span class="grow"></span>
         ${viewUrl ? `<a class="btn small" href="${viewUrl}" target="_blank" rel="noopener">Xem trên web ↗</a>` : ""}
         ${status && status !== "draft"
           ? `<button class="btn" id="btn-unpublish" type="button">Chuyển về nháp</button>`
           : `<button class="btn" id="btn-draft" type="button">Lưu nháp</button>`}
         <button class="btn primary" id="btn-publish" type="button"></button>`;

    const side = isTr
      ? `
          <div class="card side-card">
            <h3>Bản dịch</h3>
            <p class="hint" style="margin-top:0">Bài gốc: <a href="#/edit/${encodeURIComponent(slug)}">${esc(base.data.title)}</a>. Bản dịch dùng chung ngày đăng, chủ đề, ảnh thu nhỏ và đường dẫn với bài gốc, và chỉ hiện trên web khi bài gốc đã đăng.</p>
            <div class="field"><button class="btn small primary" id="tr-auto" type="button">🌐 Dịch tự động từ bài tiếng Việt</button></div>
            <div class="field"><button class="btn small" id="tr-copy" type="button">Chép bài tiếng Việt vào để dịch</button></div>
            ${lang === "zh-hant" ? `<div class="field"><button class="btn small" id="tr-hant" type="button" ${state.trans[slug]?.["zh-hans"] ? "" : "disabled title='Cần có bản 简体 trước'"}>Chuyển tự động từ bản 简体</button></div>` : ""}
            <div class="tr-switch">${["vi", ...LANGS.map((l) => l.code)].map((l) =>
              l === lang ? `<span class="lang has cur">${l === "vi" ? "VI" : LANGS.find((x) => x.code === l).short}</span>`
              : `<a class="lang ${l === "vi" || state.trans[slug]?.[l] ? "has" : ""}" href="${l === "vi" ? `#/edit/${encodeURIComponent(slug)}` : `#/dich/${l}/${encodeURIComponent(slug)}`}" title="${esc(langLabel(l))}">${l === "vi" ? "VI" : LANGS.find((x) => x.code === l).short}</a>`).join("")}</div>
            ${existing ? `<div class="field"><button class="link-btn danger" id="btn-delete" type="button">Xóa bản dịch này</button></div>` : ""}
          </div>`
      : `
          <div class="card side-card">
            <h3>Đăng bài</h3>
            <div class="status-line"><span>Trạng thái</span><span id="status-pill">${status ? STATUS[status][0] : '<span class="pill draft">Nháp</span>'}</span></div>
            <div class="field" style="margin-top:14px">
              <label class="label" for="f-date">Ngày đăng</label>
              <input class="input" id="f-date" type="date" value="${esc(post.data.date)}" required />
              <div class="hint" id="date-hint"></div>
            </div>
            ${editor.original ? `<div class="status-line"><span>Lịch sử sửa</span><button class="link-btn" id="btn-revisions" type="button">Xem các bản cũ</button></div>` : ""}
            ${editor.original ? `<div class="field"><button class="link-btn danger" id="btn-delete" type="button">Xóa bài này</button></div>` : ""}
          </div>
          <div class="card side-card">
            <h3>Bản dịch</h3>
            <div class="field" style="margin-top:0"><button class="btn small primary" id="tr-all" type="button">🌐 Dịch sang 4 ngôn ngữ</button>
              <div class="hint" id="tr-all-status">${editor.original ? "Dịch máy, nên đọc lại." : "Lưu bài trước, rồi bấm nút này."}</div></div>
          ${editor.original ? `
            <div class="tr-list">${LANGS.map((l) => {
              const has = state.trans[slug]?.[l.code];
              return `<a class="tr-row" href="#/dich/${l.code}/${encodeURIComponent(slug)}"><span>${esc(l.label)}</span>${has ? '<span class="pill published">Đã dịch · Sửa</span>' : '<span class="pill">+ Thêm</span>'}</a>`;
            }).join("")}</div>
          ` : ""}
          </div>
          <div class="card side-card">
            <h3>Chủ đề</h3>
            <div class="topic-list">
              ${
                topics.length
                  ? topics.map((t) => `
                    <div class="topic-row">
                      <label class="checkbox"><input type="checkbox" name="topic" value="${esc(t)}" ${post.data.tags.includes(t) ? "checked" : ""} /> ${esc(topicName(t))}</label>
                      ${state.topicData.some((x) => x.key === t) ? `<button class="link-btn danger" type="button" data-del-topic="${esc(t)}" title="Xóa chủ đề khỏi toàn bộ bài viết">Xóa</button>` : ""}
                    </div>`).join("")
                  : '<span class="hint">Chưa có chủ đề nào.</span>'
              }
            </div>
            <details class="quick-topic">
              <summary>+ Thêm chủ đề mới</summary>
              <div class="row-gap"><input class="input" id="new-topic" placeholder="Tên chủ đề (tiếng Việt)" /><button class="btn small" id="add-topic" type="button">Thêm</button></div>
              <div class="hint">Tên các ngôn ngữ khác sửa ở mục <a href="#/topics">Chủ đề</a>.</div>
            </details>
          </div>
          <div class="card side-card">
            <h3>Đường dẫn</h3>
            <input class="input" id="f-slug" value="${esc(editor.slug)}" ${editor.original ? "readonly" : ""} placeholder="tu-dong-tao-tu-tieu-de" />
            <div class="hint">${
              editor.original
                ? "Không đổi được đường dẫn sau khi đã tạo bài (để link cũ không bị hỏng)."
                : "Tự tạo từ tiêu đề. Chỉ dùng chữ thường không dấu, số và dấu gạch ngang."
            }</div>
          </div>
          <div class="card side-card">
            <h3>Ảnh thu nhỏ</h3>
            <div id="featured"></div>
          </div>`;

    app.innerHTML = shell(
      "posts",
      `
      <div class="editor-head">${head}</div>
      <div id="deploy-slot">${deployHtml()}</div>
      ${autoBanner}
      <div class="editor-grid">
        <div>
          <textarea class="title-input" id="f-title" rows="1" placeholder="${isTr ? `Tiêu đề (${esc(langLabel(lang))})` : "Tiêu đề bài viết"}">${esc(post.data.title)}</textarea>
          <div class="permalink" id="permalink"></div>
          <div class="card body-card">
            <div class="body-tabs">
              <button class="body-tab active" data-tab="write" type="button">Viết</button>
              <button class="body-tab" data-tab="preview" type="button">Xem trước</button>
              <span class="grow"></span>
              <span class="word-count" id="word-count"></span>
            </div>
            <div id="pane-write">
              <div class="md-toolbar">
                <button class="tb" type="button" data-md="bold" title="Chữ đậm (Ctrl+B)"><b>B</b></button>
                <button class="tb" type="button" data-md="italic" title="Chữ nghiêng (Ctrl+I)"><i>I</i></button>
                <button class="tb" type="button" data-md="h2" title="Tiêu đề lớn">H2</button>
                <button class="tb" type="button" data-md="h3" title="Tiêu đề nhỏ">H3</button>
                <span class="tb-sep"></span>
                <button class="tb" type="button" data-md="ul" title="Gạch đầu dòng">• Danh sách</button>
                <button class="tb" type="button" data-md="ol" title="Danh sách số">1.</button>
                <button class="tb" type="button" data-md="quote" title="Trích dẫn">❝</button>
                <button class="tb" type="button" data-md="link" title="Chèn link (Ctrl+K)">Link</button>
                <button class="tb" type="button" data-md="hr" title="Đường kẻ ngang">―</button>
                <span class="tb-sep"></span>
                <button class="tb media" type="button" data-md="image" title="Chèn ảnh (tải lên hoặc chọn trong thư viện)">🖼 Ảnh</button>
                <button class="tb media" type="button" data-md="youtube" title="Chèn video YouTube (không giới hạn dung lượng)">▶ YouTube</button>
                <button class="tb media" type="button" data-md="video" title="Tải video nhỏ lên (dưới ${MAX_UPLOAD_MB}MB)">🎬 Video nhỏ</button>
              </div>
              <textarea class="md-text" id="f-body" spellcheck="true" placeholder="${isTr ? "Viết bản dịch ở đây…" : "Bắt đầu viết ở đây…&#10;&#10;Cách một dòng trống là sang đoạn mới. Dùng các nút ở trên để định dạng chữ, chèn ảnh và video."}">${esc(post.body)}</textarea>
            </div>
            <div id="pane-preview" class="preview" hidden></div>
          </div>
          <div class="card side-card seo-card">
            <h3>SEO <span id="seo-score"></span></h3>
            <div class="seo-grid">
              <div>
                <div class="field">
                  <label class="label" for="f-keyword">Từ khoá chính</label>
                  <input class="input" id="f-keyword" value="${esc(post.data.keyword)}" placeholder="${isTr ? "" : "Ví dụ: tập gym cho người mới"}" />
                </div>
                <div class="field">
                  <label class="label" for="f-seotitle">Tiêu đề trên Google <span class="char-count" id="seotitle-count"></span></label>
                  <input class="input" id="f-seotitle" value="${esc(post.data.seoTitle)}" placeholder="Để trống: dùng tiêu đề bài" />
                </div>
                <div class="field">
                  <label class="label" for="f-desc">Mô tả <span class="char-count" id="desc-count"></span></label>
                  <textarea class="textarea" id="f-desc" rows="3" placeholder="1–2 câu tóm tắt, hiện dưới tiêu đề trên Google.">${esc(post.data.description)}</textarea>
                </div>
              </div>
              <div>
                <div class="label">Xem trước trên Google</div>
                <div class="serp" id="serp"></div>
              </div>
            </div>
            <div class="seo-checks">
              <div><div class="label">Phân tích SEO</div><ul class="checks" id="seo-list"></ul></div>
              <div><div class="label">Độ dễ đọc</div><ul class="checks" id="read-list"></ul></div>
            </div>
          </div>
        </div>
        <aside>${side}</aside>
      </div>`,
    );
    bindShell();
    bindEditor();
    $("#tr-all")?.addEventListener("click", (e) => translateWholePost(e.currentTarget, $("#tr-all-status")));
    $("#tr-auto")?.addEventListener("click", (e) => translateIntoEditor(e.currentTarget));
    if (auto && $("#auto-restore")) {
      $("#auto-restore").addEventListener("click", () => {
        const restored = parsePost(auto.text);
        if (isTr) Object.assign(restored.data, { date: "", tags: [], draft: false, image: "", imageAlt: "" });
        loadIntoEditor(restored);
        if (editor.isNew && auto.slug) { editor.slug = auto.slug; editor.slugTouched = true; $("#f-slug") && ($("#f-slug").value = auto.slug); }
        $("#auto-notice").remove();
        toast("Đã khôi phục bản tự lưu. Nhớ bấm lưu.");
      });
      $("#auto-drop").addEventListener("click", () => {
        clearAutosave(lang, editor.isNew ? "" : editor.slug);
        $("#auto-notice").remove();
      });
    }
  }

  const blankData = () => ({ title: "", description: "", date: today(), tags: [], draft: true, image: "", imageAlt: "", seoTitle: "", keyword: "" });

  // Đưa một phiên bản (khôi phục / bản cũ) vào trình soạn, giữ nguyên trạng thái chưa lưu
  function loadIntoEditor(p) {
    const keep = editor.isTr ? { date: "", tags: [], draft: false, image: "", imageAlt: "" } : {};
    editor.post = { data: { ...p.data, ...keep }, body: p.body, extra: p.extra };
    $("#f-title").value = p.data.title;
    $("#f-body").value = p.body;
    $("#f-desc").value = p.data.description;
    $("#f-keyword").value = p.data.keyword;
    $("#f-seotitle").value = p.data.seoTitle;
    if (!editor.isTr) {
      $("#f-date").value = p.data.date;
      $$('input[name="topic"]').forEach((i) => (i.checked = p.data.tags.includes(i.value)));
      renderFeatured();
    }
    $("#f-title").dispatchEvent(new Event("input"));
    $("#f-body").dispatchEvent(new Event("input"));
  }

  function bindEditor() {
    const title = $("#f-title");
    const body = $("#f-body");
    const desc = $("#f-desc");
    const slugInput = $("#f-slug");

    const autosize = (el) => {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    };
    autosize(title);
    autosize(body);

    let autoTimer;
    let seoTimer;
    const sync = () => {
      const p = editor.post;
      p.data.title = title.value.replace(/\n/g, " ");
      p.data.description = desc.value;
      p.data.keyword = $("#f-keyword").value;
      p.data.seoTitle = $("#f-seotitle").value;
      p.body = body.value;
      if (!editor.isTr) {
        p.data.date = $("#f-date").value;
        p.data.tags = $$('input[name="topic"]:checked').map((i) => i.value);
        if (editor.isNew && !editor.slugTouched) {
          editor.slug = slugify(p.data.title);
          slugInput.value = editor.slug;
        }
      }
      const words = body.value.trim() ? body.value.trim().split(/\s+/).length : 0;
      $("#word-count").textContent = `${words.toLocaleString("vi-VN")} từ`;
      const len = desc.value.trim().length;
      const dc = $("#desc-count");
      dc.textContent = len ? `${len}/160` : "";
      dc.classList.toggle("over", len > 160);
      const url = editor.slug ? postUrl(editor.slug, editor.lang).replace(/^https:\/\//, "") : "";
      $("#permalink").innerHTML = editor.slug
        ? `Đường dẫn: ${esc(url.replace(/[^/]+\/$/, ""))}<b>${esc(editor.slug)}</b>/`
        : "Đường dẫn sẽ tự tạo từ tiêu đề.";
      if (!editor.isTr) {
        const st = p.data.draft && !editor.original ? "draft" : postStatus({ ...p.data, draft: editor.original ? editor.original.data.draft : true });
        const future = p.data.date > today();
        $("#btn-publish").textContent = future
          ? editor.original && !editor.original.data.draft ? "Cập nhật lịch" : "Lên lịch"
          : editor.original && !editor.original.data.draft ? "Cập nhật" : "Đăng bài";
        $("#date-hint").textContent = future ? `Bài sẽ tự hiện trên web sáng ngày ${fmtDate(p.data.date)}.` : "";
        void st;
      }
      const dirty = isDirty();
      const s = $("#save-state");
      s.textContent = dirty ? "● Chưa lưu" : editor.isNew ? "" : "Đã lưu";
      s.classList.toggle("dirty", dirty);
      clearTimeout(autoTimer);
      autoTimer = setTimeout(writeAutosave, 800);
      clearTimeout(seoTimer);
      seoTimer = setTimeout(renderSeo, 250);
    };
    editor.sync = sync;

    title.addEventListener("input", () => { autosize(title); sync(); });
    title.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); body.focus(); } });
    body.addEventListener("input", () => { autosize(body); sync(); });
    [desc, $("#f-keyword"), $("#f-seotitle")].forEach((el) => el.addEventListener("input", sync));
    if (!editor.isTr) {
      $("#f-date").addEventListener("input", sync);
      $$('input[name="topic"]').forEach((i) => i.addEventListener("change", sync));
      $$("[data-del-topic]").forEach((b) => b.addEventListener("click", async () => {
        const key = b.dataset.delTopic;
        const i = state.topicData.findIndex((t) => t.key === key);
        if (i < 0) return;
        await deleteTopic(i, {
          render: false,
          onDeleted: () => {
            editor.post.data.tags = editor.post.data.tags.filter((t) => t !== key);
            b.closest(".topic-row")?.remove();
            if (!$(".topic-list").children.length) $(".topic-list").innerHTML = '<span class="hint">Chưa có chủ đề nào.</span>';
            editor.sync();
          },
        });
      }));
      slugInput.addEventListener("input", () => {
        editor.slugTouched = true;
        editor.slug = slugify(slugInput.value) || "";
        sync();
      });
      slugInput.addEventListener("blur", () => (slugInput.value = editor.slug));
      renderFeatured();
      $("#add-topic").addEventListener("click", async () => {
        const name = $("#new-topic").value.trim();
        if (!name) return;
        if (state.topicData.some((t) => t.key.toLowerCase() === name.toLowerCase() || (t.names.vi || "").toLowerCase() === name.toLowerCase()))
          return toast("Đã có chủ đề này.", true);
        const btn = $("#add-topic");
        btn.disabled = true;
        try {
          state.topicData.push({ key: name, description: "", names: { vi: name } });
          await saveTopics(`Thêm chủ đề: ${name}`);
          const box = $(".topic-list");
          box.querySelector(".hint")?.remove();
          box.insertAdjacentHTML("beforeend", `<div class="topic-row"><label class="checkbox"><input type="checkbox" name="topic" value="${esc(name)}" checked /> ${esc(name)}</label><button class="link-btn danger" type="button" data-del-topic="${esc(name)}" title="Xóa chủ đề khỏi toàn bộ bài viết">Xóa</button></div>`);
          box.lastElementChild.querySelector("input").addEventListener("change", editor.sync);
          box.lastElementChild.querySelector("[data-del-topic]").addEventListener("click", async (e) => {
            const key = e.currentTarget.dataset.delTopic;
            const i = state.topicData.findIndex((t) => t.key === key);
            if (i < 0) return;
            await deleteTopic(i, {
              render: false,
              onDeleted: () => {
                editor.post.data.tags = editor.post.data.tags.filter((t) => t !== key);
                e.currentTarget.closest(".topic-row")?.remove();
                if (!$(".topic-list").children.length) $(".topic-list").innerHTML = '<span class="hint">Chưa có chủ đề nào.</span>';
                editor.sync();
              },
            });
          });
          $("#new-topic").value = "";
          editor.sync();
          toast("Đã thêm chủ đề. Nhớ bấm lưu bài.");
        } catch (e) {
          state.topicData = state.topicData.filter((t) => t.key !== name);
          toast(e.message, true);
        }
        btn.disabled = false;
      });
      $("#new-topic").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#add-topic").click(); } });
    }

    $$(".body-tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
    $$("[data-md]").forEach((b) => b.addEventListener("click", () => mdAction(b.dataset.md)));
    body.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "b") { e.preventDefault(); mdAction("bold"); }
      if (k === "i") { e.preventDefault(); mdAction("italic"); }
      if (k === "k") { e.preventDefault(); mdAction("link"); }
    });

    if (editor.isTr) {
      $("#btn-publish").addEventListener("click", () => save(false));
      $("#btn-delete")?.addEventListener("click", removeTranslation);
      $("#tr-copy").addEventListener("click", () => {
        if (body.value.trim() && !confirm("Ô nội dung đang có chữ. Thay bằng bài tiếng Việt?")) return;
        const b = editor.base;
        loadIntoEditor({ data: { ...editor.post.data, title: title.value || b.data.title, description: desc.value || b.data.description }, body: b.body, extra: editor.post.extra });
      });
      $("#tr-hant")?.addEventListener("click", convertFromHans);
    } else {
      $("#btn-publish").addEventListener("click", () => save(false));
      $("#btn-draft")?.addEventListener("click", () => save(true));
      $("#btn-unpublish")?.addEventListener("click", () => save(true));
      $("#btn-delete")?.addEventListener("click", () => removePost(editor.original.slug));
      $("#btn-revisions")?.addEventListener("click", openRevisions);
    }

    // Kéo thả / dán ảnh thẳng vào khung viết
    body.addEventListener("dragover", (e) => { if (e.dataTransfer?.types?.includes("Files")) e.preventDefault(); });
    body.addEventListener("drop", (e) => {
      const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith("image/"));
      if (file) { e.preventDefault(); openImageDialog(file); }
    });
    body.addEventListener("paste", (e) => {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
      if (file) { e.preventDefault(); openImageDialog(file); }
    });

    sync();
    renderSeo();
    if (editor.isNew && !editor.isTr) title.focus();
  }

  function renderSeo() {
    if (!editor || !$("#seo-list")) return;
    const p = editor.post;
    const r = analyze(p, editor.lang, editor.slug);
    const li = (c) => `<li class="${c.ok}"><span class="seo-dot ${c.ok}"></span><span>${c.text}</span></li>`;
    $("#seo-list").innerHTML = r.seo.map(li).join("");
    $("#read-list").innerHTML = r.read.map(li).join("");
    $("#seo-score").innerHTML = seoDot(r.score);
    const st = $("#seotitle-count");
    st.textContent = `${r.seoTitle.length}/60`;
    st.classList.toggle("over", r.seoTitle.length > 60);
    const desc = p.data.description.trim() || p.body.replace(/[#>*_`[\]()!-]/g, "").replace(/\s+/g, " ").trim().slice(0, 156);
    const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + " …" : s);
    const crumbs = editor.slug ? `luuvantuan.com › ${editor.lang === "vi" ? "" : editor.lang + " › "}blog › ${editor.slug}` : "luuvantuan.com › blog";
    $("#serp").innerHTML = `
      <div class="serp-site"><img class="serp-fav" src="/favicon.svg" alt="" /><span><b>${esc(SITE_NAME)}</b><br><small>${esc(crumbs)}</small></span></div>
      <div class="serp-title">${esc(cut(r.seoTitle, 62))}</div>
      <div class="serp-desc">${editor.lang === "vi" && editor.post.data.date ? `<span>${fmtDate(editor.post.data.date)} — </span>` : ""}${esc(cut(desc, 158))}</div>`;
  }

  // --- Ảnh đại diện ---
  function renderFeatured() {
    const box = $("#featured");
    if (!box) return;
    const d = editor.post.data;
    box.innerHTML = d.image
      ? `<img class="featured-img" src="${esc(mediaSrc(d.image))}" alt="" />
         <input class="input" id="f-imgalt" value="${esc(d.imageAlt)}" placeholder="Mô tả ảnh (alt)" style="margin-top:8px" />
         <div class="row-gap"><button class="link-btn" id="feat-change" type="button">Đổi ảnh</button><button class="link-btn danger" id="feat-remove" type="button">Gỡ ảnh</button></div>`
      : `<button class="btn small" id="feat-set" type="button">Đặt ảnh thu nhỏ</button>
         <div class="hint">Ảnh đại diện của bài: hiện ở danh sách bài, đầu bài, trên Google và khi chia sẻ link lên Facebook, Zalo. Nên dùng ảnh ngang 1200×630, có mô tả.</div>`;
    const pick = () =>
      openImageDialog(null, (publicPath, alt) => {
        d.image = publicPath;
        d.imageAlt = d.imageAlt || alt;
        renderFeatured();
        editor.sync();
      });
    $("#feat-set")?.addEventListener("click", pick);
    $("#feat-change")?.addEventListener("click", pick);
    $("#feat-remove")?.addEventListener("click", () => { d.image = ""; d.imageAlt = ""; renderFeatured(); editor.sync(); });
    $("#f-imgalt")?.addEventListener("input", (e) => { d.imageAlt = e.target.value; editor.sync(); });
    $(".featured-img", box)?.addEventListener("error", mediaFallback);
  }

  const isDirty = () => !!editor && serializePost(editor.post, editor.isTr) !== editor.saved;

  function setTab(tab) {
    editor.tab = tab;
    $$(".body-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $("#pane-write").hidden = tab !== "write";
    $("#pane-preview").hidden = tab !== "preview";
    if (tab === "preview") renderPreview();
  }

  // ===== Xem trước =====
  const YT_RE =
    /<iframe( class="short")?(?: style="--size:([0-9.]+)")? src="https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})[^"]*"[^>]*><\/iframe>/g;

  // Ảnh trên web; ảnh vừa tải lên chưa có trên web thì lấy bản trên máy hoặc bản trong repo
  const mediaSrc = (p) => localMedia.get(p) || (p.startsWith("/") ? SITE_URL + p : p);
  function mediaFallback(e) {
    const el = e.currentTarget || e.target;
    const src = el.getAttribute("src") || "";
    if (src.startsWith(SITE_URL)) el.src = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/public${src.slice(SITE_URL.length)}`;
  }

  function renderPreview() {
    const p = editor.post;
    const pane = $("#pane-preview");
    const html = marked.parse(p.body || "", { gfm: true });
    pane.innerHTML = `
      <div class="pv-inner">
        <h1 class="pv-title">${esc(p.data.title || "(Chưa có tiêu đề)")}</h1>
        ${p.data.description.trim() ? `<p class="pv-lead">${esc(p.data.description)}</p>` : ""}
        ${!editor.isTr && p.data.image ? `<img class="pv-featured" src="${esc(mediaSrc(p.data.image))}" alt="" />` : ""}
        <div class="pv-body">${html}</div>
      </div>`;
    $$("img, video", pane).forEach((el) => {
      const src = el.getAttribute("src");
      if (localMedia.has(src)) el.src = localMedia.get(src);
      else if (src?.startsWith("/")) el.src = SITE_URL + src;
      el.addEventListener("error", mediaFallback, { once: true });
    });
    let i = 0;
    $$("iframe", pane).forEach((frame) => {
      if (!/youtube(-nocookie)?\.com\/embed\//.test(frame.src)) return;
      const index = i++;
      const size = parseFloat(frame.style.getPropertyValue("--size")) || 1;
      const wrap = document.createElement("div");
      wrap.className = "pv-video" + (frame.classList.contains("short") ? " short" : "");
      wrap.style.setProperty("--size", size);
      frame.replaceWith(wrap);
      frame.removeAttribute("style");
      wrap.append(frame);
      wrap.insertAdjacentHTML(
        "beforeend",
        `<span class="pv-badge">${Math.round(size * 100)}%</span><button class="pv-edit" type="button">✎ Sửa video / kích thước</button>`,
      );
      $(".pv-edit", wrap).addEventListener("click", () => editYoutubeAt(index));
    });
  }

  // ===== Định dạng chữ =====
  function insertText(text, selectFrom, selectTo) {
    const ta = $("#f-body");
    ta.focus();
    const start = ta.selectionStart;
    // execCommand giữ được Ctrl+Z; nếu trình duyệt không hỗ trợ thì dùng setRangeText
    const ok = document.execCommand && document.execCommand("insertText", false, text);
    if (!ok) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
      ta.dispatchEvent(new Event("input"));
    }
    if (selectFrom != null) ta.setSelectionRange(start + selectFrom, start + (selectTo ?? selectFrom));
  }

  function wrapSelection(before, after, placeholder) {
    const ta = $("#f-body");
    const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd) || placeholder;
    insertText(before + sel + after, before.length, before.length + sel.length);
  }

  function prefixLines(prefixFn) {
    const ta = $("#f-body");
    const v = ta.value;
    const lineStart = v.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    let lineEnd = v.indexOf("\n", ta.selectionEnd);
    if (lineEnd === -1) lineEnd = v.length;
    const lines = v.slice(lineStart, lineEnd).split("\n");
    const out = lines.map((l, i) => prefixFn(l, i)).join("\n");
    ta.setSelectionRange(lineStart, lineEnd);
    insertText(out, out.length);
  }

  function insertBlock(block) {
    const ta = $("#f-body");
    ta.focus();
    ta.setSelectionRange(ta.selectionEnd, ta.selectionEnd);
    const v = ta.value;
    const before = v.slice(0, ta.selectionStart);
    const after = v.slice(ta.selectionEnd);
    const pre = before === "" ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const post = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
    insertText(pre + block + post, pre.length + block.length + post.length);
  }

  function mdAction(kind) {
    const toggleHeading = (level) => (l) => {
      const clean = l.replace(/^#{1,6}\s+/, "");
      const mark = "#".repeat(level) + " ";
      return l.startsWith(mark) ? clean : mark + clean;
    };
    switch (kind) {
      case "bold": return wrapSelection("**", "**", "chữ đậm");
      case "italic": return wrapSelection("*", "*", "chữ nghiêng");
      case "h2": return prefixLines(toggleHeading(2));
      case "h3": return prefixLines(toggleHeading(3));
      case "ul": return prefixLines((l) => (/^- /.test(l) ? l.slice(2) : "- " + l));
      case "ol": return prefixLines((l, i) => (/^\d+\. /.test(l) ? l.replace(/^\d+\. /, "") : `${i + 1}. ${l}`));
      case "quote": return prefixLines((l) => (/^> /.test(l) ? l.slice(2) : "> " + l));
      case "hr": return insertBlock("---");
      case "link": return openLinkDialog();
      case "image": return openImageDialog();
      case "youtube": {
        const ta = $("#f-body");
        const pos = ta.selectionStart;
        let m, idx = 0;
        YT_RE.lastIndex = 0;
        while ((m = YT_RE.exec(ta.value))) {
          if (pos >= m.index && pos <= m.index + m[0].length) return editYoutubeAt(idx);
          idx++;
        }
        return openYoutubeDialog();
      }
      case "video": return openVideoDialog();
    }
  }

  // ===== Hộp thoại =====
  const dialog = $("#dialog");
  function openDialog(title, bodyHtml, footHtml, wide = false) {
    dialog.className = wide ? "wide" : "";
    dialog.innerHTML = `
      <form method="dialog" id="dlg-form">
        <div class="dlg-head"><h2>${esc(title)}</h2><button class="x-btn" value="cancel" aria-label="Đóng" formnovalidate>×</button></div>
        <div class="dlg-body">${bodyHtml}</div>
        <div class="dlg-foot">${footHtml}</div>
      </form>`;
    dialog.showModal();
    return $("#dlg-form", dialog);
  }
  const closeDialog = () => dialog.open && dialog.close();

  function openLinkDialog() {
    const ta = $("#f-body");
    const selected = ta.value.slice(ta.selectionStart, ta.selectionEnd);
    const others = (state.posts || []).filter((p) => p.slug !== editor.slug && postStatus(p.data) === "published");
    const form = openDialog(
      "Chèn link",
      `<div class="field"><label class="label" for="l-text">Chữ hiển thị</label><input class="input" id="l-text" value="${esc(selected)}" placeholder="Ví dụ: kênh YouTube của mình" /></div>
       <div class="field"><label class="label" for="l-url">Địa chỉ link</label><input class="input" id="l-url" required placeholder="https://… hoặc chọn bài bên dưới" /></div>
       ${others.length ? `<div class="field"><label class="label">Hoặc link tới bài khác trên blog</label><div class="link-pick">${others
         .map((p) => `<button class="link-btn" type="button" data-url="/${esc(p.slug)}/" data-title="${esc(p.data.title)}">${esc(p.data.title)}</button>`).join("")}</div></div>` : ""}`,
      `<button class="btn" value="cancel" formnovalidate>Hủy</button><button class="btn primary" id="l-ok" type="submit">Chèn link</button>`,
    );
    $$("[data-url]", form).forEach((b) => b.addEventListener("click", () => {
      $("#l-url").value = b.dataset.url;
      if (!$("#l-text").value) $("#l-text").value = b.dataset.title;
    }));
    $(selected ? "#l-url" : "#l-text").focus();
    form.addEventListener("submit", (e) => {
      if (e.submitter?.value === "cancel") return;
      e.preventDefault();
      const url = $("#l-url").value.trim();
      const text = $("#l-text").value.trim() || url;
      closeDialog();
      insertText(`[${text}](${url})`, 1, 1 + text.length);
    });
  }

  // --- YouTube ---
  const youtubeId = (input) => {
    const s = String(input ?? "").trim();
    const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : "";
  };
  const YT_ATTRS =
    'title="Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen';
  const ytIframe = (id, short, pct) => {
    const style = pct < 100 ? ` style="--size:${pct / 100}"` : "";
    return `<iframe${short ? ' class="short"' : ""}${style} src="https://www.youtube-nocookie.com/embed/${id}" ${YT_ATTRS}></iframe>`;
  };

  function editYoutubeAt(index) {
    const ta = $("#f-body");
    YT_RE.lastIndex = 0;
    let m, i = 0;
    while ((m = YT_RE.exec(ta.value))) {
      if (i++ === index) {
        const short = !!m[1];
        openYoutubeDialog({
          url: short ? `https://youtube.com/shorts/${m[3]}` : `https://youtu.be/${m[3]}`,
          short,
          pct: m[2] ? Math.round(parseFloat(m[2]) * 100) : 100,
          range: [m.index, m.index + m[0].length],
        });
        return;
      }
    }
  }

  function openYoutubeDialog(existing) {
    const form = openDialog(
      existing ? "Sửa video YouTube" : "Chèn video YouTube",
      `<div class="field">
         <label class="label" for="yt-url">Link YouTube</label>
         <input class="input" id="yt-url" value="${esc(existing?.url || "")}" placeholder="https://youtu.be/… hoặc link Shorts" required />
         <div class="hint">Không giới hạn dung lượng: đăng video lên YouTube trước (Công khai hoặc <b>Không công khai</b>, không để Riêng tư), rồi dán link vào đây.</div>
       </div>
       <div class="field">
         <label class="checkbox"><input type="checkbox" id="yt-short" ${existing?.short ? "checked" : ""} /> Video dọc (Shorts)</label>
       </div>
       <div class="field">
         <label class="label" for="yt-size">Kích thước trên web</label>
         <div class="range-row">
           <input type="range" id="yt-size" min="30" max="100" step="5" value="${existing?.pct || 100}" />
           <output id="yt-size-out"></output>
         </div>
         <div class="size-presets">
           <button class="btn small" type="button" data-size="50">Nhỏ</button>
           <button class="btn small" type="button" data-size="75">Vừa</button>
           <button class="btn small" type="button" data-size="100">Lớn nhất</button>
         </div>
       </div>
       <div class="yt-stage"><div class="yt-box" id="yt-box"></div><div class="yt-note" id="yt-note"></div></div>
       <div class="error-text" id="yt-err" hidden>Link YouTube chưa đúng.</div>`,
      `${existing ? '<button class="btn danger" type="button" id="yt-remove" style="margin-right:auto">Xóa video</button>' : ""}
       <button class="btn" value="cancel" formnovalidate>Hủy</button>
       <button class="btn primary" type="submit">${existing ? "Cập nhật video" : "Chèn video"}</button>`,
    );
    const url = $("#yt-url");
    const size = $("#yt-size");
    const shortBox = $("#yt-short");
    const update = () => {
      if (/\/shorts\//.test(url.value)) shortBox.checked = true;
      const id = youtubeId(url.value);
      const pct = Number(size.value);
      const short = shortBox.checked;
      $("#yt-size-out").textContent = pct + "%";
      const box = $("#yt-box");
      box.style.width = short ? `${(pct / 100) * 36}%` : `${pct}%`;
      box.style.aspectRatio = short ? "9 / 16" : "16 / 9";
      box.style.backgroundImage = id ? `url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)` : "none";
      const px = short ? Math.round((760 * 9) / 16 * (pct / 100)) : Math.round(960 * (pct / 100));
      $("#yt-note").textContent = `Trên máy tính: rộng khoảng ${px}px · Trên điện thoại: gần hết bề ngang màn hình`;
      $("#yt-err").hidden = !url.value.trim() || !!id;
    };
    url.addEventListener("input", update);
    size.addEventListener("input", update);
    shortBox.addEventListener("change", update);
    $$("[data-size]", form).forEach((b) => b.addEventListener("click", () => { size.value = b.dataset.size; update(); }));
    update();
    if (!existing) url.focus();

    $("#yt-remove")?.addEventListener("click", () => {
      closeDialog();
      replaceRange(existing.range, "");
    });
    form.addEventListener("submit", (e) => {
      if (e.submitter?.value === "cancel") return;
      e.preventDefault();
      const id = youtubeId(url.value);
      if (!id) { $("#yt-err").hidden = false; url.focus(); return; }
      const code = ytIframe(id, shortBox.checked, Number(size.value));
      closeDialog();
      if (existing) replaceRange(existing.range, code);
      else insertBlock(code);
      if (editor.tab === "preview") renderPreview();
      toast(existing ? "Đã cập nhật video." : "Đã chèn video.");
    });
  }

  function replaceRange([from, to], text) {
    const ta = $("#f-body");
    if (editor.tab !== "write") setTab("write");
    ta.focus();
    ta.setSelectionRange(from, to);
    insertText(text);
    if (editor.tab === "preview") renderPreview();
  }

  // --- Ảnh & video: tải lên ---
  async function shrinkImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { return file; }
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const type = file.type === "image/png" ? "image/png" : "image/jpeg";
    let blob = await new Promise((r) => canvas.toBlob(r, type, 0.85));
    // PNG vẫn quá lớn → đổi sang JPEG
    if (blob && blob.size > MAX_UPLOAD_MB * 1048576 && type === "image/png") blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    const name = blob.type === "image/jpeg" ? file.name.replace(/\.png$/i, ".jpg") : file.name;
    return new File([blob], name, { type: blob.type });
  }

  function mediaName(file) {
    const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] || file.type.split("/")[1] || "bin").toLowerCase();
    const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "file";
    return `${base}-${Date.now().toString(36)}.${ext === "jpeg" ? "jpg" : ext}`;
  }

  async function uploadMedia(file, dir, publicDir) {
    const max = dir === MUSIC_DIR ? MAX_MUSIC_MB : MAX_UPLOAD_MB;
    if (file.size > max * 1048576) throw new Error(`File ${fmtSize(file.size)}, vượt quá ${max}MB.`);
    const name = mediaName(file);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const res = await putFile(`${dir}/${name}`, bytesToB64(bytes), `Tải lên: ${name}`);
    const publicPath = `${publicDir}/${name}`;
    localMedia.set(publicPath, URL.createObjectURL(file));
    state.media.unshift({ path: `${dir}/${name}`, public: publicPath, sha: res.content.sha, size: file.size, kind: dir === VIDEOS_DIR ? "video" : dir === MUSIC_DIR ? "audio" : "image" });
    return { publicPath, commit: res.commit.sha };
  }

  function pickerHtml(id, accept, text, multiple = false) {
    return `<label class="drop" id="${id}-drop">
        <input type="file" id="${id}-file" accept="${accept}" hidden ${multiple ? "multiple" : ""} />
        ${text}
      </label>
      <div id="${id}-picked"></div>`;
  }
  function bindPicker(id, onFile, multiple = false) {
    const drop = $(`#${id}-drop`);
    const take = (files) => (multiple ? onFile([...files]) : files[0] && onFile(files[0]));
    $(`#${id}-file`).addEventListener("change", (e) => take(e.target.files));
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      take(e.dataTransfer.files);
    });
  }

  // Chèn ảnh: tải lên mới hoặc chọn trong thư viện. onPick(publicPath, alt) thay cho việc chèn vào bài.
  function openImageDialog(initialFile, onPick) {
    let file = null;
    let chosen = null;
    const images = state.media.filter((m) => m.kind === "image");
    const form = openDialog(
      onPick ? "Chọn ảnh" : "Chèn ảnh",
      `<div class="body-tabs dlg-tabs">
         <button class="body-tab active" type="button" data-pane="up">Tải ảnh lên</button>
         <button class="body-tab" type="button" data-pane="lib">Thư viện (${images.length})</button>
       </div>
       <div data-pane-body="up" style="margin-top:14px">
         ${pickerHtml("img", "image/*", "<strong>Bấm để chọn ảnh</strong> hoặc kéo thả ảnh vào đây<br><span class='hint'>Ảnh lớn sẽ tự thu nhỏ cho web nhẹ hơn.</span>")}
       </div>
       <div data-pane-body="lib" hidden style="margin-top:14px">
         ${images.length ? `<div class="media-grid pick">${images.map((m) => `<button type="button" class="media-item" data-pick="${esc(m.public)}"><img loading="lazy" src="${esc(mediaSrc(m.public))}" alt="" /></button>`).join("")}</div>` : '<p class="hint">Thư viện chưa có ảnh.</p>'}
       </div>
       <div class="field" style="margin-top:14px">
         <label class="label" for="img-alt">Mô tả ảnh</label>
         <input class="input" id="img-alt" placeholder="Ví dụ: Bìa sách Quy luật của muôn đời" />
         <div class="hint">Giúp Google hiểu ảnh và người khiếm thị nghe được nội dung ảnh.</div>
       </div>
       <div id="img-progress"></div>`,
      `<button class="btn" value="cancel" formnovalidate>Hủy</button><button class="btn primary" type="submit" id="img-ok" disabled>${onPick ? "Chọn ảnh" : "Chèn ảnh"}</button>`,
      true,
    );
    $$("[data-pane]", form).forEach((b) => b.addEventListener("click", () => {
      $$("[data-pane]", form).forEach((x) => x.classList.toggle("active", x === b));
      $$("[data-pane-body]", form).forEach((x) => (x.hidden = x.dataset.paneBody !== b.dataset.pane));
    }));
    $$(".media-item img", form).forEach((img) => img.addEventListener("error", mediaFallback, { once: true }));
    $$("[data-pick]", form).forEach((b) => b.addEventListener("click", () => {
      $$("[data-pick]", form).forEach((x) => x.classList.toggle("sel", x === b));
      chosen = b.dataset.pick;
      file = null;
      $("#img-ok").disabled = false;
      if (!$("#img-alt").value) $("#img-alt").value = chosen.split("/").pop().replace(/-[a-z0-9]+\.[^.]+$/, "").replace(/[-_]+/g, " ");
    }));
    const setFile = async (f) => {
      if (!f.type.startsWith("image/")) return toast("File này không phải ảnh.", true);
      file = await shrinkImage(f);
      chosen = null;
      $("#img-picked").innerHTML = `<img class="thumb" src="${URL.createObjectURL(file)}" alt="" /><div class="hint">${fmtSize(file.size)}</div>`;
      $("#img-ok").disabled = false;
      if (!$("#img-alt").value) $("#img-alt").value = f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    };
    bindPicker("img", setFile);
    if (initialFile) setFile(initialFile);
    form.addEventListener("submit", async (e) => {
      if (e.submitter?.value === "cancel") return;
      e.preventDefault();
      if (!file && !chosen) return;
      const ok = $("#img-ok");
      const alt = $("#img-alt").value.trim().replace(/[[\]]/g, "");
      let publicPath = chosen;
      if (file) {
        ok.disabled = true;
        ok.textContent = "Đang tải lên…";
        $("#img-progress").innerHTML = '<div class="progress"><div></div></div>';
        try {
          publicPath = (await uploadMedia(file, IMAGES_DIR, "/images")).publicPath;
        } catch (err) {
          ok.disabled = false;
          ok.textContent = onPick ? "Chọn ảnh" : "Chèn ảnh";
          $("#img-progress").innerHTML = `<div class="error-text">${esc(err.message)}</div>`;
          return;
        }
      }
      closeDialog();
      if (onPick) onPick(publicPath, alt);
      else insertBlock(`![${alt}](${publicPath})`);
      toast(file ? "Đã tải ảnh lên. Nhớ bấm Lưu." : "Đã chọn ảnh. Nhớ bấm Lưu.");
    });
  }

  function openVideoDialog() {
    let file = null;
    const form = openDialog(
      "Tải video nhỏ lên",
      `${pickerHtml("vid", "video/mp4,video/webm", `<strong>Bấm để chọn video</strong> (mp4, dưới ${MAX_UPLOAD_MB}MB)`)}
       <div class="hint" style="margin-top:10px">Video lớn hơn: đăng lên YouTube rồi dùng nút <b>▶ YouTube</b> (không giới hạn dung lượng, xem mượt hơn).</div>
       <div id="vid-progress"></div>`,
      `<button class="btn" value="cancel" formnovalidate>Hủy</button><button class="btn primary" type="submit" id="vid-ok" disabled>Tải lên và chèn</button>`,
    );
    bindPicker("vid", (f) => {
      if (f.size > MAX_UPLOAD_MB * 1024 * 1024) {
        file = null;
        $("#vid-ok").disabled = true;
        $("#vid-picked").innerHTML = `<div class="error-text">Video ${fmtSize(f.size)}, vượt quá ${MAX_UPLOAD_MB}MB. Hãy đăng lên YouTube rồi chèn bằng nút YouTube.</div>`;
        return;
      }
      file = f;
      $("#vid-picked").innerHTML = `<video class="thumb" src="${URL.createObjectURL(f)}" controls muted></video>`;
      $("#vid-ok").disabled = false;
    });
    form.addEventListener("submit", async (e) => {
      if (e.submitter?.value === "cancel") return;
      e.preventDefault();
      if (!file) return;
      const ok = $("#vid-ok");
      ok.disabled = true;
      ok.textContent = "Đang tải lên…";
      $("#vid-progress").innerHTML = '<div class="progress"><div></div></div>';
      try {
        const { publicPath } = await uploadMedia(file, VIDEOS_DIR, "/videos");
        closeDialog();
        insertBlock(`<video src="${publicPath}" controls playsinline></video>`);
        toast("Đã tải video lên. Nhớ bấm lưu bài.");
      } catch (err) {
        ok.disabled = false;
        ok.textContent = "Tải lên và chèn";
        $("#vid-progress").innerHTML = `<div class="error-text">${esc(err.message)}</div>`;
      }
    });
  }

  // ===== Thư viện Media =====
  const usedIn = (m) => (state.posts || []).filter((p) => p.body.includes(m.public) || p.data.image === m.public);

  // Băng cát-xét đọc lại từ kho mỗi lần cần, để không đè lên chỗ vừa sửa ở mục Trang chủ
  const docBang = async () => JSON.parse(b64ToText((await getFile(TAPE_FILE)).content));
  const laNhac = (f) => f.type.startsWith("audio/") || /\.(mp3|m4a)$/i.test(f.name);

  function renderMedia() {
    editor = null;
    const items = state.media.filter((m) => state.mediaFilter === "all" || m.kind === state.mediaFilter);
    const total = state.media.reduce((n, m) => n + (m.size || 0), 0);
    app.innerHTML = shell(
      "media",
      `
      <div id="deploy-slot">${deployHtml()}</div>
      <div class="page-head"><h1>Thư viện Media</h1><button class="btn primary" id="m-upload" type="button">${ICONS.plus}Tải lên</button></div>
      <div class="toolbar-row">
        <div class="tabs">${[["all", "Tất cả"], ["image", "Ảnh"], ["video", "Video"], ["audio", "Nhạc"]]
          .map(([k, l]) => `<button class="tab ${state.mediaFilter === k ? "active" : ""}" data-mf="${k}" type="button">${l}<span class="count">(${k === "all" ? state.media.length : state.media.filter((m) => m.kind === k).length})</span></button>`).join("")}</div>
        <span class="hint">Tổng dung lượng: ${fmtSize(total)}</span>
      </div>
      <div id="m-drop-wrap" hidden style="margin-bottom:16px">${pickerHtml("med", "image/*,video/mp4,video/webm,audio/mpeg,audio/mp4,.mp3,.m4a", "<strong>Bấm để chọn file</strong> hoặc kéo thả nhiều ảnh, video, nhạc (mp3, m4a) vào đây", true)}</div>
      ${items.length
        ? `<div class="media-grid">${items.map((m) => {
            const n = usedIn(m).length;
            return `<button type="button" class="media-item" data-open="${esc(m.path)}">
              ${m.kind === "video" ? `<video muted preload="metadata" src="${esc(mediaSrc(m.public))}"></video>` : m.kind === "audio" ? `<span class="media-nhac" aria-hidden="true">🎵</span>` : `<img loading="lazy" src="${esc(mediaSrc(m.public))}" alt="" />`}
              <span class="media-meta">${esc(m.public.split("/").pop())}<br>${fmtSize(m.size || 0)} ${n ? ` · dùng trong ${n} bài` : m.kind === "audio" ? "" : " · chưa dùng"}</span>
            </button>`;
          }).join("")}</div>`
        : '<div class="card empty">Chưa có file nào.</div>'}`,
    );
    bindShell();
    $$("[data-mf]").forEach((b) => b.addEventListener("click", () => { state.mediaFilter = b.dataset.mf; renderMedia(); }));
    $$(".media-item img, .media-item video").forEach((el) => el.addEventListener("error", mediaFallback, { once: true }));
    $("#m-upload").addEventListener("click", () => { $("#m-drop-wrap").hidden = false; $("#med-file").click(); });
    bindPicker("med", async (files) => {
      let last;
      for (const f0 of files) {
        const isVid = f0.type.startsWith("video/");
        const isAud = laNhac(f0);
        if (isAud && !/\.(mp3|m4a)$/i.test(f0.name)) { toast(`${f0.name}: chỉ nhận nhạc mp3 hoặc m4a.`, true); continue; }
        const f = isVid || isAud ? f0 : await shrinkImage(f0);
        $("#med-picked").innerHTML = `<div class="hint">Đang tải ${esc(f.name)}…</div><div class="progress"><div></div></div>`;
        try {
          last = await uploadMedia(f, isAud ? MUSIC_DIR : isVid ? VIDEOS_DIR : IMAGES_DIR, isAud ? "/music" : isVid ? "/videos" : "/images");
        } catch (e) {
          toast(`${f.name}: ${e.message}`, true);
        }
      }
      if (last) { toast("Đã tải lên."); watchDeploy(last.commit); }
      renderMedia();
    }, true);
    $$("[data-open]").forEach((b) => b.addEventListener("click", () => openMediaDetail(state.media.find((m) => m.path === b.dataset.open))));
  }

  async function openMediaDetail(m) {
    const posts = usedIn(m), nhac = m.kind === "audio";
    let bang = null;
    if (nhac) try { bang = await docBang(); } catch (e) { return toast(e.message, true); }
    const trongBang = nhac && bang.bai.some((b) => b.url === m.public);
    const url = SITE_URL + m.public;
    const form = openDialog(
      m.public.split("/").pop(),
      `${m.kind === "video" ? `<video class="thumb" controls src="${esc(mediaSrc(m.public))}"></video>` : nhac ? `<audio controls preload="metadata" style="width:100%" src="${esc(mediaSrc(m.public))}"></audio>` : `<img class="thumb" src="${esc(mediaSrc(m.public))}" alt="" />`}
       <div class="field" style="margin-top:12px"><label class="label">Đường dẫn</label>
         <div class="row-gap"><input class="input" readonly value="${esc(url)}" id="m-url" /><button class="btn small" type="button" id="m-copy">Sao chép</button></div>
         <div class="hint">Trong bài dùng: <code>${esc(nhac ? `<audio src="${m.public}" controls></audio>` : m.kind === "video" ? `<video src="${m.public}" controls playsinline></video>` : `![mô tả](${m.public})`)}</code></div></div>
       <div class="field"><label class="label">Dung lượng</label>${fmtSize(m.size || 0)}</div>
       <div class="field"><label class="label">Dùng trong</label>${posts.length ? posts.map((p) => `<a href="#/edit/${encodeURIComponent(p.slug)}">${esc(p.data.title)}</a>`).join("<br>") : `<span class="hint">Chưa bài nào dùng.</span>`}</div>
       ${nhac ? `<div class="field"><label class="label">Băng cát-xét ở trang chủ</label>${trongBang ? `<span class="hint">Đang có trong băng. Đổi tên bài hoặc bỏ ra ở mục <a href="#/trang-chu">Trang chủ</a>, ô Góc tuổi thơ.</span>` : `<button class="btn small" type="button" id="m-bang">Cho vào băng cát-xét</button>`}</div>` : ""}`,
      `<button class="btn danger" type="button" id="m-del" style="margin-right:auto">Bỏ vào thùng rác</button><button class="btn" value="cancel" formnovalidate>Đóng</button>`,
      true,
    );
    $("img, video", form)?.addEventListener("error", mediaFallback, { once: true });
    $$("a", form).forEach((a) => a.addEventListener("click", closeDialog));
    $("#m-copy").addEventListener("click", () => { navigator.clipboard?.writeText(url); toast("Đã sao chép đường dẫn."); });
    $("#m-bang")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try {
        const d = await docBang(), ten = m.public.split("/").pop().replace(/\.[^.]+$/, "").replace(/-[a-z0-9]{8}$/, "").replace(/-+/g, " ");
        if (!d.bai.some((b) => b.url === m.public)) d.bai.push({ title: ten.charAt(0).toUpperCase() + ten.slice(1), by: "luuvantuan.com", url: m.public });
        const sha = await commitChanges([{ path: TAPE_FILE, content: JSON.stringify(d, null, 2) + "\n" }], `Băng cát-xét: thêm ${m.public}`);
        closeDialog(); toast("Đã cho vào băng. Sửa tên bài ở mục Trang chủ."); watchDeploy(sha);
      } catch (err) { e.target.disabled = false; toast(err.message, true); }
    });
    $("#m-del").addEventListener("click", async () => {
      if (trongBang) return toast("Bài này đang ở băng cát-xét. Bỏ ra khỏi băng ở mục Trang chủ trước rồi hãy xoá.", true);
      const warn = posts.length ? `\n\nFile đang dùng trong ${posts.length} bài, xoá đi bài sẽ bị mất ảnh/video.` : "";
      if (!confirm(`Bỏ ${m.public} vào thùng rác?${warn}`)) return;
      try {
        const sha = await moveToTrash([m.path], `Xóa file: ${m.public}`);
        await loadAll();
        closeDialog();
        toast("Đã bỏ file vào thùng rác.");
        watchDeploy(sha);
        renderMedia();
      } catch (e) {
        toast(e.message, true);
      }
    });
  }

  // ===== Chủ đề (giống Chuyên mục của WordPress) =====
  const TOPIC_LANGS = [{ code: "vi", label: "Tiếng Việt" }, ...LANGS];
  const postsWithTopic = (key) => (state.posts || []).filter((p) => p.data.tags.includes(key));

  // Dịch tên chủ đề bằng bộ dịch của Chrome. Phải gọi ngay trong cú bấm (Chrome chỉ cho tải gói ngôn ngữ lúc đó).
  const TOPIC_TR = { en: "en", "zh-hans": "zh", "zh-hant": "zh-Hant", es: "es" };
  function topicTranslators() {
    if (!("Translator" in window)) throw new Error("Trình duyệt này chưa có bộ dịch. Hãy dùng Chrome bản mới trên máy tính, hoặc tự gõ tên.");
    return Object.fromEntries(Object.entries(TOPIC_TR).map(([code, target]) => {
      const p = Translator.create({ sourceLanguage: "vi", targetLanguage: target });
      p.catch(() => {});
      return [code, p];
    }));
  }
  const trError = (e) => (/user gesture/i.test(e.message) ? "Chrome đang tải gói ngôn ngữ, bấm nút Dịch thêm một lần." : e.message);
  const capital = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

  async function translateMissingTopics(button) {
    let translators;
    try { translators = topicTranslators(); } catch (e) { return toast(e.message, true); }
    button.disabled = true;
    let count = 0, failed = "";
    for (const [code, creating] of Object.entries(translators)) {
      try {
        const translator = await creating;
        for (const t of state.topicData) {
          if (t.names[code] || !t.names.vi) continue;
          t.names[code] = capital(await translator.translate(t.names.vi));
          count++;
        }
      } catch (e) {
        failed = trError(e);
      }
    }
    button.disabled = false;
    if (!count) return toast(failed || "Không còn tên nào thiếu.", !!failed);
    try {
      const res = await saveTopics("Dịch tên chủ đề còn thiếu");
      watchDeploy(res.commit.sha);
      toast(failed ? `Đã dịch ${count} tên. ${failed}` : `Đã dịch và lưu ${count} tên. Bấm Sửa nếu muốn chỉnh.`);
    } catch (e) {
      toast(e.message, true);
    }
    renderTopics();
  }

  function renderTopics() {
    editor = null;
    app.innerHTML = shell(
      "topics",
      `
      <div id="deploy-slot">${deployHtml()}</div>
      <div class="page-head"><h1>Chủ đề</h1><button class="btn" id="topics-translate" type="button">🌐 Dịch tên còn thiếu</button></div>
      <div class="topics-grid">
        <div class="card side-card">
          <h3>Thêm chủ đề mới</h3>
          <form id="topic-form">${topicFields()}
            <button class="btn primary" type="submit" style="margin-top:12px">Thêm chủ đề</button>
          </form>
        </div>
        <div class="card">
          ${state.topicData.length
            ? `<table class="post-table">
            <thead><tr><th>Tên</th><th>Các ngôn ngữ khác</th><th>Số bài</th></tr></thead>
            <tbody>${state.topicData.map((t, i) => `
              <tr>
                <td><b>${esc(t.names.vi || t.key)}</b>${t.description ? `<div class="post-desc">${esc(t.description)}</div>` : ""}
                  <div class="row-actions"><button class="link-btn" type="button" data-tedit="${i}">Sửa</button><button class="link-btn danger" type="button" data-tdel="${i}">Xóa</button></div></td>
                <td><div class="chips">${LANGS.map((l) => t.names[l.code] ? `<span class="chip" title="${esc(l.label)}">${esc(t.names[l.code])}</span>` : `<span class="chip missing" title="${esc(l.label)}: chưa có tên, đang dùng tên tiếng Việt">${l.short} ?</span>`).join("")}</div></td>
                <td><a href="#/posts" data-tfilter="${esc(t.key)}">${postsWithTopic(t.key).length}</a></td>
              </tr>`).join("")}</tbody></table>`
            : '<div class="empty">Chưa có chủ đề nào.</div>'}
        </div>
      </div>`,
    );
    bindShell();
    bindTopicFields($("#topic-form"));
    $("#topics-translate").addEventListener("click", (e) => translateMissingTopics(e.currentTarget));
    $("#topic-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const t = readTopicFields($("#topic-form"));
      if (state.topicData.some((x) => x.key.toLowerCase() === t.key.toLowerCase() || (x.names.vi || "").toLowerCase() === t.names.vi.toLowerCase()))
        return toast("Đã có chủ đề này.", true);
      try {
        state.topicData.push(t);
        const res = await saveTopics(`Thêm chủ đề: ${t.names.vi}`);
        watchDeploy(res.commit.sha);
        toast("Đã thêm chủ đề.");
        renderTopics();
      } catch (err) {
        state.topicData = state.topicData.filter((x) => x !== t);
        toast(err.message, true);
      }
    });
    $$("[data-tfilter]").forEach((a) => a.addEventListener("click", () => { state.topic = a.dataset.tfilter; state.filter = "all"; }));
    $$("[data-tedit]").forEach((b) => b.addEventListener("click", () => editTopic(Number(b.dataset.tedit))));
    $$("[data-tdel]").forEach((b) => b.addEventListener("click", () => deleteTopic(Number(b.dataset.tdel))));
  }

  function topicFields(t = null) {
    return `${TOPIC_LANGS.map((l) => `
        <div class="field"><label class="label" for="tn-${l.code}">${esc(l.label)}${l.code === "vi" ? " *" : ""}</label>
          <div class="row-gap" style="margin-top:0"><input class="input" id="tn-${l.code}" value="${esc(t?.names?.[l.code] || "")}" ${l.code === "vi" ? "required" : `placeholder="Để trống: dùng tên tiếng Việt"`} />
          ${l.code === "zh-hant" ? '<button class="btn small" type="button" data-hant title="Chuyển từ tên 简体">简→繁</button>' : ""}</div>
        </div>`).join("")}
      <button class="btn small" type="button" data-tr-topic>🌐 Dịch từ tên tiếng Việt</button>
      <div class="field"><label class="label" for="tn-desc">Mô tả (không bắt buộc)</label><textarea class="textarea" id="tn-desc" rows="2">${esc(t?.description || "")}</textarea></div>`;
  }
  function bindTopicFields(root) {
    $("[data-tr-topic]", root)?.addEventListener("click", async (event) => {
      const source = $("#tn-vi", root).value.trim();
      if (!source) return toast("Nhập tên tiếng Việt trước.", true);
      const button = event.currentTarget;
      let translators;
      try { translators = topicTranslators(); } catch (e) { return toast(e.message, true); }
      button.disabled = true;
      for (const [code, creating] of Object.entries(translators)) {
        try {
          $(`#tn-${code}`, root).value = capital(await (await creating).translate(source));
        } catch (e) {
          toast(trError(e), true);
        }
      }
      button.disabled = false;
    });
    $("[data-hant]", root)?.addEventListener("click", async () => {
      const src = $("#tn-zh-hans", root).value.trim();
      if (!src) return toast("Nhập tên 简体 trước.", true);
      try { $("#tn-zh-hant", root).value = (await hantConverter())(src); } catch (e) { toast(e.message, true); }
    });
  }
  function readTopicFields(root, key) {
    const names = {};
    for (const l of TOPIC_LANGS) {
      const v = $(`#tn-${l.code}`, root).value.trim();
      if (v) names[l.code] = v;
    }
    return { key: key || names.vi, description: $("#tn-desc", root).value.trim(), names };
  }

  function editTopic(i) {
    const t = state.topicData[i];
    const form = openDialog(
      `Sửa chủ đề: ${t.names.vi || t.key}`,
      `${topicFields(t)}<div class="hint">Đổi tên không ảnh hưởng tới bài viết: bài vẫn giữ chủ đề này.</div>`,
      `<button class="btn" value="cancel" formnovalidate>Hủy</button><button class="btn primary" type="submit">Lưu</button>`,
    );
    bindTopicFields(form);
    form.addEventListener("submit", async (e) => {
      if (e.submitter?.value === "cancel") return;
      e.preventDefault();
      const old = state.topicData[i];
      state.topicData[i] = readTopicFields(form, old.key);
      try {
        const res = await saveTopics(`Sửa chủ đề: ${state.topicData[i].names.vi}`);
        watchDeploy(res.commit.sha);
        closeDialog();
        toast("Đã lưu chủ đề.");
        renderTopics();
      } catch (err) {
        state.topicData[i] = old;
        toast(err.message, true);
      }
    });
  }

  async function deleteTopic(i, options = {}) {
    const { render = true, onDeleted = null } = options;
    const t = state.topicData[i];
    const used = postsWithTopic(t.key);
    const msg = used.length
      ? `Chủ đề "${t.names.vi || t.key}" đang gắn với ${used.length} bài:\n${used.map((p) => "• " + p.data.title).join("\n")}\n\nGỡ chủ đề khỏi các bài này rồi bỏ vào thùng rác? Khôi phục thì chủ đề được gắn lại.`
      : `Bỏ chủ đề "${t.names.vi || t.key}" vào thùng rác?`;
    if (!confirm(msg)) return;
    try {
      // Một commit cho cả việc: gỡ khỏi bài, bỏ khỏi danh sách, cất bản cũ vào thùng rác
      const sha = await moveToTrash([], `Xóa chủ đề: ${t.names.vi || t.key}`, (dir) => [
        ...used.map((p) => ({ path: p.path, content: serializePost({ ...p, data: { ...p.data, tags: p.data.tags.filter((x) => x !== t.key) } }) })),
        { path: TOPICS_FILE, content: JSON.stringify(state.topicData.filter((x) => x !== t), null, 2) + "\n" },
        { path: `${dir}/chu-de.json`, content: JSON.stringify({ chuDe: t, viTri: i, bai: used.map((p) => p.path) }, null, 2) + "\n" },
      ]);
      await Promise.all([loadAll(), loadTopics()]);
      watchDeploy(sha);
      if (state.topic === t.key) state.topic = "";
      toast("Đã bỏ chủ đề vào thùng rác.");
      if (onDeleted) onDeleted();
      if (render) renderTopics();
    } catch (err) {
      toast(err.message, true);
      await loadTopics();
      if (render) renderTopics();
    }
  }

  // ===== Mục Thùng rác =====
  function renderTrash() {
    editor = null;
    const dot = new Map(); for (const f of state.rac || []) dot.set(f.luc, [...(dot.get(f.luc) || []), f]);
    const loai = (f) => (f.cu === "chu-de.json" ? "Chủ đề" : f.cu.startsWith(POSTS_DIR + "/") ? "Bài viết" : f.cu.startsWith(DICH_DIR + "/") ? `Bản ${langLabel(f.cu.split("/")[3])}` : f.cu.startsWith(VIDEOS_DIR) ? "Video" : f.cu.startsWith(MUSIC_DIR) ? "Nhạc" : f.cu.startsWith(IMAGES_DIR) ? "Ảnh" : "File");
    const ten = (f) => f.cu.split("/").pop().replace(/\.mdx?$/, "");
    app.innerHTML = shell("rac", `<div id="deploy-slot">${deployHtml()}</div><div class="page-head"><h1>Thùng rác</h1></div>
      <p class="hint">Bài viết, bản dịch, ảnh, video, nhạc, chủ đề đã xoá. Ô trang chủ đã xoá nằm ở cuối mục <a href="#/trang-chu">Trang chủ</a>; món hàng, bot, khách ở <a href="/admin/tu-dong/#/thung-rac">Tự động hoá → Thùng rác</a>.</p>
      ${dot.size ? [...dot].map(([luc, fs]) => `<div class="card" style="padding:12px 16px;margin-bottom:10px;display:flex;gap:12px;justify-content:space-between;align-items:center;flex-wrap:wrap" data-luc="${luc}">
        <div style="min-width:0;flex:1">${fs.map((f) => `<div style="overflow-wrap:anywhere">${loai(f)}: <b data-ten="${esc(f.path)}">${esc(ten(f))}</b></div>`).join("")}<span class="hint">Xoá ${new Date(luc).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</span></div>
        <button class="btn" type="button" data-kp="${luc}">Khôi phục</button></div>`).join("") : `<div class="card empty">Thùng rác trống.</div>`}`);
    bindShell();
    // Tên thật của bài và chủ đề đọc sau, trang hiện ngay
    for (const f of (state.rac || []).filter((x) => /\.(mdx?|json)$/.test(x.cu)).slice(0, 40)) getFile(f.path).then((x) => {
      const t = b64ToText(x.content), n = f.cu === "chu-de.json" ? JSON.parse(t).chuDe.names?.vi || JSON.parse(t).chuDe.key : parsePost(t).data.title, el = $(`[data-ten="${CSS.escape(f.path)}"]`); if (el && n) el.textContent = n;
    }).catch(() => {});
    $$("[data-kp]").forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Đang lấy lại…";
      try { await restoreTrash(dot.get(Number(b.dataset.kp))); toast("Đã khôi phục."); } catch (e) { toast(e.message, true); }
      if (location.hash === "#/thung-rac") renderTrash();
    }));
  }
  async function restoreTrash(fs) {
    const now = await treeNow(), changes = [];
    for (const f of fs) {
      if (f.cu === "chu-de.json") {
        const { chuDe, viTri, bai } = JSON.parse(b64ToText((await getFile(f.path)).content));
        await Promise.all([loadAll(), loadTopics()]);
        if (state.topicData.some((t) => t.key === chuDe.key)) throw new Error("Đang có một chủ đề trùng tên, đổi tên chủ đề đó trước rồi khôi phục.");
        const ds = [...state.topicData]; ds.splice(viTri ?? ds.length, 0, chuDe);
        changes.push({ path: TOPICS_FILE, content: JSON.stringify(ds, null, 2) + "\n" });
        for (const p of state.posts.filter((p) => bai.includes(p.path) && !p.data.tags.includes(chuDe.key))) changes.push({ path: p.path, content: serializePost({ ...p, data: { ...p.data, tags: [...p.data.tags, chuDe.key] } }) });
      } else {
        if (now[f.cu]) throw new Error(`Đang có một file cùng đường dẫn (${f.cu.split("/").pop()}). Đổi đường dẫn file đó trước rồi khôi phục.`);
        // Bài gắn chủ đề đã bị xoá thì web không dựng được: gỡ chủ đề đó ra
        const la = f.cu.startsWith(POSTS_DIR + "/") && parsePost(b64ToText((await getFile(f.path)).content)), tags = la && la.data.tags.filter((t) => state.topics.includes(t));
        changes.push(la && tags.length !== la.data.tags.length ? { path: f.cu, content: serializePost({ ...la, data: { ...la.data, tags } }) } : { path: f.cu, sha: f.sha });
      }
      changes.push({ path: f.path, delete: true });
    }
    const sha = await commitChanges(changes, "Khôi phục từ thùng rác");
    await Promise.all([loadAll(), loadTopics()]); watchDeploy(sha);
  }

  // ===== Lịch sử sửa (Revisions) =====
  function diffLines(a, b) {
    const A = a.split("\n"), B = b.split("\n");
    if (A.length * B.length > 2_000_000) return null;
    const n = A.length, m = B.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push([" ", A[i]]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(["-", A[i++]]);
      else out.push(["+", B[j++]]);
    }
    while (i < n) out.push(["-", A[i++]]);
    while (j < m) out.push(["+", B[j++]]);
    return out;
  }

  async function openRevisions() {
    const path = editor.original.path;
    const form = openDialog("Lịch sử sửa", '<p class="hint">Đang tải…</p>', '<button class="btn" value="cancel" formnovalidate>Đóng</button>', true);
    let commits;
    try {
      commits = await gh(`/repos/${OWNER}/${REPO}/commits?sha=${BRANCH}&path=${encodeURIComponent(path)}&per_page=30`);
    } catch (e) {
      $(".dlg-body", form).innerHTML = `<p class="error-text">${esc(e.message)}</p>`;
      return;
    }
    $(".dlg-body", form).innerHTML = `
      <div class="rev-grid">
        <ul class="rev-list">${commits.map((c, i) => `<li><button type="button" class="link-btn" data-rev="${c.sha}">${fmtTime(c.commit.author.date)}${i === 0 ? " (hiện tại)" : ""}</button><span>${esc(c.commit.message.split("\n")[0])}</span></li>`).join("")}</ul>
        <div class="rev-view" id="rev-view"><p class="hint">Chọn một bản ở bên trái để so sánh với nội dung đang sửa.</p></div>
      </div>`;
    $$("[data-rev]", form).forEach((b) => b.addEventListener("click", async () => {
      $$("[data-rev]", form).forEach((x) => x.classList.toggle("sel", x === b));
      const view = $("#rev-view");
      view.innerHTML = '<p class="hint">Đang tải…</p>';
      try {
        const file = await getFile(path, b.dataset.rev);
        const old = b64ToText(file.content);
        const cur = serializePost(editor.post);
        const d = diffLines(old, cur);
        const changed = d ? d.filter((x) => x[0] !== " ").length : -1;
        view.innerHTML = `
          <div class="row-gap" style="margin-bottom:10px"><b>${changed === 0 ? "Giống hệt nội dung đang sửa." : "Đỏ: có trong bản cũ · Xanh: có trong bản đang sửa"}</b><span class="grow"></span>
            <button class="btn small primary" type="button" id="rev-restore">Khôi phục bản này</button></div>
          <pre class="diff">${d ? d.map(([t, l]) => `<span class="d${t === "+" ? "add" : t === "-" ? "del" : ""}">${esc(t + " " + l)}</span>`).join("\n") : esc(old)}</pre>`;
        $("#rev-restore").addEventListener("click", () => {
          loadIntoEditor(parsePost(old));
          closeDialog();
          toast("Đã đưa bản cũ vào trình soạn. Bấm lưu để áp dụng.");
        });
      } catch (e) {
        view.innerHTML = `<p class="error-text">${esc(e.message)}</p>`;
      }
    }));
  }

  // ===== Bản dịch =====
  async function hantConverter() {
    if (!window.OpenCC) {
      await new Promise((ok, fail) => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/opencc-js@1.0.5/dist/umd/cn2t.js";
        s.onload = ok;
        s.onerror = () => fail(new Error("Không tải được bộ chuyển chữ."));
        document.head.append(s);
      });
    }
    return OpenCC.Converter({ from: "cn", to: "tw" });
  }

  async function convertFromHans() {
    const f = state.trans[editor.slug]?.["zh-hans"];
    if (!f) return;
    if ($("#f-body").value.trim() && !confirm("Thay nội dung hiện tại bằng bản chuyển từ 简体?")) return;
    toast("Đang chuyển 简体 → 繁體…");
    try {
      const conv = await hantConverter();
      const file = await getFile(f.path);
      const src = parsePost(b64ToText(file.content));
      loadIntoEditor({
        data: { ...src.data, title: conv(src.data.title), description: conv(src.data.description), seoTitle: conv(src.data.seoTitle), keyword: conv(src.data.keyword) },
        body: conv(src.body),
        extra: src.extra,
      });
      toast("Đã chuyển xong. Đọc lại rồi bấm lưu.");
    } catch (e) {
      toast(e.message, true);
    }
  }

  async function removeTranslation() {
    const f = state.trans[editor.slug]?.[editor.lang];
    if (!f || !confirm(`Bỏ bản ${langLabel(editor.lang)} của bài này vào thùng rác?`)) return;
    try {
      const sha = await moveToTrash([f.path], `Xóa bản dịch ${editor.lang}: ${editor.base.data.title}`);
      clearAutosave(editor.lang, editor.slug);
      await loadAll();
      watchDeploy(sha);
      toast("Đã bỏ bản dịch vào thùng rác.");
      editor = null;
      location.hash = `#/edit/${encodeURIComponent(f.path.split("/").pop().replace(/\.mdx?$/, ""))}`;
    } catch (e) {
      toast(e.message, true);
    }
  }

  // ===== Lưu bài =====
  async function save(asDraft) {
    if (editor.saving) return;
    editor.sync();
    const p = editor.post;
    if (!p.data.title.trim()) { toast("Bài cần có tiêu đề.", true); $("#f-title").focus(); return; }
    if (!editor.isTr) {
      if (!editor.slug) { toast("Đường dẫn chưa hợp lệ.", true); $("#f-slug").focus(); return; }
      // Bài nằm ngay sau tên miền nên không được trùng tên với trang có sẵn.
      if (editor.isNew && ["blog", "admin", "tag", "en", "zh-hans", "zh-hant", "es", "404", "images", "videos"].includes(editor.slug)) {
        toast(`Đường dẫn "${editor.slug}" trùng với trang có sẵn. Hãy đổi đường dẫn khác.`, true); $("#f-slug").focus(); return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data.date)) { toast("Hãy chọn ngày đăng.", true); $("#f-date").focus(); return; }
    }
    if (!asDraft && !p.body.trim()) { toast("Bài chưa có nội dung.", true); return; }

    p.data.title = p.data.title.trim();
    if (!editor.isTr) p.data.draft = asDraft;
    const path = editor.isTr
      ? editor.original?.path || `${DICH_DIR}/${editor.lang}/${editor.slug}.md`
      : editor.isNew ? `${POSTS_DIR}/${editor.slug}.md` : editor.original.path;
    const btns = $$(".editor-head .btn");
    btns.forEach((b) => (b.disabled = true));
    editor.saving = true;
    const s = $("#save-state");
    s.textContent = "Đang lưu…";
    try {
      if (!editor.isTr && editor.isNew && (state.posts.some((x) => x.slug === editor.slug) || (await fileExists(path)))) {
        throw new Error("Đã có bài khác dùng đường dẫn này. Hãy đổi đường dẫn.");
      }
      const text = serializePost(p, editor.isTr);
      const future = !editor.isTr && p.data.date > today();
      const verb = editor.isTr
        ? `${editor.original ? "Sửa" : "Thêm"} bản dịch ${editor.lang}`
        : editor.isNew ? (asDraft ? "Bài mới (nháp)" : future ? "Hẹn giờ bài mới" : "Bài mới") : asDraft ? "Lưu nháp" : "Cập nhật bài";
      const res = await putFile(path, textToB64(text), `${verb}: ${editor.isTr ? editor.base.data.title : p.data.title}`, editor.original?.sha);
      clearAutosave(editor.lang, editor.isNew ? "" : editor.slug);
      editor.saved = text;
      editor.saving = false;
      watchDeploy(res.commit.sha);
      let hash;
      if (editor.isTr) {
        (state.trans[editor.slug] ||= {})[editor.lang] = { path, sha: res.content.sha };
        toast("Đã lưu bản dịch.");
        hash = `#/dich/${editor.lang}/${encodeURIComponent(editor.slug)}`;
      } else {
        const wasPublished = editor.original && !editor.original.data.draft;
        const saved = { slug: editor.isNew ? editor.slug : editor.original.slug, path, sha: res.content.sha, ...structuredClone(p) };
        state.posts = sortPosts([saved, ...state.posts.filter((x) => x.path !== path)]);
        toast(asDraft ? "Đã lưu nháp." : future ? `Đã lên lịch: bài tự hiện ngày ${fmtDate(p.data.date)}.` : wasPublished ? "Đã cập nhật bài." : "Đã đăng bài! Web cập nhật sau 1–2 phút.");
        hash = `#/edit/${encodeURIComponent(saved.slug)}`;
      }
      const tab = editor.tab;
      if (location.hash !== hash) {
        skipNextRoute = true;
        location.hash = hash;
      }
      await (editor.isTr ? renderEditor(editor.slug, editor.lang) : renderEditor(hash.split("/").pop() && decodeURIComponent(hash.split("/").pop())));
      if (tab === "preview") setTab("preview");
    } catch (e) {
      editor.saving = false;
      btns.forEach((b) => (b.disabled = false));
      s.textContent = "● Chưa lưu";
      if (e.status === 409 || (e.status === 422 && /sha/i.test(e.message))) {
        toast("Bài đã bị sửa ở nơi khác. Tải lại trang để lấy bản mới nhất (bản của bạn đã được tự lưu trên máy).", true);
      } else {
        toast(e.message, true);
      }
    }
  }

  // ===== Bảo mật =====
  async function renderSecurity() {
    editor = null;
    app.innerHTML = shell("security", '<div class="loading">Đang tải…</div>');
    const [{ data: f }, st] = await Promise.all([sb.auth.mfa.listFactors(), api("/_status").catch(() => ({}))]);
    const totp = (f?.totp || []).filter((x) => x.status === "verified");
    app.innerHTML = shell(
      "security",
      `
      <div class="page-head"><h1>Bảo mật</h1></div>
      <div class="dash-grid">
        <div class="card side-card">
          <h3>Tài khoản</h3>
          <p>🔒 ${esc(state.email)}</p>
          <h3 style="margin-top:18px">Đổi mật khẩu</h3>
          <form id="pw-form">
            <input class="input" id="pw1" type="password" autocomplete="new-password" placeholder="Mật khẩu mới (ít nhất 10 ký tự)" minlength="10" required />
            <input class="input" id="pw2" type="password" autocomplete="new-password" placeholder="Nhập lại mật khẩu mới" required style="margin-top:8px" />
            <button class="btn primary" type="submit" style="margin-top:8px">Đổi mật khẩu</button>
          </form>
        </div>
        <div class="card side-card">
          <h3>Bảo mật 2 lớp (Google Authenticator)</h3>
          ${totp.length
            ? `<p><span class="pill published">Đang bật</span> từ ${fmtTime(totp[0].created_at)}</p>
               <p class="hint">Mỗi lần đăng nhập cần mật khẩu và mã 6 số trên điện thoại. Không tắt được tính năng này, chỉ có thể chuyển sang điện thoại mới.</p>
               <button class="btn" id="mfa-move" type="button">Chuyển sang điện thoại mới</button>`
            : '<p><span class="pill draft">Chưa bật</span></p>'}
        </div>
        <div class="card side-card">
          <h3>Kết nối GitHub</h3>
          <p>${st.hasToken ? '<span class="pill published">Đã kết nối</span> ' + (st.source === "secret" ? "Token cất trong Secrets của Supabase, không nằm trên trình duyệt." : st.secretBad ? "Token trong Secrets chưa đúng (không ghi được vào repo), đang dùng tạm token cũ. Kiểm lại theo các bước bên dưới." : "Token đang ở chỗ cũ, nên chuyển sang Secrets của Supabase (xem bên dưới).") : '<span class="pill draft">Chưa kết nối</span>'}</p>
          <details><summary>Thay GitHub token (khi token hết hạn)</summary>${githubTokenSteps()}</details>
        </div>
        <div class="card side-card">
          <h3>Phiên đăng nhập</h3>
          <p class="hint" style="margin-top:0">Lỡ đăng nhập trên máy lạ? Đăng xuất ở mọi nơi, kể cả máy này.</p>
          <button class="btn danger" id="out-all" type="button">Đăng xuất khỏi mọi thiết bị</button>
        </div>
      </div>`,
    );
    bindShell();
    $("#pw-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const a = $("#pw1").value, b = $("#pw2").value;
      if (a !== b) return toast("Hai mật khẩu không giống nhau.", true);
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) return toast(error.message, true);
      e.target.reset();
      toast("Đã đổi mật khẩu.");
    });
    $("#mfa-move")?.addEventListener("click", () => renderMfaEnroll(totp[0].id));
    $("#out-all").addEventListener("click", async () => {
      if (!confirm("Đăng xuất khỏi mọi thiết bị?")) return;
      await sb.auth.signOut({ scope: "global" });
      renderLogin();
    });
  }

  // ===== Điều hướng =====
  let skipNextRoute = false;
  let currentHash = location.hash;
  const confirmLeave = () => !isDirty() || confirm("Bài đang sửa chưa được lưu (đã tự lưu trên máy này). Rời đi?");

  window.addEventListener("beforeunload", (e) => {
    if (isDirty()) { writeAutosave(); e.preventDefault(); e.returnValue = ""; }
  });
  window.addEventListener("hashchange", () => {
    if (skipNextRoute) { skipNextRoute = false; currentHash = location.hash; return; }
    if (editor && !confirmLeave()) {
      skipNextRoute = true;
      location.hash = currentHash;
      return;
    }
    currentHash = location.hash;
    route();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && editor) {
      e.preventDefault();
      save(editor.isTr ? false : editor.original ? editor.original.data.draft : true);
    }
  });

  function route() {
    if (!state.ready) return renderLogin();
    closeDialog();
    const h = location.hash.replace(/^#/, "") || "/";
    let m;
    if (h === "/new") return renderEditor(null);
    if ((m = h.match(/^\/new\/copy\/(.+)$/))) return renderEditor(null, "vi", decodeURIComponent(m[1]));
    if ((m = h.match(/^\/edit\/(.+)$/))) return renderEditor(decodeURIComponent(m[1]));
    if ((m = h.match(/^\/dich\/([a-z-]+)\/(.+)$/)) && LANGS.some((l) => l.code === m[1])) return renderEditor(decodeURIComponent(m[2]), m[1]);
    if ((m = h.match(/^\/posts(?:\?(\w+))?$/))) {
      if (m[1]) state.filter = m[1];
      return renderList();
    }
    if (h === "/media") return renderMedia();
    if (h === "/topics") return renderTopics();
    if (h === "/trang-chu") { editor = null; return trangChu.mo(); }
    if (/^\/sua-chu(\/|$)/.test(h)) { editor = null; return suaChu.mo(); }
    if (h === "/thung-rac") return renderTrash();
    if (h === "/huong-dan") { editor = null; app.innerHTML = shell("huongdan", window.HUONG_DAN_ADMIN.trang); bindShell(); return window.HUONG_DAN_ADMIN.gan(app); }
    if (h === "/security") return renderSecurity();
    if (h === "/settings") return location.replace("#/trang-chu"); // link cũ
    if (h === "/luu-but") return renderGuestbook();
    if (h === "/hoc-vien") return renderStudents();
    return renderDashboard();
  }

  // ===== Học viên (web học truongxua.luuvantuan.com): ai đang học khoá nào, bài nào. Supabase chỉ trả cho admin đã đủ 2 lớp. =====
  async function renderStudents() {
    editor = null;
    app.innerHTML = shell(
      "hocvien",
      `
      <div class="page-head"><h1>Học viên</h1><a class="btn" href="https://truongxua.luuvantuan.com" target="_blank" rel="noopener">Mở trang học</a></div>
      <p class="hint">Ai đang học khoá nào, bài nào trên truongxua.luuvantuan.com. Ghi từ ngày 24/12/2026: mỗi lần học viên đã đăng nhập mở một bài. Bấm vào tên để xem số Zalo, Facebook và các bài. Học viên đã xác nhận email tự vào danh sách khách của Tự động hoá, nhãn thanh-vien-hoc.</p>
      <div id="hv-list"><p class="hint">Đang tải…</p></div>`,
    );
    bindShell();
    const [{ data, error }, lh] = await Promise.all([sb.rpc("hoc_xem_hoc_vien"), sb.rpc("hoc_lien_he")]);
    const contact = new Map((lh.data || []).map((r) => [r.user_id, r])); // số Zalo, Facebook học viên tự khai khi đăng ký
    const box = $("#hv-list");
    if (!box) return;
    if (error) { box.innerHTML = `<p class="hint">Không đọc được: ${esc(error.message)}</p>`; return; }
    if (!data.length) { box.innerHTML = '<div class="empty">Chưa có dữ liệu. Tài khoản này cần quyền quản trị và đã nhập mã Authenticator.</div>'; return; }
    const at = (iso) => new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
    // Tên bài dạng "Khoá 12 · Tên khoá · Bài 3: Tên bài"
    const split = (r) => {
      const a = String(r.title || r.slug).split(" · ");
      return a.length >= 3 ? { course: a[1], lesson: a.slice(2).join(" · ") } : { course: "Khác", lesson: r.title || r.slug };
    };
    const contactLinks = (c) => !c ? "" : [
      c.phone && `<a href="https://zalo.me/${encodeURIComponent(c.phone.replace(/^\+/, ""))}" target="_blank" rel="noopener">Zalo ${esc(c.phone)}</a>`,
      /^https:\/\/www\.facebook\.com\//.test(c.facebook || "") && `<a href="${esc(c.facebook)}" target="_blank" rel="noopener">Facebook</a>`,
      c.nhan_tin ? "đồng ý nhận email" : "chưa đồng ý nhận email",
    ].filter(Boolean).join(" · ") + " · ";
    const users = new Map();
    for (const r of data) {
      if (!users.has(r.user_id)) users.set(r.user_id, { ...r, rows: [] });
      if (r.slug) users.get(r.user_id).rows.push({ ...r, ...split(r) });
    }
    const list = [...users.values()];
    const week = Date.now() - 7 * 864e5;
    const active = list.filter((u) => u.rows[0] && Date.parse(u.rows[0].last_at) > week).length;
    box.innerHTML = `<p><b>${list.length}</b> tài khoản · <b>${active}</b> người có học trong 7 ngày qua</p>` + list
      .map((u) => {
        const courses = new Map();
        for (const r of u.rows) courses.set(r.course, [...(courses.get(r.course) || []), r]);
        const last = u.rows[0];
        return `
        <details class="card lb-item">
          <summary class="lb-top"><b>${esc(u.full_name || u.email || "(chưa có tên)")}</b>${u.is_admin ? '<span class="lb-tag">Quản trị</span>' : ""}<span class="hint">${last ? `${esc(last.course)} · ${esc(last.lesson)} · ${esc(at(last.last_at))}` : "Chưa mở bài nào"}</span></summary>
          <p class="lb-contact">${contactLinks(contact.get(u.user_id))}${esc(u.email || "")} · đăng ký ${esc(at(u.joined_at))} · ${u.rows.length} bài đã mở</p>
          ${[...courses]
            .map(([name, rows]) => `<h3>${esc(name)} (${rows.length} bài)</h3><ul class="mini-list">${rows
              .map((r) => `<li><a href="https://truongxua.luuvantuan.com/posts/${encodeURIComponent(r.slug)}/" target="_blank" rel="noopener">${esc(r.lesson)}</a><span>${esc(at(r.last_at))}${r.times > 1 ? ` · ${r.times} lần` : ""}</span></li>`)
              .join("")}</ul>`)
            .join("")}
        </details>`;
      })
      .join("");
  }

  // ===== Lưu bút (bảng luu_but; quyền duyệt do Supabase kiểm bằng is_admin()) =====
  async function refreshLbCount() {
    const { count, error } = await sb.from("luu_but").select("id", { count: "exact", head: true }).eq("approved", false);
    if (error) return;
    state.lbPending = count || 0;
    const el = $("#lb-count");
    for (const b of [el, $("#nav-mini .nav-badge")]) if (b) { b.textContent = state.lbPending || ""; b.hidden = !state.lbPending; }
    const dash = $("#lb-dash");
    if (dash) dash.querySelector("b").textContent = state.lbPending;
  }

  // Gửi thư lưu bút: hàm Supabase "luu-but" gửi qua SMTP, kiểm admin bằng token đăng nhập.
  const LB_MAIL_API = SB_URL + "/functions/v1/luu-but/gui-thu";
  async function guestbookMail(payload) {
    const { data } = await sb.auth.getSession();
    const token = data.session && data.session.access_token;
    if (!token) throw new Error("Phiên đăng nhập hết hạn, anh đăng nhập lại.");
    let res;
    try {
      res = await fetch(LB_MAIL_API, { method: "POST", headers: { Authorization: "Bearer " + token, apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    } catch { throw new Error("Không kết nối được máy gửi thư."); }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || "Gửi không được (" + res.status + ").");
    return j;
  }

  function bindGuestbookMail(box) {
    const panel = box.querySelector(".lb-bulk");
    if (!panel) return;
    const count = panel.querySelector("#lb-bulk-count");
    const status = panel.querySelector("#lb-bulk-status");
    const btn = panel.querySelector("#lb-bulk-send");
    let total = 0;
    panel.addEventListener("toggle", async () => {
      if (!panel.open) return;
      count.textContent = "Đang đếm người nhận…";
      try {
        const r = await guestbookMail({ kind: "preview" });
        total = r.total;
        count.innerHTML = `Sẽ gửi tới <b>${r.total}</b> người.` + (r.total > r.max ? ` Mỗi lần gửi tối đa ${r.max} người (giới hạn của Gmail), phần còn lại gửi lần sau.` : "");
      } catch (e) { count.textContent = e.message; }
    });
    btn.addEventListener("click", async () => {
      const subject = panel.querySelector("#lb-bulk-sub").value.trim();
      const body = panel.querySelector("#lb-bulk-body").value.trim();
      if (!subject || !body) return toast("Cần tiêu đề và nội dung.", true);
      if (!total) return toast("Chưa có ai tick nhận thư.", true);
      const sample = body.replace(/\{ten\}/gi, "Lan").slice(0, 300);
      if (!confirm(`Gửi thư "${subject}" tới ${total} người?\n\nXem trước (người nhận tên Lan):\n${sample}${body.length > 300 ? "…" : ""}\n\nGửi rồi không thu hồi được.`)) return;
      btn.disabled = true;
      try {
        const c = await guestbookMail({ kind: "create", subject, body });
        let done = 0;
        status.textContent = `Đang gửi… 0/${c.total}`;
        for (;;) {
          const r = await guestbookMail({ kind: "send", thu_id: c.thu_id });
          done = r.done;
          status.textContent = `Đang gửi… ${done}/${c.total}` + (r.failed ? ` (${r.failed} thư lỗi, thử lại sau)` : "");
          if (!r.remaining || !r.sent || r.capped) break;
        }
        status.textContent = `Đã gửi ${done}/${c.total} thư.`;
        toast(`Đã gửi ${done} thư.`);
      } catch (e) { status.textContent = e.message; toast(e.message, true); }
      btn.disabled = false;
    });
  }

  async function renderGuestbook() {
    editor = null;
    const show = state.lbShow || "pending";
    app.innerHTML = shell(
      "luubut",
      `
      <div class="page-head"><h1>Lưu bút</h1></div>
      <p class="hint">Khách viết ở mục Lưu bút trên trang chủ. Lưu bút chỉ hiện ra cho mọi người sau khi anh bấm <b>Duyệt</b>. Email, số điện thoại, link khách để lại chỉ anh thấy ở đây, không bao giờ hiện công khai.</p>
      <div class="tabs" style="margin:12px 0">
        <button type="button" class="tab ${show === "pending" ? "active" : ""}" data-lb-show="pending">Chờ duyệt</button>
        <button type="button" class="tab ${show === "approved" ? "active" : ""}" data-lb-show="approved">Đã duyệt</button>
        <button type="button" class="tab ${show === "all" ? "active" : ""}" data-lb-show="all">Tất cả</button>
      </div>
      <div id="lb-list"><p class="hint">Đang tải…</p></div>`,
    );
    bindShell();
    app.querySelectorAll("[data-lb-show]").forEach((b) =>
      b.addEventListener("click", () => { state.lbShow = b.dataset.lbShow; renderGuestbook(); }),
    );
    let q = sb.from("luu_but").select("id, name, message, lang, approved, created_at").order("created_at", { ascending: false }).limit(200);
    if (show === "pending") q = q.eq("approved", false);
    if (show === "approved") q = q.eq("approved", true);
    const { data, error } = await q;
    const box = $("#lb-list");
    if (!box) return;
    if (error) {
      box.innerHTML = `<p class="hint">Không đọc được lưu bút: ${esc(error.message)}. Tài khoản này cần quyền quản trị trên hệ thống.</p>`;
      return;
    }
    if (!data.length) {
      box.innerHTML = `<div class="empty">${show === "pending" ? "Không có lưu bút nào chờ duyệt. 👍" : "Chưa có lưu bút nào."}</div>`;
      return;
    }
    // Email, số điện thoại, link: khách không đọc được (Supabase chặn), admin đọc qua hàm luu_but_lien_lac.
    const contact = {};
    const { data: lh, error: lhErr } = await sb.rpc("luu_but_lien_lac", { ids: data.map((r) => r.id) });
    for (const c of lh || []) contact[c.id] = c;
    const zaloOf = (p) => { let d = String(p || "").replace(/\D/g, ""); if (d.startsWith("84")) d = "0" + d.slice(2); return d; };
    const linkName = (u) => (/facebook\.com|fb\.com|fb\.me/i.test(u) ? "Facebook" : /instagram\.com|instagr\.am/i.test(u) ? "Instagram" : "Mở link");
    const contactHtml = (c) => {
      if (!c) return "";
      const parts = [];
      if (c.email) parts.push(`✉ <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`);
      if (c.phone) parts.push(`☎ <a href="tel:${esc(c.phone.replace(/[^0-9+]/g, ""))}">${esc(c.phone)}</a>`);
      if (c.link && /^https?:\/\//i.test(c.link)) parts.push(`🔗 <a href="${esc(c.link)}" target="_blank" rel="noopener noreferrer nofollow">${esc(c.link)}</a>`);
      if (c.email) parts.push(c.huy_thu_at ? '<span class="lb-tag off">Đã huỷ nhận thư</span>' : c.nhan_thu ? '<span class="lb-tag on">Nhận thư</span>' : '<span class="lb-tag">Không nhận thư hàng loạt</span>');
      const btns = [];
      if (c.email) btns.push('<button type="button" class="btn small" data-lb="reply">✉ Trả lời qua email</button>');
      if (c.phone && zaloOf(c.phone).length >= 9) btns.push(`<a class="btn small" href="https://zalo.me/${esc(zaloOf(c.phone))}" target="_blank" rel="noopener noreferrer">💬 Zalo</a>`);
      if (c.link && /^https?:\/\//i.test(c.link)) btns.push(`<a class="btn small" href="${esc(c.link)}" target="_blank" rel="noopener noreferrer nofollow">👤 ${linkName(c.link)}</a>`);
      return (parts.length ? `<p class="lb-contact">${parts.join(" · ")}</p>` : "") + (btns.length ? `<div class="lb-actions lb-reach">${btns.join("")}</div>` : "");
    };
    box.innerHTML = (lhErr ? `<p class="hint">Không đọc được email, số điện thoại, link: ${esc(lhErr.message)}</p>` : "") +
      `<details class="card lb-bulk"><summary>📨 Gửi thư cho mọi người đã viết lưu bút</summary>
        <p class="hint">Chỉ gửi cho người đã tick "Nhận thư từ Tuấn", lưu bút đã duyệt, chưa huỷ nhận; mỗi email một thư, cuối thư có link huỷ nhận. Gõ <b>{ten}</b> để chèn tên người nhận.</p>
        <p class="hint" id="lb-bulk-count">Đang đếm người nhận…</p>
        <label>Tiêu đề<input id="lb-bulk-sub" maxlength="200" /></label>
        <label>Nội dung<textarea id="lb-bulk-body" rows="8" maxlength="20000">Chào {ten},

</textarea></label>
        <button type="button" class="btn primary" id="lb-bulk-send">Gửi</button>
        <p class="hint" id="lb-bulk-status"></p>
      </details>` + data
      .map(
        (r) => `
        <div class="card lb-item" data-id="${esc(String(r.id))}">
          <div class="lb-top"><b>${esc(r.name || "")}</b><span class="hint">${esc(new Date(r.created_at).toLocaleString("vi-VN"))}${r.lang ? " · " + esc(r.lang) : ""}</span>${r.approved ? '<span class="lb-ok">Đã duyệt</span>' : '<span class="lb-wait">Chờ duyệt</span>'}</div>
          <p class="lb-msg">${esc(r.message || "")}</p>
          ${contactHtml(contact[r.id])}
          <div class="lb-reply" hidden>
            <label>Tiêu đề<input data-f="sub" maxlength="200" value="Cảm ơn {ten} đã ghi lưu bút" /></label>
            <label>Nội dung<textarea data-f="body" rows="6" maxlength="20000">Chào {ten},

</textarea></label>
            <div class="lb-actions"><button type="button" class="btn small primary" data-lb="reply-send">Gửi thư</button><button type="button" class="btn small" data-lb="reply-cancel">Thôi</button></div>
          </div>
          <div class="lb-actions">
            ${r.approved ? '<button type="button" class="btn small" data-lb="hide">Ẩn đi</button>' : '<button type="button" class="btn small primary" data-lb="ok">✔ Duyệt</button>'}
            <button type="button" class="btn small danger" data-lb="del">🗑 Xoá</button>
          </div>
        </div>`,
      )
      .join("");
    bindGuestbookMail(box);
    box.querySelectorAll("[data-lb]").forEach((b) =>
      b.addEventListener("click", async () => {
        const id = b.closest(".lb-item").dataset.id;
        const act = b.dataset.lb;
        const form = b.closest(".lb-item").querySelector(".lb-reply");
        if (act === "reply") { form.hidden = false; form.querySelector("textarea").focus(); return; }
        if (act === "reply-cancel") { form.hidden = true; return; }
        if (act === "reply-send") {
          const subject = form.querySelector("[data-f=sub]").value.trim();
          const body = form.querySelector("[data-f=body]").value.trim();
          if (!subject || !body) return toast("Cần tiêu đề và nội dung.", true);
          b.disabled = true;
          try {
            const r = await guestbookMail({ kind: "reply", id: Number(id), subject, body });
            toast("Đã gửi thư tới " + r.to);
            form.hidden = true;
          } catch (e) { toast(e.message, true); }
          b.disabled = false;
          return;
        }
        if (act === "del" && !confirm("Xoá hẳn lưu bút này? Không khôi phục được.")) return;
        b.disabled = true;
        const t = sb.from("luu_but");
        const { error: e } =
          act === "del" ? await t.delete().eq("id", id) : await t.update({ approved: act === "ok" }).eq("id", id);
        if (e) { b.disabled = false; return toast(e.message, true); }
        toast(act === "ok" ? "Đã duyệt. Lưu bút sẽ hiện trên trang chủ." : act === "hide" ? "Đã ẩn lưu bút." : "Đã xoá lưu bút.");
        renderGuestbook();
      }),
    );
  }

  // ===== Cài đặt chung (như Cài đặt → Tổng quan của WordPress) =====
  // Biểu tượng: SVG giữ nguyên; ảnh khác cắt vuông ở giữa và thu về 512px PNG.
  async function iconFile(file) {
    if (file.type === "image/svg+xml") {
      if (file.size > 200 * 1024) throw new Error("File SVG lớn hơn 200KB.");
      return { ext: "svg", bytes: new Uint8Array(await file.arrayBuffer()) };
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => { throw new Error("Không đọc được ảnh này. Hãy chọn PNG, JPG hoặc SVG."); });
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement("canvas");
      c.width = c.height = Math.min(512, side);
      c.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
      return { ext: "png", bytes: new Uint8Array(await blob.arrayBuffer()) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Các chữ dịch được sang 4 ngôn ngữ. Dịch bằng bộ dịch có sẵn trong Chrome (miễn phí, chạy trên máy).
  const TR_FIELDS = [["tagline", "Slogan"], ["heading", "Tiêu đề lớn"], ["intro", "Đoạn giới thiệu"], ["emptyNote", "Dòng khi chưa có bài"], ["description", "Mô tả trang"], ["footerText", "Chữ chân trang"]];
  const TR_SOURCE = { tagline: "#s-tagline", heading: "#s-heading", intro: "#s-intro", emptyNote: "#s-empty", description: "#s-desc", footerText: "#s-footer" };
  const TR_CODE = { en: "en", "zh-hans": "zh", "zh-hant": "zh-Hant", es: "es" };

  function translationHtml(data) {
    return LANGS.map((l) => `
      <details><summary>${esc(l.label)}</summary>
        <div style="display:grid;gap:8px;margin:8px 0">
          ${TR_FIELDS.map(([key, label]) => `<label>${label}<br /><textarea data-tr="${l.code}" data-key="${key}" rows="${key === "intro" || key === "description" ? 3 : 1}" style="width:100%">${esc(data.i18n?.[l.code]?.[key] || "")}</textarea></label>`).join("")}
        </div>
      </details>`).join("");
  }

  // Dịch từng dòng để giữ nguyên chỗ xuống đoạn; tên riêng giữ nguyên nếu dòng chỉ là tên trang.
  async function translateAll(button, status) {
    if (!("Translator" in window)) return (status.textContent = "Trình duyệt này chưa có bộ dịch. Hãy dùng Chrome bản mới trên máy tính, hoặc tự gõ bản dịch vào các ô bên dưới.");
    button.disabled = true;
    const failed = [];
    // Gọi tạo cả bốn bộ dịch ngay trong cú bấm: Chrome chỉ cho tải gói ngôn ngữ khi vừa bấm.
    const creating = LANGS.map((l) => {
      const p = Translator.create({ sourceLanguage: "vi", targetLanguage: TR_CODE[l.code] });
      p.catch(() => {});
      return p;
    });
    for (const [n, l] of LANGS.entries()) {
      try {
        status.textContent = `Đang dịch sang ${l.label}… (lần đầu Chrome phải tải gói ngôn ngữ, chờ một chút)`;
        const translator = await creating[n];
        for (const [key] of TR_FIELDS) {
          const source = $(TR_SOURCE[key]).value.trim();
          const lines = [];
          for (const line of source.split("\n")) lines.push(line.trim() ? await translator.translate(line.trim()) : "");
          $(`[data-tr="${l.code}"][data-key="${key}"]`).value = lines.join("\n").trim();
        }
        for (const item of menuItems) {
          if (item.label.trim() && !item.i18n?.[l.code]) item.i18n = { ...item.i18n, [l.code]: await translator.translate(item.label.trim()) };
        }
        renderMenuRows();
        translator.destroy?.();
      } catch (e) {
        failed.push(/user gesture/i.test(e.message) ? `${l.label} (bấm nút Dịch thêm một lần)` : `${l.label} (${e.message})`);
      }
    }
    button.disabled = false;
    status.textContent = failed.length ? `Chưa dịch được: ${failed.join("; ")}` : "Đã dịch xong. Mở từng ngôn ngữ để xem lại, rồi bấm Lưu và đưa lên web.";
  }

  const readTranslations = () => Object.fromEntries(LANGS.map((l) => [l.code, Object.fromEntries(
    TR_FIELDS.map(([key]) => [key, $(`[data-tr="${l.code}"][data-key="${key}"]`).value.trim()]).filter(([, v]) => v))]));

  // ===== Menu trên thanh đầu trang =====
  let menuItems = [];
  const safeUrl = (u) => {
    const v = u.trim();
    if (!v) return "";
    if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(v)) return v;
    if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return ""; // chặn javascript:, data:…
    // "shop.abc.com" là web ngoài; "blog/ten-bai" là trang trong web.
    return /^[^/\s]+\.[a-z]{2,}(\/|$)/i.test(v) ? `https://${v}` : `/${v}`;
  };

  // Một danh sách dùng chung cho thanh đầu trang và chân trang.
  function renderMenuRows(boxId = "#menu-rows", menuItems_ = menuItems, withHighlight = true) {
    const items = menuItems_;
    const box = $(boxId);
    box.innerHTML = items.map((m, i) => `
      <div class="card" style="padding:10px;display:grid;gap:6px" data-row="${i}">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
 <button type="button" class="keo-tay" aria-label="Kéo để đổi thứ tự">⠿</button>
          <input data-m="label" maxlength="30" placeholder="Tên nút" value="${esc(m.label)}" style="flex:1;min-width:120px" />
          <input data-m="url" placeholder="Link: https://… hoặc /ten-bai/" value="${esc(m.url)}" style="flex:2;min-width:180px" />
          <button class="btn small" type="button" data-remove title="Xoá nút">🗑</button>
        </div>
        <label class="checkbox"><input type="checkbox" data-m="an" ${m.an ? "" : "checked"} /> Hiện trên web</label>
        ${withHighlight ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><label title="Nút dẫn tới một ô trên trang chủ thì hình chọn ở mục Trang chủ được ưu tiên">Hình trên trang chủ <select data-m="icon">${[["", "Tự chọn theo link"], ["note", "Tờ ghi chú"], ["letter", "Lá thư"], ["notebook", "Quyển vở"], ["bag", "Cặp sách"], ["shop", "Cửa hàng"], ["camera", "Máy ảnh"], ["cassette", "Băng cát-xét"], ["game", "Trò chơi"], ["friends", "Bạn bè"], ["floppy", "Đĩa mềm"], ["lamp", "Đèn dầu"], ...((m.icon || "").startsWith("/") ? [[m.icon, "Ảnh của anh"]] : [])].map(([v, t]) => `<option value="${esc(v)}" ${(m.icon || "") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>${(m.icon || "").startsWith("/") ? `<img src="${esc(mediaSrc(m.icon))}" alt="" width="32" height="32" style="object-fit:contain">` : ""}<button class="btn small" type="button" data-hinh>Tải hình của mình</button></div>` : ""}
        ${withHighlight ? `<label class="checkbox"><input type="checkbox" data-m="highlight" ${m.highlight ? "checked" : ""} /> Làm nổi (nút màu)</label>` : ""}
        <details><summary>Tên bằng ngôn ngữ khác</summary>
          <div style="display:grid;gap:6px;margin-top:6px">${LANGS.map((l) => `<label>${esc(l.label)}<br /><input data-lang="${l.code}" maxlength="30" value="${esc(m.i18n?.[l.code] || "")}" placeholder="Để trống: dùng tên tiếng Việt" style="width:100%" /></label>`).join("")}</div>
        </details>
      </div>`).join("") || `<p class="hint">Chưa có nút nào.</p>`;
    $$("[data-row]", box).forEach((row) => {
      const i = Number(row.dataset.row);
      $$("[data-m]", row).forEach((input) => input.addEventListener("input", () => {
        const key = input.dataset.m;
        items[i][key] = key === "highlight" ? input.checked : key === "an" ? !input.checked : input.value;
        // Đổi tên thì bản dịch cũ không còn đúng.
        if (key === "label") { items[i].i18n = {}; $$("[data-lang]", row).forEach((x) => (x.value = "")); }
      }));
      $$("[data-lang]", row).forEach((input) => input.addEventListener("input", () => {
        items[i].i18n = { ...items[i].i18n, [input.dataset.lang]: input.value };
      }));
      $("[data-hinh]", row)?.addEventListener("click", () => openImageDialog(null, (p) => { items[i].icon = p; renderMenuRows(boxId, items, withHighlight); box.dispatchEvent(new Event("input", { bubbles: true })); }));
      $("[data-remove]", row).addEventListener("click", () => {
        const [x] = items.splice(i, 1);
        if (x.label.trim() || x.url.trim()) menuRac.unshift({ o: withHighlight ? "menu" : "chan", v: x });
        renderMenuRows(boxId, items, withHighlight); renderMenuRac();
      });
    });
  }

  let menuRac = [];
  function renderMenuRac() {
    const box = $("#menu-rac"); if (!box) return;
    box.innerHTML = menuRac.length ? `<details ${$("details", box)?.open ? "open" : ""}><summary>Nút đã xoá (${menuRac.length})</summary>${menuRac.map((r, i) => `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:6px 0"><b>${esc(r.v.label)}</b><button class="btn small" type="button" data-mkp="${i}">Khôi phục</button></div>`).join("")}</details>` : "";
    $$("[data-mkp]", box).forEach((b) => b.addEventListener("click", () => {
      const [r] = menuRac.splice(Number(b.dataset.mkp), 1);
      menuItems.push(r.v); renderMenuRows(); renderMenuRac(); toast("Đã đưa nút về lại, nhớ bấm Lưu và đưa lên web.");
    }));
  }

  // Dòng để trống hoàn toàn thì bỏ qua.
  const readMenu = (list = menuItems) => list.filter((m) => m.label.trim() || m.url.trim()).map((m) => {
    const item = { label: m.label.trim(), url: safeUrl(m.url), i18n: Object.fromEntries(Object.entries(m.i18n || {}).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)) };
    if (m.icon) item.icon = m.icon;
    if (m.highlight) item.highlight = true;
    if (m.an) item.an = true;
    return item;
  });

  // Phần cài đặt nằm ngay trong trang Trang chủ (anh dặn 29/12/2026: khỏi chạy đi chạy lại). trang-chu.js giữ dữ liệu, bản nháp và nút Lưu chung.
  let iconMoi = null, iconCu = "";
  // Các món của phong cách trẻ, giống MON ở src/tre.ts
  const TRE_MON = [["mau", "Màu kẹo, hình dán, gạch bút dạ"], ["nghe", "Chú nghé đi trên cửa sổ, chạm là nhảy"], ["cham", "Sao bắn khi chạm, lời khen trong trò chơi"], ["so", "Sổ hình dán ở trang chủ"], ["doc", "Thanh đọc bài"]];
  const caiDat = {
    // Dạng ghi vào file: bỏ dòng trống, sửa link gõ thiếu
    chuan: (cd) => ({ ...cd, menu: readMenu(cd.menu || []), menuRac: cd.menuRac || [] }),
    // Hình logo chưa tải lên thì không nằm trong bản nháp
    nhap: (cd) => (iconMoi ? { ...cd, icon: iconCu } : cd),
    soat(cd) {
      const l = [], bad = readMenu(cd.menu || []).find((m) => !m.label || !m.url);
      if (bad) l.push({ id: "cd-menu", t: bad.label ? `Nút menu "${bad.label}" chưa có link. Gõ link, ví dụ https://… hoặc /blog/.` : `Có một nút menu có link "${bad.url}" nhưng chưa đặt tên.` });
      if (!cd.title?.trim() || !cd.tagline?.trim()) l.push({ id: "cd-ten", t: "Tên trang và slogan không được để trống." });
      return l;
    },
    html: (data) => `
      <details class="card tc-cd" id="cd-menu"><summary>Menu và chân trang</summary><div class="tc-than">
        <p class="hint">Sửa một lần ở đây, thanh đầu trang và chân trang cùng đổi theo. Nắm ⠿ kéo để đổi chỗ.</p>
        <div id="menu-rows" style="display:grid;gap:8px"></div>
        <div><button class="btn" id="menu-add" type="button">＋ Thêm nút</button></div>
        <div id="menu-rac"></div>
        <label class="tc-f">Chữ sau dấu © và năm<input class="input" id="s-footer" data-cd="footerText" maxlength="120" value="${esc(data.footerText ?? data.title)}" /></label>
      </div></details>
      <details class="card tc-cd" id="cd-loi"><summary>Lời chào</summary><div class="tc-than">
        <label class="tc-f">Tiêu đề lớn<input class="input" id="s-heading" data-cd="heading" maxlength="120" value="${esc(data.heading || "")}" /></label>
        <label class="tc-f">Đoạn giới thiệu (mỗi dòng là một đoạn)<textarea class="textarea" id="s-intro" data-cd="intro" rows="4" maxlength="1500">${esc(data.intro || "")}</textarea></label>
        <label class="tc-f">Dòng hiện khi chưa có bài viết<input class="input" id="s-empty" data-cd="emptyNote" maxlength="200" value="${esc(data.emptyNote || "")}" /></label>
        <p class="hint">Để trống ô nào thì dòng đó ẩn đi. Các ô này dùng cho trang tiếng Việt.</p>
      </div></details>
      <details class="card tc-cd" id="cd-ten"><summary>Tên trang và logo</summary><div class="tc-than">
        <label class="tc-f">Tên trang<input class="input" id="s-title" data-cd="title" maxlength="60" value="${esc(data.title)}" /></label>
        <label class="tc-f">Slogan<input class="input" id="s-tagline" data-cd="tagline" maxlength="80" value="${esc(data.tagline)}" /></label>
        <label class="tc-f">Tiêu đề trang chủ trên Google (để trống là lấy tên trang và slogan)<input class="input" id="s-seoten" data-cd="seoTen" maxlength="70" value="${esc(data.seoTen || "")}" /></label>
        <label class="tc-f">Ảnh hiện khi gửi link trang chủ (chép đường dẫn trong Thư viện Media)<input class="input" id="s-anhcs" data-cd="anhChiaSe" maxlength="200" placeholder="/images/ten-anh.png" value="${esc(data.anhChiaSe || "")}" /></label>
        <label class="tc-f">Mô tả trang (dùng cho Google và khi chia sẻ link)<textarea class="textarea" id="s-desc" data-cd="description" rows="3" maxlength="300">${esc(data.description)}</textarea></label>
        <div class="tc-f">Logo (ảnh vuông; đổi một lần là đổi hết mọi chỗ)
          <img id="s-preview" alt="" width="64" height="64" style="object-fit:contain" src="${esc(mediaSrc(data.icon))}" />
          <input id="s-icon" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
        </div>
      </div></details>
      <details class="card tc-cd" id="cd-tre"><summary>Hiệu ứng trẻ</summary><div class="tc-than">
        <p class="hint">Bỏ tick món nào thì món đó tắt ở mọi trang. Bỏ hết là về đúng giao diện 9x cũ.</p>
        ${TRE_MON.map(([m, t]) => `<label class="checkbox"><input type="checkbox" data-tre-mon="${m}" ${data.hieuUng?.tat?.includes(m) ? "" : "checked"}> ${t}</label>`).join("")}
        <p class="hint">Trang SOS, thư gửi chính mình luôn yên: chỉ có màu, không có gì chuyển động. Người xem cũng tự tắt được bằng nút ✨ ở thanh dưới cùng.</p>
      </div></details>
      <details class="card tc-cd" id="cd-dich"><summary>Bản dịch Anh, Trung, Tây Ban Nha</summary><div class="tc-than">
        <div><button class="btn" id="s-translate" type="button">🌐 Dịch tự động</button></div>
        <p class="hint" id="s-tr-status">Dịch máy, anh nên đọc lại trước khi lưu. Ô để trống thì dùng chữ có sẵn.</p>
        ${translationHtml(data)}
      </div></details>`,
    // Gõ gì ghi thẳng vào cd, rồi báo đổi() để hiện nút Lưu
    gan(cd, hop, doi) {
      iconMoi = null; iconCu = cd.icon;
      menuItems = cd.menu ||= []; menuRac = cd.menuRac ||= [];
      renderMenuRows(); renderMenuRac();
      const ghiDich = (t) => { const x = ((cd.i18n ||= {})[t.dataset.tr] ||= {}), v = t.value.trim(); if (v) x[t.dataset.key] = v; else delete x[t.dataset.key]; };
      hop.addEventListener("input", (e) => { const t = e.target; if (t.dataset.treMon) { const tat = TRE_MON.map(([m]) => m).filter((m) => (m === t.dataset.treMon ? !t.checked : cd.hieuUng?.tat?.includes(m))); if (tat.length) cd.hieuUng = { tat }; else delete cd.hieuUng; } else if (t.dataset.cd) cd[t.dataset.cd] = t.value.trim(); else if (t.dataset.tr) ghiDich(t); doi(); });
      hop.addEventListener("click", () => doi());
      window.keoXep($("#menu-rows"), { item: "[data-row]", tay: ".keo-tay", xong: (a, b) => { window.doiCho(menuItems, a, b); renderMenuRows(); doi(); } });
      $("#menu-add").addEventListener("click", () => {
        menuItems.push({ label: "", url: "", i18n: {} });
        renderMenuRows();
        $(`#menu-rows [data-row="${menuItems.length - 1}"] [data-m="label"]`).focus();
      });
      $("#s-translate").addEventListener("click", async (e) => { await translateAll(e.currentTarget, $("#s-tr-status")); $$("[data-tr]", hop).forEach(ghiDich); doi(); });
      $("#s-icon").addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          iconMoi = await iconFile(file);
          // Tên mới mỗi lần để trình duyệt không giữ logo cũ.
          cd.icon = `/images/icon-${Date.now()}.${iconMoi.ext}`;
          $("#s-preview").src = URL.createObjectURL(new Blob([iconMoi.bytes], { type: iconMoi.ext === "svg" ? "image/svg+xml" : "image/png" }));
        } catch (err) {
          iconMoi = null; cd.icon = iconCu; e.target.value = "";
          toast(err.message, true);
        }
        doi();
      });
    },
    // Tải logo mới lên trước khi ghi file cài đặt trỏ tới nó
    async taiLogo(cd) {
      if (!iconMoi) return;
      await putFile(`public${cd.icon}`, bytesToB64(iconMoi.bytes), "Đổi biểu tượng trang");
      iconMoi = null; iconCu = cd.icon;
    },
  };

  const trangChu = window.TrangChuUI({ $, $$, esc, app, shell, bindShell, getFile, commitChanges, b64ToText, toast, openDialog, closeDialog, openImageDialog, mediaSrc, mediaFallback, watchDeploy, deployHtml, caiDat });

  // Các lần sửa gần đây của một file, để lấy lại bản cũ
  const banCu = async (f) => (await gh(`/repos/${OWNER}/${REPO}/commits?sha=${BRANCH}&path=${encodeURIComponent(f)}&per_page=30`)).map((c) => ({ sha: c.sha, luc: c.commit.committer.date }));
  const suaChu = window.SuaChuUI({ $, $$, esc, app, shell, bindShell, getFile, commitChanges, banCu, b64ToText, toast, watchDeploy, deployHtml });

  // ===== Khởi động =====
  (async () => {
    const { data } = await sb.auth.getSession();
    if (!data.session) return renderLogin();
    state.email = data.session.user?.email || "";
    authCard('<p class="boot">Đang kiểm tra đăng nhập…</p>');
    afterPassword();
  })();
})();
