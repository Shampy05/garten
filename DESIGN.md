---
name: Garten
description: A language-study tracker kept as a plant passport.
colors:
  cover: "#1f3d2b"
  cover-rule: "#3d5a47"
  cover-cream: "#efe6cf"
  cover-sage: "#b9c4b4"
  gold: "#d8b65c"
  gold-soft: "#e9cf7d"
  gold-deep: "#8a6a1f"
  official: "#c2362b"
  page: "#eef1e4"
  paper: "#f7f8f1"
  line: "#c9cfbd"
  ink: "#1b211d"
  muted: "#56645a"
  stone-200: "#d6dbcb"
  stone-400: "#667063"
  garden-600: "#2b4f38"
  garden-800: "#183123"
  garden-900: "#11241a"
typography:
  mark:
    fontFamily: "Archivo, Arial Narrow, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.08em"
    fontVariation: "'wdth' 125"
  headline:
    fontFamily: "Archivo, Arial Narrow, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 118"
  numeral:
    fontFamily: "Archivo, Arial Narrow, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "tnum"
    fontVariation: "'wdth' 112"
  numeral-sm:
    fontFamily: "Archivo, Arial Narrow, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.25
    fontVariation: "'wdth' 112"
  title:
    fontFamily: "Archivo, Arial Narrow, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    lineHeight: 1.55
    letterSpacing: "-0.005em"
    fontVariation: "'wdth' 112"
  cta:
    fontFamily: "Archivo, Arial Narrow, sans-serif"
    fontSize: "16px"
    fontWeight: 800
    letterSpacing: "0.06em"
    fontVariation: "'wdth' 118"
  body:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  sub:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  nav:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    letterSpacing: "0.02em"
  caption:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.33
  label:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.08em"
  mrz:
    fontFamily: "Azeret Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0.12em"
  stamp:
    fontFamily: "Azeret Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.04em"
  ring-stamp:
    fontFamily: "Azeret Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "10px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.06em"
rounded:
  none: "0px"
  sm: "1px"
  md: "2px"
  lg: "3px"
  2xl: "4px"
  3xl: "6px"
  full: "9999px"
spacing:
  hairline: "1px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "16px"
  lg: "24px"
  section: "40px"
components:
  button-primary:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.gold-soft}"
    typography: "{typography.cta}"
    rounded: "{rounded.lg}"
    padding: "14px 32px"
  button-primary-hover:
    backgroundColor: "{colors.garden-800}"
    textColor: "{colors.gold-soft}"
  button-primary-active:
    backgroundColor: "{colors.garden-900}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
  input:
    backgroundColor: "#ffffffb3"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.lg}"
    size: "32px"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
    padding: "16px"
  language-tab:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"
    padding: "4px 10px"
  cover-nav-tab:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.cover-sage}"
    typography: "{typography.nav}"
    padding: "10px 4px 12px"
  cover-nav-tab-active:
    textColor: "#ffffff"
  seeds-badge:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.gold}"
    typography: "{typography.mrz}"
    rounded: "{rounded.none}"
    padding: "2px 8px"
  session-stamp:
    backgroundColor: "transparent"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "6px 8px"
  ring-stamp:
    backgroundColor: "#f7f8f19e"
    typography: "{typography.ring-stamp}"
    rounded: "{rounded.full}"
    size: "78px"
  figure-cell:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.numeral}"
    padding: "6px 0 0"
---

# Design System: Garten

## Overview

**Creative North Star: "The Plant Passport"**

Every screen is a page of a forest-green booklet. The cover band carries the GARTEN mark in gold foil; below it the page is a pale green tint with a faint guilloche of security-print rings radiating from the top-right corner (a `repeating-radial-gradient` of 1px rings every 12px at 4.5% cover-green, fixed to the viewport). Surfaces lie flat on that page and separate with 1px rules, never with lift. Each language is a page, each logged session is an entry stamp pressed in that language's ink, and the pixel plot is the hero: a game screen, edge to edge on phones, labelled with dark pixel-cornered HUD plates (name + stage, growth line, actions) instead of passport furniture.

The register is official, inked and warm: wide grotesque caps for marks and numbers, a monospace for anything a border officer would print, hairlines everywhere. Density is moderate; the page reads top to bottom like a document rather than a dashboard of floating cards. Colour is disciplined: green and gold belong to the booklet, the user's language colours are the only other hues and appear only as ink.

Plot art is a procedural placeholder until the user draws sprites. This build produced no shipping rasters; when sprite art lands, it fills the plot and the HUD plates sit over it.

**Key Characteristics:**
- Forest-green cover band with gold foil mark; guilloche page beneath.
- Flat paper surfaces, 1px rules, near-square corners (1-4px).
- Archivo variable width: expanded for the mark, headings, numerals and the primary CTA; normal width for reading text.
- Azeret Mono for machine lines, stamps, counters and the seeds badge.
- Language colours are stamp ink: borders, text, solid tab fills, thin bars. Never a wash.
- The garden is alive, the chrome is still: the pixel plot animates (sway, clouds, seasonal weather, critters, a watering can when you log), the charts grow in once, and the sheet and Log button slide and pop. Everything else changes instantly.

## Colors

A two-material palette (green cover, pale page) with gold foil and one red officer's ink, plus each user's language colours as stamp ink.

### Primary
- **Cover Green** (cover): the booklet cover. Header band, `html` overscroll, the primary button fill, caret colour, and the `theme-color`. The top of the garden ramp.
- **Gold Foil** (gold): the GARTEN mark, the seeds badge border and text, the active cover-nav underline (3px inset), the "new" dot. Lives on the cover only.

### Secondary
- **Soft Foil** (gold-soft): text on the primary button.
- **Deep Foil** (gold-deep): the focus ring (2px outline, 2px offset), chosen because it reads on both cover and page.
- **Official Red** (official): destructive hover (delete session) and officer's marks such as leaderboard counters. Rare by design.

### Neutral
- **Guilloche Page** (page): the body tint under the guilloche rings.
- **Booklet Paper** (paper): cards, inactive language tabs, chips.
- **Page Ink** (ink): all primary text, the plot frame border (from `sm` up), figure-cell top rules, section top rules, active analytics underline, and the selection text.
- **Faded Ink** (muted): sub lines, labels, metadata.
- **Hairline** (line): 1px rules between rows, card borders, input borders, analytics tab baseline.
- **Cover Rule** (cover-rule) / **Cover Cream** (cover-cream) / **Cover Sage** (cover-sage): the rule under the mark, body text on the cover, inactive cover-nav and subtitle text.
- **Green-grey stone ramp** (stone-50..950): retuned so every stone utility sits on the page tint. stone-200 is the empty progress track; stone-400 is placeholder text and zero-value numerals.

### Named Rules
**The Ink, Not Wash Rule.** A language colour is applied the way a rubber stamp applies ink: as text, a 2-3px border, a solid fill on the open language tab, or a thin solid bar. It is never laid down as a tinted background behind content.

**The Foil Stays On The Cover Rule.** Gold appears on the cover band (mark, seeds badge, nav underline) and on the primary button's text, which is a piece of cover. It does not decorate the page.

## Typography

**Display Font:** Archivo variable, wdth 62..125, wght 400..800 (with Arial Narrow, sans-serif)
**Body Font:** Archivo (with -apple-system, BlinkMacSystemFont, Segoe UI)
**Label/Mono Font:** Azeret Mono 400/600 (with ui-monospace, SFMono-Regular, Menlo)

**Character:** One grotesque stretched to different widths does all the talking: expanded and heavy for anything official (mark, page heading, figures, CTA), normal width for reading. The mono is the passport printer: machine lines, stamps and counts.

### Hierarchy
- **Mark** (800, 26px, width 125%, 0.08em, uppercase, gold): the GARTEN wordmark on the cover only.
- **Headline** (800, 34px, width 118%, line-height 1, -0.01em): the language name on the passport page and each tab's title.
- **Numeral** (800, 28px, width 112%, line-height 1, tabular): streak / today / week figures in figure cells. A 22px step (line-height 1.25) carries word-valued figures such as the top language name, set in that language's ink. Secondary stat rows use 20px (text-xl) bold display numerals.
- **Title** (800, 18px, width 112%): section headings such as "Recent sessions", "Log a session"; 16px for sub-panels (Top languages).
- **CTA** (800, 16px, width 118%, 0.06em, uppercase): primary button text in Soft Foil.
- **Body** (400, 14px): default UI and reading text; 16px in longer copy.
- **Sub line** (400, 13px, muted, tabular): the stage line under the language name ("Sprout · 30h to bloom · watered today"). Cover nav uses 13px at 600 with 0.02em.
- **Caption** (12px): helper text, tab text, stamp notes; the most-used size.
- **Mono data** (Azeret Mono 400, 12px, 0.12em, uppercase): the seeds badge.
- **Label** (600, 11px, 0.08em, uppercase, muted): the caption under a figure ("DAY STREAK"). Recent-session day meta uses mono 11px at 0.06em.
- **Stamp** (Azeret Mono 600, 11px, 0.04em, uppercase, line-height 1.3): entry stamps.
- **HUD plate** (Archivo 800 15px for the language name; Azeret Mono 11px, 0.08em, uppercase, gold-soft for the stage; Archivo 400 12px for the growth line): paper text on `rgba(17,36,26,.78)` with 2px stepped pixel corners (`clip-path`).

### Named Rules
**The Width Means Rank Rule.** Width, not colour or size alone, signals officialness: 125% for the mark, 118% for headings and CTA, 112% for numerals and titles, normal width for reading text.

**The Printer Rule.** Anything machine-printed (stamps, counts, dates in the session ledger) is Azeret Mono, uppercase, tracked. Prose is never set in mono.

## Layout

A single column on the page with a 16px side gutter, centred to a 1152px max width. The first viewport runs: cover band (mark, seeds badge, account; then a full-width four-up nav on a cover-rule top line) → the plot, full-bleed on phones with HUD plates on it → language tabs (scroll horizontally, bleeding to the gutter edge) → three equal figure cells (12px gap) → a ruled next-action row (border-y line) → today's stamps in a 2-column grid. Logging is a floating Log button (cover green, gold caps, pill, drop shadow) bottom-right on every section, opening the log sheet: a paper bottom sheet with 20px top corners on phones, an 18px-cornered centred dialog from `sm` up, rounded chips and tiles inside, and a full-width cover-green "Plant 45m of German" button. Beside the heatmap, Top languages is a language bloom (a flower with a petal per language); below it, Weekly rhythm stacks each weekday's average by language. Both use the language colours, with text in ink.

At 1024px and up the "Today" section becomes a 7fr / 5fr two-column grid with a 40px gap: plot on the left, figures, stamps and CTA on the right. Major sections are separated by a 1px ink top rule with 16px above content and 32-40px between sections. Recent sessions group by week (a mono meta line ending in a hairline), then by day (display caps label over a 1px ink rule), then stamps in a 2 / 3 / 4-column grid (sm / lg).

Rhythm is 4px-based: 4 / 8 / 12 / 16 / 24 / 40.

## Elevation & Depth

Paper lies flat. The build sets every shadow token to `none`, including the named ones (card, card-hover, hero, pill) and Tailwind's `sm`–`2xl` defaults, so overlays separate with an ink rule; depth comes from 1px rules (ink for structure, line for subdivision), from the cover-versus-page material change, and from the 2px stamp borders. Two exceptions: the plot's HUD plates are 78% cover-green glass so they read over any sky, and the floating Log button (`.log-fab`) carries a drop shadow plus a faint gold ring because it genuinely floats over content.

### Named Rules
**The Flat Paper Rule.** No surface lifts. Separation is a rule, a material change, or whitespace; never a drop shadow, glow or blur.

## Shapes

Corners are barely softened paper (1-4px): cards 4px, buttons, inputs, chips and icon buttons 3px. Tabs, entry stamps, the plot frame, figure cells and the seeds badge are square; HUD plates use 2px stepped pixel corners. `rounded-full` is reserved for true circles and the floating Log button: dots, avatars, the FAB. Heatmap cells are the softer exception (6px month, 3px quarter). Entry stamps tilt alternately (-1.5°, 1°, -0.5°, 1.5° by position) like hand stamping.

## Components

### Buttons
- **Shape:** paper corners (3px).
- **Primary:** solid Cover Green, Soft Foil text, CTA type (800, uppercase, width 118%, 0.06em). Full width for "Log a session" (14px × 32px padding). It is the page's one loud control.
- **Hover / Active:** fill darkens to garden-800 then garden-900; active nudges down 1px. Colour change is 150ms; disabled is 50% opacity.
- **Ghost:** transparent, 1px ink border at 40%, ink text at 600; hover takes the full ink border and a 5% cover tint. Small ghost buttons (Arrange) are 12px uppercase at 0.06em.
- **Icon button:** 32px square, muted icon, ink on hover with a 5% cover tint.

### Chips
- **Style:** paper ground, 1px hairline border, 3px corners, 14px semibold, 4px × 10px.

### Cards / Containers
- **Corner Style:** 4px.
- **Background:** Booklet Paper.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px hairline; interactive cards darken the border to stone-400 on hover.
- **Internal Padding:** 16px, 24px from 640px.
- Most page content is not carded: it sits on the page between rules.

### Inputs / Fields
- **Style:** 1px hairline border, white at 70% on the page, 3px corners, 8px × 12px.
- **Focus:** border goes to ink and the fill to solid white; keyboard focus everywhere shows the Deep Foil 2px outline.

### Navigation
- **Cover nav:** four equal tabs on the cover band under a cover-rule line; 13px semibold Cover Sage, white when active with a 3px inset gold underline. A gold dot marks new content.
- **Analytics tabs:** underline tabs on a hairline baseline; active is a 2px ink underline with ink text, inactive stone-500.
- **Language tabs:** square, 1px hairline on paper; the open page is filled solid in its language colour with white text.

### Entry Stamp (signature)
A logged session pressed onto the page: square, 2px border and text in the language's ink, mono 11px caps (language · activity, then duration), a 5px solid ink bar whose length is the session's share of two hours, an optional 12px muted note in Archivo. Tilted alternately per position.

### Visa Frame and Ring Stamp (signature)
The plot is edge to edge on phones (1px ink frame from `sm` up). HUD plates sit 8px in from the corners: name + language swatch + stage top-left, hide top-right, growth line ("30h to bloom · watered today") bottom-left, download + Arrange (with a gold tray-count badge) bottom-right. Language tabs sit under the plot. Heatmap cells are glossy gradients in the language colours; a mixed day blends its languages in one 145° gradient; streak days glow soft gold.

### Figure Cell
A 1px ink top rule over a 28px expanded numeral and an 11px caps label. Zero values drop to stone-400.

### Motion
When a session is logged, a watering can tips over the plant (droplets, then sparkles, ~2.2s on the canvas) and the plot's growth plate re-presses (`stamp` keyframe: scale 1.15 → 1 with opacity 0 → 1, 220ms, `cubic-bezier(0.22, 1, 0.36, 1)`). It plays only after a log, never on page flips. The plot's ambient loop runs at ~8 fps and pauses off-screen. Charts animate in once: petals unfurl (700ms, staggered 70ms), rhythm bars grow (650ms, staggered 55ms). Every other state change is instant or a plain 150ms colour transition; the global reduced-motion guard collapses all animation to 0.001ms, so the plate simply appears.

## Do's and Don'ts

### Do:
- **Do** separate surfaces with 1px rules: ink (#1b211d) for structure, hairline (#c9cfbd) for subdivision.
- **Do** apply language colour as ink: text, 2-3px borders, a solid open-tab fill, thin solid bars.
- **Do** use Archivo width to rank: 125% mark, 118% headings and CTA, 112% numerals and titles.
- **Do** set machine-printed data (stamps, counts, dates) in Azeret Mono, uppercase and tracked.
- **Do** keep corners at paper softness (1-4px) and reserve full rounding for real circles (dots, avatars) and the floating Log button.
- **Do** keep the stamp press as the only authored motion and let it replay only on a newly logged session.

### Don't:
- **Don't** use gradients, gloss or sheen on UI surfaces. The exceptions are the guilloche rings on the page (print texture) and the heatmap cells, which keep glossy language-colour gradients because they read as data, not chrome.
- **Don't** use backdrop blur or frosted panels.
- **Don't** use drop shadows or glow shadows; the shadow tokens are `none` on purpose.
- **Don't** mark a card or row with a one-sided coloured accent bar.
- **Don't** shape chips, tabs or buttons as pills.
- **Don't** lay a language colour down as a tinted wash behind content.
- **Don't** put gold on the page outside the primary button's text.
- **Don't** add entrance choreography, looping decoration, or hover lifts; state changes are instant.
