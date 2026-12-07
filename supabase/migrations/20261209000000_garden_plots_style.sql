-- Garden plots, part 2: per-language plot style + more decorations.
--
-- Apply after 20261208000000_garden_plots.sql. Idempotent: safe to re-run.

-- 1. Plot style ---------------------------------------------------------------------
-- { "flower": "daisy|tulip|sunflower|rose|lavender|poppy",
--   "ground": "meadow|wildflower|cottage|zen" }
-- NULL / unknown keys fall back in the client (src/lib/plotScene.js plotStyleFor):
-- a flower picked from the language id, and a meadow. Written through the
-- existing languages RLS (owners update their own rows), no new grants needed.
alter table public.languages add column if not exists plot_style jsonb;

-- 2. More decorations -------------------------------------------------------------
-- Art lives in src/lib/plotArt.js (ITEM_ART), sizes in src/lib/spriteAtlas.js.
insert into public.garden_catalog (key, name, category, price, unlock_kind, unlock_value, footprint_w, gift_on, sort) values
  ('rock',        'Mossy rock',    'decor',    15, null,             0,  1, null,  150),
  ('bush',        'Berry bush',    'plant',    35, null,             0,  1, null,  160),
  ('hedge',       'Hedge',         'fence',    30, 'days_practiced', 5,  1, null,  170),
  ('gnome',       'Garden gnome',  'decor',    60, 'days_practiced', 10, 1, null,  180),
  ('birdbath',    'Bird bath',     'water',    70, 'words_reviewed', 25, 1, null,  190),
  ('wheelbarrow', 'Wheelbarrow',   'tool',     90, 'days_practiced', 21, 2, null,  200),
  ('cat',         'Garden cat',    'friend',  140, 'days_practiced', 30, 1, null,  210),
  ('tree',        'Apple tree',    'plant',   200, 'max_lang_hours', 50, 2, null,  220)
on conflict (key) do update set
  name = excluded.name,
  category = excluded.category,
  price = excluded.price,
  unlock_kind = excluded.unlock_kind,
  unlock_value = excluded.unlock_value,
  footprint_w = excluded.footprint_w,
  gift_on = excluded.gift_on,
  sort = excluded.sort;
