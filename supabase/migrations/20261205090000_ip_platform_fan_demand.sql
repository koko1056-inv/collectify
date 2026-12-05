-- IP Game Platform 向け：作品ごとのファン需要（集計値のみ）を返す読み取り専用関数。
-- 個人を特定できる値（user_id・プロフィール・画像URL）は返さない。
-- 作品は最大10件、人気キャラは上位5件まで。
create or replace function public.ip_platform_fan_demand(p_contents text[])
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with targets as (
    select distinct unnest(p_contents[1:10]) as content_name
  ),
  items as (
    select o.id, o.content_name, o.release_date
    from official_items o
    join targets t on t.content_name = o.content_name
    where not o.exclude_from_lists and o.merged_into is null
  )
  select coalesce(jsonb_agg(row_to_json(r)::jsonb order by r.content_name), '[]'::jsonb)
  from (
    select
      t.content_name,
      (select count(*) from items i where i.content_name = t.content_name) as official_items,
      (select count(*) from items i
         where i.content_name = t.content_name
           and i.release_date >= (current_date - 180)) as items_last_180d,
      (select count(distinct u.user_id) from user_items u join items i on i.id = u.official_item_id
         where i.content_name = t.content_name) as collectors,
      (select count(*) from user_items u join items i on i.id = u.official_item_id
         where i.content_name = t.content_name) as owned,
      (select count(*) from wishlists w join items i on i.id = w.official_item_id
         where i.content_name = t.content_name) as wished,
      (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'items', c.n) order by c.n desc), '[]'::jsonb)
         from (
           select tg.name, count(*) as n
           from item_tags it
           join items i on i.id = it.official_item_id
           join tags tg on tg.id = it.tag_id
           where i.content_name = t.content_name and tg.category = 'character' and tg.name <> 'なし'
           group by tg.name
           order by n desc
           limit 5
         ) c) as top_characters
    from targets t
  ) r;
$$;

revoke all on function public.ip_platform_fan_demand(text[]) from public;
grant execute on function public.ip_platform_fan_demand(text[]) to anon, authenticated;
