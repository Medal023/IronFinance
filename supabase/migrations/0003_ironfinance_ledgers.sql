begin;
create table if not exists public.ironfinance_ledgers (
 owner uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check(revision>0),
 state jsonb not null check(jsonb_typeof(state)='object' and octet_length(state::text)<=1800000)
);
alter table public.ironfinance_ledgers enable row level security;
revoke all on public.ironfinance_ledgers from public,anon,authenticated;
grant select, insert on public.ironfinance_ledgers to authenticated;
grant update (revision,state) on public.ironfinance_ledgers to authenticated;
drop policy if exists ledger_own on public.ironfinance_ledgers;
create policy ledger_own on public.ironfinance_ledgers for all to authenticated
 using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
commit;
