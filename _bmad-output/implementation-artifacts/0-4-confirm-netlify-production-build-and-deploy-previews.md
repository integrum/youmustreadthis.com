# Story 0.4: Confirm Netlify production build and deploy previews

Status: done

<!-- KeeperID: 525 -->
<!-- BenjiID (historical): 0fa36d42-f938-4600-b71c-db83f2c37faf -->
<!-- KeeperProjectID: 125 -->

## Story

As a maintainer,
I want proof that Netlify builds master and deploy previews from the current repo,
so that we know the live site is not a stale 2021 artifact and PRs can be reviewed on previews.

## Acceptance Criteria

1. Latest Netlify production deploy for `master` is green on the Story 0.1 toolchain.
2. `netlify.toml` declares build command, publish dir and pinned Node/Ruby versions.
3. Deploy previews are enabled for PRs and the preview URL is posted on the PR.
4. Any build failure found is fixed or captured as a new Story 0.N.

## Tasks / Subtasks

- [x] Audit `netlify.toml` against the pinned runtimes (AC: #2)
- [x] Build `master` (1134f33) locally with `JEKYLL_ENV=production npm run build` on Node 22 / Ruby 3.4.11 (AC: #1)
- [x] Compare the local build with the live production site, file by file (AC: #1)
- [x] Check the `deploy/netlify` status on recent merged PRs (AC: #3)
- [x] Record any build failures (AC: #4): none found

## Findings (checked 2026-12-08 03:24 UTC)

### AC 1: production deploy is current and green

There is no Netlify CLI or API token in this environment, so the Netlify UI deploy log was not opened directly. What was checked instead:

- `https://youmustreadthis.com/` is served by Netlify (`server: Netlify`, `cache-status: "Netlify Edge"`).
- Local `JEKYLL_ENV=production npm run build` of `master` @ `1134f33` (merge of PR #26, Story 0.5) on Node 22 + Ruby 3.4.11 (Jekyll 4.4, Tailwind CLI 4.3.5) matches the live site byte for byte:
  - `/` (`index.html`): identical
  - `/books/antifragile/`: identical
  - `/assets/css/style.css` (Tailwind 4 minified output): identical
  - `/robots.txt`: identical
  - `/sitemap.xml`: identical apart from the `<lastmod>` build timestamps. Live `lastmod` is `2026-12-08T03:24:27+00:00`, so production rebuilt from `master` minutes before the check.
- The live site includes recent work (per-book pages under `/books/<slug>/`, JSON-LD, Tailwind 4 CSS, no Universal Analytics `UA-` tag), so it is not a stale 2021 artifact. Netlify only publishes after a successful build, so a byte-identical live site shows the latest production build on the Story 0.1 toolchain passed.

### AC 2: `netlify.toml`

```toml
[build]
  command = "JEKYLL_ENV=production npm run build"
  publish = "_site/"

[build.environment]
  NODE_VERSION = "22"
  RUBY_VERSION = "3.4.11"
```

The pins match `.nvmrc` (`22`), `.ruby-version` (`3.4.11`) and `package.json` `engines`. No change was needed.

### AC 3: deploy previews

Every recently merged PR (#19–#26) has a `deploy/netlify` commit status of `success`, and its target URL is the PR's preview, e.g. `https://deploy-preview-26--inspiring-bohr-d04960.netlify.app`. GitHub shows that status, with the link, in the PR's checks. The Netlify site is `inspiring-bohr-d04960`.

### AC 4: build failures

None found. No follow-up Story 0.N is needed.

## Dev Agent Record

### File List

- `_bmad-output/implementation-artifacts/0-4-confirm-netlify-production-build-and-deploy-previews.md` (new)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (story status → done)

### Change Log

- 2026-12-08: Verified the Netlify production build and deploy previews; recorded the evidence. No code changes.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Story 0.4]
- [PR #26 deploy preview](https://deploy-preview-26--inspiring-bohr-d04960.netlify.app)
