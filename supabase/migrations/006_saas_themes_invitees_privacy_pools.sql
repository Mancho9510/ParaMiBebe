-- ============================================================================
-- Migración 006: Base Multi-Tenant Ready, Temas Niño/Niña, Globos,
-- Lista Preliminar de Invitados, Grupos Libres, Privacidad y Vaquitas Grupales
-- ============================================================================
-- Idempotente y segura: mantiene intactos RSVPs, grupos, regalos y aportes.
-- SEGURIDAD: Todas las tablas tienen RLS activado y CERO políticas para `anon`
-- o `authenticated`. Todo el tráfico pasa por Route Handlers con service_role.
-- ============================================================================

-- 1. Tabla raíz de eventos (Multi-Tenant Ready)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  owner_user_id uuid null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now()
);

insert into public.events (id, slug, status)
values ('00000000-0000-4000-8000-000000000001', 'default', 'active')
on conflict (id) do nothing;

alter table public.events enable row level security;

-- 2. Ampliar event_settings (apariencia, tipografía, globos, mensaje cálido y event_id)
alter table public.event_settings
  add column if not exists event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade;

alter table public.event_settings
  add column if not exists theme_variant text not null default 'boy'
    check (theme_variant in ('boy', 'girl'));

alter table public.event_settings
  add column if not exists balloon_style text not null default 'watercolor_bubble'
    check (balloon_style in ('watercolor_bubble', 'foil_3d'));

alter table public.event_settings
  add column if not exists font_preset text not null default 'fredoka'
    check (font_preset in ('fredoka', 'baloo2'));

alter table public.event_settings
  add column if not exists gift_gratitude_note text not null default
    'Tu presencia y tu cariño son el regalo más grande para nuestro bebé. Si deseas sumar un granito de arena —sea cual sea el monto o detalle— lo recibimos con el corazón agradecido; cada gesto es una enorme bendición para nuestra familia.';

-- 3. Ampliar invitation_groups (grupos libres máx. 2, privacidad por grupo y event_id)
alter table public.invitation_groups
  add column if not exists event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade;

alter table public.invitation_groups
  add column if not exists is_open_group boolean not null default false;

alter table public.invitation_groups
  add column if not exists max_seats_per_rsvp int not null default 2
    check (max_seats_per_rsvp >= 1 and max_seats_per_rsvp <= 20);

alter table public.invitation_groups
  add column if not exists show_group_attendees boolean not null default false;

alter table public.invitation_groups
  add column if not exists show_group_gift_activity boolean not null default false;

-- 4. Ampliar gifts, rsvps y gift_contributions con event_id
alter table public.gifts
  add column if not exists event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade;

alter table public.rsvps
  add column if not exists event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade;

alter table public.gift_contributions
  add column if not exists event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade;

create index if not exists idx_gifts_event_active_order on public.gifts(event_id, is_active, sort_order);
create index if not exists idx_rsvps_event_created on public.rsvps(event_id, created_at desc);
create index if not exists idx_groups_event_slug on public.invitation_groups(event_id, lower(slug));

-- 5. Lista preliminar unificada de invitados y estado de envíos
create table if not exists public.invitees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade,
  full_name text not null,
  phone text not null,
  phone_normalized text not null,
  family_side text not null default 'unspecified'
    check (family_side in ('dad', 'mom', 'both', 'unspecified')),
  group_id uuid null references public.invitation_groups(id) on delete set null,
  assigned_seats int null check (assigned_seats is null or (assigned_seats >= 1 and assigned_seats <= 20)),
  invite_status text not null default 'draft'
    check (invite_status in ('draft', 'tested', 'sent')),
  last_sent_at timestamptz null,
  dismissed_duplicate_of uuid null,
  notes text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_invitees_event_created on public.invitees(event_id, created_at desc);
create index if not exists idx_invitees_phone_norm on public.invitees(event_id, phone_normalized);

alter table public.invitees enable row level security;

-- 6. Vaquitas grupales (coordinación entre miembros de un grupo visible)
create table if not exists public.group_pools (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade,
  group_slug text not null,
  gift_id uuid null references public.gifts(id) on delete set null,
  title text not null,
  target_amount bigint null check (target_amount is null or target_amount >= 0),
  note text null,
  is_active boolean not null default true,
  created_by_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_group_pools_event_slug on public.group_pools(event_id, lower(group_slug));

alter table public.group_pools enable row level security;

create table if not exists public.group_pool_pledges (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid not null references public.group_pools(id) on delete cascade,
  rsvp_id uuid null references public.rsvps(id) on delete set null,
  member_name text not null,
  member_phone text not null,
  amount bigint not null check (amount > 0),
  delivery_method text not null default 'nequi_llave'
    check (delivery_method in ('nequi_llave', 'in_person', 'envelope', 'buy_directly')),
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_group_pool_pledges_pool_id on public.group_pool_pledges(pool_id);

alter table public.group_pool_pledges enable row level security;

-- 7. Actualizar RPC atómica para soportar grupos libres (máx. N por registro)
drop function if exists public.create_rsvp_with_allocations(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb, boolean, jsonb
);

create or replace function public.create_rsvp_with_allocations(
  p_guest_name text,
  p_guest_phone text,
  p_attending boolean,
  p_adults_count int,
  p_children_count int,
  p_companions_notes text,
  p_group_slug text,
  p_gift_mode text,
  p_selected_gift_id uuid,
  p_custom_gift_note text,
  p_dedication_message text,
  p_show_dedication_publicly boolean,
  p_public_display_alias text,
  p_delivery_method text,
  p_allocations jsonb default '[]'::jsonb,
  p_already_registered_by_family boolean default false,
  p_confirmed_member_ids jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rsvp_id uuid;
  v_primary_gift public.gifts%rowtype;
  v_alloc jsonb;
  v_alloc_gift_id uuid;
  v_alloc_amount bigint;
  v_alloc_gift public.gifts%rowtype;
  v_collected bigint;
  v_remaining bigint;
  v_reserved_count bigint;
  v_max_units int;
  v_gift_ids uuid[];
  v_idx int := 0;
  v_result_allocations jsonb := '[]'::jsonb;
  v_gift_title text := null;
  v_delivery text;
  v_group public.invitation_groups%rowtype;
  v_effective_seats int;
  v_confirmed_seats int;
  v_requested_seats int;
  v_max_per_rsvp int;
  v_member_id text;
  v_member_conflict_by text;
begin
  -- 1. Bloqueo atómico de grupo (soporta grupo libre o grupo con cupos asignados)
  if p_group_slug is not null
     and btrim(p_group_slug) <> ''
     and p_attending = true
     and not coalesce(p_already_registered_by_family, false)
     and (coalesce(p_adults_count, 0) + coalesce(p_children_count, 0)) > 0 then
    select *
    into v_group
    from public.invitation_groups
    where lower(slug) = lower(btrim(p_group_slug))
    for update;

    if found then
      v_requested_seats := greatest(0, coalesce(p_adults_count, 0)) + greatest(0, coalesce(p_children_count, 0));

      if coalesce(v_group.is_open_group, false) = true then
        v_max_per_rsvp := greatest(1, coalesce(v_group.max_seats_per_rsvp, 2));
        if v_requested_seats > v_max_per_rsvp then
          raise exception 'CONFLICT_OPEN_GROUP_LIMIT:En este enlace puedes confirmar máximo % persona(s) por registro.',
            v_max_per_rsvp;
        end if;
      else
        -- Verificar que ningún integrante nominal haya sido reclamado ya en el grupo
        if jsonb_typeof(coalesce(p_confirmed_member_ids, '[]'::jsonb)) = 'array'
           and jsonb_array_length(coalesce(p_confirmed_member_ids, '[]'::jsonb)) > 0 then
          for v_member_id in
            select jsonb_array_elements_text(coalesce(p_confirmed_member_ids, '[]'::jsonb))
          loop
            select split_part(btrim(r.guest_name), ' ', 1)
            into v_member_conflict_by
            from public.rsvps r
            where lower(r.group_slug) = lower(btrim(p_group_slug))
              and r.attending = true
              and not coalesce(r.already_registered_by_family, false)
              and (r.adults_count + r.children_count) > 0
              and coalesce(r.confirmed_member_ids, '[]'::jsonb) ? v_member_id
            limit 1;

            if found then
              raise exception 'CONFLICT_MEMBERS:Uno o más integrantes ya fueron confirmados por %. Elige "Ya me anotó un familiar" para no duplicar cupos.',
                coalesce(nullif(v_member_conflict_by, ''), 'un familiar');
            end if;
          end loop;
        end if;

        v_effective_seats := greatest(
          1,
          v_group.reserved_seats,
          case
            when jsonb_typeof(coalesce(v_group.members, '[]'::jsonb)) = 'array'
              then jsonb_array_length(coalesce(v_group.members, '[]'::jsonb))
            else 0
          end
        );

        select coalesce(sum(r.adults_count + r.children_count), 0)
        into v_confirmed_seats
        from public.rsvps r
        where lower(r.group_slug) = lower(btrim(p_group_slug))
          and r.attending = true
          and not coalesce(r.already_registered_by_family, false);

        if (v_confirmed_seats + v_requested_seats) > v_effective_seats then
          if v_confirmed_seats >= v_effective_seats then
            raise exception 'CONFLICT_GROUP_SEATS:Los % cupos de % ya fueron confirmados. Selecciona "Ya me anotó un familiar" para continuar sin duplicar cupos.',
              v_effective_seats, v_group.group_name;
          else
            raise exception 'CONFLICT_GROUP_SEATS:En % solo quedan % cupos disponibles de %. Ajusta tus cupos o elige "Ya me anotó un familiar".',
              v_group.group_name, greatest(0, v_effective_seats - v_confirmed_seats), v_effective_seats;
          end if;
        end if;
      end if;
    end if;
  end if;

  -- 2. Validación y bloqueo atómico de regalos
  if p_gift_mode in ('communal', 'individual') then
    if p_selected_gift_id is null then
      raise exception 'BAD_REQUEST:Selecciona un regalo válido.';
    end if;

    select array_agg(distinct g_id order by g_id)
    into v_gift_ids
    from (
      select p_selected_gift_id as g_id
      union all
      select (item->>'giftId')::uuid as g_id
      from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) as item
      where item->>'giftId' is not null
    ) ids;

    perform 1
    from public.gifts
    where id = any(v_gift_ids)
    order by id
    for update;

    select *
    into v_primary_gift
    from public.gifts
    where id = p_selected_gift_id and is_active = true;

    if not found then
      raise exception 'NOT_FOUND:El regalo elegido no está disponible.';
    end if;

    if v_primary_gift.category <> p_gift_mode then
      raise exception 'BAD_REQUEST:El tipo de regalo no coincide con el seleccionado.';
    end if;

    v_gift_title := v_primary_gift.title;

    if p_gift_mode = 'individual' then
      v_max_units := greatest(1, coalesce(v_primary_gift.max_units, 1));
      select count(*)
      into v_reserved_count
      from public.gift_contributions
      where gift_id = v_primary_gift.id;

      if v_reserved_count >= v_max_units then
        raise exception 'CONFLICT:Este regalo ya completó todos sus cupos disponibles con mucho cariño. Por favor elige otro.';
      end if;

      v_result_allocations := jsonb_build_array(
        jsonb_build_object(
          'giftId', v_primary_gift.id,
          'giftTitle', v_primary_gift.title,
          'amount', v_primary_gift.target_amount
        )
      );
    else
      for v_alloc in
        select value from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb))
      loop
        v_alloc_gift_id := (v_alloc->>'giftId')::uuid;
        v_alloc_amount := greatest(0, coalesce((v_alloc->>'amount')::bigint, 0));

        select *
        into v_alloc_gift
        from public.gifts
        where id = v_alloc_gift_id and is_active = true;

        if not found then
          raise exception 'NOT_FOUND:Uno de los regalos seleccionados ya no está disponible.';
        end if;

        if v_alloc_gift.category <> 'communal' then
          raise exception 'BAD_REQUEST:El sobrante solo puede redirigirse a otro regalo comunitario.';
        end if;

        select coalesce(sum(amount), 0)
        into v_collected
        from public.gift_contributions
        where gift_id = v_alloc_gift.id;

        v_remaining := greatest(0, v_alloc_gift.target_amount - v_collected);

        if v_remaining <= 0 then
          if v_idx = 0 then
            raise exception 'CONFLICT:Este regalo ya completó el 100%% de su meta con mucho cariño. Por favor elige otro regalo disponible.';
          else
            raise exception 'CONFLICT:El regalo "%" ya completó el 100%% de su meta. Elige otro regalo para tu sobrante.', v_alloc_gift.title;
          end if;
        end if;

        if v_alloc_amount > v_remaining then
          raise exception 'CONFLICT:A "%" le faltan menos aportes para completarse al 100%%. Ajusta el monto o redirige el sobrante a otro regalo.', v_alloc_gift.title;
        end if;

        v_result_allocations := v_result_allocations || jsonb_build_array(
          jsonb_build_object(
            'giftId', v_alloc_gift.id,
            'giftTitle', v_alloc_gift.title,
            'amount', v_alloc_amount
          )
        );

        v_idx := v_idx + 1;
      end loop;
    end if;
  end if;

  insert into public.rsvps (
    guest_name,
    guest_phone,
    attending,
    already_registered_by_family,
    confirmed_member_ids,
    adults_count,
    children_count,
    companions_notes,
    group_slug,
    gift_mode,
    selected_gift_id,
    custom_gift_note,
    dedication_message,
    show_dedication_publicly,
    public_display_alias
  ) values (
    p_guest_name,
    p_guest_phone,
    p_attending,
    coalesce(p_already_registered_by_family, false),
    coalesce(p_confirmed_member_ids, '[]'::jsonb),
    p_adults_count,
    p_children_count,
    p_companions_notes,
    p_group_slug,
    p_gift_mode,
    case when p_gift_mode in ('communal', 'individual') then p_selected_gift_id else null end,
    p_custom_gift_note,
    p_dedication_message,
    p_show_dedication_publicly,
    p_public_display_alias
  )
  returning id into v_rsvp_id;

  if p_gift_mode in ('communal', 'individual') and jsonb_array_length(v_result_allocations) > 0 then
    v_delivery := coalesce(
      p_delivery_method,
      case when p_gift_mode = 'communal' then 'nequi_llave' else 'in_person' end
    );

    insert into public.gift_contributions (
      gift_id,
      rsvp_id,
      contributor_name,
      contributor_phone,
      amount,
      delivery_method,
      status
    )
    select
      (item->>'giftId')::uuid,
      v_rsvp_id,
      p_guest_name,
      p_guest_phone,
      (item->>'amount')::bigint,
      v_delivery,
      'pending'
    from jsonb_array_elements(v_result_allocations) as item;
  end if;

  return jsonb_build_object(
    'rsvpId', v_rsvp_id,
    'giftTitle', v_gift_title,
    'allocations', v_result_allocations
  );
end;
$$;

revoke all on function public.create_rsvp_with_allocations(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb, boolean, jsonb
) from public, anon, authenticated;

grant execute on function public.create_rsvp_with_allocations(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb, boolean, jsonb
) to service_role;
