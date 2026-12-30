// Địa chỉ trang học, chỉ ghi ở đây. Trang học dời sang truongxua.luuvantuan.com (anh dặn 30/12/2026): khi địa chỉ mới chạy thì đổi dòng HOC này
// là link đăng ký, trang /hoc-truc-tuyen/, trang 404 và các link bài học cũ cùng đổi theo. Bài viết ở Quản trị ghi địa chỉ nào trong HOC_CU cũng được đổi về HOC khi dựng web.
export const HOC = "https://hoc.luuvantuan.com";
const HOC_CU = ["hoc.luuvantuan.com", "truongxua.luuvantuan.com"];
export const doiHoc = (s = "") => HOC_CU.reduce((x, h) => x.replaceAll(h, HOC.replace("https://", "")), s);
