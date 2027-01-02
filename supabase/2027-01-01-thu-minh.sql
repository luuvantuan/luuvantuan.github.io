-- Thư gửi chính mình (luuvantuan.com/thu-gui-chinh-minh/). Khách viết thư cho mình của sau này, hàm Supabase "thu-minh" mã hoá rồi cất ở đây, tới ngày thì gửi về email.
-- Tên, email, lời thư nằm chung trong cột goi, đã mã hoá bằng khoá THU_MINH_KHOA (Edge Function Secrets). Bảng này không có chữ nào đọc được.
-- Không ai đọc ghi thẳng được bảng (RLS bật, không có policy, thu hồi quyền anon/authenticated); chỉ hàm máy chủ dùng.
create table if not exists public.thu_minh (
  id uuid primary key default gen_random_uuid(),
  goi text,                          -- iv.mã, rỗng sau khi xoá
  khoa text not null,                -- dấu của khoá đã dùng (không phải khoá), để biết khi khoá bị đổi
  email_ma text,                     -- mã một chiều của email, để giới hạn số thư và gửi lại link
  ip_ma text,                        -- mã một chiều của IP, chống gửi dồn, xoá sau 1 ngày
  ngay date not null,                -- ngày gửi về (giờ Việt Nam)
  created_at timestamptz not null default now(),
  xac_nhan_at timestamptz,           -- khách bấm Xác nhận từ email; chưa có thì không gửi, quá 7 ngày thì xoá
  khong_phai_at timestamptz,         -- chủ hộp thư bấm "Không phải tôi viết": ngừng mọi thư tới địa chỉ này
  dang_gui_at timestamptz,
  gui_at timestamptz,
  gui_link_at timestamptz not null default now(), -- lần gần nhất gửi link quản lý thư
  lan_loi int not null default 0,
  loi text,
  ses_id text,                       -- mã lá thư bên Amazon, để tin trả về tìm đúng dòng
  tra_at timestamptz,                -- hộp thư trả về lúc nào; bấm Gửi lại thì xoá trống
  tra_loai text,                     -- hong | day | chan | tam (thu_minh_tra)
  tra_so int not null default 0,     -- đã bị trả về mấy lần
  tra_bao_at timestamptz,            -- đã báo anh Tuấn qua email lúc nào
  deleted_at timestamptz
);
create index if not exists thu_minh_ses on public.thu_minh (ses_id) where ses_id is not null;
create index if not exists thu_minh_ngay on public.thu_minh (ngay) where gui_at is null and deleted_at is null;
create index if not exists thu_minh_email on public.thu_minh (email_ma);
create index if not exists thu_minh_tao on public.thu_minh (created_at);
alter table public.thu_minh enable row level security;
revoke all on public.thu_minh from anon, authenticated;
grant select, insert, update on public.thu_minh to service_role;

-- Chủ hộp thư đã bấm "Không phải tôi viết" chưa
create or replace function public.thu_minh_chan(p_email_ma text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.thu_minh where email_ma = p_email_ma and khong_phai_at is not null);
$$;

-- Lấy thư tới hạn, mỗi thư chỉ một lượt được cầm (không gửi trùng). Lượt trước chết giữa chừng quá 2 giờ thì được lấy lại. Lỗi 20 lần thì thôi, chờ anh xem.
create or replace function public.thu_minh_lay(p_so int default 50) returns setof public.thu_minh
language sql security definer set search_path = '' as $$
  update public.thu_minh t set dang_gui_at = now()
  where t.id in (
    select id from public.thu_minh
    where ngay <= (now() at time zone 'Asia/Ho_Chi_Minh')::date and xac_nhan_at is not null and gui_at is null and deleted_at is null and goi is not null
      and not public.thu_minh_chan(email_ma) and lan_loi < 20 and (dang_gui_at is null or dang_gui_at < now() - interval '2 hours')
    order by ngay, created_at limit least(greatest(p_so, 1), 100) for update skip locked)
  returning t.*;
$$;

-- Giữ thư (anh quyết 2/1/2027): thư đã gửi thì giữ thêm 30 ngày phòng khi bị trả về, rồi xoá hẳn lời thư, tên, email. Thư chưa gửi mà khách bấm xoá cũng giữ 30 ngày để lấy lại, rồi mất hẳn. Chỉ còn dòng ngày tháng để đếm.
-- Thư bị trả về thì 30 ngày tính lại từ lúc bị trả, để còn kịp bấm Gửi lại.
-- Thư không ai xác nhận sau 7 ngày cũng xoá (có thể là email gõ nhầm của người khác).
-- Địa chỉ đã bấm "Không phải tôi viết" thì giữ lại mã một chiều của email để nhớ mà không gửi nữa. Mã IP xoá sau 1 ngày.
create or replace function public.thu_minh_don(p_xoa_giu int default 30) returns void
language sql security definer set search_path = '' as $$
  update public.thu_minh set ip_ma = null where ip_ma is not null and created_at < now() - interval '1 day';
  update public.thu_minh set goi = null, ip_ma = null, email_ma = case when khong_phai_at is null then null else email_ma end
  where greatest(gui_at, tra_at) < now() - make_interval(days => p_xoa_giu) and gui_at is not null and (goi is not null or (email_ma is not null and khong_phai_at is null));
  update public.thu_minh set goi = null, email_ma = case when khong_phai_at is null then null else email_ma end
  where (goi is not null or (email_ma is not null and khong_phai_at is null)) and deleted_at < now() - make_interval(days => p_xoa_giu);
  update public.thu_minh set goi = null, email_ma = null, deleted_at = now()
  where xac_nhan_at is null and khong_phai_at is null and gui_at is null and deleted_at is null and created_at < now() - interval '7 days';
$$;

-- Kho đã lớn tới mức nên dừng nhận thư mới chưa (gói miễn phí có 500 MB cho mọi thứ, thư chờ tới 5 năm nên phải có trần).
create or replace function public.thu_minh_day() returns boolean
language sql stable security definer set search_path = '' as $$
  select pg_catalog.pg_total_relation_size('public.thu_minh'::regclass) > 150 * 1024 * 1024 or pg_catalog.pg_database_size(pg_catalog.current_database()) > 400 * 1024 * 1024;
$$;

-- Bảng đếm cho trang Quản trị: chỉ con số, không có chữ nào của khách.
create or replace function public.thu_minh_dem() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'khong_duoc_phep'; end if;
  return (select json_build_object(
    'cho', count(*) filter (where xac_nhan_at is not null and gui_at is null and deleted_at is null),
    'chua_xac_nhan', count(*) filter (where xac_nhan_at is null and gui_at is null and deleted_at is null),
    'da_gui', count(*) filter (where gui_at is not null),
    'tra', count(*) filter (where tra_at is not null and goi is not null and khong_phai_at is null),
    'loi', count(*) filter (where lan_loi > 0 and gui_at is null and deleted_at is null),
    'gan_nhat', min(ngay) filter (where xac_nhan_at is not null and gui_at is null and deleted_at is null)) from public.thu_minh);
end $$;

-- Đồng hồ: 7 giờ tới 12 giờ trưa giờ Việt Nam, mỗi giờ xem bảng một lần; có thư tới hạn mới gọi hàm gửi, không có thì thôi (không tốn lượt gọi hàm).
create or replace function public.thu_minh_tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.thu_minh_don();
  if exists (select 1 from public.thu_minh where ngay <= (now() at time zone 'Asia/Ho_Chi_Minh')::date and xac_nhan_at is not null and gui_at is null and deleted_at is null and goi is not null and lan_loi < 20 and not public.thu_minh_chan(email_ma)) then
    perform net.http_post(url := 'https://gncrtwkdjihtwyfnudxw.supabase.co/functions/v1/thu-minh/toi-han', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 120000);
  end if;
  if exists (select 1 from public.thu_minh where tra_at is not null and tra_bao_at is null and goi is not null and khong_phai_at is null) then
    perform net.http_post(url := 'https://gncrtwkdjihtwyfnudxw.supabase.co/functions/v1/thu-minh/bao-tra', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 30000);
  end if;
end $$;

-- ===== Thư bị trả về (anh bảo làm 2/1/2027) =====
-- Amazon báo về hàm tu-dong/ses, hàm đó gọi thu_minh_tra với mã lá thư. Không có email, tên hay lời thư nào đi qua đây.
create or replace function public.thu_minh_tra(p_ses text, p_loai text, p_kieu text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_ses, '') = '' then return; end if;
  update public.thu_minh set tra_at = now(), tra_so = tra_so + 1, tra_bao_at = null, tra_loai = case
      when p_kieu in ('Suppressed', 'OnAccountSuppressionList', 'OnTenantSuppressionList') then 'chan'
      when p_loai = 'Permanent' then 'hong'
      when p_kieu = 'MailboxFull' then 'day'
      else 'tam' end
    where ses_id = p_ses and gui_at is not null and tra_at is null;
  if not found then return; end if;
  perform net.http_post(url := 'https://gncrtwkdjihtwyfnudxw.supabase.co/functions/v1/thu-minh/bao-tra', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 30000);
end $$;

-- Lấy số thư cần báo và đánh dấu đã báo. Mỗi giờ nhiều nhất một email, phần còn lại đồng hồ sáng hôm sau báo.
create or replace function public.thu_minh_bao_lay() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('thu_minh_bao'));
  if exists (select 1 from public.thu_minh where tra_bao_at > now() - interval '1 hour') then return 0; end if;
  update public.thu_minh set tra_bao_at = now() where tra_at is not null and tra_bao_at is null and goi is not null and khong_phai_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Danh sách cho Bảng tin: ngày và lý do, không có chữ nào của khách.
create or replace function public.thu_minh_tra_ve() returns table(id uuid, ngay date, tra_at timestamptz, loai text, so int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'khong_duoc_phep'; end if;
  return query select t.id, t.ngay, t.tra_at, t.tra_loai, t.tra_so from public.thu_minh t
    where t.tra_at is not null and t.goi is not null and t.khong_phai_at is null order by t.tra_at desc limit 50;
end $$;

-- Nút Gửi lại: đưa lá thư về hàng chờ rồi gọi hàm gửi ngay. Lại bị trả về thì lá thư hiện lại ở Bảng tin.
create or replace function public.thu_minh_gui_lai(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'khong_duoc_phep'; end if;
  update public.thu_minh set gui_at = null, tra_at = null, tra_loai = null, tra_bao_at = null, ses_id = null, dang_gui_at = null, lan_loi = 0, loi = null
    where id = p_id and tra_at is not null and goi is not null and khong_phai_at is null and deleted_at is null and not public.thu_minh_chan(email_ma);
  if not found then return false; end if;
  perform net.http_post(url := 'https://gncrtwkdjihtwyfnudxw.supabase.co/functions/v1/thu-minh/toi-han', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 120000);
  return true;
end $$;

-- Khách xác nhận lá thư và còn tick "Nhận thư từ Tuấn": đưa email vào danh sách Khách của app Tự động (shop của anh), nhãn thu-gui-chinh-minh. Cùng cách làm với hoc_sang_khach của trang học.
-- Chỉ có email và nhãn. Đã có trong danh sách thì chỉ thêm nhãn; người đã huỷ nhận thư thì vẫn là đã huỷ; người anh bỏ vào thùng rác thì vẫn ở thùng rác.
create or replace function public.thu_minh_khach(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare ws bigint; em text := lower(btrim(p_email)); c public.td_contacts;
begin
  if not public.td_email_dung(em) then return; end if;
  select id into ws from public.td_workspaces where plan = 'chu-nen-tang' order by id limit 1;
  if ws is null then return; end if;
  insert into public.td_contacts(workspace_id, email, status, tags, source, consent_at, confirmed_at)
    values (ws, em, 'dang-nhan', array['thu-gui-chinh-minh'], 'thu-gui-chinh-minh', now(), now())
    on conflict (workspace_id, lower(email)) where email is not null do nothing returning * into c;
  if c.id is not null then return; end if;
  update public.td_contacts t set
    tags = case when 'thu-gui-chinh-minh' = any(t.tags) then t.tags else array_append(t.tags, 'thu-gui-chinh-minh') end,
    status = case when t.deleted_at is null and t.status in ('chi-luu', 'cho-xac-nhan') then 'dang-nhan' else t.status end,
    consent_at = case when t.deleted_at is null and t.status in ('chi-luu', 'cho-xac-nhan') then now() else t.consent_at end,
    confirmed_at = case when t.deleted_at is null and t.status in ('chi-luu', 'cho-xac-nhan') then now() else t.confirmed_at end
  where t.workspace_id = ws and lower(t.email) = em;
end $$;

revoke all on function public.thu_minh_tra(text, text, text), public.thu_minh_bao_lay(), public.thu_minh_tra_ve(), public.thu_minh_gui_lai(uuid), public.thu_minh_khach(text), public.thu_minh_lay(int), public.thu_minh_don(int), public.thu_minh_tick(), public.thu_minh_dem(), public.thu_minh_day(), public.thu_minh_chan(text) from public, anon, authenticated;
grant execute on function public.thu_minh_lay(int), public.thu_minh_day(), public.thu_minh_khach(text), public.thu_minh_tra(text, text, text), public.thu_minh_bao_lay() to service_role;
grant execute on function public.thu_minh_dem(), public.thu_minh_tra_ve(), public.thu_minh_gui_lai(uuid) to authenticated;
select cron.schedule('thu-minh', '0 0-5 * * *', 'select public.thu_minh_tick()');
