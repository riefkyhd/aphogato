-- Add a dedicated URL-safe share_token for public client quotation viewing (/q/[token]).
alter table public.quotations
  add column if not exists share_token text;

update public.quotations
  set share_token = encode(gen_random_bytes(9), 'hex')
  where share_token is null;

alter table public.quotations
  alter column share_token set default encode(gen_random_bytes(9), 'hex');

create unique index if not exists quotations_share_token_unique
  on public.quotations (share_token);
