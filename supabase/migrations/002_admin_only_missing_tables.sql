-- Safe to run on an existing Supabase project.
-- Existing tables and data are preserved.

create extension if not exists pgcrypto;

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

create table if not exists public.office_clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  nida_id text not null,
  address text not null,
  email text,
  occupation text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists office_clients_nida_id_idx
  on public.office_clients (nida_id);

create table if not exists public.office_loans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.office_clients(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  interest_rate numeric(6,2) not null default 0 check (interest_rate >= 0),
  repayment_frequency text not null check (
    repayment_frequency in ('daily', 'weekly', 'monthly')
  ),
  start_date date not null,
  due_date date not null,
  status text not null default 'active' check (
    status in ('active', 'completed', 'overdue')
  ),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.office_loans(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  payment_method text not null check (
    payment_method in ('cash', 'mpesa', 'airtel_money', 'tigo_pesa')
  ),
  reference text,
  recorded_by uuid not null references auth.users(id),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.system_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  key text primary key,
  value text not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- Existing system_settings table is preserved and gets the missing column.
alter table public.system_settings
  add column if not exists updated_by uuid references auth.users(id);

alter table public.office_clients enable row level security;
alter table public.office_loans enable row level security;
alter table public.repayments enable row level security;
alter table public.system_logs enable row level security;
alter table public.system_settings enable row level security;

drop policy if exists "Admins manage office clients"
  on public.office_clients;
create policy "Admins manage office clients"
  on public.office_clients for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage office loans"
  on public.office_loans;
create policy "Admins manage office loans"
  on public.office_loans for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage repayments"
  on public.repayments;
create policy "Admins manage repayments"
  on public.repayments for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins read system logs"
  on public.system_logs;
create policy "Admins read system logs"
  on public.system_logs for select
  using (public.is_admin());

drop policy if exists "Admins insert system logs"
  on public.system_logs;
create policy "Admins insert system logs"
  on public.system_logs for insert
  with check (public.is_admin());

drop policy if exists "Admins manage system settings"
  on public.system_settings;
create policy "Admins manage system settings"
  on public.system_settings for all
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists office_clients_updated_at
  on public.office_clients;
create trigger office_clients_updated_at
before update on public.office_clients
for each row execute function public.set_updated_at();

drop trigger if exists office_loans_updated_at
  on public.office_loans;
create trigger office_loans_updated_at
before update on public.office_loans
for each row execute function public.set_updated_at();

create or replace function public.record_office_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin uuid;
  action_name text;
  entity text;
  entity_uuid uuid;
  payload jsonb;
begin
  if tg_table_name = 'office_clients' then
    admin := coalesce(new.created_by, auth.uid());
    action_name := case
      when tg_op = 'INSERT' then 'CLIENT_REGISTERED'
      else 'CLIENT_UPDATED'
    end;
    entity := 'client';
    entity_uuid := new.id;
    payload := jsonb_build_object('full_name', new.full_name, 'phone', new.phone);
  elsif tg_table_name = 'office_loans' then
    admin := coalesce(new.created_by, auth.uid());
    action_name := case
      when tg_op = 'INSERT' then 'LOAN_CREATED'
      when old.status is distinct from new.status then 'LOAN_STATUS_UPDATED'
      else 'LOAN_UPDATED'
    end;
    entity := 'loan';
    entity_uuid := new.id;
    payload := jsonb_build_object(
      'client_id', new.client_id,
      'amount', new.amount,
      'status', new.status
    );
  elsif tg_table_name = 'repayments' then
    admin := coalesce(new.recorded_by, auth.uid());
    action_name := 'PAYMENT_RECORDED';
    entity := 'repayment';
    entity_uuid := new.id;
    payload := jsonb_build_object(
      'loan_id', new.loan_id,
      'amount', new.amount,
      'payment_method', new.payment_method
    );
  else
    admin := coalesce(new.updated_by, auth.uid());
    action_name := 'SETTINGS_UPDATED';
    entity := 'settings';
    entity_uuid := null;
    payload := jsonb_build_object('key', new.key, 'value', new.value);
  end;

  insert into public.system_logs (
    admin_id,
    action,
    entity_type,
    entity_id,
    details
  )
  values (
    admin,
    action_name,
    entity,
    entity_uuid,
    payload
  );

  return new;
end;
$$;

drop trigger if exists office_clients_audit
  on public.office_clients;
create trigger office_clients_audit
after insert or update on public.office_clients
for each row execute function public.record_office_audit();

drop trigger if exists office_loans_audit
  on public.office_loans;
create trigger office_loans_audit
after insert or update on public.office_loans
for each row execute function public.record_office_audit();

drop trigger if exists repayments_audit
  on public.repayments;
create trigger repayments_audit
after insert on public.repayments
for each row execute function public.record_office_audit();

drop trigger if exists system_settings_audit
  on public.system_settings;
create trigger system_settings_audit
after insert or update on public.system_settings
for each row execute function public.record_office_audit();

create or replace function public.apply_repayment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  loan public.office_loans%rowtype;
  total numeric(14,2);
  paid numeric(14,2);
begin
  select * into loan
  from public.office_loans
  where id = new.loan_id
  for update;

  total := loan.amount + (loan.amount * loan.interest_rate / 100);
  paid := least(total, loan.amount_paid + new.amount);

  update public.office_loans
  set
    amount_paid = paid,
    status = case
      when paid >= total then 'completed'
      when loan.due_date < current_date then 'overdue'
      else 'active'
    end
  where id = new.loan_id;

  return new;
end;
$$;

drop trigger if exists repayments_apply_balance
  on public.repayments;
create trigger repayments_apply_balance
after insert on public.repayments
for each row execute function public.apply_repayment();

create or replace function public.refresh_overdue_loans()
returns void
language sql
security definer
set search_path = public
as $$
  update public.office_loans
  set status = 'overdue'
  where status = 'active'
    and due_date < current_date;
$$;

revoke all on function public.refresh_overdue_loans() from public;
