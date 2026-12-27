# Story 2.8: Build Goal-Based Reading Paths

Status: done

<!-- KeeperID: 2379 -->
<!-- KeeperProjectID: 129 -->

## Story

As a visitor with a goal,
I want short, ordered reading paths through the existing books,
so that I know which book to start with and which to read next.

## Acceptance Criteria

1. **Path pages.** `/paths/` and four pages exist: `/paths/leadership-and-management/`, `/paths/engineering-craft/`, `/paths/mindset-and-resilience/`, `/paths/team-communication/`. Each is an ordered sequence of 3 to 5 existing books, in the order given in Dev Notes.
2. **Honest copy.** Only existing books and metadata are used. Connective copy is short, neutral, third person, and grounded only in each book's title and blurb. No first person, no claims about Derek, no invented facts.
3. **Coverage and cross-links.** Every catalog book is in at least one path. Each book page has a "Reading paths" section showing, for every path it belongs to, a link to the path, "Book N of M", and a link to the next book. On the last book it says so and links back to the path.
4. **Navigation.** A site-wide header links Books and Reading Paths; the homepage has a Reading Paths section near the hero; the footer links Reading Paths.
5. **SEO.** The index and each path page have a unique title (<= 60 characters including ` | You Must Read This`), a unique description (<= 155 characters), a self-referencing canonical, and an `og:type` of `website` with no `article:*` times.
6. **JSON-LD.** Path pages emit an ordered `ItemList` (`ItemListOrderAscending`, absolute URLs) of books and a `BreadcrumbList` (Home > Reading Paths > path). The index emits an `ItemList` of paths and a `BreadcrumbList` (Home > Reading Paths). Visible breadcrumbs and lists match the JSON-LD.
7. **Sitemap.** `/paths/` and all four path URLs are in `sitemap.xml`.
8. **Quality.** The build is clean, there are no broken internal links or fragments, and pages render cleanly at 390 and 1440 px in the existing Tailwind style. `validate:paths` and `validate:jsonld` both pass.
9. **Ledger and docs.** `epics.md` and `sprint-status.yaml` carry Story 2.8 in the same PR; `AGENTS.md` and `README.md` describe paths and the validator.

Out of scope: new books, long-form copy in Derek's voice, Amazon tag changes, merging or deploying, fixing existing blurbs.

## Tasks / Subtasks

Groups: **A** (Tasks 1, 2) first. **B** (Tasks 3, 4, 5, 6) can then run in parallel; no two share a file. **C** (Task 7) runs last.

- [x] **Task 1: Collection config** (AC: 1, 7) — Group A, owns `_config.yml`
  - [x] 1.1 Before any edits, save a baseline build outside the repo (`bundle exec jekyll build -d <scratchpad>/before`).
  - [x] 1.2 Add collection `paths` (`output: true`, `permalink: /paths/:name/`) and a `defaults:` entry for `type: paths` with `layout: path`. No plugin or `exclude:` change is needed.
- [x] **Task 2: Path data** (AC: 1, 2, 3) — Group A, owns `_paths/`
  - [x] 2.1 Create the four `_paths/<slug>.md` files using the schema and copy in Dev Notes; bodies stay empty.
- [x] **Task 3: Path pages** (AC: 1, 4, 6) — Group B, owns `_layouts/path.html`, `paths/index.html`
  - [x] 3.1 `_layouts/path.html`: visible breadcrumb, h1, intro, then an `<ol>` of books with position, cover, linked title, author and `focus`. Mark each item `data-path-book="<slug>"`.
  - [x] 3.2 An unknown slug renders a visible `Unknown book: <slug>` item with `data-missing-book="<slug>"`, never a silent skip.
  - [x] 3.3 `paths/index.html`: breadcrumb, h1, and a card per path (`site.paths | sort: "order"`) with title link, intro and book count or titles.
- [x] **Task 4: Book, home and site navigation** (AC: 3, 4) — Group B, owns `_layouts/book.html`, `_layouts/default.html`, `_includes/nav.html`, `_includes/footer.html`, `index.html`
  - [x] 4.1 `_includes/nav.html`: compact `<header>` with the site name (to `/`) and `<nav aria-label="Main">` linking `/#books` and `/paths/`. Set `aria-current="page"` on `/paths/` itself, give links visible focus styles, use no JavaScript, and fit 390 px without overflow. Include it in `default.html` between `<body>` and `<main>`.
  - [x] 4.2 `book.html`: "Reading paths" section below the article, derived by looping `site.paths` (see snippet). Mark each entry `data-reading-path="<path slug>"`.
  - [x] 4.3 `index.html`: Reading Paths section between the hero text and `#books`, linking all four paths and `/paths/`. Keep the h1, `#books` and per-book ids unchanged.
  - [x] 4.4 `footer.html`: add a Reading Paths link after Books.
- [x] **Task 5: Metadata** (AC: 5, 6) — Group B, owns `_includes/seo-meta.html`, `_includes/structured-data.html`
  - [x] 5.1 `seo-meta.html`: for `page.collection == "paths"`, change `og:type` to `website` and drop the `article:published_time` and `article:modified_time` lines. Keep seo-tag's own title and author. Book output must not change.
  - [x] 5.2 `structured-data.html`: add the path and index blocks in the existing `jsonify` style, and update the header comment. Do not add an `ItemList` to the homepage: `validate:jsonld` requires exactly one there.
- [x] **Task 6: Validator and docs** (AC: 1, 3-9) — Group B, owns `scripts/validate-paths.mjs`, `package.json`, `AGENTS.md`, `README.md`
  - [x] 6.1 Write `scripts/validate-paths.mjs` (Node built-ins only, style of `validate-jsonld.mjs`) and add `"validate:paths": "node scripts/validate-paths.mjs"`. Checks are listed in Dev Notes.
  - [x] 6.2 `AGENTS.md`: one brief bullet on `_paths/` as the single source of truth plus the validator. `README.md`: note in "Adding or editing a book" that a new book must join a path, and add `_paths/`, `paths/index.html`, `_layouts/path.html` and `_includes/nav.html` to "Project layout".
- [x] **Task 7: Verify** (AC: 1-9) — Group C
  - [x] 7.1 `mise exec node@22 ruby@3.4.11 -- npm run build`, then `npm run validate:jsonld` and `npm run validate:paths` the same way. Repeat the build with `JEKYLL_ENV=production`.
  - [x] 7.2 Prove the validator fails: break one slug in `_paths/`, rebuild, expect a non-zero exit; do the same with one broken internal link. Revert both.
  - [x] 7.3 Compare book pages with the baseline: `<head>` metadata and JSON-LD are unchanged.
  - [x] 7.4 Serve `_site/` and take full-page screenshots at 390 and 1440 px of `/`, `/paths/`, a path page, a mid-path book page and a last-in-path book page with the installed playwright. Look at them, and check that `scrollWidth <= clientWidth`. Keep screenshots out of the repo.

### Review Follow-ups (AI)

- [x] Ledger and story status set to `done`.
- [x] `validate:paths` fails on a book with empty `focus` (`data-focus` marker in `_layouts/path.html`).
- [x] `validate:paths` link check also reads unquoted `href`/`src` values.
- [x] `/paths/` meta description no longer names individual paths, so it cannot go stale.
- [x] README states the 3-to-4 path limit.

## Dev Notes

### Path data

Front matter is the only place membership and order live; never duplicate it in `_books/`.

```yaml
---
title: Leadership & Management Books
description: <meta description>
intro: <on-page goal>
order: 1
books:
  - slug: starfish-and-the-spider
    focus: <one sentence>
---
```

`title` is the h1, the link and breadcrumb label, and (with seo-tag's suffix) the `<title>`. Escape it in HTML with `| escape`, since two titles contain `&`.

| order | slug | title | intro |
|---|---|---|---|
| 1 | `leadership-and-management` | Leadership & Management Books | For anyone building teams and organizations: from structure, to flow of work, to courage and communication. |
| 2 | `engineering-craft` | Engineering Craft Books | For software developers: from an agile mindset, to daily practices, to the wider system and how people learn. |
| 3 | `mindset-and-resilience` | Mindset & Resilience Books | For anyone facing change or setbacks: from a growth mindset, to vulnerability, to gaining from disorder. |
| 4 | `team-communication` | Team Communication Books | For teams that want to work better together: from conversations, to shared vision, to shared practices. |

Descriptions:

1. Four leadership and management books in reading order, covering adaptable organizations, systems thinking, courage and communication.
2. Four software engineering books in reading order, covering the agile mindset, Extreme Programming, DevOps and how developers learn.
3. Four books on mindset and resilience in reading order, covering growth mindset, vulnerability, antifragility and how the brain works.
4. Three team communication books in reading order, covering nonviolent communication, shared vision and Extreme Programming practices.

Index: title `Reading Paths by Goal`; description `Choose a goal and follow a short, ordered reading path of three to five books, with a clear place to start and what to read next.`

Focus lines, in reading order:

| Path | Book slug | focus |
|---|---|---|
| 1 | `starfish-and-the-spider` | Start with structure: leaderless organizations, and teams that stay adaptable and sustainable over time. |
| 1 | `phoenix-project` | See systems thinking, feedback loops and continuous improvement in a novel about IT, DevOps and helping a business win. |
| 1 | `daring-greatly` | Consider the part courage, vulnerability and empathy play in leading people. |
| 1 | `nvc` | Finish with language for communicating without fostering conflict. |
| 2 | `pragmatic-programmer` | Start with the agile mindset, told through metaphors, anecdotes and practical experience. |
| 2 | `extreme-programming-explained` | Move to specific practices: pairing, collective code ownership and continuous integration. |
| 2 | `phoenix-project` | Widen the view from code to the whole system with the Three Ways of DevOps. |
| 2 | `pragmatic-thinking-and-learning` | Finish with how the brain works, and the "why" behind many Agile practices. |
| 3 | `mindset` | Start with fixed and growth mindsets, and what holds people back. |
| 3 | `daring-greatly` | Continue with the courage to be vulnerable in life, parenting and leadership. |
| 3 | `antifragile` | Go beyond robustness to things that gain from disorder. |
| 3 | `pragmatic-thinking-and-learning` | Finish with how the brain is wired and how to get its best performance. |
| 4 | `nvc` | Start with conversations: language that moves past conflict. |
| 4 | `software-for-your-head` | Move to the team with core protocols for creating and maintaining shared vision. |
| 4 | `extreme-programming-explained` | Finish with shared daily practices such as pairing and collective code ownership. |

`software-for-your-head`'s blurb is a verbatim copy of `nvc`'s, an existing data error. Its focus line therefore uses only the subtitle. Path pages should show `focus`, not the blurb. Do not fix the blurb here.

### Verified Jekyll behaviour (prototype build, Jekyll 4.4.1, jekyll-seo-tag 2.9.1)

- `site.books | where: "slug", item.slug | first` works. An unknown slug returns nil and renders as empty strings with no build error, hence Task 3.2 and the validator check.
- `paths` works as a collection label, `paths/index.html` coexists with it, and jekyll-sitemap lists all of them without extra config.
- For path docs seo-tag emits `og:type` `article` plus published and modified times set to the build time. `paths/index.html` already gets `website`. Titles, canonicals and the default `/img/social-card.png` are correct for both.
- `assign` and `capture` inside an include write to the shared scope (`book-jsonld.html` sets `b`, `book_url` and others). Use prefixed names (`rp_...`), and never assign to `page`, `book` or `content`.
- Next-book lookup works because `forloop.index` is 1-based and arrays are 0-based:

```liquid
{%- assign rp_paths = site.paths | sort: "order" -%}
{%- for rp in rp_paths -%}{%- for rp_item in rp.books -%}{%- if rp_item.slug == page.slug -%}
  {%- assign rp_next_index = forloop.index -%}
  {%- unless forloop.last -%}
    {%- assign rp_next_slug = rp.books[rp_next_index].slug -%}
    {%- assign rp_next = site.books | where: "slug", rp_next_slug | first -%}
  {%- endunless -%}
  ...
{%- endif -%}{%- endfor -%}{%- endfor -%}
```

### JSON-LD shape

Follow the homepage `ItemList`: `name`, `itemListOrder`, `numberOfItems`, and `ListItem`s with `position`, absolute `url`, `name`. `BreadcrumbList` items use `position`, `name` and an absolute `item`. Breadcrumb names are `Home`, `Reading Paths` and the path `title`.

### `validate-paths.mjs` checks (reads `_site/` only)

- 3 to 4 path pages, each with 3 to 5 distinct books; no `data-missing-book`; every `_site/books/*/` slug is covered and every path slug has a book page.
- Each book page lists exactly the paths that contain it, with the right path link, "Book N of M" and next link, or the last-book message.
- Path and index JSON-LD parses, matches the visible order and breadcrumb, and uses absolute URLs that resolve in `_site/`.
- Title and description lengths (decode HTML entities before counting) and uniqueness; canonical equals the page's own URL; `og:type` is `website`; no `article:` meta.
- The sitemap has all path URLs. The homepage links `/paths/` and every path; every HTML page has the main nav and footer links.
- Every internal `href` and `src` in every `_site` HTML file resolves to a file, treating `https://youmustreadthis.com` URLs as internal, and every `#fragment` matches an id on its target page.

Discover paths and books from `_site/`; do not hard-code slugs, so later content edits need no script change. Report the page and value in each failure.

### Style

Reuse existing classes: `max-w-4xl`/`max-w-7xl` containers, `from-gray-50 to-white` background, `text-indigo-600 hover:text-indigo-900` links, `text-gray-500` secondary text. Covers use `image_width`, `image_height`, `alt="<title> by <author> book cover"`, and `loading="lazy"` below the first. CSS must be built after Jekyll, so always use the full `npm run build`. Add no dependencies.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 2.8: Build Goal-Based Reading Paths]
- [Source: AGENTS.md#Where things are], [Source: AGENTS.md#Running and verifying]
- [Source: _includes/structured-data.html], [Source: _includes/seo-meta.html], [Source: scripts/validate-jsonld.mjs]

## Dev Agent Record

### Agent Model Used

Claude Opus 5.6

### Debug Log References

- Validator written first: 5 of 11 checks failed before implementation, 11 of 11 pass after (default and production builds). `validate:jsonld`: 11 of 11.
- Negative tests: a misspelled slug, and a broken link plus a broken fragment, each gave exit 1. Both reverted.

### Completion Notes List

- `<head>` of all 10 book pages is byte-identical to the baseline build. No pre-existing broken internal links.
- No horizontal overflow at 390 or 1440 px on the five sampled pages. Screenshots used system Chromium because the installed Playwright's own browser is not downloaded.
- New copy not in Dev Notes: the homepage section line, the index intro, and the last-book message.
- An unknown next book also renders visibly on book pages (`data-missing-book`).

### File List

- New: `_paths/leadership-and-management.md`, `_paths/engineering-craft.md`, `_paths/mindset-and-resilience.md`, `_paths/team-communication.md`, `_layouts/path.html`, `paths/index.html`, `_includes/nav.html`, `scripts/validate-paths.mjs`
- Modified: `_config.yml`, `_layouts/book.html`, `_layouts/default.html`, `_includes/footer.html`, `_includes/seo-meta.html`, `_includes/structured-data.html`, `index.html`, `package.json`, `AGENTS.md`, `README.md`
- `_bmad-output/planning-artifacts/epics.md`, `_bmad-output/implementation-artifacts/sprint-status.yaml`, this file (ledger)

## Senior Developer Review (AI)

- No critical defects. One high finding (ledger status) and four low ones, all fixed; see Review Follow-ups.
- Independent QA checked every AC against the default and production builds with no failures.

## Change Log

- 12-26-2026: Implemented reading paths, reviewed, five review fixes applied.
