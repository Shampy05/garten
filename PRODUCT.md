# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Self-directed language learners, often studying several languages at once, who study across many activities (reading, grammar, vocabulary, listening, speaking, writing, pronunciation) and want one place to see all of it. Today the audience is the builder and a small circle of friends; the product is designed so strangers could adopt it later. Most logging happens on a phone, right after a study session.

## Product Purpose

Garten tracks language study as a garden. Learners log sessions, keep a reading library, capture and review vocabulary with spaced repetition, and see progress toward research-based fluency targets. Success is a learner who returns daily because the garden reflects their effort and shows what to tend next, not because they feel pressure.

## Positioning

One garden for all study. Time logging, books, vocabulary, goals and friends live in a single calm metaphor across every language and activity type. Neighboring tools each cover one slice: Duolingo covers lessons, Anki covers cards, Toggl covers time, Goodreads covers books.

## Operating Context

- Quick, repeated logging on a phone; longer review of the heatmap and horizon on desktop.
- Physical books are part of study: the app can photograph a page, OCR it and turn tapped words into vocabulary.
- Data lives in Supabase with a 30-second localStorage read cache. The Vue SPA is deployed to GitHub Pages.

## Capabilities and Constraints

- Stack is fixed: Vue 3 Composition API (`<script setup>`), Vite, Tailwind, Supabase. No external charting libraries; the heatmap is custom CSS grid.
- Three top-level views: My Garden, Words, Friends. Books are not a catalogue (Goodreads does that): they live in the log flow as reading study, with a Reading card on My Garden while one is open. The detailed data model, caching, social and feature behavior is recorded in CLAUDE.md, which stays the authority for it.
- Social layer is opt-in and privacy-bounded: friends never see raw entries or notes, only safe aggregates. Soft-removed features (focus sessions, pacts, nudges, comments, reaction palette, and since Dec 2026 the celebration feed, likes and weekly commitments) stay removed; do not re-wire them. The Friends tab is your circle plus a read-only visit to each friend's garden.
- Must stay on free tiers (Supabase, GitHub Pages); avoid features that add recurring cost. The one server-side function, OCR, proxies a billable Vision API.
- Proficiency targets are framed as estimates with sources, never as guarantees.

## Brand Commitments

- Name: Garten. Metaphor: the learner is a gardener; study is tending; progress grows.
- Voice is quiet and encouraging. Whimsy stays subtle. No emojis in data displays.
- Social tone is collaborative, not competitive: neutral ranks, witnessing as the reward.
- The existing "Garden Journal" design language is the incumbent; it is not a product commitment yet.

## Evidence on Hand

Real usage data from the builder and friends in Supabase. No testimonials, press, benchmarks or public user counts exist; do not fabricate any.

## Product Principles

1. Motivation sits next to action: show why to study right before the way to log it.
2. Calm over pressure. Affirm and suggest; never shame a lapse or rank people harshly.
3. Show only what supports the learner's next step. Remove before adding.
4. Estimates stay honest: label modeled numbers as estimates and cite their basis.
5. One garden: new features join the shared metaphor and data rather than becoming separate silos.

## Accessibility & Inclusion

Target WCAG AA. Never convey meaning by color alone (legends, titles and aria-labels accompany color-coded segments). Honor `prefers-reduced-motion`, with no SMIL animation. Layouts must work at phone width.
