// Hình nhỏ cho ô chọn hình trong Quản trị (public/admin/chon-hinh.js). Vẽ thêm hình trong src/hinh-nho.ts là ở đó tự có.
import { ICONS, TEN_HINH, type PixelArt } from "../retro";
const svg = ({ rows, colors }: PixelArt) => {
  const n = rows.length, o = rows.flatMap((r, y) => [...r.matchAll(/([^.])\1*/g)].map((m) => `<path fill="${colors[m[1]]}" d="M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z"/>`));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">${o.join("")}</svg>`;
};
export const GET = () => new Response(JSON.stringify(TEN_HINH.map(([ma, ten]) => ({ ma, ten, svg: svg(ICONS[ma]) }))), { headers: { "content-type": "application/json; charset=utf-8" } });
