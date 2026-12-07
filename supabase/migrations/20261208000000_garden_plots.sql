-- Garden plots: seeds (earned currency), a decoration catalog, and the items
-- each gardener owns and places in their per-language plots.
--
-- Design:
--   * seed_ledger is append/upsert-only and written exclusively by the
--     SECURITY DEFINER triggers and RPCs below; clients can only read their
--     own rows. Balance = sum(amount). Every award has a natural key
--     (user_id, reason, ref), so re-running a trigger never double-pays.
--   * Practice seeds are *recomputed* per (language, day) on every entries
--     insert/update/delete, so the "Plant again → Undo" flow and edits stay
--     correct. Deleting a language's sessions therefore removes the seeds
--     they earned.
--   * garden_catalog holds prices and unlock rules (authoritative, tuned
--     here). Sprites/sizes live client-side in src/lib/spriteAtlas.js, keyed
--     by `item_<key>`; keep the two lists in sync.
--   * garden_items are owned instances. language_id NULL = in the tray.
--     Clients may only move/flip their own items (column-level grant);
--     creation happens via buy_garden_item() or a milestone gift.
--
-- Idempotent, matching the style of earlier migrations.

-- 1. Tables --------------------------------------------------------------------

create table if not exists public.seed_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null,
  reason text not null
    constraint seed_ledger_reason_check
    check (reason in ('practice', 'book', 'review', 'weekly_goal', 'purchase', 'gift')),
  ref text not null,
  created_at timestamptz not null default now(),
  constraint seed_ledger_award_unique unique (user_id, reason, ref)
);

create table if not exists public.garden_catalog (
  key text primary key,
  name text not null,
  category text not null,
  -- NULL price = gift-only (granted by `gift_on`, never sold).
  price int check (price is null or price >= 0),
  unlock_kind text
    check (unlock_kind is null or unlock_kind in ('days_practiced', 'max_lang_hours', 'books_finished', 'words_reviewed')),
  unlock_value int not null default 0,
  footprint_w smallint not null default 1 check (footprint_w between 1 and 2),
  gift_on text unique
    check (gift_on is null or gift_on in ('first_session', 'days_7', 'days_30', 'first_book', 'first_bloom')),
  sort smallint not null default 0
);

create table if not exists public.garden_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null references public.garden_catalog(key),
  language_id text,
  x smallint check (x is null or x between 0 and 9),
  y smallint check (y is null or y between 0 and 2),
  flipped boolean not null default false,
  source text not null check (source in ('shop', 'gift')),
  created_at timestamptz not null default now()
);

-- Removing a language sends its plot's items back to the tray (x/y are then
-- ignored; the client treats language_id NULL as "in the tray").
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'garden_items_language_fk') then
    alter table public.garden_items
      add constraint garden_items_language_fk
      foreign key (user_id, language_id) references public.languages(user_id, id)
      on delete set null (language_id);
  end if;
end $$;

create index if not exists garden_items_user_idx on public.garden_items (user_id);

-- 2. RLS + grants ----------------------------------------------------------------

alter table public.seed_ledger enable row level security;
alter table public.garden_catalog enable row level security;
alter table public.garden_items enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'seed_ledger' and policyname = 'Users read their own seed ledger') then
    create policy "Users read their own seed ledger"
      on public.seed_ledger for select to authenticated
      using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'garden_catalog' and policyname = 'Catalog is readable by gardeners') then
    create policy "Catalog is readable by gardeners"
      on public.garden_catalog for select to authenticated
      using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'garden_items' and policyname = 'Users read their own garden items') then
    create policy "Users read their own garden items"
      on public.garden_items for select to authenticated
      using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'garden_items' and policyname = 'Users arrange their own garden items') then
    create policy "Users arrange their own garden items"
      on public.garden_items for update to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

revoke all on public.seed_ledger from anon, authenticated;
revoke all on public.garden_catalog from anon, authenticated;
revoke all on public.garden_items from anon, authenticated;
grant select on public.seed_ledger to authenticated;
grant select on public.garden_catalog to authenticated;
grant select on public.garden_items to authenticated;
grant update (language_id, x, y, flipped) on public.garden_items to authenticated;

-- 3. Catalog seed ------------------------------------------------------------------
-- Re-running updates names/prices/unlocks in place.

insert into public.garden_catalog (key, name, category, price, unlock_kind, unlock_value, footprint_w, gift_on, sort) values
  ('wateringcan', 'Watering can',  'tool',   null, null,             0,  1, 'first_session', 10),
  ('path',        'Stepping stone','path',     20, null,             0,  1, null,            20),
  ('fence',       'Picket fence',  'fence',    25, null,             0,  1, null,            30),
  ('flowerpot',   'Flower pot',    'decor',    30, null,             0,  1, null,            40),
  ('mushrooms',   'Mushroom ring', 'decor',    40, 'days_practiced', 3,  1, null,            50),
  ('signpost',    'Signpost',      'decor',  null, null,             0,  1, 'days_7',        60),
  ('bench',       'Garden bench',  'decor',    80, 'days_practiced', 7,  2, null,            70),
  ('lantern',     'Lantern',       'light',    90, 'days_practiced', 14, 1, null,            80),
  ('bookstack',   'Book stack',    'decor',  null, null,             0,  1, 'first_book',    90),
  ('birdhouse',   'Birdhouse',     'decor',   100, 'books_finished', 1,  1, null,           100),
  ('beehive',     'Beehive',       'decor',   120, 'words_reviewed', 50, 1, null,           110),
  ('scarecrow',   'Scarecrow',     'decor',  null, null,             0,  1, 'first_bloom',  120),
  ('pond',        'Little pond',   'water',   150, 'max_lang_hours', 25, 2, null,           130),
  ('arch',        'Rose arch',     'decor',  null, null,             0,  2, 'days_30',      140)
on conflict (key) do update set
  name = excluded.name,
  category = excluded.category,
  price = excluded.price,
  unlock_kind = excluded.unlock_kind,
  unlock_value = excluded.unlock_value,
  footprint_w = excluded.footprint_w,
  gift_on = excluded.gift_on,
  sort = excluded.sort;

-- 4. Internal helpers (not callable by clients) -----------------------------------

-- Progress counters used by unlock rules and shown in the shop.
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
      select coalesce(max(t.mins), 0) / 60.0
      from (select sum(e.hours * 60 + e.minutes) as mins from public.entries e where e.user_id = p_user group by e.language_id) t
    ),
    'books_finished', (select count(*) from public.reading_records r where r.user_id = p_user and r.status = 'read'),
    'words_reviewed', (select coalesce(sum(v.review_count), 0) from public.vocab_words v where v.user_id = p_user)
  );
$$;

create or replace function public.garden_unlock_met(p_user uuid, p_kind text, p_value int)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_kind is null
      or coalesce((public.garden_progress(p_user) ->> p_kind)::numeric, 0) >= p_value;
$$;

-- Grant a milestone gift once, ever: the zero-amount ledger row is the
-- idempotency key, and the catalog item tied to that milestone lands in the tray.
create or replace function public.grant_garden_gift(p_user uuid, p_gift text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int;
begin
  insert into public.seed_ledger (user_id, amount, reason, ref)
  values (p_user, 0, 'gift', p_gift)
  on conflict (user_id, reason, ref) do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    insert into public.garden_items (user_id, item_key, source)
    select p_user, c.key, 'gift' from public.garden_catalog c where c.gift_on = p_gift;
  end if;
end;
$$;

-- Practice seeds for one (language, day): 10 for showing up, +2 per full
-- 15 minutes, bonus capped at 60 minutes (max 18). Consistency over padding.
create or replace function public.recompute_practice_seeds(p_user uuid, p_lang text, p_date date)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mins numeric;
  ref_key text := p_lang || ':' || p_date::text;
begin
  select sum(e.hours * 60 + e.minutes) into mins
  from public.entries e
  where e.user_id = p_user and e.language_id = p_lang and e.date = p_date;

  if mins is null or mins <= 0 then
    delete from public.seed_ledger
    where user_id = p_user and reason = 'practice' and ref = ref_key;
  else
    insert into public.seed_ledger (user_id, amount, reason, ref)
    values (p_user, 10 + 2 * least(floor(mins / 15)::int, 4), 'practice', ref_key)
    on conflict (user_id, reason, ref) do update set amount = excluded.amount;
  end if;
end;
$$;

-- Weekly goal bonus (+40) for the Monday-start week containing p_date.
-- Recomputed both ways, so undoing the session that hit the goal removes it.
create or replace function public.recompute_weekly_goal_seeds(p_user uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  wk date := date_trunc('week', p_date)::date;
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
  else
    delete from public.seed_ledger
    where user_id = p_user and reason = 'weekly_goal' and ref = wk::text;
  end if;
end;
$$;

create or replace function public.check_practice_gifts(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  days int;
begin
  select count(distinct e.date) into days from public.entries e where e.user_id = p_user;
  if days >= 1 then perform public.grant_garden_gift(p_user, 'first_session'); end if;
  if days >= 7 then perform public.grant_garden_gift(p_user, 'days_7'); end if;
  if days >= 30 then perform public.grant_garden_gift(p_user, 'days_30'); end if;
end;
$$;

-- 5. Triggers -------------------------------------------------------------------------

create or replace function public.entries_seed_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.recompute_practice_seeds(new.user_id, new.language_id, new.date);
    perform public.recompute_weekly_goal_seeds(new.user_id, new.date);
    perform public.check_practice_gifts(new.user_id);
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.recompute_practice_seeds(old.user_id, old.language_id, old.date);
    perform public.recompute_weekly_goal_seeds(old.user_id, old.date);
  end if;
  return null;
end;
$$;

drop trigger if exists entries_seed_ledger on public.entries;
create trigger entries_seed_ledger
  after insert or update or delete on public.entries
  for each row execute function public.entries_seed_trigger();

-- Finished book: +50 once per book, plus the first-book gift.
create or replace function public.reading_seed_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.seed_ledger (user_id, amount, reason, ref)
  values (new.user_id, 50, 'book', new.book_id::text)
  on conflict (user_id, reason, ref) do nothing;
  perform public.grant_garden_gift(new.user_id, 'first_book');
  return null;
end;
$$;

drop trigger if exists reading_seed_ledger on public.reading_records;
create trigger reading_seed_ledger
  after insert or update of status on public.reading_records
  for each row when (new.status = 'read')
  execute function public.reading_seed_trigger();

-- Word Garden review: +1 per review, capped at 20 per day.
create or replace function public.vocab_seed_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.seed_ledger (user_id, amount, reason, ref)
  values (new.user_id, 1, 'review', 'review:' || coalesce(new.last_reviewed_at, current_date)::text)
  on conflict (user_id, reason, ref) do update set amount = least(20, public.seed_ledger.amount + 1);
  return null;
end;
$$;

drop trigger if exists vocab_seed_ledger on public.vocab_words;
create trigger vocab_seed_ledger
  after update of review_count on public.vocab_words
  for each row when (new.review_count > old.review_count)
  execute function public.vocab_seed_trigger();

-- First bloom (any language): the scarecrow gift.
create or replace function public.bloom_gift_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.grant_garden_gift(new.user_id, 'first_bloom');
  return null;
end;
$$;

drop trigger if exists languages_bloom_gift on public.languages;
create trigger languages_bloom_gift
  after update of first_bloom_at on public.languages
  for each row when (old.first_bloom_at is null and new.first_bloom_at is not null)
  execute function public.bloom_gift_trigger();

-- 6. Client RPCs ------------------------------------------------------------------------

-- Wallet balance + unlock progress, in one round trip.
create or replace function public.garden_state()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.garden_progress(auth.uid()) || jsonb_build_object(
    'balance', (select coalesce(sum(l.amount), 0) from public.seed_ledger l where l.user_id = auth.uid())
  );
$$;

-- Buy one item: checks it is for sale, unlocked, and affordable, then inserts
-- the item and its negative ledger row atomically. The advisory lock
-- serialises concurrent buys by the same gardener so two taps can't both
-- spend the same seeds.
create or replace function public.buy_garden_item(p_key text)
returns public.garden_items
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  cat public.garden_catalog;
  bal int;
  item public.garden_items;
begin
  if uid is null then
    raise exception 'not_signed_in';
  end if;
  select * into cat from public.garden_catalog where key = p_key;
  if not found then
    raise exception 'unknown_item';
  end if;
  if cat.price is null then
    raise exception 'not_for_sale';
  end if;
  if not public.garden_unlock_met(uid, cat.unlock_kind, cat.unlock_value) then
    raise exception 'locked';
  end if;

  perform pg_advisory_xact_lock(hashtext('garden_wallet:' || uid::text));
  select coalesce(sum(amount), 0) into bal from public.seed_ledger where user_id = uid;
  if bal < cat.price then
    raise exception 'insufficient_seeds';
  end if;

  insert into public.garden_items (user_id, item_key, source)
  values (uid, p_key, 'shop')
  returning * into item;
  insert into public.seed_ledger (user_id, amount, reason, ref)
  values (uid, -cat.price, 'purchase', item.id::text);
  return item;
end;
$$;

-- Lock down: internal helpers are not part of the API.
revoke execute on function public.garden_progress(uuid) from public, anon, authenticated;
revoke execute on function public.garden_unlock_met(uuid, text, int) from public, anon, authenticated;
revoke execute on function public.grant_garden_gift(uuid, text) from public, anon, authenticated;
revoke execute on function public.recompute_practice_seeds(uuid, text, date) from public, anon, authenticated;
revoke execute on function public.recompute_weekly_goal_seeds(uuid, date) from public, anon, authenticated;
revoke execute on function public.check_practice_gifts(uuid) from public, anon, authenticated;
revoke execute on function public.garden_state() from public, anon;
revoke execute on function public.buy_garden_item(text) from public, anon;
grant execute on function public.garden_state() to authenticated;
grant execute on function public.buy_garden_item(text) to authenticated;

-- 7. Backfill ---------------------------------------------------------------------------
-- Existing gardeners start with the seeds their history already earned.
-- Word reviews have no per-day history, so they start earning from now.

insert into public.seed_ledger (user_id, amount, reason, ref)
select e.user_id,
       10 + 2 * least(floor(sum(e.hours * 60 + e.minutes) / 15)::int, 4),
       'practice',
       e.language_id || ':' || e.date::text
from public.entries e
group by e.user_id, e.language_id, e.date
having sum(e.hours * 60 + e.minutes) > 0
on conflict (user_id, reason, ref) do nothing;

insert into public.seed_ledger (user_id, amount, reason, ref)
select w.user_id, 40, 'weekly_goal', w.wk::text
from (
  select e.user_id, date_trunc('week', e.date)::date as wk, sum(e.hours * 60 + e.minutes) as mins
  from public.entries e
  group by e.user_id, date_trunc('week', e.date)
) w
join public.user_settings s on s.user_id = w.user_id
where s.weekly_goal_hours > 0 and w.mins >= s.weekly_goal_hours * 60
on conflict (user_id, reason, ref) do nothing;

insert into public.seed_ledger (user_id, amount, reason, ref)
select r.user_id, 50, 'book', r.book_id::text
from public.reading_records r
where r.status = 'read'
on conflict (user_id, reason, ref) do nothing;

do $$
declare
  u uuid;
begin
  for u in select distinct user_id from public.entries loop
    perform public.check_practice_gifts(u);
  end loop;
  for u in select distinct user_id from public.reading_records where status = 'read' loop
    perform public.grant_garden_gift(u, 'first_book');
  end loop;
  for u in select distinct user_id from public.languages where first_bloom_at is not null loop
    perform public.grant_garden_gift(u, 'first_bloom');
  end loop;
end $$;
