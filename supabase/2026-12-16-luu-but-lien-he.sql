-- Lưu bút: thêm email, số điện thoại, link (blog/Facebook/Instagram), không bắt buộc.
-- Chỉ admin đọc được: khách (anon) và thành viên (authenticated) chỉ được GHI ba cột này,
-- không có quyền SELECT trên chúng. Admin đọc qua hàm luu_but_lien_he (is_admin + đăng nhập 2 lớp).
-- Đã chạy trên Supabase ngày 16/12/2026.

alter table public.luu_but
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists link text;

alter table public.luu_but
  add constraint luu_but_email_hop_le check (email is null or (char_length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  add constraint luu_but_phone_hop_le check (phone is null or phone ~ '^[0-9 +().-]{6,30}$'),
  add constraint luu_but_link_hop_le check (link is null or (char_length(link) <= 300 and link ~* '^https?://[^[:space:]]+$'));

-- Chỉ cho ghi, không cho đọc.
grant insert (email, phone, link) on public.luu_but to anon, authenticated;
revoke select (email, phone, link) on public.luu_but from anon, authenticated;

create or replace function public.luu_but_lien_he(ids bigint[])
returns table (id bigint, email text, phone text, link text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.email, l.phone, l.link
  from public.luu_but l
  where public.is_admin()
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and l.id = any(ids)
    and (l.email is not null or l.phone is not null or l.link is not null);
$$;

revoke all on function public.luu_but_lien_he(bigint[]) from public, anon;
grant execute on function public.luu_but_lien_he(bigint[]) to authenticated;
