# Story 1.5: Structured data for Book, ItemList and Person

Status: done

<!-- KeeperID: 517 -->
<!-- BenjiID (historical): dfb86c72-6a8e-4654-b423-cf9b7d6e0d15 -->
<!-- KeeperProjectID: 127 -->
<!-- BenjiProjectID (historical): 3237eea1-d269-4757-8c6d-b42e1c7a5478 -->

## Story

As a search engine,
I want JSON-LD describing the list, each book and the curator,
so that rich results and entity understanding are possible.

## Acceptance Criteria

1. **Stable per-book anchors.** Each book block in `index.html` (the `<div class="flex flex-col sm:flex-row ...">` inside `{% for book in site.books %}`) gets `id="{{ book.slug }}"`, so every book has a stable URL `https://youmustreadthis.com/#<slug>`. No other markup or class changes on the homepage.
2. **Curator config.** `_config.yml` gains a `curator:` block:
   ```yaml
   curator:
     name: Derek Neighbors
     url: https://derekneighbors.com
     same_as:
       - https://twitter.com/dneighbors
       - https://www.facebook.com/dneighbors
       - https://www.linkedin.com/in/dneighbors
       - https://github.com/dneighbors
       - https://www.instagram.com/derek0108
   ```
   and a `defaults:` entry giving every `books` collection doc `rating: 5`. Existing keys (`url`, `collections`, `plugins`, `exclude`, `keep_files`) are untouched.
3. **ISBNs.** `isbn:` front matter (quoted string, ISBN-10 as-is from the Amazon `/dp/` id) is added to the 9 books whose id is checksum-valid; `phoenix-project.md` (Kindle ASIN `B078Y98RG8`) gets none. Values in Dev Notes table.
4. **Site-wide JSON-LD (every page).** `<head>` contains an `application/ld+json` block with a `WebSite` node (`@id` `{{site.url}}/#website`, `name`, `url`, `description`, `publisher` and `author` referencing the curator) and a `Person` node (`@id` `{{site.url}}/#curator`, `name`, `url`, `sameAs` array), all values from `_config.yml`.
5. **Homepage JSON-LD.** On `/` only:
   - an `ItemList` (`name`, `author` = curator, `itemListOrder` `https://schema.org/ItemListUnordered`, `numberOfItems` = number of books, `itemListElement` = `ListItem`s with `position` 1..N, `url`, `name`) whose order matches the order books render on the page;
   - one `Book` node per book with `@id` and `url` = the book URL, `name`, `author` (`Person` with `name`), `isbn` only when front matter has it, `image` (absolute `https://youmustreadthis.com/img/<image>`), and `review` = `Review` { `author` = curator (`@id` + `name`), `reviewBody` = plain-text blurb, `reviewRating` = `Rating` { `ratingValue` from front-matter `rating`, `bestRating` 5 } }.
6. **Book URL rule and book-page reuse.** Book URL = `book.url | absolute_url` when the doc has output, else `{{ site.url }}/#{{ book.slug }}`. Book JSON lives in `_includes/book-jsonld.html` (param `book`), and `_includes/structured-data.html` also renders it when `page.collection == "books"`, so Story 1.2's book layout gets `Book` JSON-LD with no further work. This story does **not** enable `books` output.
7. **Correct escaping.** Every string value is emitted through Liquid `jsonify`; every block parses as JSON (titles with colons/quotes, author with trailing whitespace, multi-line blurbs).
8. **Validator script.** `scripts/validate-jsonld.mjs` (Node 22, no deps; `scripts/` is already in `exclude:`) extracts every `application/ld+json` block from `_site/index.html`, `JSON.parse`s each, and asserts AC 4 and AC 5 (types, required fields, 10 `ListItem`s with positions 1..10, 10 `Book`s, 9 `isbn`s, ItemList URLs equal Book URLs and each `#<slug>` exists as an `id` in the HTML, absolute image URLs, ratings 5/5). Exits non-zero on any failure. Wired as `npm run validate:jsonld`.
9. **Build stays green, no visual change.** `mise exec node@22 ruby@3.4.11 -- npm run build` and the `JEKYLL_ENV=production` variant succeed; `npm run validate:jsonld` passes; `_site/sitemap.xml` still lists only `https://youmustreadthis.com/`; the visible page is unchanged (the only HTML diffs vs. a pre-change build are the `<script type="application/ld+json">` blocks and the `id` attributes).
10. **Docs.** `AGENTS.md` "Where things are" notes the structured-data includes, the `curator:` config block, `isbn`/`rating` front matter, and `npm run validate:jsonld`.
11. **Deploy preview (Rich Results Test).** Google Rich Results Test / Schema Markup Validator run against the PR's Netlify deploy preview homepage reports no errors; result recorded in the Dev Agent Record. (Cannot run from the dev environment. The "one book page" check in the epic AC is deferred to Story 1.2, since no book pages exist yet.)

## Tasks / Subtasks

Parallel groups: **A** (Tasks 1, 2, 3, 6) touch disjoint files and can run concurrently; **B** (Task 4) depends on 1 + 2 for keys/front matter names (can be drafted in parallel); **C** (Task 5) depends on A + B; **D** (Task 7) depends on the opened PR.

- [x] **Task 1: `_config.yml` curator + defaults** (AC: 2) — Group A (single owner of `_config.yml`)
  - [x] 1.1 Add the `curator:` block from AC 2 below `url:`.
  - [x] 1.2 Add
    ```yaml
    defaults:
      - scope:
          path: ""
          type: books
        values:
          rating: 5
    ```
    Keep `collections: [books]` list form; do not add `output: true`.
- [x] **Task 2: Book front matter ISBNs** (AC: 3) — Group A
  - [x] 2.1 Add `isbn: "<value>"` (quoted, so `020161622X` and leading-zero ids stay strings) after `amazon:` in the 9 files listed in Dev Notes. Leave `phoenix-project.md` without `isbn`.
- [x] **Task 3: Homepage anchors** (AC: 1) — Group A
  - [x] 3.1 In `index.html`, add `id="{{ book.slug }}"` to the per-book wrapper `div`. Touch nothing else.
- [x] **Task 4: Structured-data includes** (AC: 4, 5, 6, 7) — Group B
  - [x] 4.1 Create `_includes/book-jsonld.html` (param `include.book`): compute `book_url` per AC 6 (`{% if b.output %}{{ b.url | absolute_url }}{% else %}{{ site.url }}/#{{ b.slug }}{% endif %}`, captured and stripped), blurb via `b.content | markdownify | strip_html | strip_newlines | strip`, image via `'/img/' | append: b.image | absolute_url`; emit a single `Book` JSON object (no `<script>` wrapper) with `"@context": "https://schema.org"`. Use `| strip | jsonify` for title/author; `isbn` key only `{% if b.isbn %}`; `ratingValue` as `{{ b.rating | default: 5 }}` (number, unquoted), `bestRating: 5`.
  - [x] 4.2 Create `_includes/structured-data.html`:
    - always: one `<script type="application/ld+json">` with `{"@context":"https://schema.org","@graph":[WebSite, Person]}` (AC 4); `sameAs` via `{{ site.curator.same_as | jsonify }}`.
    - `{% if page.url == "/" %}`: one block with the `ItemList` (loop `site.books`, `forloop.index` for `position`, same `book_url` logic) and one `<script>` per book wrapping `{% include book-jsonld.html book=book %}`.
    - `{% if page.collection == "books" %}`: one `<script>` wrapping `{% include book-jsonld.html book=page %}` (dormant until Story 1.2).
    - Curator references inline `{"@type":"Person","@id":"{{site.url}}/#curator","name":...}` so each block validates standalone.
    - Handle commas with `{% unless forloop.last %},{% endunless %}`; no trailing commas.
  - [x] 4.3 In `_includes/header.html`, add `{% include structured-data.html %}` inside `<head>` immediately before `</head>`. Do not touch the analytics block, `<title>`, `class="no-js"` (Stories 0.5, 1.1, 1.3 own those).
- [x] **Task 5: Build and validate** (AC: 7, 8, 9) — Group C
  - [x] 5.1 Before editing (or from `git worktree`/`git show` of `master`), build a baseline: `mise exec ruby@3.4.11 -- bundle exec jekyll build -d <scratchpad>/before`. Do not use `git stash`.
  - [x] 5.2 Write `scripts/validate-jsonld.mjs` per AC 8 (default path `_site/index.html`, optional argv path; `node:fs`, `node:assert/strict`; print a one-line summary per check). Add `"validate:jsonld": "node scripts/validate-jsonld.mjs"` to `package.json` `scripts`.
  - [x] 5.3 `mise exec node@22 ruby@3.4.11 -- npm run build`, then `mise exec node@22 ruby@3.4.11 -- npm run validate:jsonld` (green). Repeat with `JEKYLL_ENV=production`.
  - [x] 5.4 `diff <scratchpad>/before/index.html _site/index.html`: only added `id="..."` attributes and ld+json scripts. `grep -c '<loc>' _site/sitemap.xml` is 1.
  - [x] 5.5 Optional forward-compat smoke: build with a scratch overlay `collections: {books: {output: true, permalink: /books/:name/}}` into `<scratchpad>/site-future` (no layout needed for the check) and confirm a book page `<head>` contains a parseable `Book` block whose `url` is `https://youmustreadthis.com/books/<slug>/`. Nothing from this is committed.
- [x] **Task 6: Update `AGENTS.md`** (AC: 10) — Group A
  - [x] 6.1 Add a "Where things are" bullet: Structured data — `_includes/structured-data.html` (included from `header.html`) emits WebSite + Person site-wide and ItemList + Book on the homepage; `_includes/book-jsonld.html` renders one Book (reused on book pages); curator data in `_config.yml` `curator:`; book front matter `isbn` (optional, ISBN-10) and `rating` (defaults to 5); check with `npm run validate:jsonld` after a build.
- [ ] **Task 7: Deploy-preview Rich Results check** (AC: 11) — Group D
  - [ ] 7.1 Run https://search.google.com/test/rich-results (and/or https://validator.schema.org/) against the PR deploy preview homepage; record URL and result (0 errors; warnings noted) in the Dev Agent Record.

## Dev Notes

### Current state (verified 2026-12-06 on `keeper/keeper-517-482`, after Stories 1.4, 1.6, 1.7)

- `_config.yml` has `title`, `description`, `url: https://youmustreadthis.com`, `collections: [books]`, `plugins: [jekyll-sitemap]`, `exclude` (incl. `scripts`, `docs`), `keep_files`. No `defaults`, no `curator`.
- `_includes/header.html` opens `<html class="no-js">` and `<head>` (UA analytics in production, `<title>{{site.title}}</title>`, meta description, stylesheet) and closes `</head>`. `_layouts/default.html` = header + `<main>` + footer. No JSON-LD anywhere today.
- `index.html` loops `site.books`; blurb renders via `{{ book.content | markdownify }}` (non-output docs keep raw Markdown content). Wrapper `div#books` already exists; book slugs (`antifragile`, `nvc`, ...) do not collide with it or the SVG pattern ids.
- Footer (Story 1.7) hard-codes `https://derekneighbors.com` and "Derek Neighbors"; leave it alone (switching it to `site.curator` is optional polish, not in scope).

### ISBN values (ISBN-10 checksum verified)

| File | isbn |
|------|------|
| `antifragile.md` | `1400067820` |
| `daring-greatly.md` | `1592408419` |
| `extreme-programming-explained.md` | `0321278658` |
| `mindset.md` | `0345472322` |
| `nvc.md` | `1892005034` |
| `pragmatic-programmer.md` | `020161622X` |
| `pragmatic-thinking-and-learning.md` | `1934356050` |
| `software-for-your-head.md` | `0201604566` |
| `starfish-and-the-spider.md` | `1591841836` |
| `phoenix-project.md` | none (`B078Y98RG8` is a Kindle ASIN) |

### Curator sameAs

`same_as` is exactly the set of profiles the curator's own site https://derekneighbors.com links to (orchestrator override, 2026-12-06): `https://twitter.com/dneighbors`, `https://www.facebook.com/dneighbors`, `https://www.linkedin.com/in/dneighbors`, `https://github.com/dneighbors`, `https://www.instagram.com/derek0108`. Person `url` stays `https://derekneighbors.com`. (Earlier draft used only GitHub + X from `gh api users/dneighbors`.) Do not invent other profiles; more can be added to `_config.yml` later without code changes.

### Liquid / JSON pitfalls

- `jsonify` (Jekyll filter, Ruby `to_json`) returns a quoted, escaped string; never wrap it in extra quotes. Use it for every string, including URLs built with `absolute_url`/`append` (capture then `| strip | jsonify`).
- `phoenix-project.md` author has trailing whitespace: apply `strip` before `jsonify`.
- Multi-author strings ("Andrew Hunt, David Thomas", "Kent Beck with Cynthia Andres") stay as a single `Person.name`; splitting authors is out of scope.
- Numbers (`position`, `numberOfItems` via `site.books | size`, `ratingValue`, `bestRating`) are emitted unquoted.
- `book.output` is falsy for docs in a collection without `output: true`; when Story 1.2 sets it, `book.url` becomes `/books/<slug>/` and the same include yields the canonical book URL. ItemList `url`s then switch automatically too.
- `page.url == "/"` identifies the homepage (`index.html` outputs `/`). `page.collection` is only set on collection docs.
- Ruby `to_json` does not escape `</`; blurbs contain no `</script>`, and the validator would catch a broken block.

### Coordination with sibling stories

- **Story 1.2** (book pages): reuses `_includes/book-jsonld.html` automatically via the `page.collection == "books"` branch; its Rich Results check covers the "one book page" half of the epic AC. It should not change the `#<slug>` anchors (keep them as in-page targets).
- **Story 1.3** (`jekyll-seo-tag`): the plugin emits its own `WebSite`/`WebPage` JSON-LD. Whoever merges second must avoid two competing `WebSite` nodes (e.g. keep ours and give the seo-tag output a consistent `@id`, or drop our `WebSite` node). Also, if 1.3 adds an `author:` key to `_config.yml`, keep `curator:` as the source for structured data.
- **Story 1.1** (HTML shell) and **0.5** (analytics) also edit `header.html`; our change is one include line before `</head>`, so merges are trivial.

### Build pipeline

- `npm run build` = Jekyll build then Tailwind CLI (`--minify`). No new classes are added, so CSS is unchanged. No new gems.
- No test suite (AGENTS.md); verification = build + `scripts/validate-jsonld.mjs` + diff + deploy preview. No visual-regression run needed (no visible change), though `npm run visual:*` should still pass if run.

### Files to touch

| File | Change |
|------|--------|
| `_config.yml` | `curator:` block, `defaults:` rating |
| `_books/*.md` (9 files) | `isbn:` |
| `index.html` | `id="{{ book.slug }}"` on book wrapper |
| `_includes/structured-data.html` (new) | WebSite/Person, ItemList, Book script blocks |
| `_includes/book-jsonld.html` (new) | single Book object |
| `_includes/header.html` | include line before `</head>` |
| `scripts/validate-jsonld.mjs` (new) | JSON-LD assertions |
| `package.json` | `validate:jsonld` script |
| `AGENTS.md` | structured-data bullet |
| `_bmad-output/implementation-artifacts/1-5-...md`, `sprint-status.yaml` | story tracking |

Do not touch `_layouts/`, `_includes/footer.html`, `collections` output settings, Gemfile, or installer-managed `_bmad` files.

### Project Structure Notes

- New partials follow the existing `_includes/` convention; `scripts/validate-jsonld.mjs` sits beside `scripts/visual-regression/` and is excluded from `_site/` by Story 1.4's `exclude: scripts`.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 1.5: Structured data for Book, ItemList and Person]
- [Source: _bmad-output/planning-artifacts/epics.md#Story 1.2], [#Story 1.3] (coordination)
- [Source: _bmad-output/implementation-artifacts/1-4-sitemap-xml-via-jekyll-sitemap-and-robots-txt.md] (url config, scripts exclude, format)
- [Source: AGENTS.md#Running and verifying], [#Known pitfalls]
- [Source: _config.yml], [Source: index.html], [Source: _includes/header.html], [Source: _includes/footer.html], [Source: _books/*.md]
- schema.org: WebSite, Person, ItemList/ListItem, Book, Review, Rating; Google Search Central structured-data guidelines (Review snippet, Carousel/ItemList)

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), bmad-story-dev autonomous agent

### Debug Log References

- Baseline: `bundle exec jekyll build -d <scratchpad>/before` on the unmodified tree (no stash).
- RED: `node scripts/validate-jsonld.mjs <scratchpad>/before/index.html` -> `FAIL found 0 application/ld+json blocks`, exit 1.
- First `npm run build` failed at the Tailwind step: worktree had no `node_modules` (mise fell through to a Ruby `tailwindcss` shim). Fixed with `mise exec node@22 -- npm ci` (lockfile only, no dependency changes).
- GREEN: `npm run build` and `JEKYLL_ENV=production npm run build` both succeed; `npm run validate:jsonld` -> 11 checks passed (12 ld+json blocks) for both.

### Completion Notes List

- Tasks 1-6 done; Task 7 (Rich Results Test on deploy preview) left open, cannot run from the dev environment.
- `curator.same_as` uses the five profiles linked from derekneighbors.com (override; Dev Notes updated).
- Deviation (AC 6 / Task 4.1): the book URL branch tests the collection's `output` flag (`site.collections | where: "label", b.collection | first` -> `.output`) instead of `b.output`. `b.output` is the rendered-HTML string, which is still nil while a book page renders its own `<head>`, so the Story 1.2 book page would have emitted `/#slug` instead of its canonical URL. Same rule otherwise; verified in the 5.5 smoke.
- Deviation (Task 4.1): blurb uses `markdownify | strip_html | normalize_whitespace | strip` instead of `strip_newlines`, so multi-paragraph blurbs keep a space between paragraphs (collapses double spaces in the `nvc`/`software-for-your-head` blurbs; plain text otherwise identical).
- 5.4: `_site/index.html` vs baseline is identical once the ld+json `<script>` blocks and the 10 `id="<slug>"` attributes are removed; no other `_site` file differs (besides CSS, absent from the jekyll-only baseline). `grep -c '<loc>' _site/sitemap.xml` = 1 (`https://youmustreadthis.com/`).
- 5.5: overlay `collections: {books: {output: true, permalink: /books/:name/}}` (+ `layout: default` so `<head>` renders) built to `<scratchpad>/site-future`: `books/nvc/index.html` has 2 parseable blocks incl. one `Book` with `url` `https://youmustreadthis.com/books/nvc/`; homepage ItemList/Book urls switch to `/books/<slug>/` and the validator still passes. Nothing committed from this.
- Phoenix Project author trailing whitespace stripped; it has no `isbn`. All 9 ISBNs are 10-char strings.
- Story 1.3 coordination note stands: `jekyll-seo-tag` will add a competing WebSite node.

### File List

- `_config.yml` (modified: `curator:`, `defaults:` rating)
- `_books/antifragile.md`, `_books/daring-greatly.md`, `_books/extreme-programming-explained.md`, `_books/mindset.md`, `_books/nvc.md`, `_books/pragmatic-programmer.md`, `_books/pragmatic-thinking-and-learning.md`, `_books/software-for-your-head.md`, `_books/starfish-and-the-spider.md` (modified: `isbn`)
- `index.html` (modified: `id="{{ book.slug }}"`)
- `_includes/header.html` (modified: structured-data include)
- `_includes/structured-data.html` (new)
- `_includes/book-jsonld.html` (new)
- `scripts/validate-jsonld.mjs` (new)
- `package.json` (modified: `validate:jsonld` script)
- `AGENTS.md` (modified: structured-data bullet)
- `_bmad-output/implementation-artifacts/1-5-structured-data-for-book-itemlist-and-person.md` (this story)
