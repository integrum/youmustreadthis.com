# Story 1.3: Titles, meta descriptions and social cards via jekyll-seo-tag

Status: done

<!-- KeeperID: 519 -->
<!-- BenjiID (historical): fd76e618-c61f-4d0e-b373-da8b5d4ddbdc -->
<!-- KeeperProjectID: 127 -->
<!-- BenjiProjectID (historical): 3237eea1-d269-4757-8c6d-b42e1c7a5478 -->

## Story

As a searcher,
I want descriptive titles, meta descriptions, canonical URLs and Open Graph/Twitter cards,
so that results and shares are compelling and duplicate-safe.

## Acceptance Criteria

1. **Plugin installed.** `Gemfile` `group :jekyll_plugins` gains `gem "jekyll-seo-tag", "~> 2.9"` (latest is 2.9.1), `Gemfile.lock` is regenerated with `mise exec ruby@3.4.11 -- bundle install` (keep the existing `PLATFORMS`), and `_config.yml` `plugins:` lists `jekyll-seo-tag` after `jekyll-sitemap`.
2. **Hand-written tags replaced.** In `_includes/header.html` the lines `<title>{{site.title}}</title>` and `<meta name="description" content="{{site.description}}">` are replaced by `{% include seo-meta.html %}`. No other `<title>` or `<meta name="description">` remains in any template.
3. **Site config.** `_config.yml` keeps `title`, `description`, `url: https://youmustreadthis.com` and `curator:` unchanged, and adds:
   ```yaml
   author:
     name: Derek Neighbors
     url: https://derekneighbors.com
     twitter: dneighbors
   twitter:
     username: dneighbors
     card: summary
   social:
     name: Derek Neighbors
     links:
       - https://twitter.com/dneighbors
       - https://www.facebook.com/dneighbors
       - https://www.linkedin.com/in/dneighbors
       - https://github.com/dneighbors
       - https://www.instagram.com/derek0108
   ```
   plus a site-wide default image via a new `defaults:` entry (`scope: {path: ""}`, `values: {image: /img/social-card.png}`) next to the existing books `rating: 5` entry. Book front matter `image` overrides the default for book docs.
4. **Default social image.** `img/social-card.png` exists: 1200x630 PNG, under 150 KB, showing the site name "You Must Read This" and the tagline "Books every leader and developer must read" in the site's look (gray-50 background, gray-900 + indigo-600 heading as in the homepage `<h1>`, system sans font). Fallback only if rendering is impossible: use `/img/pragmatic-programmer.jpg` as the default and note it in the Dev Agent Record.
5. **Homepage title and description.** `index.html` front matter gains
   ```yaml
   title: Books Every Leader and Developer Must Read
   description: Hand-picked books every leader and software developer must read, from Antifragile to The Pragmatic Programmer, with why each one matters.
   ```
   so `_site/index.html` has `<title>Books Every Leader and Developer Must Read | You Must Read This</title>` and that description in `meta name="description"`, `og:description` and `twitter:description`. The visible page is unchanged (the `<h1>`/tagline text stays hard-coded).
6. **Book pages (dormant until Story 1.2).** For docs with `page.collection == "books"`, the head contains exactly one `<title>`: `<Book Title> by <Author> — Why You Must Read It | You Must Read This` (title and author `strip`ped, then `escape`d; literal em dash U+2014). Description = front matter `description` if present, else the excerpt (jekyll-seo-tag default). `og:image`/`twitter:image` = `https://youmustreadthis.com/img/<image>` (not the page-relative URL seo-tag computes from a bare filename). `og:type` is `book`; the book author does not leak into `meta name="author"` (curator name instead) or `twitter:creator` (removed); `article:published_time`/`article:modified_time` (build-time timestamps for undated docs) are removed. This story does **not** enable `books` output.
7. **Every rendered page** has `<link rel="canonical">`, `og:title`, `og:description`, `og:image`, `og:url`, `twitter:card`, all with absolute `https://youmustreadthis.com/...` URLs. Today that is only `/`; book pages are verified with the scratch overlay in Task 5.4.
8. **Single JSON-LD source.** The `<script type="application/ld+json">` that `{% seo %}` emits is dropped; `_includes/structured-data.html` stays the only JSON-LD emitter. `_site/index.html` keeps exactly 12 ld+json blocks (1 WebSite/Person graph, 1 ItemList, 10 Book) and `npm run validate:jsonld` passes. The overlay book page has exactly 2 (graph + Book).
9. **Build stays green, no visual change.** `mise exec node@22 ruby@3.4.11 -- npm run build` and the `JEKYLL_ENV=production` variant succeed with no Liquid warnings; `_site/sitemap.xml` still lists only `https://youmustreadthis.com/`; diff of `_site/index.html` vs a pre-change baseline differs only inside `<head>`.
10. **Docs.** `AGENTS.md` "Where things are" gets an SEO-meta bullet (see Task 4).
11. **Deploy preview.** On the PR's Netlify deploy preview, view-source of `/` shows the new title, canonical and OG/Twitter tags, and a share-card debugger (e.g. https://www.opengraph.xyz/ or LinkedIn Post Inspector) renders the card with `social-card.png`; record in the Dev Agent Record. (Cannot run from the dev environment.)

## Tasks / Subtasks

Parallel groups: **A** (Tasks 1, 2, 3, 4) touch disjoint files and can run concurrently (Task 1 is the single owner of `_config.yml`, `Gemfile`, `Gemfile.lock` and `index.html`); **B** (Task 5) depends on all of A; **C** (Task 6) depends on the opened PR.

- [x] **Task 1: Plugin + config + homepage front matter** (AC: 1, 3, 5) — Group A
  - [x] 1.1 `Gemfile`: add `gem "jekyll-seo-tag", "~> 2.9"` inside `group :jekyll_plugins` below `jekyll-sitemap`. Run `mise exec ruby@3.4.11 -- bundle install` in the worktree; commit the updated `Gemfile.lock` (DEPENDENCIES gains `jekyll-seo-tag (~> 2.9)`, specs gain `jekyll-seo-tag (2.9.1)` + `jekyll (>= 3.8, < 5.0)`; PLATFORMS unchanged).
  - [x] 1.2 `_config.yml`: append `- jekyll-seo-tag` to `plugins:`; add the `author:`, `twitter:`, `social:` blocks from AC 3 after `curator:`; add the second `defaults:` entry:
    ```yaml
      - scope:
          path: ""
        values:
          image: /img/social-card.png
    ```
    Do not change `collections` (no `output: true`), `curator:`, `exclude:`, `keep_files:`.
  - [x] 1.3 `index.html`: add the `title:` and `description:` lines from AC 5 to the front matter (after `layout: default`). Touch nothing else.
- [x] **Task 2: `_includes/seo-meta.html` + header wiring** (AC: 2, 6, 7, 8) — Group A
  - [x] 2.1 Create `_includes/seo-meta.html` (prototype verified 2026-12-06 against jekyll-seo-tag 2.9.1 with a books-output overlay):
    ```liquid
    {%- comment -%}
      jekyll-seo-tag output minus its JSON-LD (structured-data.html is the single
      JSON-LD source). Book docs get a custom <title>, a /img/ og:image and og:type book.
    {%- endcomment -%}
    {%- if page.collection == "books" -%}
      {%- capture seo_raw -%}{% seo title=false %}{%- endcapture -%}
    {%- else -%}
      {%- capture seo_raw -%}{% seo %}{%- endcapture -%}
    {%- endif -%}
    {%- assign seo_out = seo_raw | split: '<script type="application/ld+json">' | first -%}
    {%- if page.collection == "books" -%}
      {%- assign wrong_image = page.url | absolute_url | append: page.image -%}
      {%- assign right_image = '/img/' | append: page.image | absolute_url -%}
      {%- assign seo_out = seo_out | replace: wrong_image, right_image | replace: 'og:type" content="article"', 'og:type" content="book"' -%}
      {%- assign seo_lines = seo_out | newline_to_br | split: '<br />' -%}
      {%- capture seo_out -%}
        {%- for line in seo_lines -%}
          {%- if line contains 'twitter:creator' or line contains 'article:published_time' or line contains 'article:modified_time' or line contains 'name="author"' -%}{%- continue -%}{%- endif -%}
    {{ line | strip }}
    {% endfor -%}
      {%- endcapture -%}
    <title>{{ page.title | strip | escape }} by {{ page.author | strip | escape }} — Why You Must Read It | {{ site.title | escape }}</title>
    <meta name="author" content="{{ site.author.name | escape }}" />
    {% endif %}
    {{ seo_out | strip }}
    <!-- End Jekyll SEO tag -->
    ```
    Tidy whitespace as you like, but keep the behaviour: split-off JSON-LD on every page; book-only title/author/image/type/timestamp fixes.
  - [x] 2.2 `_includes/header.html`: replace the `<title>` and `<meta name="description">` lines with `{% include seo-meta.html %}` at the same position (after the `x-ua-compatible` meta). Leave analytics, `class="no-js"`, viewport, stylesheet and the `structured-data.html` include alone (Stories 0.5 / 1.1 own those).
- [x] **Task 3: Default social card image** (AC: 4) — Group A
  - [x] 3.1 Write a throwaway HTML file + Node script in the scratchpad (not committed) that uses the repo's `playwright` devDependency (Chromium 1248 is already in `~/.cache/ms-playwright`) to screenshot a 1200x630 viewport into `img/social-card.png`. Content per AC 4; no external fonts or images.
  - [x] 3.2 Confirm `file img/social-card.png` reports `1200 x 630` and size < 150 KB (re-encode/simplify if larger). Look at it (Read the PNG) before committing.
- [x] **Task 4: `AGENTS.md`** (AC: 10) — Group A
  - [x] 4.1 Add a "Where things are" bullet: SEO meta — `_includes/seo-meta.html` (included from `header.html`) wraps jekyll-seo-tag `{% seo %}`: drops its JSON-LD (structured-data.html is the only JSON-LD source) and, for `books` docs, renders `<Title> by <Author> — Why You Must Read It | site` and fixes `og:image` to `/img/<image>`; site-level `author`/`twitter`/`social` in `_config.yml`; default share image `img/social-card.png` via `defaults:`; page `title`/`description` front matter drive the tags.
- [x] **Task 5: Build and verify** (AC: 6, 7, 8, 9) — Group B
  - [x] 5.1 Baseline before editing (or from `git archive master`): `mise exec ruby@3.4.11 -- bundle exec jekyll build -d <scratchpad>/before`. Do not use `git stash`. If `node_modules` is missing, `mise exec node@22 -- npm ci` first (Story 1.5 learning).
  - [x] 5.2 `mise exec node@22 ruby@3.4.11 -- npm run build`; then `grep -E '<title>|rel="canonical"|og:(title|description|image|url|type)|twitter:(card|site|creator|image)' _site/index.html`: title per AC 5, canonical `https://youmustreadthis.com/`, `og:image` `https://youmustreadthis.com/img/social-card.png`, `twitter:card` `summary`, `twitter:site`/`twitter:creator` `@dneighbors`; `grep -c '<title>' _site/index.html` = 1; `grep -c 'name="description"' _site/index.html` = 1.
  - [x] 5.3 `mise exec node@22 ruby@3.4.11 -- npm run validate:jsonld` passes; `grep -c 'application/ld+json' _site/index.html` = 12; no `"@type":"WebSite","author"` (seo-tag's compact JSON) in the output. Repeat 5.2/5.3 with `JEKYLL_ENV=production`.
  - [x] 5.4 Forward-compat smoke (nothing committed): copy the tree to the scratchpad (`git archive` of the working tree or `cp -r` excluding `node_modules`/`_site`), change `collections` there to `books: {output: true, permalink: /books/:name/}` and add `layout: default` to the books `defaults` values, build to `<scratchpad>/site-future`. Check `books/phoenix-project/index.html` and `books/antifragile/index.html`: one `<title>` per AC 6 (Phoenix has trailing whitespace in `author`, must be stripped), canonical `/books/<slug>/`, `og:image` `https://youmustreadthis.com/img/<image>`, `og:type` `book`, no `twitter:creator`, no `article:*_time`, `meta name="author"` = Derek Neighbors, exactly 2 ld+json blocks.
  - [x] 5.5 `diff <(sed -n '/<body/,$p' <scratchpad>/before/index.html) <(sed -n '/<body/,$p' _site/index.html)` is empty (body unchanged; if Story 1.1 has not landed and there is no `<body>` tag, diff from `</head>` instead). `grep -c '<loc>' _site/sitemap.xml` = 1.
- [ ] **Task 6: Deploy-preview check** (AC: 11) — Group C
  - [ ] 6.1 (Pending: runs after the PR opens; not executable from the dev environment.) On the PR deploy preview, view-source `/` and run a share-card debugger; record URL and result in the Dev Agent Record. Note: OG/canonical URLs on the preview point at production (`site.url`); that is expected.

- [x] **Review Follow-ups (AI)**
  - [x] F1: homepage front matter `twitter.card: summary_large_image` (1.91:1 social card no longer square-cropped on X)
  - [x] F3: book `<title>` omits " by <author>" when `author` is missing
  - [x] F4: `/img/` og:image rewrite only for bare-filename string `image` values
  - [x] F5: Gemfile pins `jekyll-seo-tag ~> 2.9.1` (JSON-LD strip depends on its output markup)
  - [x] F6: `_config.yml` `author.name`/`social.name`/`social.links` reuse `curator` via YAML anchors
  - [x] F7: book `<title>`/author now render inside the Begin/End Jekyll SEO tag comments

## Dev Notes

### Current state (verified 2026-12-06 on `keeper/keeper-519-483`, after Stories 1.4-1.7)

- `_config.yml`: `title`, `description`, `url`, `curator:` (name/url/same_as), `collections: [books]` (no output), `defaults:` books `rating: 5`, `plugins: [jekyll-sitemap]`, `exclude` (incl. `scripts`, `docs`), `keep_files`. No `author`/`twitter`/`social`.
- `_includes/header.html`: production-only UA analytics, charset, x-ua-compatible, `<title>{{site.title}}</title>`, `<meta name="description" content="{{site.description}}">`, viewport, stylesheet, `{% include structured-data.html %}`, `</head>`. No `<body>` open tag (Story 1.1).
- `index.html` front matter is only `layout: default`; `_site` contains one HTML page (`/`). No 404 page.
- `Gemfile`: jekyll `~> 4.4`; `:jekyll_plugins` has `jekyll-sitemap ~> 1.4`. Netlify builds with Ruby 3.4.11 / Node 22 (`netlify.toml`), so third-party plugins are fine (not GitHub Pages).
- Book front matter: `title`, `author`, `amazon`, `isbn` (9 of 10), `image` (bare filename, e.g. `blackswan.jpg`, rendered as `/img/<file>`), `image_width`, `image_height`. No `description` key yet (Story 2.2 may add one; seo-tag will prefer it automatically).
- `img/` has 10 covers + `bowerman.png` (100x100, unrelated, not used). No site-wide share image exists, hence Task 3.

### jekyll-seo-tag 2.9.1 behaviour (observed in a scratch build, 2026-12-06)

- Title: `page.title | site.title` when `page.title` set, else `site.title` alone. `{% seo title=false %}` omits `<title>` only.
- Description: `page.description || page.excerpt || site.description`; emitted as `meta name="description"` and a combined `twitter:description`/`og:description` tag. Excerpt for current books = full one-paragraph blurb (no truncation); acceptable per AC.
- Image: a bare filename is resolved **relative to the page URL** (`https://youmustreadthis.com/books/antifragile/blackswan.jpg`), which 404s. `seo-meta.html` replaces that exact string with `https://youmustreadthis.com/img/blackswan.jpg`. Leading-slash values (the `/img/social-card.png` default) resolve correctly. Rejected alternatives: rewriting every book's `image` to `/img/...` (would ripple into `index.html`, `book-jsonld.html`, Story 1.6 width/height logic) or a custom `_plugins/` hook (more moving parts).
- Author: `page.author` (book author string) beats `site.author` on book docs, producing `meta name="author" content="<book author>"` and `twitter:creator content="@Nassim Nicholas Taleb"` (invalid handle). Hence the book-only line filter. On `/`, `site.author.twitter` makes `twitter:creator` `@dneighbors`.
- Collection docs always have a `date` (build time when absent), so seo-tag emits `og:type article` + `article:published_time/modified_time` with the build timestamp; replaced with `og:type book` and timestamps removed.
- JSON-LD: seo-tag emits one `<script type="application/ld+json">{...}</script>` right before `<!-- End Jekyll SEO tag -->` (a `WebSite` on `/`, `BlogPosting` on book docs). Splitting the captured output on `<script type="application/ld+json">` and keeping `first` removes it and the closing comment; the include re-adds the comment.
- `social:` only feeds seo-tag's JSON-LD `sameAs`, which is dropped; it is still added for the epic AC and for parity with `curator.same_as`. `curator:` remains the structured-data source.
- `twitter.card: summary` (square thumbnail) suits portrait book covers; it also applies on `/`. Switching `/` to `summary_large_image` via page front matter `twitter: {card: summary_large_image}` is optional, not required.
- `meta name="generator"` (Jekyll version) is emitted; harmless, keep.

### Liquid pitfalls

- `{% seo %}` must be called inside `capture` to post-process; it renders against the current `page`, so the include works from `header.html`.
- `split` on a string not present returns the whole string as a one-element array, so `| first` is safe if a future seo-tag version stops emitting JSON-LD.
- `newline_to_br | split: '<br />'` is the line-splitting idiom (Liquid has no `"\n"` literal); each line still carries its `\n`, hence `| strip` per line.
- `continue` is supported in Jekyll 4's Liquid 4.
- Escape the custom book `<title>` parts (`| escape`): current titles only contain colons and commas, but Story 2.3 adds books that may contain `&` or quotes.

### Coordination with sibling stories

- **Story 1.2** (book pages): when it enables `output: true` + a book layout using `default`, the book branch here activates with no further work. It must keep `page.collection == "books"` docs going through `header.html`. If it changes the permalink, the `wrong_image` computation still holds (based on `page.url`).
- **Story 1.5** (done): structured data stays the single JSON-LD source (resolves its "competing WebSite node" note).
- **Story 1.1 / 0.5** also edit `header.html`; this story only swaps two lines for one include, so merges are trivial.
- **Story 2.2** may add front matter `description` for books; seo-tag picks it up automatically.

### Build pipeline

- `npm run build` = Jekyll then Tailwind CLI. No new classes; CSS unchanged. No visual-regression run required (head-only change), though `npm run visual:*` should still pass.
- After editing `Gemfile`, always run bundle via mise (`mise exec ruby@3.4.11 -- bundle install`), never the system Ruby.

### Files to touch

| File | Change |
|------|--------|
| `Gemfile`, `Gemfile.lock` | `jekyll-seo-tag ~> 2.9` |
| `_config.yml` | plugin, `author`, `twitter`, `social`, default `image` |
| `index.html` | front matter `title`, `description` |
| `_includes/seo-meta.html` (new) | wraps `{% seo %}` |
| `_includes/header.html` | swap title/description for include |
| `img/social-card.png` (new) | 1200x630 default share image |
| `AGENTS.md` | SEO-meta bullet |
| `_bmad-output/implementation-artifacts/1-3-...md`, `sprint-status.yaml` | story tracking |

Do not touch `_layouts/`, `_includes/structured-data.html`, `_includes/book-jsonld.html`, `_includes/footer.html`, `_books/*.md`, collection output settings, or installer-managed `_bmad` files.

### Project Structure Notes

- New partial follows the `_includes/` convention; the share image lives with the covers in `img/` (copied to `_site/img/`). The card render script stays in the scratchpad, so `scripts/` gains nothing.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 1.3: Titles, meta descriptions and social cards via jekyll-seo-tag]
- [Source: _bmad-output/planning-artifacts/epics.md#Story 1.2] (coordination)
- [Source: _bmad-output/implementation-artifacts/1-5-structured-data-for-book-itemlist-and-person.md] (JSON-LD ownership, overlay smoke technique, `npm ci` learning)
- [Source: _bmad-output/implementation-artifacts/1-4-sitemap-xml-via-jekyll-sitemap-and-robots-txt.md]
- [Source: AGENTS.md#Running and verifying], [#Known pitfalls]
- [Source: _config.yml], [Source: _includes/header.html], [Source: _includes/structured-data.html], [Source: index.html], [Source: Gemfile]
- jekyll-seo-tag 2.9.1 docs: https://github.com/jekyll/jekyll-seo-tag/blob/master/docs/usage.md, advanced-usage.md (`title=false`, `twitter`, `social`, `author`, `defaults` image)
- Open Graph protocol (`og:type book`), X/Twitter cards (`summary`)

## Dev Agent Record

### Agent Model Used

Claude Opus 5.5 (claude-opus-5-5), bmad-story-dev autonomous agent

### Debug Log References

- Baseline: `bundle exec jekyll build -d <scratchpad>/before` before any edits (after `npm ci`; `node_modules` was missing).
- `npm run build` (default and `JEKYLL_ENV=production`): clean, no Liquid warnings; `npm run validate:jsonld`: 11 checks passed both times.
- Overlay smoke: tree copied to `<scratchpad>/overlay` with `books: {output: true, permalink: /books/:name/}` + `layout: default`, built to `<scratchpad>/site-future`.

### Completion Notes List

- Tasks 1-5 done; Task 6 (AC 11, deploy-preview + share-card debugger) left unchecked: it runs after the PR opens.
- AC 1: `jekyll-seo-tag (2.9.1)` locked; PLATFORMS unchanged.
- AC 2/5/7 (`_site/index.html`): one `<title>` = `Books Every Leader and Developer Must Read | You Must Read This`; one `meta name="description"`; canonical/`og:url` `https://youmustreadthis.com/`; `og:image`/`twitter:image` `https://youmustreadthis.com/img/social-card.png`; `og:type website`; `twitter:card summary`; `twitter:site`/`twitter:creator` `@dneighbors`.
- AC 8: 12 ld+json blocks on `/`, no seo-tag `"@type":"WebSite","author"` JSON-LD; overlay book pages have exactly 2.
- AC 6 (overlay, `books/phoenix-project/`, `books/antifragile/`): one `<title>` `<Title> by <Author> — Why You Must Read It | You Must Read This` (Phoenix trailing author whitespace stripped); `meta name="author"` Derek Neighbors; canonical `/books/<slug>/`; `og:image` `https://youmustreadthis.com/img/<image>` (antifragile -> blackswan.jpg); `og:type book`; no `twitter:creator`, no `article:*_time`. Custom `<title>`/author lines render just above the `<!-- Begin Jekyll SEO tag -->` comment (prototype behaviour, harmless).
- AC 9: body diff vs baseline (from `</head>`, no `<body>` tag yet) empty; sitemap lists only `https://youmustreadthis.com/`.
- AC 4: `img/social-card.png` 1200x630 RGB PNG, 40,663 bytes, rendered from a scratchpad HTML via Playwright. `npm ci` installed a Playwright expecting Chromium headless shell 1255, which is not cached; used `executablePath` pointing at the cached `chromium_headless_shell-1248` instead (scratch script only, nothing committed). Design: gray-50 bg, indigo-600 top rule, "You Must" gray-900 + "Read This" indigo-600 (extrabold system sans), gray-500 tagline, indigo domain line.

### File List

- Gemfile (modified)
- Gemfile.lock (modified)
- _config.yml (modified)
- index.html (modified)
- _includes/seo-meta.html (new)
- _includes/header.html (modified)
- img/social-card.png (new)
- AGENTS.md (modified)
- _bmad-output/implementation-artifacts/1-3-titles-meta-descriptions-and-social-cards-via-jekyll-seo-tag.md (story tracking)
- _bmad-output/implementation-artifacts/sprint-status.yaml (1-3 -> review)

## Senior Developer Review (AI)

- Date: 2026-12-06. Outcome: changes requested → fixed. 0 critical, 0 high, 2 medium, 7 low.
- Fixed: F1, F3, F4, F5, F6, F7 (see Review Follow-ups).
- Deferred to Story 1.2 (book pages go live there): F2 (book titles run long, about 105–170 chars, because the AC's format includes full subtitle and all authors), F8 (og:image width/height/alt for the default image; making the default an object would break the bare-filename book rewrite).
- F9 / Task 6 (AC 11): deploy-preview + share-card debugger check runs on the PR's Netlify preview.
- Re-verified after fixes: `npm run build` + `validate:jsonld` (11 checks) pass; homepage head has canonical, og:title/description/image, twitter:card summary_large_image; scratch build with book output on gives correct titles, `/img/` og:image, og:type book on all 10 books.

## Change Log

- 2026-12-06: Implemented jekyll-seo-tag via `_includes/seo-meta.html`; homepage keyword title/description; social card image; review fixes F1, F3–F7.
