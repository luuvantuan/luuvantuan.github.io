-- Lưu bút, phần 2: ô "Nhận thư từ Tuấn", huỷ nhận thư, gửi thư hàng loạt.
-- Khách chỉ được GHI nhan_thu; token và huy_thu_at không ai ngoài server (service role) đụng được.
-- Thư hàng loạt chỉ gửi cho người đã tick nhan_thu, lưu bút đã duyệt, chưa huỷ nhận.
-- Đã chạy trên Supabase ngày 16/12/2026.

alter table public.luu_but
  add column if not exists nhan_thu boolean not null default false,
  add column if not exists huy_thu_at timestamptz,
  add column if not exists token uuid not null default gen_random_uuid();

create unique index if not exists luu_but_token_key on public.luu_but (token);

grant insert (nhan_thu) on public.luu_but to anon, authenticated;

-- Mỗi lần gửi hàng loạt là một dòng; danh sách đã gửi để không gửi trùng khi gửi tiếp.
create table if not exists public.luu_but_thu (
  id bigint generated always as identity primary key,
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 20000),
  created_by uuid,
  created_at timestamptz not null default now()
);
create table if not exists public.luu_but_thu_gui (
  thu_id bigint not null references public.luu_but_thu(id) on delete cascade,
  email text not null,
  sent_at timestamptz not null default now(),
  primary key (thu_id, email)
);
alter table public.luu_but_thu enable row level security;
alter table public.luu_but_thu_gui enable row level security;
revoke all on public.luu_but_thu, public.luu_but_thu_gui from anon, authenticated;

-- Admin xem thêm ai tick nhận thư, ai đã huỷ (hàm mới; hàm luu_but_lien_he cũ để nguyên, không còn dùng).
create or replace function public.luu_but_lien_lac(ids bigint[])
returns table (id bigint, email text, phone text, link text, nhan_thu boolean, huy_thu_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.email, l.phone, l.link, l.nhan_thu, l.huy_thu_at
  from public.luu_but l
  where public.is_admin()
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and l.id = any(ids)
    and (l.email is not null or l.phone is not null or l.link is not null);
$$;
revoke all on function public.luu_but_lien_lac(bigint[]) from public, anon;
grant execute on function public.luu_but_lien_lac(bigint[]) to authenticated;

-- Anh dặn (16/12): email, số điện thoại, link là bắt buộc với lưu bút mới.
-- Kiểm lúc ghi (trigger) để lưu bút cũ không có liên lạc vẫn duyệt, ẩn được.
create or replace function public.luu_but_bat_buoc()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(new.email, '') = '' or coalesce(new.phone, '') = '' or coalesce(new.link, '') = '' then
    raise exception 'luu_but_thieu_lien_he' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger luu_but_bat_buoc before insert on public.luu_but
  for each row execute function public.luu_but_bat_buoc();
