-- ============================================================================
-- Migración 011: Registro centralizado de errores (backend + frontend) con
-- RLS estricto para observabilidad en producción (AGES-001).
-- ============================================================================
-- Idempotente y segura: solo lectura/escritura vía service_role desde APIs.
-- ============================================================================

create table if not exists public.app_error_logs (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('server_api', 'client_boundary')),
  severity text not null default 'error' check (severity in ('error', 'warn', 'fatal')),
  error_name text not null,
  message text not null,
  stack text null,
  digest text null,
  route text null,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_app_error_logs_created_at
  on public.app_error_logs(created_at desc);

create index if not exists idx_app_error_logs_source_created_at
  on public.app_error_logs(source, created_at desc);

alter table public.app_error_logs enable row level security;
