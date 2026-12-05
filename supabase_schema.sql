-- ============================================================================
-- Salão Ginnas — Schema Supabase para o Sistema Interno (/caixa)
-- Execute este script no SQL Editor do projeto Supabase.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Perfis de Acesso (separa Equipe de Balcão e Proprietária)
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  display_name text not null,
  created_at timestamptz not null default now()
);

-- Função auxiliar para consultar role do usuário autenticado
create or replace function public.current_ginnas_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.user_roles where user_id = auth.uid();
$$;

-- 2. Tabela de Lançamentos Financeiros (Serviços, Produtos, Saídas e Baú de Natal)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  type text not null check (type in ('entrada_servico', 'entrada_produto', 'saida', 'bau_natal')),
  description text not null,
  amount numeric(10, 2) not null check (amount >= 0),
  professional text not null check (professional in ('mae', 'mary', 'manicure')),
  payment_method text not null check (payment_method in ('pix', 'dinheiro', 'cartao')),
  client_name text,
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

create index if not exists idx_transactions_date on public.transactions (date desc);
create index if not exists idx_transactions_type on public.transactions (type);

-- 3. Tabela de Produtos & Estoque
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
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

create index if not exists idx_products_active on public.products (active);

-- 4. Tabela de Cupons do Sorteio de Dezembro (Baú de Natal)
create table if not exists public.cupons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null,
  birth_date text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- Separa acesso da equipe ('staff') e acesso total da proprietária ('owner').
-- ============================================================================

alter table public.user_roles enable row level security;
alter table public.transactions enable row level security;
alter table public.products enable row level security;
alter table public.cupons enable row level security;

-- user_roles: cada usuária vê o próprio papel; apenas owner gerencia
drop policy if exists "read_own_role" on public.user_roles;
create policy "read_own_role" on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.current_ginnas_role() = 'owner');

-- transactions:
-- Equipe (staff) pode ver lançamentos do dia (exceto retiradas pessoais) e inserir lançamentos operacionais.
-- Proprietária (owner) tem acesso total (select, insert, update, delete).
drop policy if exists "owner_all_transactions" on public.transactions;
create policy "owner_all_transactions" on public.transactions
  for all to authenticated
  using (public.current_ginnas_role() = 'owner')
  with check (public.current_ginnas_role() = 'owner');

drop policy if exists "staff_select_today_operational" on public.transactions;
create policy "staff_select_today_operational" on public.transactions
  for select to authenticated
  using (
    public.current_ginnas_role() = 'staff'
    and date = current_date
    and coalesce(expense_category, '') <> 'retirada_pessoal'
  );

drop policy if exists "staff_insert_operational" on public.transactions;
create policy "staff_insert_operational" on public.transactions
  for insert to authenticated
  with check (
    public.current_ginnas_role() = 'staff'
    and coalesce(expense_category, '') <> 'retirada_pessoal'
  );

-- products:
-- Equipe e proprietária podem visualizar e atualizar estoque; somente proprietária exclui/cria custos.
drop policy if exists "owner_all_products" on public.products;
create policy "owner_all_products" on public.products
  for all to authenticated
  using (public.current_ginnas_role() = 'owner')
  with check (public.current_ginnas_role() = 'owner');

drop policy if exists "staff_read_update_products" on public.products;
create policy "staff_read_update_products" on public.products
  for select to authenticated
  using (public.current_ginnas_role() = 'staff');

drop policy if exists "staff_update_stock_products" on public.products;
create policy "staff_update_stock_products" on public.products
  for update to authenticated
  using (public.current_ginnas_role() = 'staff')
  with check (public.current_ginnas_role() = 'staff');

-- cupons:
-- Equipe pode visualizar e cadastrar cupons; proprietária tem acesso total.
drop policy if exists "owner_all_cupons" on public.cupons;
create policy "owner_all_cupons" on public.cupons
  for all to authenticated
  using (public.current_ginnas_role() = 'owner')
  with check (public.current_ginnas_role() = 'owner');

drop policy if exists "staff_read_insert_cupons" on public.cupons;
create policy "staff_read_insert_cupons" on public.cupons
  for select to authenticated
  using (public.current_ginnas_role() = 'staff');

drop policy if exists "staff_insert_cupons" on public.cupons;
create policy "staff_insert_cupons" on public.cupons
  for insert to authenticated
  with check (public.current_ginnas_role() = 'staff');

-- ============================================================================
-- NOTA IMPORTANTE PARA OPERAÇÃO SEM LOGIN SUPABASE AUTH (SINCRONIZAÇÃO RÁPIDA):
-- Se o salão optar por usar apenas o PIN interno do Dashboard sem criar contas
-- de e-mail/senha no Supabase Auth, você pode habilitar temporariamente as
-- políticas para a role `anon` no SQL Editor abaixo (descomente apenas se quiser
-- operação direta via VITE_SUPABASE_ANON_KEY sem tela de login):
--
-- drop policy if exists "anon_sync_transactions" on public.transactions;
-- create policy "anon_sync_transactions" on public.transactions for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_products" on public.products;
-- create policy "anon_sync_products" on public.products for all to anon using (true) with check (true);
-- drop policy if exists "anon_sync_cupons" on public.cupons;
-- create policy "anon_sync_cupons" on public.cupons for all to anon using (true) with check (true);
-- grant usage on schema public to anon, authenticated;
-- grant select, insert, update, delete on public.transactions, public.products, public.cupons to anon, authenticated;
-- grant usage, select on all sequences in schema public to anon, authenticated;
-- ============================================================================

-- Ativar Realtime para sincronização imediata entre o celular da Mãe e da Mary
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
