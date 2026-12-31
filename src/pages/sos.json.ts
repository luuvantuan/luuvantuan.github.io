// Số khẩn cấp cho sos.luuvantuan.com tải về (sửa ở Quản trị → Trang chủ → SOS) và chữ đã sửa (Quản trị → Sửa chữ → Trang SOS)
import sos from "../data/sos.json";
export const GET = () => new Response(JSON.stringify({ so: sos.so, chu: (sos as { chu?: Record<string, string> }).chu ?? {} }), { headers: { "content-type": "application/json; charset=utf-8" } });
