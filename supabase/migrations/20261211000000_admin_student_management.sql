begin;

alter table public.users
  add column if not exists last_login_at timestamptz,
  add column if not exists login_count integer not null default 0 check (login_count >= 0),
  add column if not exists suspended_reason text,
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_by uuid references public.users(id) on delete set null,
  add column if not exists terms_accepted_at timestamptz;

create index if not exists users_college_idx on public.users (college_id);
create index if not exists users_university_lower_idx on public.users (lower(university));
create index if not exists users_department_lower_idx on public.users (lower(department));
create index if not exists users_status_idx on public.users (status);
create index if not exists users_created_at_idx on public.users (created_at desc);
create index if not exists users_last_login_idx on public.users (last_login_at desc);
create index if not exists users_search_text_idx
  on public.users using gin (to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(email, '')));

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.users(id) on delete set null,
  action text not null check (char_length(action) between 1 and 80),
  target_user_id uuid,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  ip_address text,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index if not exists admin_audit_logs_action_created_idx on public.admin_audit_logs (action, created_at desc);
create index if not exists admin_audit_logs_target_created_idx on public.admin_audit_logs (target_user_id, created_at desc);
create index if not exists admin_audit_logs_admin_created_idx on public.admin_audit_logs (admin_id, created_at desc);

create or replace function public.get_admin_student_metrics(target_user_id uuid)
returns table(
  uploads_count bigint,
  total_downloads_received bigint,
  bookmarks_count bigint,
  comments_count bigint,
  reports_against_count bigint
)
language sql
stable
as $$
  select
    (select count(*) from public.resources r where r.uploader_id = target_user_id),
    (select count(*) from public.downloads d join public.resources r on r.id = d.resource_id
      where r.uploader_id = target_user_id),
    (select count(*) from public.bookmarks b where b.user_id = target_user_id),
    (select count(*) from public.comments c where c.user_id = target_user_id),
    (select count(*) from public.reports rep join public.resources r on r.id = rep.resource_id
      where r.uploader_id = target_user_id);
$$;

create or replace function public.get_admin_student_page(
  p_search text default null,
  p_college_id uuid default null,
  p_university text default null,
  p_department text default null,
  p_degree text default null,
  p_academic_year integer default null,
  p_status text default null,
  p_verified boolean default null,
  p_joined_from date default null,
  p_joined_to date default null,
  p_sort text default 'newest',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table(
  id uuid,
  name text,
  email text,
  college_id uuid,
  university text,
  department text,
  degree text,
  academic_year integer,
  role text,
  status text,
  is_verified boolean,
  avatar text,
  badge text,
  last_login_at timestamptz,
  login_count integer,
  created_at timestamptz,
  college_name text,
  uploads_count bigint,
  total_downloads_received bigint,
  bookmarks_count bigint,
  comments_count bigint,
  reports_against_count bigint,
  total_count bigint
)
language sql
stable
as $$
  with filtered_students as (
    select
      u.id, u.name, u.email, u.college_id, u.university, u.department, u.degree,
      u.academic_year, u.role, u.status, u.is_verified, u.avatar, u.badge,
      u.last_login_at, u.login_count, u.created_at, c.name as college_name
    from public.users u
    left join public.colleges c on c.id = u.college_id
    where u.role = 'student'
      and (p_search is null or p_search = ''
        or position(lower(p_search) in lower(u.name)) > 0
        or position(lower(p_search) in lower(u.email)) > 0)
      and (p_college_id is null or u.college_id = p_college_id)
      and (p_university is null or lower(coalesce(u.university, '')) = lower(p_university))
      and (p_department is null or lower(coalesce(u.department, '')) = lower(p_department))
      and (p_degree is null or lower(coalesce(u.degree, '')) = lower(p_degree))
      and (p_academic_year is null or u.academic_year = p_academic_year)
      and (p_status is null or u.status = p_status)
      and (p_verified is null or u.is_verified = p_verified)
      and (p_joined_from is null or u.created_at >= p_joined_from::timestamptz)
      and (p_joined_to is null or u.created_at < (p_joined_to + 1)::timestamptz)
  ),
  enriched_students as (
    select
      f.*,
      (select count(*) from public.resources r where r.uploader_id = f.id) as uploads_count,
      (select count(*) from public.downloads d join public.resources r on r.id = d.resource_id
        where r.uploader_id = f.id) as total_downloads_received,
      (select count(*) from public.bookmarks b where b.user_id = f.id) as bookmarks_count,
      (select count(*) from public.comments c where c.user_id = f.id) as comments_count,
      (select count(*) from public.reports rep join public.resources r on r.id = rep.resource_id
        where r.uploader_id = f.id) as reports_against_count
    from filtered_students f
  )
  select
    s.id, s.name, s.email, s.college_id, s.university, s.department, s.degree,
    s.academic_year, s.role, s.status, s.is_verified, s.avatar, s.badge,
    s.last_login_at, s.login_count, s.created_at, s.college_name,
    s.uploads_count, s.total_downloads_received, s.bookmarks_count,
    s.comments_count, s.reports_against_count, count(*) over()
  from enriched_students s
  order by
    case when p_sort = 'newest' then s.created_at end desc,
    case when p_sort = 'oldest' then s.created_at end asc,
    case when p_sort = 'name' then lower(s.name) end asc,
    case when p_sort = 'uploads' then s.uploads_count end desc,
    case when p_sort = 'downloads' then s.total_downloads_received end desc,
    case when p_sort = 'lastLogin' then s.last_login_at end desc nulls last,
    s.created_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 500))
  offset greatest(0, coalesce(p_offset, 0));
$$;

create or replace function public.record_user_login(target_user_id uuid)
returns integer
language plpgsql
as $$
declare
  updated_count integer;
begin
  update public.users
  set last_login_at = now(), login_count = login_count + 1
  where id = target_user_id;
  get diagnostics updated_count = row_count;
  return updated_count;
end;
$$;

alter table public.admin_audit_logs enable row level security;
revoke all on public.admin_audit_logs from anon, authenticated;
grant all on public.admin_audit_logs to service_role;
revoke all on function public.get_admin_student_metrics(uuid) from public, anon, authenticated;
revoke all on function public.get_admin_student_page(text, uuid, text, text, text, integer, text, boolean, date, date, text, integer, integer) from public, anon, authenticated;
revoke all on function public.record_user_login(uuid) from public, anon, authenticated;
grant execute on function public.get_admin_student_metrics(uuid) to service_role;
grant execute on function public.get_admin_student_page(text, uuid, text, text, text, integer, text, boolean, date, date, text, integer, integer) to service_role;
grant execute on function public.record_user_login(uuid) to service_role;

commit;

notify pgrst, 'reload schema';
