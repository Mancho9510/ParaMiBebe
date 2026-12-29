-- ============================================================================
-- Migración 010: Idempotencia persistente en public.rsvps y Rate Limit
-- distribuido en Supabase (ERR-001).
-- ============================================================================
-- Idempotente y segura: no altera filas existentes ni abre políticas RLS.
-- ============================================================================

-- 1. Columna e índice único parcial para idempotency_key en public.rsvps
alter table public.rsvps
  add column if not exists idempotency_key text null;

create unique index if not exists idx_rsvps_idempotency_key_unique
  on public.rsvps(idempotency_key)
  where idempotency_key is not null;

-- 2. Actualizar RPC create_rsvp_multi_gift con idempotencia real multi-instancia
drop function if exists public.create_rsvp_multi_gift(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, jsonb, boolean, jsonb, boolean
);

create or replace function public.create_rsvp_multi_gift(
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
  p_gift_items jsonb default '[]'::jsonb,
  p_already_registered_by_family boolean default false,
  p_confirmed_member_ids jsonb default '[]'::jsonb,
  p_auto_expand_individual_units boolean default false,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idempotency_key text;
  v_existing_rsvp_id uuid;
  v_rsvp_id uuid;
  v_item jsonb;
  v_gift_id uuid;
  v_category text;
  v_amount bigint;
  v_qty int;
  v_delivery text;
  v_gift public.gifts%rowtype;
  v_gift_ids uuid[];
  v_collected bigint;
  v_remaining bigint;
  v_reserved_count int;
  v_max_units int;
  v_expanded boolean;
  v_result_allocations jsonb := '[]'::jsonb;
  v_first_title text := null;
  v_group public.invitation_groups%rowtype;
  v_effective_seats int;
  v_confirmed_seats int;
  v_requested_seats int;
  v_max_per_rsvp int;
  v_member_id text;
  v_member_conflict_by text;
begin
  -- 0. Idempotencia atómica multi-instancia antes de cualquier bloqueo o conflicto
  v_idempotency_key := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  if v_idempotency_key is not null then
    perform pg_advisory_xact_lock(hashtext('rsvp_idem:' || v_idempotency_key));

    select id
    into v_existing_rsvp_id
    from public.rsvps
    where idempotency_key = v_idempotency_key
    limit 1;

    if found then
      return jsonb_build_object(
        'rsvpId', v_existing_rsvp_id,
        'idempotentReplay', true,
        'giftTitle', null,
        'allocations', '[]'::jsonb
      );
    end if;
  end if;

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

  -- 2. Bloqueo atómico en orden determinista de todos los regalos solicitados
  if jsonb_typeof(coalesce(p_gift_items, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(p_gift_items, '[]'::jsonb)) > 0 then
    select array_agg(distinct (item->>'giftId')::uuid order by (item->>'giftId')::uuid)
    into v_gift_ids
    from jsonb_array_elements(coalesce(p_gift_items, '[]'::jsonb)) as item
    where item->>'giftId' is not null;

    if v_gift_ids is not null and array_length(v_gift_ids, 1) > 0 then
      perform 1
      from public.gifts
      where id = any(v_gift_ids)
      order by id
      for update;
    end if;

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

      if v_category = 'individual' then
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

  -- 3. Insertar RSVP único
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
    public_display_alias,
    idempotency_key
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
    p_selected_gift_id,
    p_custom_gift_note,
    p_dedication_message,
    p_show_dedication_publicly,
    p_public_display_alias,
    v_idempotency_key
  )
  returning id into v_rsvp_id;

  -- 4. Insertar cada aporte/unidad por separado con su propio medio de entrega
  if jsonb_array_length(v_result_allocations) > 0 then
    for v_item in
      select value from jsonb_array_elements(v_result_allocations)
    loop
      v_gift_id := (v_item->>'giftId')::uuid;
      v_category := coalesce(v_item->>'category', 'communal');
      v_amount := greatest(0, coalesce((v_item->>'amount')::bigint, 0));
      v_qty := greatest(1, least(15, coalesce((v_item->>'quantity')::int, 1)));
      v_delivery := coalesce(
        nullif(btrim(v_item->>'deliveryMethod'), ''),
        case when v_category = 'communal' then 'nequi_llave' else 'in_person' end
      );

      if v_category = 'individual' then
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
          v_gift_id,
          v_rsvp_id,
          p_guest_name,
          p_guest_phone,
          v_amount,
          v_delivery,
          'pending'
        from generate_series(1, v_qty);
      else
        insert into public.gift_contributions (
          gift_id,
          rsvp_id,
          contributor_name,
          contributor_phone,
          amount,
          delivery_method,
          status
        ) values (
          v_gift_id,
          v_rsvp_id,
          p_guest_name,
          p_guest_phone,
          v_amount,
          v_delivery,
          'pending'
        );
      end if;
    end loop;
  end if;

  return jsonb_build_object(
    'rsvpId', v_rsvp_id,
    'idempotentReplay', false,
    'giftTitle', v_first_title,
    'allocations', v_result_allocations
  );
end;
$$;

revoke all on function public.create_rsvp_multi_gift(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, jsonb, boolean, jsonb, boolean, text
) from public, anon, authenticated;

grant execute on function public.create_rsvp_multi_gift(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, jsonb, boolean, jsonb, boolean, text
) to service_role;

-- 3. Actualizar RPC create_rsvp_with_allocations con idempotencia real multi-instancia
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
  p_confirmed_member_ids jsonb default '[]'::jsonb,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idempotency_key text;
  v_existing_rsvp_id uuid;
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
  -- 0. Idempotencia atómica multi-instancia antes de cualquier bloqueo o conflicto
  v_idempotency_key := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  if v_idempotency_key is not null then
    perform pg_advisory_xact_lock(hashtext('rsvp_idem:' || v_idempotency_key));

    select id
    into v_existing_rsvp_id
    from public.rsvps
    where idempotency_key = v_idempotency_key
    limit 1;

    if found then
      return jsonb_build_object(
        'rsvpId', v_existing_rsvp_id,
        'idempotentReplay', true,
        'giftTitle', null,
        'allocations', '[]'::jsonb
      );
    end if;
  end if;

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
    public_display_alias,
    idempotency_key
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
    p_public_display_alias,
    v_idempotency_key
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
    'idempotentReplay', false,
    'giftTitle', v_gift_title,
    'allocations', v_result_allocations
  );
end;
$$;

revoke all on function public.create_rsvp_with_allocations(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb, boolean, jsonb, text
) from public, anon, authenticated;

grant execute on function public.create_rsvp_with_allocations(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb, boolean, jsonb, text
) to service_role;

-- 4. Tabla y RPC atómica para Rate Limit distribuido (RLS estricto, 0 políticas públicas)
create table if not exists public.api_rate_limits (
  rate_key text primary key,
  hit_count int not null default 1,
  reset_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_api_rate_limits_reset_at
  on public.api_rate_limits(reset_at);

alter table public.api_rate_limits enable row level security;

create or replace function public.check_api_rate_limit(
  p_key text,
  p_limit int,
  p_window_ms int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit int;
  v_window_ms int;
  v_now timestamptz := now();
  v_next_reset timestamptz;
  v_count int;
  v_reset_at timestamptz;
begin
  v_limit := greatest(1, coalesce(p_limit, 1));
  v_window_ms := greatest(1000, coalesce(p_window_ms, 60000));
  v_next_reset := v_now + make_interval(secs => v_window_ms / 1000.0);

  insert into public.api_rate_limits (rate_key, hit_count, reset_at, updated_at)
  values (p_key, 1, v_next_reset, v_now)
  on conflict (rate_key) do update set
    hit_count = case
      when public.api_rate_limits.reset_at <= v_now then 1
      else public.api_rate_limits.hit_count + 1
    end,
    reset_at = case
      when public.api_rate_limits.reset_at <= v_now then v_next_reset
      else public.api_rate_limits.reset_at
    end,
    updated_at = v_now
  returning hit_count, reset_at
  into v_count, v_reset_at;

  if v_count = 1 then
    delete from public.api_rate_limits
    where reset_at < v_now - interval '5 minutes';
  end if;

  return jsonb_build_object(
    'allowed', v_count <= v_limit,
    'remaining', greatest(0, v_limit - v_count),
    'retryAfterSeconds', case
      when v_count > v_limit then greatest(1, ceil(extract(epoch from (v_reset_at - v_now)))::int)
      else 0
    end
  );
end;
$$;

revoke all on function public.check_api_rate_limit(text, int, int)
  from public, anon, authenticated;

grant execute on function public.check_api_rate_limit(text, int, int)
  to service_role;
