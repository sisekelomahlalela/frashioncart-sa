create or replace function public.search_public_catalog(
  p_query text default null,
  p_product_id uuid default null,
  p_limit integer default 12
)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  tags text[],
  base_price numeric,
  sale_price numeric,
  currency text,
  average_rating numeric,
  total_reviews integer,
  category_name text,
  category_slug text,
  brand_name text,
  brand_slug text,
  seller_store_name text,
  seller_store_slug text,
  primary_image_url text,
  in_stock boolean,
  available_stock integer,
  sizes text[],
  colors jsonb,
  gender text
)
language sql
stable
security invoker
set search_path = public
as $$
  with query_terms as (
    select term
    from regexp_split_to_table(lower(trim(coalesce(p_query, ''))), '\s+') as term
    where length(term) > 1
  ),
  catalog as (
    select
      p.*,
      c.name as result_category_name,
      c.slug as result_category_slug,
      sc.name as result_subcategory_name,
      b.name as result_brand_name,
      b.slug as result_brand_slug,
      sp.store_name as result_store_name,
      sp.store_slug as result_store_slug,
      case
        when lower(c.name) like '%women%' then 'Women'
        when lower(c.name) like '%men%' then 'Men'
        when lower(c.name) like '%kid%' or lower(c.name) like '%child%' then 'Kids'
        else 'Unisex'
      end as result_gender,
      (
        select pi.url
        from product_images pi
        where pi.product_id = p.id
        order by pi.is_primary desc, pi.display_order asc
        limit 1
      ) as result_image,
      exists (
        select 1
        from product_variants pv
        join inventory inv on inv.variant_id = pv.id
        where pv.product_id = p.id
          and pv.is_active
          and inv.quantity_available > inv.quantity_reserved
      ) as result_in_stock,
      greatest(coalesce((
        select sum(inv.quantity_available - inv.quantity_reserved)::integer
        from product_variants pv
        join inventory inv on inv.variant_id = pv.id
        where pv.product_id = p.id and pv.is_active
      ), 0), 0) as result_available_stock,
      coalesce((
        select array_agg(distinct s.label order by s.label)
        from product_variants pv
        join sizes s on s.id = pv.size_id
        where pv.product_id = p.id and pv.is_active
      ), '{}'::text[]) as result_sizes,
      coalesce((
        select jsonb_agg(distinct jsonb_build_object('name', color.name, 'hex', color.hex_code))
        from product_variants pv
        join colors color on color.id = pv.color_id
        where pv.product_id = p.id and pv.is_active
      ), '[]'::jsonb) as result_colors
    from products p
    join categories c on c.id = p.category_id and c.is_active and c.deleted_at is null
    left join subcategories sc on sc.id = p.subcategory_id and sc.is_active and sc.deleted_at is null
    left join brands b on b.id = p.brand_id and b.is_active and b.deleted_at is null
    join seller_profiles sp on sp.id = p.seller_id and sp.status = 'approved' and sp.deleted_at is null
    where p.status = 'published' and p.deleted_at is null
  )
  select
    catalog.id,
    catalog.name,
    catalog.slug,
    catalog.description,
    catalog.tags,
    catalog.base_price,
    catalog.sale_price,
    catalog.currency,
    catalog.average_rating,
    catalog.total_reviews,
    catalog.result_category_name,
    catalog.result_category_slug,
    catalog.result_brand_name,
    catalog.result_brand_slug,
    catalog.result_store_name,
    catalog.result_store_slug,
    catalog.result_image,
    catalog.result_in_stock,
    catalog.result_available_stock,
    catalog.result_sizes,
    catalog.result_colors,
    catalog.result_gender
  from catalog
  where
    (p_product_id is not null and catalog.id = p_product_id)
    or (
      p_product_id is null
      and (
        catalog.search_vector @@ plainto_tsquery('english', coalesce(p_query, ''))
        or exists (
          select 1
          from query_terms term
          where concat_ws(
            ' ',
            catalog.result_category_name,
            catalog.result_subcategory_name,
            catalog.result_brand_name,
            catalog.result_store_name,
            catalog.result_gender
          ) ilike '%' || term.term || '%'
        )
        or exists (
          select 1
          from query_terms term
          where concat_ws(' ', catalog.material, catalog.care_instructions)
            ilike '%' || term.term || '%'
        )
      )
    )
  order by
    case when p_product_id is not null then 0 else
      (select count(*) from query_terms term where catalog.name ilike '%' || term.term || '%') * 4
      + (select count(*) from query_terms term where catalog.result_brand_name ilike '%' || term.term || '%') * 3
      + (select count(*) from query_terms term where concat_ws(' ', catalog.result_category_name, catalog.result_subcategory_name) ilike '%' || term.term || '%') * 2
      + (select count(*) from query_terms term where array_to_string(catalog.tags, ' ') ilike '%' || term.term || '%')
    end desc,
    catalog.published_at desc nulls last
  limit greatest(1, least(coalesce(p_limit, 12), 30));
$$;

revoke all on function public.search_public_catalog(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.search_public_catalog(text, uuid, integer) to service_role;
