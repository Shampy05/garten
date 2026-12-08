-- Seeds policy (Dec 2026 design review). Apply after 20261208000000_garden_plots.sql.
-- Idempotent: safe to re-run.
--
-- Seeds acknowledge effort; they never create pressure. This migration:
--   1. "Showing up" pays 10 once per *day* (not per language per day). The
--      time bonus (+2 per 15 min, capped at 60 min) stays per language. Days
--      before the cutover keep the old rule, so nobody's balance drops
--      because the rule changed. Deleting old sessions still removes what
--      they earned under the rule of their day.
--   2. Weekly goal: a week that has ended can still *gain* its +40 (a
--      session logged late) but never loses it. Only the current week is
--      recomputed both ways. Changing the goal recomputes the current week
--      straight away.
--   3. Books match sessions: un-finishing or deleting a finished book
--      removes its +50 (the first-book gift item stays; items are never taken).
--   4. Untracked hours (languages.prior_hours) count toward the
--      max_lang_hours unlock. They never earn seeds.
--   5. Refunds: an item bought in the shop that has never been placed can be
--      returned for its full price (refund_garden_item). Tracked by
--      garden_items.first_placed_at, set by a trigger.
--   6. garden_catalog.added_at drives the shop's "New" tag (14 days).
--   7. seeds_from_language(p_lang): what deleting a language would remove,
--      for the delete dialog.
-- A negative balance is allowed and shown honestly; bought items are never
-- taken back.

-- 1. Rule cutover -------------------------------------------------------------------
-- One row holding the first day the once-per-day rule applies: the day after
-- this migration was first applied. Re-running never moves it.
create table if not exists public.garden_rules (
  id smallint primary key default 1 check (id = 1),
  daily_base_from date not null
);
insert into public.garden_rules (id, daily_base_from)
values (1, current_date + 1)
on conflict (id) do nothing;
alter table public.garden_rules enable row level security;
revoke all on public.garden_rules from anon, authenticated;

alter table public.seed_ledger drop constraint if exists seed_ledger_reason_check;
alter table public.seed_ledger add constraint seed_ledger_reason_check
  check (reason in ('practice', 'showing_up', 'book', 'review', 'weekly_goal', 'purchase', 'gift'));

-- Practice seeds for one (language, day).
--   Before the cutover: 10 + 2 × min(floor(min/15), 4) per (language, day).
--   From the cutover:   2 × min(floor(min/15), 4) per (language, day) under
--                       reason 'practice', plus 10 once per day under
--                       reason 'showing_up' (ref = the date).
create or replace function public.recompute_practice_seeds(p_user uuid, p_lang text, p_date date)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mins numeric;
  day_mins numeric;
  bonus int;
  cutover date;
  ref_key text := p_lang || ':' || p_date::text;
begin
  select r.daily_base_from into cutover from public.garden_rules r where r.id = 1;

  select sum(e.hours * 60 + e.minutes) into mins
  from public.entries e
  where e.user_id = p_user and e.language_id = p_lang and e.date = p_date;

  if cutover is null or p_date < cutover then
    if mins is null or mins <= 0 then
      delete from public.seed_ledger
      where user_id = p_user and reason = 'practice' and ref = ref_key;
    else
      insert into public.seed_ledger (user_id, amount, reason, ref)
      values (p_user, 10 + 2 * least(floor(mins / 15)::int, 4), 'practice', ref_key)
      on conflict (user_id, reason, ref) do update set amount = excluded.amount;
    end if;
    return;
  end if;

  bonus := case when mins > 0 then 2 * least(floor(mins / 15)::int, 4) else 0 end;
  if bonus > 0 then
    insert into public.seed_ledger (user_id, amount, reason, ref)
    values (p_user, bonus, 'practice', ref_key)
    on conflict (user_id, reason, ref) do update set amount = excluded.amount;
  else
    delete from public.seed_ledger
    where user_id = p_user and reason = 'practice' and ref = ref_key;
  end if;

  select sum(e.hours * 60 + e.minutes) into day_mins
  from public.entries e
  where e.user_id = p_user and e.date = p_date;

  if day_mins > 0 then
    insert into public.seed_ledger (user_id, amount, reason, ref)
    values (p_user, 10, 'showing_up', p_date::text)
    on conflict (user_id, reason, ref) do nothing;
  else
    delete from public.seed_ledger
    where user_id = p_user and reason = 'showing_up' and ref = p_date::text;
  end if;
end;
$$;

-- 2. Weekly goal ---------------------------------------------------------------------
-- "Current week" is the server's (UTC) Monday week; near midnight on a
-- Sunday/Monday that can differ from the gardener's, and the gain-only rule
-- for past weeks keeps that edge lenient.
create or replace function public.recompute_weekly_goal_seeds(p_user uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  wk date := date_trunc('week', p_date)::date;
  cur_wk date := date_trunc('week', current_date)::date;
  goal numeric;
  mins numeric;
begin
  select s.weekly_goal_hours into goal from public.user_settings s where s.user_id = p_user;
  select coalesce(sum(e.hours * 60 + e.minutes), 0) into mins
  from public.entries e
  where e.user_id = p_user and e.date >= wk and e.date < wk + 7;

  if goal is not null and goal > 0 and mins >= goal * 60 then
    insert into public.seed_ledger (user_id, amount, reason, ref)
    values (p_user, 40, 'weekly_goal', wk::text)
    on conflict (user_id, reason, ref) do nothing;
  elsif wk >= cur_wk then
    delete from public.seed_ledger
    where user_id = p_user and reason = 'weekly_goal' and ref = wk::text;
  end if;
end;
$$;

create or replace function public.settings_goal_seed_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.recompute_weekly_goal_seeds(new.user_id, current_date);
  return null;
end;
$$;

drop trigger if exists user_settings_goal_seeds on public.user_settings;
create trigger user_settings_goal_seeds
  after insert or update of weekly_goal_hours on public.user_settings
  for each row execute function public.settings_goal_seed_trigger();

-- 3. Books ----------------------------------------------------------------------------
create or replace function public.reading_seed_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') and new.status = 'read' then
    insert into public.seed_ledger (user_id, amount, reason, ref)
    values (new.user_id, 50, 'book', new.book_id::text)
    on conflict (user_id, reason, ref) do nothing;
    perform public.grant_garden_gift(new.user_id, 'first_book');
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.status = 'read'
     and (tg_op = 'DELETE' or new.status is distinct from 'read') then
    delete from public.seed_ledger
    where user_id = old.user_id and reason = 'book' and ref = old.book_id::text;
  end if;
  return null;
end;
$$;

drop trigger if exists reading_seed_ledger on public.reading_records;
create trigger reading_seed_ledger
  after insert or update of status or delete on public.reading_records
  for each row execute function public.reading_seed_trigger();

-- 4. Unlock progress counts untracked hours --------------------------------------------
create or replace function public.garden_progress(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'days_practiced', (select count(distinct e.date) from public.entries e where e.user_id = p_user),
    'max_lang_hours', (
      select coalesce(max(coalesce(l.prior_hours, 0) + coalesce(t.mins, 0) / 60.0), 0)
      from public.languages l
      left join (
        select e.language_id, sum(e.hours * 60 + e.minutes) as mins
        from public.entries e
        where e.user_id = p_user
        group by e.language_id
      ) t on t.language_id = l.id
      where l.user_id = p_user
    ),
    'books_finished', (select count(*) from public.reading_records r where r.user_id = p_user and r.status = 'read'),
    'words_reviewed', (select coalesce(sum(v.review_count), 0) from public.vocab_words v where v.user_id = p_user)
  );
$$;

-- 5. Refunds ----------------------------------------------------------------------------
alter table public.garden_items add column if not exists first_placed_at timestamptz;

-- Backfill before the trigger exists. Items in a plot now have been placed;
-- items in the tray can't be told apart, so they count as never placed.
drop trigger if exists garden_items_first_placed on public.garden_items;
update public.garden_items
set first_placed_at = created_at
where first_placed_at is null and language_id is not null;

create or replace function public.garden_items_first_placed()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.first_placed_at is not null then
    new.first_placed_at := old.first_placed_at;
  elsif new.language_id is not null then
    new.first_placed_at := now();
  else
    new.first_placed_at := null;
  end if;
  return new;
end;
$$;

create trigger garden_items_first_placed
  before update on public.garden_items
  for each row execute function public.garden_items_first_placed();

-- Return a never-placed shop item for its full price: deletes the item and
-- its purchase row together. Returns the seeds given back.
create or replace function public.refund_garden_item(p_item uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  it public.garden_items;
  paid int;
begin
  if uid is null then
    raise exception 'not_signed_in';
  end if;
  perform pg_advisory_xact_lock(hashtext('garden_wallet:' || uid::text));
  select * into it from public.garden_items where id = p_item and user_id = uid for update;
  if not found then
    raise exception 'unknown_item';
  end if;
  if it.source <> 'shop' then
    raise exception 'not_refundable';
  end if;
  if it.first_placed_at is not null or it.language_id is not null then
    raise exception 'already_placed';
  end if;

  delete from public.seed_ledger
  where user_id = uid and reason = 'purchase' and ref = it.id::text
  returning -amount into paid;
  delete from public.garden_items where id = it.id;
  return coalesce(paid, 0);
end;
$$;

-- 6. "New" tag ----------------------------------------------------------------------------
-- The launch set predates the tag; anything added by a later migration gets
-- the time it was applied.
alter table public.garden_catalog add column if not exists added_at timestamptz;
update public.garden_catalog set added_at = timestamptz '2026-12-01 00:00+00' where added_at is null;
alter table public.garden_catalog alter column added_at set default now();
alter table public.garden_catalog alter column added_at set not null;

-- 7. What deleting a language removes ------------------------------------------------------
-- Its per-language practice rows, plus each 'showing_up' day where it was the
-- only language logged. (The current week's goal bonus may also go; not counted.)
create or replace function public.seeds_from_language(p_lang text)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (
    coalesce((
      select sum(l.amount)
      from public.seed_ledger l
      where l.user_id = auth.uid()
        and l.reason = 'practice'
        and left(l.ref, length(p_lang) + 1) = p_lang || ':'
    ), 0)
    + coalesce((
      select sum(l.amount)
      from public.seed_ledger l
      where l.user_id = auth.uid()
        and l.reason = 'showing_up'
        and not exists (
          select 1 from public.entries e
          where e.user_id = auth.uid()
            and e.date = l.ref::date
            and e.language_id <> p_lang
            and e.hours * 60 + e.minutes > 0
        )
    ), 0)
  )::int;
$$;

-- 8. Grants -------------------------------------------------------------------------------------
revoke execute on function public.garden_progress(uuid) from public, anon, authenticated;
revoke execute on function public.recompute_practice_seeds(uuid, text, date) from public, anon, authenticated;
revoke execute on function public.recompute_weekly_goal_seeds(uuid, date) from public, anon, authenticated;
revoke execute on function public.refund_garden_item(uuid) from public, anon;
revoke execute on function public.seeds_from_language(text) from public, anon;
grant execute on function public.refund_garden_item(uuid) to authenticated;
grant execute on function public.seeds_from_language(text) to authenticated;
