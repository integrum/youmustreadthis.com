# Story 2.9: Build Filterable /books/ Library and Interactive Book Finder

Status: done

<!-- KeeperID: 2407 -->
<!-- KeeperProjectID: 129 -->

## Story

As a visitor who does not know which book to start with,
I want to search and filter the whole list, or answer two questions and get one recommendation,
so that I can go straight to the right book and reading path, and share what I found.

## Acceptance Criteria

1. **Library page.** `/books/` exists, with a visible breadcrumb (Home > Books), an h1, the finder (`id="finder"`), then search, filter chips, a live result count and one server-rendered card per book in `site.books`: cover, linked title, author, and links to its reading paths.
2. **Search.** Typing filters instantly on title, author and themes (path titles, topics, focus lines), not the blurb. All words must match; case and diacritics are ignored. No matches shows an empty state with a working clear button.
3. **Chips.** "All" plus one button per reading path, with `aria-pressed`. A chip combines with the search text.
4. **URL state.** `?q=` and `?path=<slug>` reproduce the view on load, reload and back/forward. Typing uses `replaceState`, chips use `pushState`. Unknown values are ignored. Library and finder changes keep each other's params, any other params and the hash.
5. **Finder.** Question 1 (goal) offers the reading paths; question 2 (focus) offers the topics of the chosen path's books. Every pair gives exactly one result: cover, title, author, that path's focus line, a primary link to the book page, and a secondary link to the reading path with "Book N of M". `?goal=<path slug>&focus=<book slug>` restores the result. It works by keyboard, announces the result politely, and can be started over.
6. **No JavaScript.** All cards and links are visible, no dead controls show, and the finder section links to the reading paths instead.
7. **Navigation.** "Books" in the main nav and footer goes to `/books/`; the main nav also has "Book Finder" (`/books/#finder`). The homepage links the finder near the hero, and the full library. The book page breadcrumb goes to `/books/`. The homepage's `#books` and per-book ids are unchanged.
8. **SEO.** `/books/` has a unique title (<= 60 characters including the suffix), a unique description (<= 155), a canonical without query, a sitemap entry, a `CollectionPage` whose `mainEntity` is an `ItemList` of all books, and a `BreadcrumbList`. JSON-LD matches the visible page. Homepage JSON-LD is unchanged.
9. **Honest copy.** Only existing books and metadata. New copy is short, neutral and third person, with no claims about Derek.
10. **Quality.** The default and production builds are clean; `validate:library`, `validate:paths` and `validate:jsonld` pass; there are no broken links or console errors; pages fit 390 and 1440 px in the existing Tailwind style.
11. **Ledger and docs.** `epics.md`, `sprint-status.yaml` and this file ship in the same PR with status `done`. `AGENTS.md` and `README.md` describe the library, `topic` and the validator.

Out of scope: new books, long-form copy in Derek's voice, Amazon tag changes, fixing existing blurbs or titles, merging or deploying.

## Tasks / Subtasks

One sequential group: the page, script, metadata and validator share markup hooks. Do the tasks in order.

- [x] **Task 1: Baseline and validator first** (AC: 1, 3, 5, 6, 8, 10)
  - [x] 1.1 Save a baseline build outside the repo (`bundle exec jekyll build -d <scratchpad>/before`).
  - [x] 1.2 Write `scripts/validate-library.mjs` (Node built-ins only, style of `validate-paths.mjs`) and add `"validate:library": "node scripts/validate-library.mjs"`. Checks are listed in Dev Notes. Confirm it fails.
  - [x] 1.3 `scripts/validate-paths.mjs`: the nav check expects `/books/`, `/books/#finder` and `/paths/` in the main nav, and `/books/` and `/paths/` in the footer.
- [x] **Task 2: Topics** (AC: 5, 9)
  - [x] 2.1 Add `topic` to every book entry in the four `_paths/*.md` files, between `slug` and `focus`, from the table in Dev Notes. Change nothing else there.
- [x] **Task 3: Library page** (AC: 1, 3, 5, 6, 9)
  - [x] 3.1 `books/index.html`: breadcrumb, h1, finder, library controls and cards, using the markup hooks in Dev Notes and the look of `paths/index.html`.
  - [x] 3.2 Render every finder question, option and result server-side by looping `site.paths | sort: "order"`. An unknown slug renders `data-missing-book="<slug>"`, as in `_layouts/path.html`.
  - [x] 3.3 Load `/assets/js/library.js` with `defer`, on this page only.
- [x] **Task 4: Behaviour** (AC: 2-6)
  - [x] 4.1 `assets/js/library.js`: enable the controls, then search, chips, count, empty state and URL state.
  - [x] 4.2 Add the finder: questions, result, announcement, start over and URL state.
- [x] **Task 5: Navigation** (AC: 7)
  - [x] 5.1 `_includes/nav.html`: Books, Book Finder, Reading Paths. `aria-current="page"` on Books at `/books/` only, never on Book Finder. Keep the focus styles and let the links wrap.
  - [x] 5.2 `_includes/footer.html` and the `_layouts/book.html` breadcrumb link go to `/books/`.
  - [x] 5.3 `index.html`: a finder link under the hero text, and a link to the full library by the book list.
- [x] **Task 6: Structured data** (AC: 8)
  - [x] 6.1 `_includes/structured-data.html`: add a `/books/` block in the existing `jsonify` style and update the header comment. `seo-meta.html` needs no change.
- [x] **Task 7: Docs** (AC: 11)
  - [x] 7.1 `AGENTS.md`: a brief bullet on the library, finder, `library.js` and `validate:library`; add `topic` to the reading paths bullet.
  - [x] 7.2 `README.md`: a book joining a path needs `topic` as well as `focus`; mention the validator; add `books/index.html` and `assets/js/library.js` to "Project layout".
- [x] **Task 8: Verify** (AC: 1-10)
  - [x] 8.1 `mise exec node@22 ruby@3.4.11 -- npm run build`, then `validate:library`, `validate:paths` and `validate:jsonld` the same way. Repeat with `JEKYLL_ENV=production`.
  - [x] 8.2 Prove `validate:library` fails: remove one `topic`, rebuild, expect a non-zero exit; do the same with one wrong result link. Revert both.
  - [x] 8.3 Compare with the baseline: homepage and book page `<head>` output is unchanged, including JSON-LD.
  - [x] 8.4 Run the browser check in Dev Notes and look at the screenshots.
- [x] **Task 9: Ledger** (AC: 11)
  - [x] 9.1 The `epics.md` and `sprint-status.yaml` entries already exist; do not rewrite them. When review is finished, set `done` here and on the story's `sprint-status.yaml` line.

## Dev Notes

### Topics

`topic` is a short label for what the book covers within that path. It is the finder's answer text and a search theme, and it lives only in `_paths/`.

| Path | Book slug | topic |
|---|---|---|
| `leadership-and-management` | `starfish-and-the-spider` | Adaptable, leaderless organizations |
| `leadership-and-management` | `phoenix-project` | Systems thinking and flow of work |
| `leadership-and-management` | `daring-greatly` | Courage and empathy |
| `leadership-and-management` | `nvc` | Communicating without conflict |
| `engineering-craft` | `pragmatic-programmer` | The agile mindset |
| `engineering-craft` | `extreme-programming-explained` | Pairing, collective ownership and integration |
| `engineering-craft` | `phoenix-project` | DevOps and the whole system |
| `engineering-craft` | `pragmatic-thinking-and-learning` | How developers think and learn |
| `mindset-and-resilience` | `mindset` | Fixed and growth mindsets |
| `mindset-and-resilience` | `daring-greatly` | The courage to be vulnerable |
| `mindset-and-resilience` | `antifragile` | Gaining from disorder |
| `mindset-and-resilience` | `pragmatic-thinking-and-learning` | How the brain works |
| `team-communication` | `nvc` | Better conversations |
| `team-communication` | `software-for-your-head` | Shared vision |
| `team-communication` | `extreme-programming-explained` | Shared daily practices |

### Page copy

- `title` and h1: `Book Library and Finder` (44 characters with the suffix). Breadcrumb label: `Books`.
- `description`: `Search every book on the list by title, author or theme, filter by reading path, or answer two questions to find the one to read next.` (134 characters)
- Finder h2: `What Should I Read Next?` Questions: `What is your main goal?` and `What do you want to focus on?`
- Never write the number of books as fixed text; use `site.books | size` or the visible count.

### Markup hooks

The script and the validator both rely on these:

- Card: `<li data-library-book="<slug>" data-paths="<space-separated path slugs>" data-search="<text>">`. Put the path links in a `<p>`, not a nested `<ul>`: the validators' `<li>` matching does not support nesting.
- `data-search` is built in Liquid from title, author, and, for each path containing the book, the path title and this book's own topic and focus there. Apply `normalize_whitespace | strip | escape`: one focus line contains double quotes and one author has a trailing space.
- Chips: `<button type="button" data-filter-path="<path slug>" aria-pressed="false">`; "All" has an empty value and starts as `true`.
- Finder: one goal `<fieldset>`, and one focus `<fieldset data-finder-goal="<path slug>">` per path, each with a `<legend>` and native radios. Focus groups need distinct names (`focus-<path slug>`); values are slugs.
- Result: `<article data-finder-result data-goal="<path slug>" data-focus="<book slug>">`, one per pair (15 today).
- Controls, focus fieldsets, results and the empty state start with the `hidden` attribute. The reading path links shown without JavaScript have `data-no-js`, and the script hides them. Do not use `<noscript>`: this way the fallback also works when the script fails to load.
- Covers follow `_layouts/path.html` (`image_width`, `image_height`, alt text), with `loading="lazy"` in the finder results so hidden covers are not downloaded.

### `library.js` behaviour

- Show and hide with the `hidden` property only. Tailwind's preflight makes `[hidden]` win over display utilities. Tailwind scans only `_site/**/*.html`, so a class that appears only in the script gets no CSS; style chips with `aria-pressed:` variants in the HTML.
- Never build HTML from strings. Compare URL values with the values in the DOM; write text with `textContent`.
- Normalise the query and `data-search` the same way: NFD, drop combining marks, lowercase, `&` to `and`, other punctuation to spaces. Split the query on whitespace; every word must be a substring.
- Rendering is a function of the URL: on load and `popstate`, read the params, set the input, chips and radios, then render. Set the input's value only if it differs, so the caret does not jump. Use `autocomplete="off"` on the input and radios so restored form values do not contradict the URL.
- Change params through one `URL` helper that sets or deletes only its own keys. Empty search and "All" delete their key. Wrap history calls in `try/catch`: Safari throws when they are called too often, and filtering must keep working.
- Clear removes `q` and `path` with `pushState` and moves focus to the search input, because the button itself disappears.
- Finder answers use `replaceState`: arrow keys change a radio on every press and would flood the history. Changing the goal clears `focus`. A valid goal with an unknown focus shows question 2 and no result; a focus without a valid goal is ignored.
- Start over deletes `goal` and `focus`, resets the radios and moves focus to the first goal.
- The result count and a finder message (`Recommended: <title> by <author>`) are `role="status"` elements that exist before their text changes. Do not move focus to the result while someone is using the radios.

### JSON-LD shape

- `CollectionPage`: `name`, `description`, absolute `url`, `isPartOf` pointing to the WebSite `@id`, and `mainEntity`: an `ItemList` with `itemListOrder` `ItemListUnordered`, `numberOfItems`, and `ListItem`s with `position`, absolute `url` and `name`, in card order.
- `BreadcrumbList`: `Home`, `Books`, like the `/paths/` block.
- Names use `| strip | jsonify`. Use prefixed Liquid variables (`sd_...`, `lib_...`): includes share scope, so never assign to `page`, `book` or `content`.

### `validate-library.mjs` checks (reads `_site/` only, no hard-coded slugs)

- `/books/` exists; its cards are exactly the `_site/books/*/` pages, with matching title links; each card's path links and `data-paths` match the path pages that contain the book.
- Chips are "All" plus exactly the path pages, with matching labels and only "All" pressed.
- Goals equal the path pages; each goal's focus options equal that path's books, with non-empty, distinct labels. Each pair has exactly one result, with the right title, author, focus line, book link, path link and "Book N of M"; there are no extra results.
- `data-search` contains the title, author, path titles, topics and focus lines.
- `CollectionPage` and `BreadcrumbList` match the visible cards and breadcrumb; URLs are absolute and resolve.
- Title, description, canonical and sitemap as in AC 8, with uniqueness checked against all pages.
- No-JS defaults: controls, focus fieldsets, results and the empty state are `hidden`; cards and the `data-no-js` links are not.
- `assets/js/library.js` exists in `_site/` and only `/books/` loads it.
- The homepage body links `/books/` and `/books/#finder`; every book page breadcrumb links `/books/`.

### Browser check

Use the installed `playwright` with `executablePath: "/usr/bin/chromium"` against a served `_site/`, at 390 and 1440 px. Keep the script and screenshots in the scratchpad.

- Search by title, author and theme, by several words, with different case and with accents (`Brené` finds `Brene Brown`). `software-for-your-head` must not match `conflict`, which appears only in its copied blurb.
- Chip plus search, empty state, clear, reload, back/forward, unknown `path`, `goal` and `focus`, and an unrelated param (`utm_source`) surviving every change.
- All goal and focus pairs by click, one by keyboard only, a shared result URL, and start over.
- JavaScript disabled: every card visible, no controls, path links in the finder.
- `/`, `/books/` (default, filtered, with a result), `/paths/` and a book page: `scrollWidth <= clientWidth`, no console errors.

### Project notes

- `books/index.html` coexists with the `books` collection, as `paths/index.html` does with `paths`. jekyll-sitemap picks it up without configuration.
- `assets/js/` is new. `_config.yml` `keep_files` and `.gitignore` cover only `assets/css`, so the script is tracked and copied as a normal static file. Neither file needs a change, and `books/` and `assets/` must not go in `exclude:`.
- `software-for-your-head`'s blurb is a verbatim copy of `nvc`'s, an existing data error. Do not show blurbs on this page and do not fix it here.
- Record scope calls in `.keeper/scope-calls.md` and the PR description, as `.keeper/brief.md` describes. Likely ones: blurbs are not searched, and the `topic` labels are new copy.
- Add no dependencies.

### References

- [Source: .keeper/brief.md], [Source: _bmad-output/planning-artifacts/epics.md#Story 2.9: Build Filterable /books/ Library and Interactive Book Finder]
- [Source: AGENTS.md#Where things are], [Source: AGENTS.md#Running and verifying]
- [Source: _bmad-output/implementation-artifacts/2-8-build-goal-based-reading-paths.md], [Source: scripts/validate-paths.mjs], [Source: _includes/structured-data.html]

## Dev Agent Record

### Agent Model Used

claude-opus-5-6

### Debug Log References

- `validate:library` failed 10 of 11 checks before the page existed, and exits 1 with one `topic` removed or one wrong result link.
- Default and production builds: `validate:library` 11/11, `validate:paths` 11/11, `validate:jsonld` 11/11.
- Browser check at 390 and 1440 px: 105 passed, 0 failed, no console errors.
- `<head>` of the homepage, book pages and path pages is byte-identical to the baseline build.

### Completion Notes List

- The site loading, HTML helpers and metadata check from `validate-paths.mjs` moved to `scripts/built-site.mjs`, so the two validators share them instead of copying about 100 lines.
- The finder message is visually hidden, because the visible result already shows the same title and author.

### File List

- Added: `books/index.html`, `assets/js/library.js`, `scripts/validate-library.mjs`, `scripts/built-site.mjs`
- Modified: `_paths/*.md` (4), `_includes/nav.html`, `_includes/footer.html`, `_includes/structured-data.html`, `_layouts/book.html`, `index.html`, `scripts/validate-paths.mjs`, `package.json`, `AGENTS.md`, `README.md`
- Ledger: `epics.md`, `sprint-status.yaml`, this file

## Senior Developer Review (AI)

- No code defects. One low finding, scope calls not yet recorded, resolved in `.keeper/scope-calls.md` and the PR description.
- Independent QA: 66 validator checks (default and production builds) and 344 browser checks at 390 and 1440 px, no failures. Not tested in Safari or with a real screen reader.

## Change Log

- 12-27-2026: Implemented the library and book finder, reviewed, no code fixes needed.
