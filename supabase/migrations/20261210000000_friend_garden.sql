-- Friend gardens: lets an accepted friend look at your pixel plots, read-only.
--
-- Returns only what the plot renderer needs: per-language name/colour/style
-- plus logged-hour aggregates (the same figures circle_breakdown('all_time')
-- already exposes to friends) and the decorations you've *placed* on a plot.
-- Raw entries, notes, the seed balance and tray items stay private.

create or replace function public.friend_garden(p_friend uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or p_friend is null
     or not public.are_friends(auth.uid(), p_friend) then
    return null;
  end if;

  return jsonb_build_object(
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'name', l.name,
        'color', l.color,
        'plot_style', l.plot_style,
        'logged_hours', coalesce(s.minutes, 0) / 60.0,
        'recent_hours', coalesce(s.recent_minutes, 0) / 60.0,
        'last_watered', s.last_watered
      ) order by coalesce(s.recent_minutes, 0) desc, coalesce(s.minutes, 0) desc, l.name)
      from public.languages l
      left join (
        select
          e.language_id,
          sum(e.hours * 60 + e.minutes) as minutes,
          sum(e.hours * 60 + e.minutes) filter (where e.date >= current_date - 7) as recent_minutes,
          max(e.date) as last_watered
        from public.entries e
        where e.user_id = p_friend
        group by e.language_id
      ) s on s.language_id = l.id
      where l.user_id = p_friend
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', gi.id,
        'item_key', gi.item_key,
        'language_id', gi.language_id,
        'x', gi.x,
        'y', gi.y,
        'flipped', gi.flipped
      ))
      from public.garden_items gi
      where gi.user_id = p_friend
        and gi.language_id is not null
        and gi.x is not null
        and gi.y is not null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.friend_garden(uuid) from public, anon;
grant execute on function public.friend_garden(uuid) to authenticated;
