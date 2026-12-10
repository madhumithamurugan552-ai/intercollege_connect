begin;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  university text,
  location text,
  website text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists colleges_name_lower_unique on public.colleges (lower(name));
create index if not exists colleges_university_lower_idx on public.colleges (lower(university));
create index if not exists colleges_name_trgm_idx on public.colleges using gin (name extensions.gin_trgm_ops);
create index if not exists colleges_university_trgm_idx on public.colleges using gin (university extensions.gin_trgm_ops);
create index if not exists colleges_location_trgm_idx on public.colleges using gin (location extensions.gin_trgm_ops);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('academic', 'placement')),
  description text not null default '',
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (type, name)
);
create unique index if not exists categories_type_name_lower_unique on public.categories (type, lower(name));
create index if not exists categories_type_active_name_idx on public.categories (type, is_active, name);
create index if not exists categories_name_trgm_idx on public.categories using gin (name extensions.gin_trgm_ops);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo text not null default '',
  description text not null default '' check (char_length(description) <= 1000),
  selection_process jsonb not null default '[]'::jsonb
    check (jsonb_typeof(selection_process) = 'array'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists companies_name_lower_unique on public.companies (lower(name));
create index if not exists companies_active_name_idx on public.companies (active, name);

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null unique,
  password_hash text not null,
  college_id uuid references public.colleges(id) on delete set null,
  university text,
  department text,
  degree text,
  academic_year integer check (academic_year between 1 and 10),
  role text not null default 'student' check (role in ('student', 'admin')),
  is_verified boolean not null default false,
  verification_token text,
  verification_token_expires timestamptz,
  reset_token text,
  reset_token_expires timestamptz,
  avatar text not null default '',
  avatar_public_id text,
  badge text not null default '',
  theme text not null default 'dark' check (theme in ('light', 'dark')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists users_email_lower_unique on public.users (lower(email));
create index if not exists users_role_status_idx on public.users (role, status);
create index if not exists users_college_department_year_idx on public.users (college_id, department, academic_year);
create index if not exists users_verification_token_idx on public.users (verification_token) where verification_token is not null;
create index if not exists users_reset_token_idx on public.users (reset_token) where reset_token is not null;
create index if not exists users_name_trgm_idx on public.users using gin (name extensions.gin_trgm_ops);
create index if not exists users_email_trgm_idx on public.users using gin (email extensions.gin_trgm_ops);
create index if not exists users_department_trgm_idx on public.users using gin (department extensions.gin_trgm_ops);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 180),
  description text not null check (char_length(description) between 1 and 5000),
  college_id uuid not null references public.colleges(id) on delete restrict,
  department text not null,
  subject text not null,
  category_id uuid not null references public.categories(id) on delete restrict,
  company_id uuid references public.companies(id) on delete set null,
  academic_year integer not null check (academic_year between 1 and 10),
  file_url text not null,
  public_id text not null unique,
  file_type text not null check (file_type in (
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  )),
  file_size integer not null check (file_size between 1 and 15728640),
  uploader_id uuid not null references public.users(id) on delete cascade,
  download_count integer not null default 0 check (download_count >= 0),
  likes_count integer not null default 0 check (likes_count >= 0),
  avg_rating numeric(3, 2) not null default 0 check (avg_rating between 0 and 5),
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(subject, ''))
  ) stored
);
create index if not exists resources_search_vector_gin_idx on public.resources using gin(search_vector);
create index if not exists resources_title_trgm_idx on public.resources using gin (title extensions.gin_trgm_ops);
create index if not exists resources_description_trgm_idx on public.resources using gin (description extensions.gin_trgm_ops);
create index if not exists resources_subject_trgm_idx on public.resources using gin (subject extensions.gin_trgm_ops);
create index if not exists resources_filters_idx on public.resources (status, college_id, department, category_id, academic_year);
create index if not exists resources_company_created_idx on public.resources (status, company_id, created_at desc);
create index if not exists resources_created_idx on public.resources (status, created_at desc);
create index if not exists resources_downloads_idx on public.resources (status, download_count desc, created_at desc);
create index if not exists resources_rating_idx on public.resources (status, avg_rating desc, created_at desc);
create index if not exists resources_uploader_idx on public.resources (uploader_id, status, created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists comments_resource_created_idx on public.comments (resource_id, created_at desc);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, resource_id)
);
create index if not exists bookmarks_user_created_idx on public.bookmarks (user_id, created_at desc);
create index if not exists bookmarks_resource_idx on public.bookmarks (resource_id);

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  value integer not null check (value between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, resource_id)
);
create index if not exists ratings_resource_idx on public.ratings (resource_id);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, resource_id)
);
create index if not exists likes_resource_created_idx on public.likes (resource_id, created_at desc);
create index if not exists likes_user_created_idx on public.likes (user_id, created_at desc);

create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists downloads_resource_created_idx on public.downloads (resource_id, created_at desc);
create index if not exists downloads_user_created_idx on public.downloads (user_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 100),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  reviewed_by_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reports_status_created_idx on public.reports (status, created_at desc);
create index if not exists reports_reason_trgm_idx on public.reports using gin (reason extensions.gin_trgm_ops);
create index if not exists reports_details_trgm_idx on public.reports using gin (details extensions.gin_trgm_ops);

create table if not exists public.view_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  viewed_at timestamptz not null default now()
);
create index if not exists view_history_user_viewed_idx on public.view_history (user_id, viewed_at desc);
create index if not exists view_history_resource_viewed_idx on public.view_history (resource_id, viewed_at desc);

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete restrict,
  year integer not null check (year between 2000 and 2100),
  role text not null check (char_length(role) between 1 and 120),
  rounds jsonb not null
    check (jsonb_typeof(rounds) = 'array' and jsonb_array_length(rounds) between 1 and 12),
  summary text not null check (char_length(summary) between 1 and 4000),
  tips text not null check (char_length(tips) between 1 and 3000),
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists experiences_company_status_created_idx on public.experiences (company_id, status, created_at desc);
create index if not exists experiences_author_created_idx on public.experiences (author_id, created_at desc);

create table if not exists public.support_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  category text not null check (category in ('feedback', 'support', 'bug')),
  subject text not null check (char_length(subject) between 1 and 160),
  message text not null check (char_length(message) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists support_feedback_user_created_idx on public.support_feedback (user_id, created_at desc);

create or replace function public.update_resource_like_count()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    update public.resources set likes_count = likes_count + 1 where id = new.resource_id;
    return new;
  end if;
  update public.resources set likes_count = greatest(0, likes_count - 1) where id = old.resource_id;
  return old;
end;
$$;
drop trigger if exists likes_update_resource_count on public.likes;
create trigger likes_update_resource_count
after insert or delete on public.likes
for each row execute function public.update_resource_like_count();

create or replace function public.update_resource_download_count()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    update public.resources set download_count = download_count + 1 where id = new.resource_id;
    return new;
  end if;
  update public.resources set download_count = greatest(0, download_count - 1) where id = old.resource_id;
  return old;
end;
$$;
drop trigger if exists downloads_update_resource_count on public.downloads;
create trigger downloads_update_resource_count
after insert or delete on public.downloads
for each row execute function public.update_resource_download_count();

create or replace function public.update_resource_rating()
returns trigger
language plpgsql
as $$
declare
  target_resource_id uuid;
begin
  target_resource_id := case when tg_op = 'DELETE' then old.resource_id else new.resource_id end;
  update public.resources
  set avg_rating = coalesce((
    select round(avg(value)::numeric, 2)
    from public.ratings
    where resource_id = target_resource_id
  ), 0)
  where id = target_resource_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
drop trigger if exists ratings_update_resource_rating on public.ratings;
create trigger ratings_update_resource_rating
after insert or update or delete on public.ratings
for each row execute function public.update_resource_rating();

do $$
declare
  table_name text;
begin
  foreach table_name in array array['colleges', 'categories', 'companies', 'users', 'comments', 'ratings', 'reports', 'experiences']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end;
$$;

create or replace function public.get_platform_stats()
returns table(registered_students bigint, colleges bigint, resources bigint, downloads bigint)
language sql
stable
as $$
  select
    (select count(*) from public.users where role = 'student'),
    (select count(*) from public.colleges where is_active),
    (select count(*) from public.resources where status = 'active'),
    (select count(*) from public.downloads);
$$;

create or replace function public.get_dashboard_counts(target_user_id uuid)
returns table(uploaded_resources bigint, downloads_received bigint, saved_resources bigint)
language sql
stable
as $$
  select
    (select count(*) from public.resources where uploader_id = target_user_id and status = 'active'),
    (select count(*) from public.downloads d join public.resources r on r.id = d.resource_id
      where r.uploader_id = target_user_id and r.status = 'active'),
    (select count(*) from public.bookmarks b join public.resources r on r.id = b.resource_id
      where b.user_id = target_user_id and r.status = 'active');
$$;

create or replace function public.get_contributor_stats()
returns table(user_id uuid, uploads bigint, downloads bigint, likes bigint)
language sql
stable
as $$
  select
    u.id,
    (select count(*) from public.resources r where r.uploader_id = u.id and r.status = 'active'),
    (select count(*) from public.downloads d join public.resources r on r.id = d.resource_id
      where r.uploader_id = u.id and r.status = 'active'),
    (select count(*) from public.likes l join public.resources r on r.id = l.resource_id
      where r.uploader_id = u.id and r.status = 'active')
  from public.users u
  where u.role = 'student' and u.status = 'active'
    and exists (select 1 from public.resources r where r.uploader_id = u.id and r.status = 'active');
$$;

create or replace function public.get_admin_student_stats()
returns table(user_id uuid, uploads bigint, downloads bigint)
language sql
stable
as $$
  select
    u.id,
    (select count(*) from public.resources r where r.uploader_id = u.id and r.status = 'active'),
    (select count(*) from public.downloads d join public.resources r on r.id = d.resource_id
      where r.uploader_id = u.id and r.status = 'active')
  from public.users u
  where u.role = 'student';
$$;

create or replace function public.get_trending_resources(max_rows integer default 5, candidate_ids uuid[] default null)
returns table(resource_id uuid, score bigint)
language sql
stable
as $$
  with resource_activity as (
    select
      r.id,
      r.created_at,
      coalesce(d.downloads, 0) * 3 + coalesce(l.likes, 0) * 2 + coalesce(v.views, 0) as score
    from public.resources r
    left join lateral (
      select count(*) as downloads from public.downloads
      where resource_id = r.id and created_at >= now() - interval '30 days'
    ) d on true
    left join lateral (
      select count(*) as likes from public.likes
      where resource_id = r.id and created_at >= now() - interval '30 days'
    ) l on true
    left join lateral (
      select count(*) as views from public.view_history
      where resource_id = r.id and viewed_at >= now() - interval '30 days'
    ) v on true
    where r.status = 'active' and (candidate_ids is null or r.id = any(candidate_ids))
  )
  select id, score
  from resource_activity
  where score > 0
  order by score desc, created_at desc
  limit greatest(0, least(coalesce(max_rows, 5), 10000));
$$;

create or replace function public.search_resource_ids(search_term text)
returns table(resource_id uuid)
language sql
stable
as $$
  select r.id
  from public.resources r
  where r.status = 'active'
    and (
      r.search_vector @@ plainto_tsquery('simple', coalesce(search_term, ''))
      or r.title ilike '%' || coalesce(search_term, '') || '%'
      or r.description ilike '%' || coalesce(search_term, '') || '%'
      or r.subject ilike '%' || coalesce(search_term, '') || '%'
    )
  order by ts_rank(r.search_vector, plainto_tsquery('simple', coalesce(search_term, ''))) desc, r.created_at desc;
$$;

create or replace function public.get_college_student_counts()
returns table(college_id uuid, student_count bigint)
language sql
stable
as $$
  select c.id, count(u.id)
  from public.colleges c
  left join public.users u on u.college_id = c.id and u.role = 'student'
  group by c.id;
$$;

create or replace function public.get_college_resource_counts()
returns table(college_id uuid, resource_count bigint)
language sql
stable
as $$
  select c.id, count(r.id)
  from public.colleges c
  left join public.resources r on r.college_id = c.id and r.status = 'active'
  group by c.id;
$$;

create or replace function public.get_category_resource_counts()
returns table(category_id uuid, resource_count bigint)
language sql
stable
as $$
  select c.id, count(r.id)
  from public.categories c
  left join public.resources r on r.category_id = c.id and r.status = 'active'
  group by c.id;
$$;

create or replace function public.get_company_resource_counts(company_ids uuid[])
returns table(company_id uuid, resource_count bigint)
language sql
stable
as $$
  select c.id, count(r.id)
  from public.companies c
  left join public.resources r on r.company_id = c.id and r.status = 'active'
  where c.id = any(coalesce(company_ids, '{}'::uuid[]))
  group by c.id;
$$;

create or replace function public.get_company_section_counts(target_company_id uuid)
returns table(category_id uuid, resource_count bigint)
language sql
stable
as $$
  select c.id, count(r.id)
  from public.categories c
  left join public.resources r on r.category_id = c.id
    and r.company_id = target_company_id and r.status = 'active'
  where c.type = 'placement'
  group by c.id;
$$;

create or replace function public.get_admin_downloads_by_day(day_limit integer default 30)
returns table(download_day date, download_count bigint)
language sql
stable
as $$
  with days as (
    select generate_series(
      current_date - (greatest(1, least(coalesce(day_limit, 30), 365)) - 1),
      current_date,
      interval '1 day'
    )::date as day
  )
  select days.day, count(d.id)
  from days
  left join public.downloads d on d.created_at::date = days.day
  group by days.day
  order by days.day;
$$;

create or replace function public.get_admin_uploads_by_category()
returns table(category_id uuid, category_name text, category_type text, upload_count bigint)
language sql
stable
as $$
  select c.id, c.name, c.type, count(r.id)
  from public.categories c
  left join public.resources r on r.category_id = c.id and r.status = 'active'
  where c.is_active
  group by c.id, c.name, c.type
  order by count(r.id) desc, c.name;
$$;

create or replace function public.get_admin_downloads_by_format()
returns table(file_type text, download_count bigint)
language sql
stable
as $$
  select r.file_type, count(d.id)
  from public.downloads d
  join public.resources r on r.id = d.resource_id
  group by r.file_type
  order by count(d.id) desc, r.file_type;
$$;

create or replace function public.get_admin_top_resources(max_rows integer default 10)
returns table(resource_id uuid, title text, download_count bigint, avg_rating numeric)
language sql
stable
as $$
  select r.id, r.title, r.download_count::bigint, r.avg_rating
  from public.resources r
  where r.status = 'active'
  order by r.download_count desc, r.created_at desc
  limit greatest(0, least(coalesce(max_rows, 10), 100));
$$;

alter table public.colleges enable row level security;
alter table public.categories enable row level security;
alter table public.companies enable row level security;
alter table public.users enable row level security;
alter table public.resources enable row level security;
alter table public.comments enable row level security;
alter table public.bookmarks enable row level security;
alter table public.ratings enable row level security;
alter table public.likes enable row level security;
alter table public.downloads enable row level security;
alter table public.reports enable row level security;
alter table public.view_history enable row level security;
alter table public.experiences enable row level security;
alter table public.support_feedback enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

commit;
