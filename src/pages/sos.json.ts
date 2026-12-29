// Số khẩn cấp cho sos.luuvantuan.com tải về (sửa ở Quản trị → Trang chủ → SOS)
import sos from "../data/sos.json";
export const GET = () => new Response(JSON.stringify({ so: sos.so }), { headers: { "content-type": "application/json; charset=utf-8" } });
