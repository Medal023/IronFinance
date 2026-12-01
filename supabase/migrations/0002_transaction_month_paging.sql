-- Supports the owner's monthly range query and deterministic page ordering.
create index if not exists transactions_owner_month_page_idx
  on public.transactions (user_id, due_date desc, id);
