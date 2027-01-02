// 64 quẻ kèm lời chúc sinh nhật, hàm Supabase "que" đọc ở đây. Chữ nằm trong ô Bánh xe cuộc đời (QUE64, CHUC64).
import { QUE } from "../que";
export const GET = () => new Response(JSON.stringify(QUE.map(({ so, ten, loi, chuc }) => ({ so, ten, loi, chuc }))), { headers: { "content-type": "application/json; charset=utf-8" } });
