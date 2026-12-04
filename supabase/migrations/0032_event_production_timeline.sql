-- Migration 0032: Calendar-Driven Production Timeline & Per-Service Completion Tracking
-- Adds production_stage, service_progress, and stage_updated_at on public.events

alter table public.events
  add column if not exists production_stage text
    check (production_stage in ('booked', 'shooting', 'editing', 'review', 'delivered')),
  add column if not exists service_progress jsonb not null default '{}'::jsonb,
  add column if not exists stage_updated_at timestamptz not null default now();

create index if not exists events_production_stage_idx
  on public.events(production_stage);

-- Smart backfill using Asia/Jakarta local date without modifying historical status or Google sync
update public.events
set
  production_stage = case
    when status = 'delivered' then 'delivered'
    when status = 'editing' then 'editing'
    when status = 'shot' then
      case
        when shoot_date >= (now() at time zone 'Asia/Jakarta')::date then 'shooting'
        else 'editing'
      end
    when status = 'scheduled' and shoot_date = (now() at time zone 'Asia/Jakarta')::date then 'shooting'
    else 'booked'
  end,
  stage_updated_at = case
    when status = 'editing'
      or (status = 'shot' and shoot_date < (now() at time zone 'Asia/Jakarta')::date)
      then coalesce(shoot_date::timestamptz, created_at, now())
    else coalesce(created_at, now())
  end
where production_stage is null;

-- Backfill per-service completion for already-delivered events
update public.events e
set service_progress = coalesce(
  (
    select jsonb_object_agg(
      s,
      jsonb_build_object(
        'done', true,
        'done_at', coalesce(e.stage_updated_at, e.created_at, now())
      )
    )
    from unnest(e.services) as s
    where nullif(trim(s), '') is not null
  ),
  '{}'::jsonb
)
where e.production_stage = 'delivered'
  and e.services is not null
  and array_length(e.services, 1) > 0
  and (e.service_progress is null or e.service_progress = '{}'::jsonb);

alter table public.events
  alter column production_stage set default 'booked';
