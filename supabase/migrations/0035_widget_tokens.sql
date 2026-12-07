-- Migration 0035: Revocable mobile home screen widget API tokens
-- Stores SHA-256 hashes only; never stores plaintext Bearer tokens.

create table if not exists public.widget_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  label        text not null default 'Phone Widget',
  token_hash   text not null unique,
  token_prefix text not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);

create index if not exists widget_tokens_active_user_idx
  on public.widget_tokens (user_id)
  where revoked_at is null;

create index if not exists widget_tokens_active_hash_idx
  on public.widget_tokens (token_hash)
  where revoked_at is null;

alter table public.widget_tokens enable row level security;

drop policy if exists "widget_tokens: owner manage" on public.widget_tokens;
create policy "widget_tokens: owner manage"
  on public.widget_tokens
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
