## youmustreadthis.com

Derek Neighbors' curated "you must read these books" list. Jekyll 4.4 + Tailwind 4.x static site built by npm scripts, deployed by Netlify from `master`. Epics, stories and their numbers live in Keeper (Area **You Must Read This**, `KeeperAreaID: 29`); nothing in this repository tracks them.

## Policy

- Never push to `master`; branch + PR only. Netlify deploys `master` on merge, so merging is deploying.
- Code work needs a Keeper story todo; never ship orphan work. An agent works from its Keeper brief (`.keeper/brief.md`), which carries the story's number, title, epic and acceptance criteria. Do not keep epic, sprint or story files in this repository.

## Where things are

- Book entries: `_books/<slug>.md` (front matter `title`, `author`, `amazon`, `image`; body is the blurb); covers in `img/`. The collection outputs one page per book at `/books/<slug>/` via `_layouts/book.html` (set for all books by `_config.yml` `defaults:`); homepage cards link there, Amazon is the secondary CTA. Each book page ends with a "More books you must read" block in `_layouts/book.html`: previous/next links and a cover + title link to every other book, all in homepage order (`site.books`); `npm run validate:paths` checks it.
- Covers: `_includes/book-cover.html` is the only place a cover `<img>` is built. Its `slot` picks the srcset widths and `sizes`, which must match the displayed size, so change both together. Production builds use Netlify Image CDN (`/.netlify/images?...&fm=webp`); other builds use `/img/<file>`, because that endpoint exists only on Netlify. `og:image` and JSON-LD keep the original files. `npm run validate:paths` checks the covers of either build.
- Page shell: `_includes/header.html` (opens `<html>`, emits the whole `<head>`) + `_layouts/default.html` (opens `<body>`) + `_includes/footer.html` (closes `</body></html>`). Site icons live at the repo root (`favicon.svg` is the source; `favicon.ico` 16/32/48 and the full-bleed 180×180 `apple-touch-icon.png` are rendered from it with `rsvg-convert` + `magick`) and are linked from `header.html`.
- 404 page: `404.html` (Netlify serves it with status 404 for unknown paths; `robots: noindex` front matter renders the robots meta in `header.html`). Its book list is `_includes/book-grid.html`, shared with the "More books" block; `npm run validate:paths` checks it.
- Reading paths: `_paths/<slug>.md` front matter (`title`, `description`, `intro`, `order`, `books:` as ordered `slug` + `topic` + `focus`) is the only place path membership and order live; `_layouts/path.html`, `paths/index.html`, the "Other reading paths" block in `_layouts/path.html` (every other path, by `order`), the "Reading paths" section in `_layouts/book.html`, the homepage section and the JSON-LD all derive from it. Every book must be in at least one path. After a build, `npm run validate:paths` checks paths, metadata (book page title and description lengths included) and all internal links.
- Library and finder: `books/index.html` (`/books/`) renders every card, finder option and finder result server-side from `_books/` and `_paths/` (`topic` is the finder's answer text and a search theme); `assets/js/library.js` only shows or hides them to match the URL (`?q=`, `?path=`, `?goal=`, `?focus=`), so the page works without JavaScript. After a build, `npm run validate:library` checks it. Both validators share `scripts/built-site.mjs`.
- Homepage listing: `index.html`; styles source `src/style.css` (`@import "tailwindcss"`, `@source` for `_site/**/*.html`); build pipeline is the `scripts` block in `package.json` (`@tailwindcss/cli`).
- Structured data: `_includes/structured-data.html` (included from `header.html`) emits WebSite + Person JSON-LD site-wide and ItemList + Book on the homepage; `_includes/book-jsonld.html` renders one Book (reused on book pages via `page.collection == "books"`, which also get a Home > book BreadcrumbList). Curator data lives in `_config.yml` `curator:` (`name`, `url`, `same_as`); book front matter `isbn` (optional, quoted ISBN-10) and `rating` (defaults to 5 via `defaults:`). Homepage book blocks carry `id="<slug>"` anchors. Check with `npm run validate:jsonld` after a build.
- SEO meta: `_includes/seo-meta.html` (included from `header.html`) wraps jekyll-seo-tag `{% seo %}`: it drops seo-tag's JSON-LD (`structured-data.html` is the only JSON-LD source) and, for `books` docs, renders a `<title>` of 65 characters or fewer (the longest of `<Title> by <Author>`, `<Title>`, `<Title before the colon> by <Author>`, `<Title before the colon>` that fits before ` | You Must Read This`; `og:title`/`twitter:title` carry the same text without the site name), cuts the description to the blurb's leading sentences that fit 160 characters (leading words plus `…` when those sentences come to under 80), fixes `og:image` to `/img/<image>`, sets `og:type` `book` and strips the book author from `author`/`twitter:creator`. Site-level `author`/`twitter`/`social` live in `_config.yml`; the default share image `img/social-card.png` comes from `defaults:`; page `title`/`description` front matter drive the tags.
- HTTP headers: `[[headers]]` in `netlify.toml` set security headers on `/*` and a one-week `Cache-Control` on `/img/*` (Netlify Image CDN covers inherit it) and `/assets/*`; HTML keeps Netlify's revalidate default. Asset names are not hashed, so link every `/assets/` file with `?v={{ site.time | date: '%s' }}` (`npm run validate:paths` checks it), and give a replaced image a new file name.
- SEO files: `sitemap.xml` is generated by `jekyll-sitemap` from every output page/collection doc (opt a page out with `sitemap: false` front matter); `robots.txt` is a static file at the repo root.
- Sitemap `<lastmod>`: `_plugins/last_modified.rb` sets `last_modified_at` on every book, reading path, `/books/` and `/paths/` from git: the newest first-parent commit (the merge to `master`) to the page's source, layout, SEO includes or the books/paths it shows. When a page starts drawing its main content or metadata from another file, add that file there. `last_modified_at` front matter overrides it. It needs full git history. `npm run validate:paths` checks that the dates exist.

## Running and verifying

- Build with `npm run build` (`bundle exec jekyll build`, then the Tailwind CLI with `--minify` writes `_site/assets/css/style.css`; autoprefixer + minify are built into the CLI); plain `jekyll build` produces unstyled HTML.
- Local dev: `npm run dev` (`jekyll serve --watch --livereload` on port 4000 plus `tailwindcss --watch=always`); `_config.yml` `keep_files: [assets/css]` stops Jekyll regeneration from deleting the CSS.
- Netlify runs `JEKYLL_ENV=production npm run build`; analytics only renders when `jekyll.environment == "production"`.
- Pinned runtimes: Node 22 (`.nvmrc`, `package.json` engines, `netlify.toml` `NODE_VERSION`) and Ruby 3.4.x (`.ruby-version`, kept identical to `netlify.toml` `RUBY_VERSION`); Jekyll 4.4, Tailwind 4.x (`tailwindcss` + `@tailwindcss/cli`). Use these locally (e.g. `mise exec node@22 ruby@3.4.11 -- ...`), not the system defaults.
- CI: `.github/workflows/site-checks.yml` runs a production build and the three `validate:*` scripts on every pull request and push to `master`; add a step there for any new validator.
- There is no unit test suite; verify by building, running the validators and checking `_site/` (and the Netlify deploy preview). Story 0.7 added Playwright pixel-diff scripts under `scripts/visual-regression/` and baselines under `docs/visual-baseline/`.

## Conventions that differ from defaults

- Tailwind `@source` scans `_site/**/*.html`, so CSS must be compiled after Jekyll builds; new classes only appear after a full `npm run build`.
- v4 default border color differs from v3; `src/style.css` keeps a small `@layer base` compatibility block (from `@tailwindcss/upgrade`) until explicit border utilities are added everywhere they matter.

## Known pitfalls

- Any new top-level directory that is not site content must be listed in `_config.yml` `exclude:`, or it is copied to `_site/` (HTML/PDF files there would also land in the sitemap).
