-- Lưu bút: lời nhắn ít nhất 100 ký tự không tính mặt cười, icon; có nghĩa, không spam (anh Tuấn dặn 16/12/2026).
-- Cùng luật với public/kiem-loi-nhan.js (form kiểm trước, đây kiểm lại để không lách được). Sửa luật thì sửa cả hai.
-- Lỗi trả về dạng "lb_<mã>", form đổi thành lời dễ hiểu theo ngôn ngữ của khách.

-- Lời nhắn đã bỏ mã mặt cười (public/mat-cuoi.js), emoji và gộp khoảng trắng.
create or replace function public.luu_but_sach(msg text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(
    normalize(coalesce(msg, ''), NFC),
    '(\(banh\)|\(nang\)|\(nhac\)|\(qua\)|O:-\)|o:-\)|@\};-|\*-:\)|:-\)|:-D|:\)\)|=\)\)|;-\)|:-P|:-x|:-\*|:">|B-\)|b-\)|:-\||:-/|:-\(|:\(\(|=\(\(|:-O|:-o|X-\(|I-\)|i-\)|O:\)|@>-|%%-|~o\)|\(\*\)|</3|:\)|:D|:d|;\)|:P|:p|:x|:X|:\*|:\||:\(|:O|:o|X\(|x\(|<3)', ' ', 'g'),
    '[\U0001F000-\U0001FAFF\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\uFE00-\uFE0F\u200D\u20E3\U000E0020-\U000E007F]', '', 'g'),
    '[[:space:]]+', ' ', 'g'))
$$;

-- Trả về mã lỗi của lời nhắn, hoặc null khi hợp lệ.
create or replace function public.luu_but_loi_nhan_loi(msg text) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  t text := public.luu_but_sach(msg);
  low text; letters int; nonsp int; up int; lo int; n int; words text[]; w text; p text;
  tu_co_dau constant text := 'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđñüç';
  tu_khong  constant text := 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydnuc';
begin
  if char_length(t) < 100 then return 'ngan'; end if;
  -- Link, email, số điện thoại để ở các ô riêng, không để trong lời nhắn.
  if t ~* '(https?://|www\.|[[:alnum:]-]+\.(com|net|org|vn|info|biz|xyz|top|io|me|co|shop|site|online|link|ly|club|vip|tk|ru|cn)\M|[^@[:space:]]+@[^@[:space:]]+\.[[:alpha:]]{2,}|([0-9][ .-]?){9,})' then
    return 'link';
  end if;
  low := lower(t);
  if translate(low, tu_co_dau, tu_khong) ~ '\m(casino|nha cai|ca cuoc|ca do bong da|danh de|ghi lo|no hu|tai xiu|vay tien nhanh|vay online|viagra|porn|bitcoin|forex|kiem tien online|lam giau nhanh)\M' then
    return 'spam';
  end if;
  if low ~ '([[:alnum:]])\1{4,}' or t ~ '([^[:space:]])\1{11,}' then return 'lap'; end if;
  letters := char_length(regexp_replace(t, '[^[:alpha:]]', '', 'g'));
  nonsp := char_length(regexp_replace(t, '[[:space:]]', '', 'g'));
  if letters < 0.6 * nonsp then return 'chu'; end if;
  up := char_length(regexp_replace(t, '[^[:upper:]]', '', 'g'));
  lo := char_length(regexp_replace(t, '[^[:lower:]]', '', 'g'));
  if up + lo >= 30 and up > 0.7 * (up + lo) then return 'hoa'; end if;
  if char_length(regexp_replace(t, '[^\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]', '', 'g')) >= 0.3 * letters then
    -- Chữ Trung, Nhật, Hàn không cách từ: chỉ cần đủ chữ khác nhau.
    select count(distinct c) into n from regexp_split_to_table(regexp_replace(low, '[^[:alpha:]]', '', 'g'), '') c;
    return case when n < 20 then 'tu' end;
  end if;
  words := array(select x from regexp_split_to_table(low, '[^[:alpha:]]+') x where x <> '');
  if cardinality(words) < 12 or (select count(distinct x) from unnest(words) x) < 0.4 * cardinality(words) then
    return 'tu';
  end if;
  foreach w in array words loop
    if char_length(w) > 25 then return 'chu'; end if;
    p := translate(w, tu_co_dau, tu_khong);
    continue when p !~ '^[a-z]+$';
    -- Gõ bừa bàn phím: từ dài không có nguyên âm hoặc 6 phụ âm liền nhau (asdfghjk).
    if (char_length(p) >= 5 and p !~ '[aeiouy]') or p ~ '[bcdfghjklmnpqrstvwxz]{6,}' then return 'chu'; end if;
  end loop;
  return null;
end
$$;

-- Chạy khi khách gửi: kiểm lời nhắn, chặn trùng lời, gửi dồn dập.
create or replace function public.luu_but_kiem_loi_nhan() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare loi text; t text; em text; ph text;
begin
  loi := public.luu_but_loi_nhan_loi(new.message);
  if loi is not null then raise exception using errcode = '23514', message = 'lb_' || loi; end if;
  t := lower(public.luu_but_sach(new.message));
  if exists (select 1 from public.luu_but where lower(public.luu_but_sach(message)) = t) then
    raise exception using errcode = '23514', message = 'lb_trung';
  end if;
  em := lower(btrim(coalesce(new.email, '')));
  ph := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
  if exists (select 1 from public.luu_but where created_at > now() - interval '10 minutes'
      and ((em <> '' and lower(btrim(email)) = em) or (ph <> '' and regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = ph))) then
    raise exception using errcode = '23514', message = 'lb_nhanh';
  end if;
  if (select count(*) from public.luu_but where created_at > now() - interval '1 day'
      and ((em <> '' and lower(btrim(email)) = em) or (ph <> '' and regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = ph))) >= 3 then
    raise exception using errcode = '23514', message = 'lb_nhieu';
  end if;
  if (select count(*) from public.luu_but where created_at > now() - interval '10 minutes') >= 30 then
    raise exception using errcode = '23514', message = 'lb_ban';
  end if;
  return new;
end
$$;

revoke all on function public.luu_but_sach(text) from public, anon, authenticated;
revoke all on function public.luu_but_loi_nhan_loi(text) from public, anon, authenticated;
revoke all on function public.luu_but_kiem_loi_nhan() from public, anon, authenticated;

create trigger luu_but_kiem_loi_nhan before insert on public.luu_but
  for each row execute function public.luu_but_kiem_loi_nhan();
