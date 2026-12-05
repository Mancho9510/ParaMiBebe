-- ============================================================================
-- Migración 004: Cupos múltiples para regalos consumibles + QR Nequi / Bre-B
-- Idempotente y segura: mantiene intactos RSVPs, aportes y políticas RLS.
-- ============================================================================

alter table public.gifts
  add column if not exists max_units int not null default 1 check (max_units >= 1 and max_units <= 50);

alter table public.event_settings
  add column if not exists nequi_qr_url text not null default '';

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
  p_allocations jsonb default '[]'::jsonb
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
begin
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
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb
) from public, anon, authenticated;

grant execute on function public.create_rsvp_with_allocations(
  text, text, boolean, int, int, text, text, text, uuid, text, text, boolean, text, text, jsonb
) to service_role;

insert into public.gifts (id, title, description, category, target_amount, max_units, image_url, reference_url, sort_order, is_active) values
  ('11111111-1111-4111-8111-111111111115', 'Pañales Etapa RN / Etapa 1 (Pack)', 'Pañales suaves e hipoalergénicos recién nacido o etapa 1 (se necesitan varios packs durante sus primeros meses).', 'individual', 75000, 6, '/illustrations/gift-nursery-kit.png', 'https://listado.mercadolibre.com.co/panales-huggies-natural-care-rn', 15, true),
  ('11111111-1111-4111-8111-111111111116', 'Pañitos Húmedos Piel Sensible (Pack Ahorro)', 'Toallitas sin alcohol ni fragancia a base de agua pura para cuidar su piel delicada.', 'individual', 55000, 5, '/illustrations/deco-booties.png', 'https://listado.mercadolibre.com.co/panitos-humedos-waterwipes-o-huggies', 16, true),
  ('11111111-1111-4111-8111-111111111117', 'Bolsas de Almacenamiento de Leche Materna', 'Bolsitas pre-esterilizadas con doble cierre hermético libres de BPA para banco de leche.', 'individual', 65000, 4, '/illustrations/deco-pacifier.png', 'https://listado.mercadolibre.com.co/bolsas-almacenamiento-leche-materna-lansinoh', 17, true)
on conflict (id) do nothing;
