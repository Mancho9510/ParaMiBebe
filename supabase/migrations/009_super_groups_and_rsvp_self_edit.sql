-- ============================================================================
-- Migración 009: Súper Grupos (Súper Familias) y Auto-Edición de Regalos /
-- Dedicatoria para Invitados Ya Inscritos
-- ============================================================================
-- Idempotente y segura: mantiene intactos RSVPs, grupos, regalos y aportes.
-- SEGURIDAD: RLS activado en todas las tablas y CERO políticas para `anon` o
-- `authenticated`. Todo el tráfico pasa por Route Handlers con service_role.
-- ============================================================================

-- 1. Tabla de Súper Grupos (Súper Familias que agrupan varias familias nucleares)
create table if not exists public.super_groups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null default '00000000-0000-4000-8000-000000000001'
    references public.events(id) on delete cascade,
  slug text unique not null,
  name text not null,
  custom_message text not null default '',
  share_attendees boolean not null default true,
  share_gift_activity boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_super_groups_event_slug
  on public.super_groups(event_id, lower(slug));

alter table public.super_groups enable row level security;

-- 2. Vincular familias nucleares y vaquitas grupales al Súper Grupo (nullable, on delete set null)
alter table public.invitation_groups
  add column if not exists super_group_id uuid null
    references public.super_groups(id) on delete set null;

create index if not exists idx_invitation_groups_super_group_id
  on public.invitation_groups(super_group_id);

alter table public.group_pools
  add column if not exists super_group_id uuid null
    references public.super_groups(id) on delete set null;

create index if not exists idx_group_pools_super_group_id
  on public.group_pools(super_group_id);

-- 3. Índice de llave foránea en aportes para consultas rápidas y locks seguros
create index if not exists idx_gift_contributions_rsvp_id
  on public.gift_contributions(rsvp_id);

-- 4. RPC atómica para que un invitado ya inscrito edite/agregue regalos pendientes
--    y su dedicatoria, protegiendo intactos todos los aportes ya confirmados por los papás.
create or replace function public.update_rsvp_gifts_and_dedication(
  p_rsvp_id uuid,
  p_gift_items jsonb default '[]'::jsonb,
  p_include_envelope boolean default false,
  p_custom_gift_note text default null,
  p_dedication_message text default null,
  p_public_display_alias text default null,
  p_auto_expand_individual_units boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rsvp public.rsvps%rowtype;
  v_gift_ids uuid[];
  v_item jsonb;
  v_gift_id uuid;
  v_category text;
  v_amount bigint;
  v_qty int;
  v_delivery text;
  v_gift public.gifts%rowtype;
  v_collected bigint;
  v_remaining bigint;
  v_reserved_count int;
  v_max_units int;
  v_expanded boolean;
  v_result_allocations jsonb := '[]'::jsonb;
  v_first_title text := null;
  v_first_new_gift_id uuid := null;
  v_has_new_communal boolean := false;
  v_has_new_individual boolean := false;
  v_confirmed_count int := 0;
  v_has_confirmed_communal boolean := false;
  v_has_confirmed_individual boolean := false;
  v_first_confirmed_gift_id uuid := null;
  v_effective_gift_mode text;
  v_effective_selected_gift_id uuid;
  v_new_dedication text;
  v_old_dedication text;
  v_new_show_dedication boolean;
  v_clean_custom_note text;
begin
  -- 1. Bloquear el registro RSVP del invitado
  select *
  into v_rsvp
  from public.rsvps
  where id = p_rsvp_id
  for update;

  if not found then
    raise exception 'NOT_FOUND:No encontramos tu inscripción registrada.';
  end if;

  -- 2. Bloquear en orden determinista todos los regalos involucrados (pendientes actuales + nuevos)
  select array_agg(distinct g_id order by g_id)
  into v_gift_ids
  from (
    select gc.gift_id as g_id
    from public.gift_contributions gc
    where gc.rsvp_id = p_rsvp_id
      and gc.status = 'pending'
    union all
    select (item->>'giftId')::uuid as g_id
    from jsonb_array_elements(
      case
        when jsonb_typeof(coalesce(p_gift_items, '[]'::jsonb)) = 'array'
          then coalesce(p_gift_items, '[]'::jsonb)
        else '[]'::jsonb
      end
    ) as item
    where item->>'giftId' is not null
  ) ids;

  if v_gift_ids is not null and array_length(v_gift_ids, 1) > 0 then
    perform 1
    from public.gifts
    where id = any(v_gift_ids)
    order by id
    for update;
  end if;

  -- 3. Eliminar únicamente aportes pendientes de este RSVP (si algo falla abajo, todo hace rollback)
  delete from public.gift_contributions
  where rsvp_id = p_rsvp_id
    and status = 'pending';

  -- 4. Validar e insertar los nuevos aportes pendientes
  if jsonb_typeof(coalesce(p_gift_items, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(p_gift_items, '[]'::jsonb)) > 0 then
    for v_item in
      select value from jsonb_array_elements(coalesce(p_gift_items, '[]'::jsonb))
    loop
      v_gift_id := (v_item->>'giftId')::uuid;
      v_category := coalesce(v_item->>'category', 'communal');
      v_amount := greatest(0, coalesce((v_item->>'amount')::bigint, 0));
      v_qty := greatest(1, least(15, coalesce((v_item->>'quantity')::int, 1)));
      v_delivery := coalesce(
        nullif(btrim(v_item->>'deliveryMethod'), ''),
        case when v_category = 'communal' then 'nequi_llave' else 'in_person' end
      );
      v_expanded := false;

      select *
      into v_gift
      from public.gifts
      where id = v_gift_id and is_active = true;

      if not found then
        raise exception 'NOT_FOUND:Uno de los regalos seleccionados ya no está disponible.';
      end if;

      if v_gift.category <> v_category then
        raise exception 'BAD_REQUEST:El tipo de regalo no coincide para "%".', v_gift.title;
      end if;

      if v_first_title is null then
        v_first_title := v_gift.title;
      end if;
      if v_first_new_gift_id is null then
        v_first_new_gift_id := v_gift.id;
      end if;

      if v_category = 'individual' then
        v_has_new_individual := true;
        v_max_units := greatest(1, coalesce(v_gift.max_units, 1));

        select count(*)::int
        into v_reserved_count
        from public.gift_contributions
        where gift_id = v_gift.id;

        if (v_reserved_count + v_qty) > v_max_units then
          if coalesce(p_auto_expand_individual_units, false) = true then
            update public.gifts
            set max_units = least(50, v_reserved_count + v_qty)
            where id = v_gift.id;
            v_expanded := true;
          else
            raise exception 'CONFLICT:El regalo "%" ya completó todos sus cupos disponibles.', v_gift.title;
          end if;
        end if;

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
          v_gift.id,
          p_rsvp_id,
          v_rsvp.guest_name,
          v_rsvp.guest_phone,
          v_gift.target_amount,
          v_delivery,
          'pending'
        from generate_series(1, v_qty);

        v_result_allocations := v_result_allocations || jsonb_build_array(
          jsonb_build_object(
            'giftId', v_gift.id,
            'giftTitle', v_gift.title,
            'amount', v_gift.target_amount,
            'category', 'individual',
            'quantity', v_qty,
            'deliveryMethod', v_delivery,
            'expandedUnits', v_expanded
          )
        );
      else
        if v_amount < 1000 then
          raise exception 'BAD_REQUEST:Cada aporte comunitario debe ser de al menos $1.000 COP.';
        end if;

        v_has_new_communal := true;

        select coalesce(sum(amount), 0)
        into v_collected
        from public.gift_contributions
        where gift_id = v_gift.id;

        v_remaining := greatest(0, v_gift.target_amount - v_collected);

        if v_remaining <= 0 then
          raise exception 'CONFLICT:El regalo "%" ya completó el 100%% de su meta con mucho cariño. Por favor ajústalo en tu canastilla.', v_gift.title;
        end if;

        if v_amount > v_remaining then
          raise exception 'CONFLICT:A "%" solo le faltan menos aportes para completarse al 100%%. Ajusta el monto en tu canastilla.', v_gift.title;
        end if;

        insert into public.gift_contributions (
          gift_id,
          rsvp_id,
          contributor_name,
          contributor_phone,
          amount,
          delivery_method,
          status
        ) values (
          v_gift.id,
          p_rsvp_id,
          v_rsvp.guest_name,
          v_rsvp.guest_phone,
          v_amount,
          v_delivery,
          'pending'
        );

        v_result_allocations := v_result_allocations || jsonb_build_array(
          jsonb_build_object(
            'giftId', v_gift.id,
            'giftTitle', v_gift.title,
            'amount', v_amount,
            'category', 'communal',
            'quantity', 1,
            'deliveryMethod', v_delivery,
            'expandedUnits', false
          )
        );
      end if;
    end loop;
  end if;

  -- 5. Considerar aportes confirmados intactos al derivar gift_mode y selected_gift_id
  select
    count(*)::int,
    coalesce(bool_or(g.category = 'communal'), false),
    coalesce(bool_or(g.category = 'individual'), false),
    (array_agg(gc.gift_id order by gc.created_at desc))[1]
  into
    v_confirmed_count,
    v_has_confirmed_communal,
    v_has_confirmed_individual,
    v_first_confirmed_gift_id
  from public.gift_contributions gc
  join public.gifts g on g.id = gc.gift_id
  where gc.rsvp_id = p_rsvp_id
    and gc.status = 'confirmed';

  v_clean_custom_note := nullif(btrim(coalesce(p_custom_gift_note, '')), '');

  if v_has_new_communal or v_has_confirmed_communal then
    v_effective_gift_mode := 'communal';
  elsif v_has_new_individual or v_has_confirmed_individual then
    v_effective_gift_mode := 'individual';
  elsif coalesce(p_include_envelope, false) then
    v_effective_gift_mode := 'envelope';
  elsif v_clean_custom_note is not null then
    v_effective_gift_mode := 'other';
  else
    v_effective_gift_mode := 'none';
  end if;

  v_effective_selected_gift_id := coalesce(v_first_new_gift_id, v_first_confirmed_gift_id);

  -- 6. Actualizar dedicatoria respetando moderación previa si el texto no cambió
  v_new_dedication := nullif(btrim(coalesce(p_dedication_message, '')), '');
  v_old_dedication := nullif(btrim(coalesce(v_rsvp.dedication_message, '')), '');

  if v_new_dedication is null then
    v_new_show_dedication := false;
  elsif v_new_dedication is distinct from v_old_dedication then
    v_new_show_dedication := true;
  else
    v_new_show_dedication := coalesce(v_rsvp.show_dedication_publicly, true);
  end if;

  update public.rsvps
  set
    gift_mode = v_effective_gift_mode,
    selected_gift_id = v_effective_selected_gift_id,
    custom_gift_note = v_clean_custom_note,
    dedication_message = v_new_dedication,
    public_display_alias = nullif(btrim(coalesce(p_public_display_alias, '')), ''),
    show_dedication_publicly = v_new_show_dedication
  where id = p_rsvp_id;

  return jsonb_build_object(
    'rsvpId', p_rsvp_id,
    'giftTitle', v_first_title,
    'allocations', v_result_allocations,
    'confirmedCount', v_confirmed_count
  );
end;
$$;

revoke all on function public.update_rsvp_gifts_and_dedication(
  uuid, jsonb, boolean, text, text, text, boolean
) from public, anon, authenticated;

grant execute on function public.update_rsvp_gifts_and_dedication(
  uuid, jsonb, boolean, text, text, text, boolean
) to service_role;
