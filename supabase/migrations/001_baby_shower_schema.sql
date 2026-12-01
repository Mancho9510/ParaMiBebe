-- ============================================================================
-- Baby Shower Gabriel Eduardo Reyes Ramírez — Esquema Supabase con RLS Estricto
-- ============================================================================
-- SEGURIDAD: Todas las tablas tienen Row Level Security (RLS) activado y CERO
-- políticas abiertas para el rol `anon`. Todo el tráfico pasa por los Route
-- Handlers privados de Next.js usando `SUPABASE_SERVICE_ROLE_KEY`, los cuales
-- proyectan al navegador únicamente campos sanitizados sin PII.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Configuración del Evento
create table if not exists public.event_settings (
  id text primary key default 'default',
  baby_name text not null,
  parents_names text not null,
  invitation_phrase text not null,
  event_date timestamptz null,
  event_time_label text not null default '',
  location_name text not null default '',
  location_address text not null default '',
  maps_url text not null default '',
  nequi_number text not null default '3503443140',
  llave_bre_b text not null default '3503443140',
  whatsapp_contact text not null default '573503443140',
  communal_shortfall_note text not null default 'Si el regalo no completa el 100%, los papás completaremos el saldo para comprarlo con todo su cariño.',
  updated_at timestamptz not null default now()
);

-- 2. Grupos de Invitación Personalizados por Familia / Amigos
create table if not exists public.invitation_groups (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  group_name text not null,
  custom_message text not null,
  reserved_seats int not null default 2 check (reserved_seats >= 1 and reserved_seats <= 20),
  created_at timestamptz not null default now()
);

-- 3. Lista de Regalos (Comunitarios e Individuales)
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null check (category in ('communal', 'individual')),
  target_amount bigint not null default 0 check (target_amount >= 0),
  image_url text not null,
  reference_url text null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Confirmaciones de Asistencia (RSVP) — Contiene PII (solo lectura servidor/admin)
create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null,
  guest_phone text not null,
  attending boolean not null,
  adults_count int not null default 1 check (adults_count >= 0 and adults_count <= 20),
  children_count int not null default 0 check (children_count >= 0 and children_count <= 20),
  companions_notes text null,
  group_slug text null,
  gift_mode text not null check (gift_mode in ('communal', 'individual', 'envelope', 'other', 'none')),
  selected_gift_id uuid null references public.gifts(id) on delete set null,
  custom_gift_note text null,
  dedication_message text null,
  show_dedication_publicly boolean not null default false,
  public_display_alias text null,
  created_at timestamptz not null default now()
);

-- 5. Aportes y Reservas de Regalos — Contiene PII (solo lectura servidor/admin)
create table if not exists public.gift_contributions (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts(id) on delete cascade,
  rsvp_id uuid null references public.rsvps(id) on delete cascade,
  contributor_name text not null,
  contributor_phone text not null,
  amount bigint not null default 0 check (amount >= 0),
  delivery_method text not null check (delivery_method in ('nequi_llave', 'in_person', 'envelope', 'buy_directly')),
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  created_at timestamptz not null default now()
);

-- Índices útiles
create index if not exists idx_gifts_active_order on public.gifts(is_active, sort_order);
create index if not exists idx_contributions_gift_id on public.gift_contributions(gift_id);
create index if not exists idx_rsvps_created_at on public.rsvps(created_at desc);

-- Activación obligatoria de RLS sin políticas públicas para `anon`
alter table public.event_settings enable row level security;
alter table public.invitation_groups enable row level security;
alter table public.gifts enable row level security;
alter table public.rsvps enable row level security;
alter table public.gift_contributions enable row level security;

-- Seed inicial idempotente
insert into public.event_settings (
  id, baby_name, parents_names, invitation_phrase, event_date,
  event_time_label, location_name, location_address, maps_url,
  nequi_number, llave_bre_b, whatsapp_contact, communal_shortfall_note
) values (
  'default',
  'Gabriel Eduardo Reyes Ramírez',
  'Germán Eduardo Reyes Vásquez & Diana Carolina Ramírez Benítez',
  'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio',
  null,
  'Por confirmar',
  'Muy pronto por confirmar',
  'Te avisaremos por WhatsApp apenas definamos la fecha y el lugar',
  '',
  '3503443140',
  '3503443140',
  '573503443140',
  'Si el regalo no completa el 100%, los papás completaremos el saldo para comprarlo con todo su cariño.'
) on conflict (id) do nothing;

insert into public.invitation_groups (slug, group_name, custom_message, reserved_seats) values
  ('familia-reyes', 'Familia Reyes Vásquez', 'Con el corazón lleno de ilusión queremos compartir con la familia la dulce espera de Gabriel Eduardo.', 4),
  ('familia-ramirez', 'Familia Ramírez Benítez', 'Nos haría inmensamente felices celebrar junto a ustedes la llegada de nuestro pequeño milagro.', 4),
  ('amigos-cercanos', 'Queridos Amigos', 'Queremos celebrar con ustedes este momento tan especial mientras esperamos a Gabriel Eduardo.', 2)
on conflict (slug) do nothing;

insert into public.gifts (id, title, description, category, target_amount, image_url, reference_url, sort_order, is_active) values
  ('11111111-1111-4111-8111-111111111101', 'Coche de Paseo Clásico', 'Coche cómodo, seguro y ligero para los primeros paseos bajo el sol con Gabriel Eduardo.', 'communal', 950000, '/illustrations/gift-stroller.jpg', 'https://www.amazon.com/s?k=baby+stroller', 1, true),
  ('11111111-1111-4111-8111-111111111102', 'Cuna Colecho de Madera', 'Cuna colecho acogedora en madera natural con colchón transpirable para sus noches tranquilas.', 'communal', 1200000, '/illustrations/gift-crib.jpg', 'https://www.amazon.com/s?k=wooden+baby+bassinet+crib', 2, true),
  ('11111111-1111-4111-8111-111111111103', 'Silla de Carro Evolutiva', 'Silla ergonómica certificada para viajar siempre seguro junto a mamá y papá.', 'communal', 780000, '/illustrations/gift-carseat.jpg', 'https://www.amazon.com/s?k=infant+car+seat', 3, true),
  ('11111111-1111-4111-8111-111111111104', 'Canasta de Bienvenida y Pañalera', 'Set tierno con boticas tejidas, mantita suave, teteros y primeros esenciales.', 'individual', 180000, '/illustrations/gift-nursery-kit.jpg', 'https://www.amazon.com/s?k=baby+gift+basket+newborn', 4, true),
  ('11111111-1111-4111-8111-111111111105', 'Kit de Baño y Cuidado Tierno', 'Bañera ergonómica, toalla con capucha de nubecita y jabones suaves para recién nacido.', 'individual', 140000, '/illustrations/gift-nursery-kit.jpg', null, 5, true),
  ('11111111-1111-4111-8111-111111111106', 'Juego de Sábanas y Cobijas de Nubes', 'Sábanas de algodón hipoalergénico y cobijita tejida en celeste pastel.', 'individual', 120000, '/illustrations/gift-crib.jpg', null, 6, true)
on conflict (id) do nothing;
