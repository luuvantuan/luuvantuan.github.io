// Sau khi dựng web: vẽ lại icon điện thoại và favicon.svg trong dist/ từ ảnh logo chọn ở Quản trị (settings.icon),
// để đổi logo một chỗ là mọi nơi đổi theo.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export default function logo() {
  return {
    name: "logo",
    hooks: {
      // Ảnh hỏng hay thiếu thì chỉ cảnh báo, giữ icon cũ, không làm hỏng việc dựng web.
      "astro:build:done": async (ctx) => build(ctx).catch((e) => ctx.logger.warn(`không vẽ được icon: ${e.message}`)),
    },
  };
}

async function build({ dir, logger }) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { icon } = JSON.parse(await readFile(join(root, "src/data/settings.json"), "utf8"));
  if (!icon || !icon.startsWith("/") || icon.endsWith("/favicon.svg")) return;
  const out = fileURLToPath(dir);
  const sharp = (await import("sharp")).default;
  const src = await readFile(join(root, "public", icon));
  const corner = await sharp(src).ensureAlpha().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer();
  const bg = corner[3] ? { r: corner[0], g: corner[1], b: corner[2] } : { r: 255, g: 255, b: 255 };
  // Cắt bớt viền trống quanh hình (chừa lại 8%) để ở cỡ nhỏ vẫn nhìn rõ.
  const cut = await sharp(src).trim({ threshold: 40 }).png().toBuffer();
  const { width, height } = await sharp(cut).metadata();
  const m = Math.round(Math.max(width, height) * 0.08);
  const art = await sharp(cut).extend({ top: m, bottom: m, left: m, right: m, background: bg }).png().toBuffer();
  const png = (size) => sharp(art).resize(size, size, { fit: "contain", background: bg }).flatten({ background: bg }).png().toBuffer();
  for (const [name, size] of [["apple-180", 180], ["icon-192", 192], ["icon-512", 512]])
    await writeFile(join(out, "icons", `${name}.png`), await png(size));
  // Icon "maskable" bị điện thoại cắt tròn, nên chừa viền.
  const pad = { top: 51, bottom: 51, left: 51, right: 51, background: bg };
  await writeFile(join(out, "icons/maskable-512.png"), await sharp(await png(410)).extend(pad).png().toBuffer());
  await writeFile(join(out, "icons/logo.png"), await png(96));
  const data = (await png(128)).toString("base64");
  await writeFile(join(out, "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><image width="128" height="128" href="data:image/png;base64,${data}"/></svg>\n`);
  // Đổi số ?v= theo ảnh để trình duyệt không giữ icon cũ.
  const v = createHash("sha1").update(src).digest("hex").slice(0, 8);
  for (const f of await readdir(out, { recursive: true })) {
    if (!/\.(html|webmanifest)$/.test(f)) continue;
    const path = join(out, f);
    const text = await readFile(path, "utf8");
    const next = text.replaceAll(`class="logo98" src="${icon}"`, 'class="logo98" src="/icons/logo.png"').replace(/(\/(?:favicon\.svg|icons\/[\w-]+\.png))(\?v=\w+)?/g, `$1?v=${v}`);
    if (next !== text) await writeFile(path, next);
  }
  logger.info(`icon lấy từ ${icon}`);
}
