-- 0034_perf_composite_indexes.sql
-- Additive composite indexes for high-frequency photo pagination/cover stats
-- and project-linked calendar event lookups.

create index if not exists photos_project_created_at_idx
  on public.photos (project_id, created_at desc);

create index if not exists events_project_id_shoot_date_idx
  on public.events (project_id, shoot_date)
  where project_id is not null;
