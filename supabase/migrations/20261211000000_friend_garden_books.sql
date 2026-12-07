-- Friend gardens, part 2: finished-book counts, so a friend's plots show the
-- same reading stack the owner sees (books finished in that language).
--
-- Counts only, per reading language code (reading_records.target_language);
-- the client maps codes onto the friend's languages. Titles were already
-- visible to friends via circle_books(); nothing new about *which* books.
-- Replaces 20261210000000's function body; same signature, same guard.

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
    ), '[]'::jsonb),
    'books_finished', coalesce((
      select jsonb_agg(jsonb_build_object('code', r.target_language, 'count', r.n))
      from (
        select rr.target_language, count(*) as n
        from public.reading_records rr
        where rr.user_id = p_friend
          and rr.status = 'read'
          and rr.target_language is not null
        group by rr.target_language
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.friend_garden(uuid) from public, anon;
grant execute on function public.friend_garden(uuid) to authenticated;
