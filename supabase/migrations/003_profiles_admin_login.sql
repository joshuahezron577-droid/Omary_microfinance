-- Run in Supabase SQL Editor.
-- This preserves an existing profiles table and adds only missing columns.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  "Full_name" text not null,
  email text not null,
  role text not null default 'customer',
  created_at timestamptz not null default now(),
  is_active boolean not null default true,
  username text
);

alter table public.profiles
  add column if not exists "Full_name" text;

alter table public.profiles
  add column if not exists email text;

alter table public.profiles
  add column if not exists role text default 'customer';

alter table public.profiles
  add column if not exists created_at timestamptz default now();

alter table public.profiles
  add column if not exists is_active boolean default true;

alter table public.profiles
  add column if not exists username text;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and lower(trim(role)) = 'admin'
  );
$$;

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile"
  on public.profiles;
create policy "Users can read own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Admins can read profiles"
  on public.profiles;
create policy "Admins can read profiles"
  on public.profiles
  for select
  using (public.is_admin());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    "Full_name",
    email,
    role,
    is_active,
    username
  )
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      split_part(new.email, '@', 1)
    ),
    new.email,
    'customer',
    true,
    coalesce(
      new.raw_user_meta_data->>'username',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created
  on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Replace the email below with the admin email created in Authentication > Users.
-- This creates or updates the profile row for that existing Auth user.
insert into public.profiles (
  id,
  "Full_name",
  email,
  role,
  is_active,
  username
)
select
  u.id,
  coalesce(
    u.raw_user_meta_data->>'full_name',
    split_part(u.email, '@', 1)
  ),
  u.email,
  'admin',
  true,
  coalesce(
    u.raw_user_meta_data->>'username',
    split_part(u.email, '@', 1)
  )
from auth.users u
where lower(u.email) = lower('admin@example.com')
on conflict (id) do update
set
  role = 'admin',
  is_active = true,
  email = excluded.email,
  "Full_name" = excluded."Full_name";
