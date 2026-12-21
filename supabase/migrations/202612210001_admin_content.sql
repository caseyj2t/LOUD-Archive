create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from anon, authenticated;

create policy "Admins can read their own access"
  on public.admin_users
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.site_content (
  id text primary key check (id = 'main'),
  content jsonb not null,
  is_published boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

alter table public.site_content enable row level security;
revoke all on table public.site_content from anon, authenticated;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_site_admin() from public, anon;
grant execute on function public.is_site_admin() to authenticated;

create policy "Anyone can read published site content"
  on public.site_content
  for select
  to anon, authenticated
  using (is_published = true);

create policy "Admins can read all site content"
  on public.site_content
  for select
  to authenticated
  using ((select public.is_site_admin()));

create policy "Admins can insert site content"
  on public.site_content
  for insert
  to authenticated
  with check ((select public.is_site_admin()));

create policy "Admins can update site content"
  on public.site_content
  for update
  to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;
grant select on public.admin_users to authenticated;
