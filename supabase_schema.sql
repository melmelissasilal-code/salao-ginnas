-- ============================================================================
-- Salão Ginnas — Schema Supabase Multi-Tenant SaaS-Ready (Fase 1)
-- Seguro para rodar em bancos novos OU já existentes (100% idempotente).
-- Execute este script no SQL Editor do projeto Supabase.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Salões (Multi-tenant SaaS)
create table if not exists public.salons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  whatsapp text not null default '',
  instagram text not null default '',
  address text not null default '',
  opening_hours text not null default 'Terça a Sábado · 09h às 18h · Sábado e Domingo também por agendamento',
  card_debit_fee_pct numeric(5, 2) not null default 1.99,
  card_credit_fee_pct numeric(5, 2) not null default 4.99,
  google_review_url text default 'https://maps.app.goo.gl/9zxZQWDFw5529egu8',
  plan text not null default 'pro' check (plan in ('free', 'pro', 'enterprise')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.salons
  add column if not exists google_review_url text default 'https://maps.app.goo.gl/9zxZQWDFw5529egu8';

-- Seed padrão do Salão Ginnas
insert into public.salons (id, slug, name, whatsapp, instagram, address, opening_hours, plan)
values (
  '00000000-0000-4000-8000-000000000001',
  'salao-ginnas',
  'Salão Ginnas',
  '(85) 98800-8837',
  '@salaoginnas_',
  'Rua Leon Gradvol, 1425 — Fortaleza, CE',
  'Terça a Sábado · 09h às 18h · Sábado e Domingo também por agendamento',
  'pro'
)
on conflict (id) do nothing;

update public.salons
set opening_hours = 'Terça a Sábado · 09h às 18h · Sábado e Domingo também por agendamento'
where id = '00000000-0000-4000-8000-000000000001'
  and opening_hours = 'Terça a Sábado · 09h às 18h';

-- 2. Perfis de Acesso (separa Proprietária, Gerente e Equipe de Balcão por salão)
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'staff')),
  display_name text not null,
  created_at timestamptz not null default now()
);

alter table public.user_roles
  add column if not exists salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade;

alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check check (role in ('owner', 'manager', 'staff'));

-- Funções auxiliares para consultar papel e salão do usuário autenticado
create or replace function public.current_ginnas_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.user_roles where user_id = auth.uid();
$$;

create or replace function public.current_salon_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select salon_id from public.user_roles where user_id = auth.uid();
$$;

-- 3. Equipe / Profissionais do Salão
create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  slug text not null,
  name text not null,
  default_commission_rate numeric(5, 2) not null default 0 check (default_commission_rate >= 0 and default_commission_rate <= 100),
  is_owner boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (salon_id, slug)
);

create index if not exists idx_professionals_salon on public.professionals (salon_id, sort_order);

insert into public.professionals (id, salon_id, slug, name, default_commission_rate, is_owner, active, sort_order)
values
  ('00000000-0000-4000-8100-000000000001', '00000000-0000-4000-8000-000000000001', 'gina', 'Gina', 0, true, true, 1),
  ('00000000-0000-4000-8100-000000000002', '00000000-0000-4000-8000-000000000001', 'mary', 'Mary', 30, false, true, 2),
  ('00000000-0000-4000-8100-000000000003', '00000000-0000-4000-8000-000000000001', 'outro', 'Outro', 0, false, true, 3)
on conflict (id) do nothing;

update public.professionals
set default_commission_rate = 30
where id = '00000000-0000-4000-8100-000000000002' and default_commission_rate = 0;

update public.professionals
set slug = 'outro', name = 'Outro', default_commission_rate = 0
where id = '00000000-0000-4000-8100-000000000003' and slug = 'manicure';

-- 4. Catálogo Dinâmico de Serviços
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  name text not null,
  category text not null default 'cabelo' check (category in ('cabelo', 'unhas', 'maquiagem', 'mega_hair', 'outros')),
  base_price numeric(10, 2) not null default 0 check (base_price >= 0),
  duration_minutes integer not null default 45 check (duration_minutes > 0),
  is_quick boolean not null default false,
  allow_babyliss_addon boolean not null default false,
  popular boolean not null default false,
  show_on_site boolean not null default true,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_services_salon on public.services (salon_id, sort_order);

insert into public.services (id, salon_id, name, category, base_price, duration_minutes, is_quick, allow_babyliss_addon, popular, show_on_site, active, sort_order)
values
  ('00000000-0000-4000-8200-000000000001', '00000000-0000-4000-8000-000000000001', 'Escova Curto', 'cabelo', 50, 40, true, true, false, true, true, 1),
  ('00000000-0000-4000-8200-000000000002', '00000000-0000-4000-8000-000000000001', 'Escova Médio', 'cabelo', 60, 45, true, true, true, true, true, 2),
  ('00000000-0000-4000-8200-000000000003', '00000000-0000-4000-8000-000000000001', 'Escova Longo', 'cabelo', 70, 50, true, true, false, true, true, 3),
  ('00000000-0000-4000-8200-000000000004', '00000000-0000-4000-8000-000000000001', 'Escova Extra Longo / Volumoso', 'cabelo', 80, 60, true, true, false, true, true, 4),
  ('00000000-0000-4000-8200-000000000005', '00000000-0000-4000-8000-000000000001', 'Manutenção', 'mega_hair', 0, 120, false, false, false, true, true, 5),
  ('00000000-0000-4000-8200-000000000006', '00000000-0000-4000-8000-000000000001', 'Inteligente', 'cabelo', 0, 120, false, false, false, true, true, 6),
  ('00000000-0000-4000-8200-000000000007', '00000000-0000-4000-8000-000000000001', 'Botox', 'cabelo', 0, 90, false, false, false, true, true, 7),
  ('00000000-0000-4000-8200-000000000008', '00000000-0000-4000-8000-000000000001', 'Lavar e Secar', 'cabelo', 0, 30, false, false, false, false, true, 8),
  ('00000000-0000-4000-8200-000000000009', '00000000-0000-4000-8000-000000000001', 'Mega Hair', 'mega_hair', 0, 180, false, false, true, true, true, 9),
  ('00000000-0000-4000-8200-000000000010', '00000000-0000-4000-8000-000000000001', 'Reposição Cabelo', 'mega_hair', 0, 90, false, false, false, false, true, 10),
  ('00000000-0000-4000-8200-000000000011', '00000000-0000-4000-8000-000000000001', 'Luzes', 'cabelo', 0, 180, false, false, true, true, true, 11),
  ('00000000-0000-4000-8200-000000000012', '00000000-0000-4000-8000-000000000001', 'Tratamento L''Oréal', 'cabelo', 0, 60, false, false, false, true, true, 12),
  ('00000000-0000-4000-8200-000000000013', '00000000-0000-4000-8000-000000000001', 'Corte (Fem./Masc.)', 'cabelo', 0, 40, false, false, false, true, true, 13),
  ('00000000-0000-4000-8200-000000000014', '00000000-0000-4000-8000-000000000001', 'Penteados', 'cabelo', 0, 90, false, false, false, true, true, 14),
  ('00000000-0000-4000-8200-000000000015', '00000000-0000-4000-8000-000000000001', 'Coloração', 'cabelo', 0, 120, false, false, false, true, true, 15),
  ('00000000-0000-4000-8200-000000000016', '00000000-0000-4000-8000-000000000001', 'Manicure (sob agendamento)', 'unhas', 0, 45, false, false, false, true, true, 16)
on conflict (id) do nothing;

-- 5. CRM de Clientes
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  name text not null,
  whatsapp text,
  birth_date text,
  origin text check (origin is null or origin in ('instagram', 'google', 'indicacao', 'whatsapp', 'passante', 'outro')),
  hair_formula text,
  mega_hair_notes text,
  notes text,
  last_visit_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_clients_salon_name on public.clients (salon_id, name);

-- 6. Lançamentos Financeiros
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  date date not null default current_date,
  type text not null check (type in ('entrada_servico', 'entrada_produto', 'saida', 'bau_natal')),
  description text not null,
  amount numeric(10, 2) not null check (amount >= 0),
  professional text not null check (char_length(trim(professional)) > 0),
  payment_method text not null check (payment_method in ('pix', 'dinheiro', 'cartao')),
  client_name text,
  client_id uuid references public.clients(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  has_babyliss boolean not null default false,
  commission_rate numeric(5, 2) not null default 0,
  commission_amount numeric(10, 2) not null default 0,
  salon_share numeric(10, 2) not null default 0,
  expense_category text check (
    expense_category is null or expense_category in (
      'produto_material',
      'compra_cabelo',
      'conta_salao',
      'repasse_equipe',
      'retirada_pessoal'
    )
  ),
  product_id uuid,
  quantity integer,
  unit_cost numeric(10, 2),
  profit numeric(10, 2),
  source text not null default 'balcao' check (source in ('balcao', 'whatsapp')),
  created_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade;
alter table public.transactions
  add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.transactions
  add column if not exists service_id uuid references public.services(id) on delete set null;

-- Migração segura da coluna professional para permitir equipe dinâmica e remover valor legado
alter table public.transactions drop constraint if exists transactions_professional_check;
update public.transactions set professional = 'gina' where lower(trim(professional)) in ('mae', 'mãe') or trim(professional) = '';
alter table public.transactions add constraint transactions_professional_check check (char_length(trim(professional)) > 0);

create index if not exists idx_transactions_date on public.transactions (date desc);
create index if not exists idx_transactions_type on public.transactions (type);
create index if not exists idx_transactions_salon on public.transactions (salon_id, date desc);

-- 7. Produtos & Estoque
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  name text not null,
  category text not null default 'Geral',
  cost_price numeric(10, 2) not null default 0 check (cost_price >= 0),
  sale_price numeric(10, 2) not null default 0 check (sale_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 2 check (min_stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products
  add column if not exists salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade;

create index if not exists idx_products_active on public.products (active);
create index if not exists idx_products_salon on public.products (salon_id);

-- 8. Cupons do Sorteio de Dezembro (Baú de Natal)
create table if not exists public.cupons (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  name text not null,
  whatsapp text not null,
  birth_date text not null,
  created_at timestamptz not null default now()
);

alter table public.cupons
  add column if not exists salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade;

create index if not exists idx_cupons_salon on public.cupons (salon_id);

-- 9. Pacotes / Combos Pré-pagos de Clientes (Fase 2)
create table if not exists public.client_packages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  client_name text not null,
  name text not null,
  total_sessions integer not null check (total_sessions > 0),
  used_sessions integer not null default 0 check (used_sessions >= 0),
  total_paid numeric(10, 2) not null default 0 check (total_paid >= 0),
  expires_at date,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_client_packages_salon on public.client_packages (salon_id, active);

-- 10. Contas a Pagar & Despesas Recorrentes (Fase 2)
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  title text not null,
  category text not null default 'conta_salao' check (
    category in ('produto_material', 'compra_cabelo', 'conta_salao', 'repasse_equipe', 'retirada_pessoal')
  ),
  amount numeric(10, 2) not null check (amount >= 0),
  due_date date not null,
  recurring text not null default 'unica' check (recurring in ('unica', 'mensal')),
  status text not null default 'pendente' check (status in ('pendente', 'pago')),
  paid_at date,
  payment_method text check (payment_method is null or payment_method in ('pix', 'dinheiro', 'cartao')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bills_salon_due on public.bills (salon_id, status, due_date);

-- 11. Conferências de Fechamento de Caixa (Fase 2)
create table if not exists public.cash_closings (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.salons(id) on delete cascade,
  date date not null,
  expected_pix numeric(10, 2) not null default 0,
  expected_dinheiro numeric(10, 2) not null default 0,
  expected_cartao numeric(10, 2) not null default 0,
  actual_pix numeric(10, 2) not null default 0,
  actual_dinheiro numeric(10, 2) not null default 0,
  actual_cartao numeric(10, 2) not null default 0,
  difference numeric(10, 2) not null default 0,
  notes text,
  closed_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_cash_closings_salon_date on public.cash_closings (salon_id, date desc);

-- ============================================================================
-- Row Level Security (RLS) Multi-Tenant por salon_id e role
-- ============================================================================

alter table public.salons enable row level security;
alter table public.user_roles enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.transactions enable row level security;
alter table public.products enable row level security;
alter table public.cupons enable row level security;
alter table public.client_packages enable row level security;
alter table public.bills enable row level security;
alter table public.cash_closings enable row level security;

-- salons
drop policy if exists "salon_members_read_own_salon" on public.salons;
create policy "salon_members_read_own_salon" on public.salons
  for select to authenticated
  using (id = public.current_salon_id());

drop policy if exists "salon_owner_update_own_salon" on public.salons;
create policy "salon_owner_update_own_salon" on public.salons
  for update to authenticated
  using (id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

-- user_roles
drop policy if exists "read_own_role" on public.user_roles;
create policy "read_own_role" on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'owner'));

-- professionals
drop policy if exists "members_read_professionals" on public.professionals;
create policy "members_read_professionals" on public.professionals
  for select to authenticated
  using (salon_id = public.current_salon_id());

drop policy if exists "owner_manage_professionals" on public.professionals;
create policy "owner_manage_professionals" on public.professionals
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

-- services
drop policy if exists "members_read_services" on public.services;
create policy "members_read_services" on public.services
  for select to authenticated
  using (salon_id = public.current_salon_id());

drop policy if exists "owner_manage_services" on public.services;
create policy "owner_manage_services" on public.services
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

-- clients
drop policy if exists "members_read_insert_clients" on public.clients;
create policy "members_read_insert_clients" on public.clients
  for select to authenticated
  using (salon_id = public.current_salon_id());

drop policy if exists "members_insert_clients" on public.clients;
create policy "members_insert_clients" on public.clients
  for insert to authenticated
  with check (salon_id = public.current_salon_id());

drop policy if exists "members_update_clients" on public.clients;
create policy "members_update_clients" on public.clients
  for update to authenticated
  using (salon_id = public.current_salon_id())
  with check (salon_id = public.current_salon_id());

drop policy if exists "owner_delete_clients" on public.clients;
create policy "owner_delete_clients" on public.clients
  for delete to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

-- transactions
drop policy if exists "owner_all_transactions" on public.transactions;
create policy "owner_all_transactions" on public.transactions
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

drop policy if exists "staff_select_today_operational" on public.transactions;
create policy "staff_select_today_operational" on public.transactions
  for select to authenticated
  using (
    salon_id = public.current_salon_id()
    and public.current_ginnas_role() = 'staff'
    and date = current_date
    and coalesce(expense_category, '') <> 'retirada_pessoal'
  );

drop policy if exists "staff_insert_operational" on public.transactions;
create policy "staff_insert_operational" on public.transactions
  for insert to authenticated
  with check (
    salon_id = public.current_salon_id()
    and public.current_ginnas_role() = 'staff'
    and coalesce(expense_category, '') <> 'retirada_pessoal'
  );

-- products
drop policy if exists "owner_all_products" on public.products;
create policy "owner_all_products" on public.products
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

drop policy if exists "staff_read_update_products" on public.products;
create policy "staff_read_update_products" on public.products
  for select to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff');

drop policy if exists "staff_update_stock_products" on public.products;
create policy "staff_update_stock_products" on public.products
  for update to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff')
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff');

-- cupons
drop policy if exists "owner_all_cupons" on public.cupons;
create policy "owner_all_cupons" on public.cupons
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

drop policy if exists "staff_read_insert_cupons" on public.cupons;
create policy "staff_read_insert_cupons" on public.cupons
  for select to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff');

drop policy if exists "staff_insert_cupons" on public.cupons;
create policy "staff_insert_cupons" on public.cupons
  for insert to authenticated
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff');

-- client_packages (owner/manager gerenciam; staff lê e dá baixa de sessão no /caixa)
drop policy if exists "owner_all_client_packages" on public.client_packages;
create policy "owner_all_client_packages" on public.client_packages
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

drop policy if exists "staff_read_packages" on public.client_packages;
create policy "staff_read_packages" on public.client_packages
  for select to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff');

drop policy if exists "staff_update_packages" on public.client_packages;
create policy "staff_update_packages" on public.client_packages
  for update to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff')
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() = 'staff');

-- bills e cash_closings (exclusivos da gestão)
drop policy if exists "owner_all_bills" on public.bills;
create policy "owner_all_bills" on public.bills
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

drop policy if exists "owner_all_cash_closings" on public.cash_closings;
create policy "owner_all_cash_closings" on public.cash_closings
  for all to authenticated
  using (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'))
  with check (salon_id = public.current_salon_id() and public.current_ginnas_role() in ('owner', 'manager'));

-- ============================================================================
-- COMO ATIVAR LOGIN REAL (PASSO FINAL DE SEGURANÇA NO SUPABASE):
-- 1. No painel do Supabase: Authentication -> Users -> Add user:
--    - Crie uma conta para a Gina/Melissa (owner) e uma para a Mary (staff).
-- 2. Copie o UUID de cada usuário e rode:
--    insert into public.user_roles (user_id, salon_id, role, display_name) values
--      ('<UUID-DA-GINA>', '00000000-0000-4000-8000-000000000001', 'owner', 'Gina'),
--      ('<UUID-DA-MARY>', '00000000-0000-4000-8000-000000000001', 'staff', 'Mary');
-- 3. Quando todas estiverem logadas, remova eventuais políticas `anon` antigas!
--
-- MODO TEMPORÁRIO SEM LOGIN (caso ainda use apenas PIN antes de criar contas):
-- drop policy if exists "anon_sync_salons" on public.salons;
-- create policy "anon_sync_salons" on public.salons for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_professionals" on public.professionals;
-- create policy "anon_sync_professionals" on public.professionals for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_services" on public.services;
-- create policy "anon_sync_services" on public.services for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_clients" on public.clients;
-- create policy "anon_sync_clients" on public.clients for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_transactions" on public.transactions;
-- create policy "anon_sync_transactions" on public.transactions for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_products" on public.products;
-- create policy "anon_sync_products" on public.products for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_cupons" on public.cupons;
-- create policy "anon_sync_cupons" on public.cupons for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_client_packages" on public.client_packages;
-- create policy "anon_sync_client_packages" on public.client_packages for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_bills" on public.bills;
-- create policy "anon_sync_bills" on public.bills for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_cash_closings" on public.cash_closings;
-- create policy "anon_sync_cash_closings" on public.cash_closings for all to anon using (true) with check (true);
-- grant usage on schema public to anon, authenticated;
-- grant select, insert, update, delete on public.salons, public.professionals, public.services, public.clients, public.client_packages, public.bills, public.cash_closings, public.transactions, public.products, public.cupons to anon, authenticated;
-- grant usage, select on all sequences in schema public to anon, authenticated;
-- ============================================================================

-- Ativar Realtime para sincronização imediata entre /caixa e /gestao
do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.cupons;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.salons;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.professionals;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.services;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.clients;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.client_packages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bills;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.cash_closings;
exception when duplicate_object then null;
end $$;
