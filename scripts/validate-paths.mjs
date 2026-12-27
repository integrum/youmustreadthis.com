#!/usr/bin/env node
// Validates the reading paths and every internal link in the built site (Story 2.8).
// Usage: node scripts/validate-paths.mjs [site/dir]   (default: _site)
// Paths and books are discovered from the build. Runs every check, then exits non-zero if any failed.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const SITE_URL = "https://youmustreadthis.com";
const TITLE_SUFFIX = " | You Must Read This";
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;
const PATHS_RANGE = [3, 4];
const BOOKS_RANGE = [3, 5];

const root = process.argv[2] ?? "_site";
if (!existsSync(join(root, "index.html"))) {
  console.error(`FAIL no build in ${root}: run "npm run build" first`);
  process.exit(1);
}

let passed = 0;
let failed = 0;
// Runs fn with a `fail(page, message)` reporter, so one check can report several problems.
function check(label, fn) {
  const problems = [];
  try {
    fn((page, message) => problems.push(`${page}: ${message}`));
  } catch (err) {
    problems.push(err.message);
  }
  if (problems.length === 0) {
    passed += 1;
    console.log(`ok   ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL ${label}\n     ${problems.join("\n     ")}`);
  }
}

// HTML helpers
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", larr: "←", rarr: "→", copy: "©" };
const decode = (s) =>
  s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, dec, name) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    if (dec) return String.fromCodePoint(Number(dec));
    return ENTITIES[name] ?? whole;
  });
const text = (html) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decode(m[1]) : undefined;
};
const links = (html) =>
  [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ href: attr(m[0], "href"), text: text(m[1]) }));
const hasLink = (html, href) => links(html).some((l) => l.href === href);
// <li> elements carrying data-<name>; these items never nest another <li>.
const items = (html, name) =>
  [...html.matchAll(new RegExp(`<li\\b[^>]*\\sdata-${name}="([^"]*)"[^>]*>([\\s\\S]*?)</li>`, "g"))].map((m) => ({
    slug: m[1],
    html: m[2],
  }));
const navByLabel = (html, label) =>
  html.match(new RegExp(`<nav\\b[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</nav>`))?.[1] ?? "";
const headingLink = (html) => links(html.match(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/)?.[1] ?? "")[0];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Load every page once
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : [],
  );
const pages = new Map();
for (const file of walk(root)) {
  const url = `/${relative(root, file).split(sep).join("/")}`.replace(/(^|\/)index\.html$/, "$1");
  const source = readFileSync(file, "utf8");
  // Markup only: no comments, no script bodies (script tags stay, for their src).
  const html = source.replace(/<!--[\s\S]*?-->/g, "").replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/g, "$1");
  const metas = [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]);
  pages.set(url, {
    url,
    source,
    html,
    main: html.match(/<main>([\s\S]*)<\/main>/)?.[1] ?? "",
    ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decode(m[1]))),
    title: decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim(),
    meta: (key) => {
      const tag = metas.find((t) => attr(t, "name") === key || attr(t, "property") === key);
      return tag && attr(tag, "content");
    },
    metas,
    canonical: attr(html.match(/<link\b[^>]*rel="canonical"[^>]*>/)?.[0] ?? "", "href"),
  });
}
const under = (prefix) => [...pages.values()].filter((p) => p.url.startsWith(prefix) && p.url !== prefix);
const slugOf = (page) => page.url.split("/")[2];

const home = pages.get("/");
const index = pages.get("/paths/");
const pathPages = under("/paths/");
const bookPages = under("/books/");
const bookTitle = new Map(bookPages.map((p) => [slugOf(p), text(p.main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "")]));
const paths = pathPages.map((page) => ({
  page,
  slug: slugOf(page),
  title: text(page.main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? ""),
  books: items(page.main, "path-book"),
}));

// Returns a problem string for a URL that does not resolve in the build, else null.
function unresolved(href, base) {
  let u;
  try {
    u = new URL(href, SITE_URL + base);
  } catch {
    return `invalid URL "${href}"`;
  }
  if (u.host !== new URL(SITE_URL).host) return null;
  const path = decodeURIComponent(u.pathname);
  let file = join(root, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) return `broken link "${href}"`;
  const fragment = decodeURIComponent(u.hash.slice(1));
  if (fragment && file.endsWith(".html")) {
    const target = pages.get(`/${relative(root, file).split(sep).join("/")}`.replace(/(^|\/)index\.html$/, "$1"));
    if (!target.ids.has(fragment)) return `broken fragment "${href}"`;
  }
  return null;
}

check(`${pathPages.length} path pages and the /paths/ index exist`, (fail) => {
  if (!index) fail("/paths/", "page missing");
  if (pathPages.length < PATHS_RANGE[0] || pathPages.length > PATHS_RANGE[1])
    fail("/paths/", `${pathPages.length} path pages, expected ${PATHS_RANGE.join(" to ")}`);
});

check(`each path has ${BOOKS_RANGE.join(" to ")} distinct, known books in a numbered order`, (fail) => {
  for (const { page, books } of paths) {
    const slugs = books.map((b) => b.slug);
    if (slugs.length < BOOKS_RANGE[0] || slugs.length > BOOKS_RANGE[1]) fail(page.url, `${slugs.length} books`);
    if (new Set(slugs).size !== slugs.length) fail(page.url, `duplicate book in ${slugs.join(", ")}`);
    books.forEach((b, i) => {
      if (!text(b.html.match(/<p\b[^>]*\sdata-focus[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "")) fail(page.url, `"${b.slug}" has no focus text`);
      const link = headingLink(b.html);
      if (!bookTitle.has(b.slug)) fail(page.url, `no book page for "${b.slug}"`);
      else if (link?.href !== `/books/${b.slug}/` || link.text !== bookTitle.get(b.slug))
        fail(page.url, `"${b.slug}" title link is "${link?.text}" (${link?.href})`);
      if (!text(b.html).includes(`Book ${i + 1} of ${books.length}`)) fail(page.url, `"${b.slug}" lacks "Book ${i + 1} of ${books.length}"`);
    });
  }
  for (const page of pages.values())
    for (const m of page.html.matchAll(/\sdata-missing-book="([^"]*)"/g)) fail(page.url, `unknown book "${m[1]}"`);
});

check(`all ${bookPages.length} books are in at least one path`, (fail) => {
  if (bookPages.length === 0) fail("/books/", "no book pages found");
  const covered = new Set(paths.flatMap((p) => p.books.map((b) => b.slug)));
  for (const page of bookPages) if (!covered.has(slugOf(page))) fail(page.url, "not in any reading path");
});

check("each book page lists exactly its paths, with position and next book", (fail) => {
  for (const page of bookPages) {
    const slug = slugOf(page);
    const entries = items(page.main, "reading-path");
    const expected = paths.filter((p) => p.books.some((b) => b.slug === slug));
    const [got, want] = [entries.map((e) => e.slug).sort(), expected.map((p) => p.slug).sort()];
    if (!same(got, want)) fail(page.url, `lists [${got}], expected [${want}]`);
    for (const path of expected) {
      const entry = entries.find((e) => e.slug === path.slug);
      if (!entry) continue;
      const at = path.books.findIndex((b) => b.slug === slug);
      const position = `Book ${at + 1} of ${path.books.length}`;
      const entryLinks = links(entry.html);
      if (entryLinks[0]?.href !== path.page.url || entryLinks[0].text !== path.title)
        fail(page.url, `${path.slug}: path link is "${entryLinks[0]?.text}" (${entryLinks[0]?.href})`);
      if (!text(entry.html).includes(position)) fail(page.url, `${path.slug}: lacks "${position}"`);
      const next = path.books[at + 1]?.slug;
      const bookLinks = entryLinks.filter((l) => l.href?.startsWith("/books/"));
      if (next) {
        if (!same(bookLinks, [{ href: `/books/${next}/`, text: bookTitle.get(next) }]))
          fail(page.url, `${path.slug}: next link is ${JSON.stringify(bookLinks)}, expected ${next}`);
      } else {
        if (bookLinks.length) fail(page.url, `${path.slug}: last book links on to ${bookLinks[0].href}`);
        if (!/last book/i.test(text(entry.html))) fail(page.url, `${path.slug}: no last-book message`);
        if (entryLinks.filter((l) => l.href === path.page.url).length < 2) fail(page.url, `${path.slug}: no link back to the path`);
      }
    }
  }
});

check("path and index JSON-LD match the visible lists and breadcrumbs", (fail) => {
  const listed = [
    ...paths.map((p) => ({ page: p.page, visible: p.books.map((b) => headingLink(b.html)) })),
    ...(index ? [{ page: index, visible: items(index.main, "path-card").map((c) => headingLink(c.html)) }] : []),
  ];
  for (const { page, visible } of listed) {
    let nodes;
    try {
      nodes = [...page.source.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    } catch (err) {
      fail(page.url, `JSON-LD does not parse: ${err.message}`);
      continue;
    }
    const only = (type) => {
      const found = nodes.filter((n) => n["@type"] === type);
      if (found.length !== 1) fail(page.url, `${found.length} ${type} blocks, expected 1`);
      return found[0];
    };

    const list = only("ItemList");
    if (list) {
      const got = list.itemListElement.map((it) => [it.position, it.url, it.name]);
      const want = visible.map((l, i) => [i + 1, SITE_URL + l?.href, l?.text]);
      if (!same(got, want)) fail(page.url, `ItemList ${JSON.stringify(got)}\n       differs from the page ${JSON.stringify(want)}`);
      if (list.numberOfItems !== visible.length) fail(page.url, `numberOfItems ${list.numberOfItems}, page shows ${visible.length}`);
      if (list.itemListOrder !== "https://schema.org/ItemListOrderAscending") fail(page.url, `itemListOrder ${list.itemListOrder}`);
      if (!list.name?.trim()) fail(page.url, "ItemList has no name");
    }

    const crumbs = only("BreadcrumbList");
    if (crumbs) {
      const shown = [...navByLabel(page.main, "Breadcrumb").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => ({
        name: text(m[1]),
        href: links(m[1])[0]?.href ?? page.url, // the current page is not a link
      }));
      const got = crumbs.itemListElement.map((it) => [it.position, it.item, it.name]);
      const want = shown.map((c, i) => [i + 1, SITE_URL + c.href, c.name]);
      if (!same(got, want)) fail(page.url, `BreadcrumbList ${JSON.stringify(got)}\n       differs from the page ${JSON.stringify(want)}`);
      const trail = page === index ? ["Home", "Reading Paths"] : ["Home", "Reading Paths", paths.find((p) => p.page === page).title];
      if (!same(shown.map((c) => c.name), trail)) fail(page.url, `breadcrumb is ${shown.map((c) => c.name).join(" > ")}`);
    }

    for (const url of [...(list?.itemListElement ?? []).map((it) => it.url), ...(crumbs?.itemListElement ?? []).map((it) => it.item)]) {
      if (!String(url).startsWith(`${SITE_URL}/`)) fail(page.url, `JSON-LD URL is not absolute: "${url}"`);
      else if (unresolved(url, page.url)) fail(page.url, `JSON-LD: ${unresolved(url, page.url)}`);
    }
  }
});

check("the index lists every path", (fail) => {
  const got = items(index?.main ?? "", "path-card").map((c) => c.slug).sort();
  const want = paths.map((p) => p.slug).sort();
  if (!same(got, want)) fail("/paths/", `lists [${got}], expected [${want}]`);
});

check("path and index metadata: title, description, canonical, og:type", (fail) => {
  for (const page of [index, ...pathPages].filter(Boolean)) {
    const description = page.meta("description") ?? "";
    const others = [...pages.values()].filter((p) => p !== page);
    if (!page.title.endsWith(TITLE_SUFFIX)) fail(page.url, `title "${page.title}" lacks "${TITLE_SUFFIX}"`);
    if ([...page.title].length > TITLE_MAX) fail(page.url, `title is ${[...page.title].length} characters: "${page.title}"`);
    if (!description) fail(page.url, "no description");
    if ([...description].length > DESCRIPTION_MAX) fail(page.url, `description is ${[...description].length} characters: "${description}"`);
    for (const o of others) {
      if (o.title === page.title) fail(page.url, `title also used by ${o.url}: "${page.title}"`);
      if (o.meta("description") === description) fail(page.url, `description also used by ${o.url}: "${description}"`);
    }
    if (page.canonical !== SITE_URL + page.url) fail(page.url, `canonical is "${page.canonical}"`);
    if (page.meta("og:type") !== "website") fail(page.url, `og:type is "${page.meta("og:type")}"`);
    for (const tag of page.metas) if (/"article:/.test(tag)) fail(page.url, `unexpected ${tag}`);
  }
});

check("sitemap.xml lists the index and every path", (fail) => {
  const locs = new Set([...readFileSync(join(root, "sitemap.xml"), "utf8").matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => decode(m[1])));
  for (const url of ["/paths/", ...pathPages.map((p) => p.url)]) if (!locs.has(SITE_URL + url)) fail("/sitemap.xml", `missing ${SITE_URL + url}`);
});

check("the homepage body links the index and every path", (fail) => {
  for (const url of ["/paths/", ...pathPages.map((p) => p.url)]) if (!hasLink(home.main, url)) fail("/", `no link to ${url}`);
});

check(`all ${pages.size} pages have the main nav and footer links`, (fail) => {
  for (const page of pages.values()) {
    const main = navByLabel(page.html, "Main");
    for (const href of ["/#books", "/paths/"]) if (!hasLink(main, href)) fail(page.url, `main nav lacks ${href}`);
    if (!hasLink(navByLabel(page.html, "Footer"), "/paths/")) fail(page.url, "footer lacks /paths/");
  }
});

check("every internal href, src and fragment resolves", (fail) => {
  for (const page of pages.values()) {
    const urls = new Set([...page.html.matchAll(/\s(?:href|src)=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)].map((m) => decode(m[1] ?? m[2] ?? m[3])));
    for (const url of urls) {
      const problem = unresolved(url, page.url);
      if (problem) fail(page.url, problem);
    }
  }
});

console.log(`\n${passed} checks passed, ${failed} failed`);
if (failed) process.exit(1);
