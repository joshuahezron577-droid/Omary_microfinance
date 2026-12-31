-- Run this after creating the profiles table.
-- It creates the admin profile row for the existing Supabase Auth user.

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile"
  on public.profiles;
create policy "Users can read own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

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
where lower(u.email) = lower('joshuahezron577@gmail.com')
on conflict (id) do update
set
  role = 'admin',
  is_active = true,
  email = excluded.email,
  "Full_name" = excluded."Full_name";
