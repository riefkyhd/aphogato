-- Migration 0033: Mark historical past shoots as delivered except November HYROX Singapore
update public.events e
set
  production_stage = 'delivered',
  status = 'delivered',
  stage_updated_at = coalesce(e.shoot_date::timestamptz, e.created_at, now()),
  service_progress = coalesce(
    (
      select jsonb_object_agg(
        s,
        jsonb_build_object(
          'done', true,
          'done_at', coalesce(e.shoot_date::timestamptz, e.created_at, now())
        )
      )
      from unnest(coalesce(e.services, array[]::text[])) as s
      where nullif(trim(s), '') is not null
    ),
    '{}'::jsonb
  )
where e.shoot_date < date '2026-12-04'
  and coalesce(e.status, '') <> 'cancelled'
  and coalesce(e.production_stage, '') <> 'delivered'
  and not (
    e.shoot_date between date '2026-11-01' and date '2026-11-30'
    and lower(e.title) like '%hyrox sg%'
  );
