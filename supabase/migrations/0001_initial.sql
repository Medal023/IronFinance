-- IronFinance 0.0.2: execute em um projeto Supabase dedicado.
begin;
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  description text not null check (length(btrim(description)) between 1 and 160),
  kind text not null check (kind in ('income','expense')),
  category text not null check (length(btrim(category)) between 1 and 80),
  amount_cents bigint not null check (amount_cents between 1 and 99999999999),
  due_date date not null,
  status text not null default 'pending' check (status in ('paid','pending')),
  created_at timestamptz not null default now()
);
create index transactions_user_date_idx on public.transactions(user_id,due_date desc);
alter table public.transactions enable row level security;
revoke all on public.transactions from anon, authenticated;
grant select,insert,update,delete on public.transactions to authenticated;
create policy transactions_select_own on public.transactions for select to authenticated using ((select auth.uid())=user_id);
create policy transactions_insert_own on public.transactions for insert to authenticated with check ((select auth.uid())=user_id);
create policy transactions_update_own on public.transactions for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy transactions_delete_own on public.transactions for delete to authenticated using ((select auth.uid())=user_id);
commit;
