# Story 1.1: Fix base HTML shell

Status: done

<!-- KeeperID: 521 -->
<!-- BenjiID (historical): 448aba51-efd1-4f29-b111-ff8b19c75817 -->
<!-- KeeperProjectID: 127 -->
<!-- BenjiProjectID (historical): 3237eea1-d269-4757-8c6d-b42e1c7a5478 -->

## Story

As a visitor and crawler,
I want valid HTML on every page,
so that browsers, crawlers and assistive tech parse the page correctly.

## Acceptance Criteria

1. `_includes/header.html` / `_layouts/default.html` emit a proper `<body>` open tag; header/footer includes balance their tags.
2. Remove the stray `no-js` class or add the script that uses it.
3. Favicon / apple-touch-icon referenced.
4. W3C validator shows no structural errors on the homepage.

## Tasks / Subtasks

Single task group (all edits touch the shared page shell; too small to parallelize).

- [x] **Task 1: Balance the shell** (AC: 1)
  - [x] 1.1 `_layouts/default.html` emits `<body>` right after `{% include header.html %}` (header closes `</head>`, footer closes `</body></html>`).
- [x] **Task 2: Drop `no-js`** (AC: 2)
  - [x] 2.1 `<html lang="en-US">` in `_includes/header.html`; confirmed nothing in CSS/JS references `no-js`.
- [x] **Task 3: Site icons** (AC: 3)
  - [x] 3.1 Add `favicon.svg` (indigo open-book mark), `favicon.ico` (16/32/48, rendered with `rsvg-convert` + `magick`) and a full-bleed 180×180 `apple-touch-icon.png` at the repo root.
  - [x] 3.2 Link them from `_includes/header.html` (`rel="icon"` ico + svg, `rel="apple-touch-icon"`).
- [x] **Task 4: Homepage validates** (AC: 4)
  - [x] 4.1 `index.html`: book blurb wrapper `<p>` → `<div>` (markdownify already emits `<p>`; nesting produced a stray `</p>` per book).
  - [x] 4.2 `index.html`: hero SVG `<pattern>` ids prefixed `pattern-` (ids starting with a digit are invalid XML names).
  - [x] 4.3 W3C Nu validator on the production build of `/` and a book page: 0 errors, 0 warnings (only "trailing slash on void element" info notes).
- [x] **Task 5: Docs + ledger**
  - [x] 5.1 `AGENTS.md` "Page shell" notes where `<body>` opens and where icons live.
  - [x] 5.2 `sprint-status.yaml`: `1-1-fix-base-html-shell: done`.

## Dev Agent Record

### Verification

- `mise exec node@22 ruby@3.4.11 -- npm run build` and `JEKYLL_ENV=production npm run build`: green.
- Every built page (`/` and all 10 `/books/<slug>/`) contains exactly one `<body>`.
- `_site/favicon.ico`, `_site/favicon.svg`, `_site/apple-touch-icon.png` published; `sitemap.xml` unchanged (11 URLs).
- `npm run validate:jsonld`: 11 checks passed.
- W3C Nu validator (`https://validator.w3.org/nu/?out=gnu`): homepage and `/books/mindset/` report no errors or warnings. Before: 11 errors on the homepage.
- Visual regression (`scripts/visual-regression`, master vs branch): 404 0% diff; homepage 0.52% desktop / 0.98% mobile, all from blurb text now inheriting `text-gray-900` (previously the invalid nesting left it default black). Layout and spacing are identical.

### File List

- `_includes/header.html`
- `_layouts/default.html`
- `index.html`
- `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` (new)
- `AGENTS.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `_bmad-output/implementation-artifacts/1-1-fix-base-html-shell.md` (new)

## Change Log

- 2026-12-07: Implemented Story 1.1 (shell balanced, `no-js` removed, icons added, homepage validates).

## Senior Developer Review (AI)

Outcome: Approve. Local vnu-jar over all 11 built pages: 0 errors, 0 warnings.

- [x] F3 (low): stylesheet link now uses `relative_url` like the icon links (`_includes/header.html`).
- F1 (medium): `epic-1` still `backlog` although all its stories are done. Not changed: this story's brief limits the sprint-status edit to the story's own value; epic closure is left to the retrospective/ledger owner.
- F2/F4/F5/F6 (low): status ordering, `.ico` `sizes` hint, multi-paragraph blurb spacing, book page missing from visual-regression set. Left as-is (process/out of scope; no current page affected).
