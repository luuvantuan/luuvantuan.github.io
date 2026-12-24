-- Lưu bút: không hạn chế một người gửi nhiều lần (anh Tuấn dặn 24/12/2026). Spam vẫn chặn (luật lời nhắn, trùng lời).
-- Bỏ hai giới hạn lb_nhanh (10 phút một lần) và lb_nhieu (3 lần một ngày). Giữ lb_ban: cả trang quá 30 lưu bút / 10 phút.
create or replace function public.luu_but_kiem_loi_nhan() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare loi text; t text;
begin
  loi := public.luu_but_loi_nhan_loi(new.message);
  if loi is not null then raise exception using errcode = '23514', message = 'lb_' || loi; end if;
  t := lower(public.luu_but_sach(new.message));
  if exists (select 1 from public.luu_but where lower(public.luu_but_sach(message)) = t) then
    raise exception using errcode = '23514', message = 'lb_trung';
  end if;
  if (select count(*) from public.luu_but where created_at > now() - interval '10 minutes') >= 30 then
    raise exception using errcode = '23514', message = 'lb_ban';
  end if;
  return new;
end
$$;

