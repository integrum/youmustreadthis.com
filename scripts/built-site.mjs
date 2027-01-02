// Shared by validate-paths.mjs and validate-library.mjs: loads the built site and provides check/HTML helpers.
// The site directory is the validator's first argument (default: _site).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const SITE_URL = "https://youmustreadthis.com";
const TITLE_SUFFIX = " | You Must Read This";
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;

export const root = process.argv[2] ?? "_site";
if (!existsSync(join(root, "index.html"))) {
  console.error(`FAIL no build in ${root}: run "npm run build" first`);
  process.exit(1);
}

let passed = 0;
let failed = 0;
// Runs fn with a `fail(page, message)` reporter, so one check can report several problems.
export function check(label, fn) {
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
export const decode = (s) =>
  s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, dec, name) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    if (dec) return String.fromCodePoint(Number(dec));
    return ENTITIES[name] ?? whole;
  });
export const text = (html) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
export const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decode(m[1]) : undefined;
};
export const links = (html) =>
  [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ href: attr(m[0], "href"), text: text(m[1]) }));
export const hasLink = (html, href) => links(html).some((l) => l.href === href);
// <li> elements carrying data-<name>; these items never nest another <li>.
export const items = (html, name) =>
  [...html.matchAll(new RegExp(`<li\\b[^>]*\\sdata-${name}="([^"]*)"[^>]*>([\\s\\S]*?)</li>`, "g"))].map((m) => ({
    slug: m[1],
    html: m[2],
  }));
export const navByLabel = (html, label) =>
  html.match(new RegExp(`<nav\\b[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</nav>`))?.[1] ?? "";
export const headingLink = (html) => links(html.match(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/)?.[1] ?? "")[0];
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Load every page once
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : [],
  );
export const pages = new Map();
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
export const under = (prefix) => [...pages.values()].filter((p) => p.url.startsWith(prefix) && p.url !== prefix);
export const slugOf = (page) => page.url.split("/")[2];

export const home = pages.get("/");
export const pathPages = under("/paths/");
export const bookPages = under("/books/");
export const bookTitle = new Map(bookPages.map((p) => [slugOf(p), text(p.main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "")]));
// A book page's visible byline without "by "; the author links add no spaces around the names.
export const byline = (page) => text((page.main.match(/<\/h1>\s*<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "").replace(/<[^>]*>/g, "")).replace(/^by /, "");
export const authorPages = under("/authors/");
export const paths = pathPages.map((page) => ({
  page,
  slug: slugOf(page),
  title: text(page.main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? ""),
  books: items(page.main, "path-book"),
}));

// Every book cover <img> tag in some markup (the alt text ends in "book cover").
export const covers = (html) =>
  [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((tag) => attr(tag, "alt")?.endsWith(" book cover"));
export const IMAGE_CDN = "/.netlify/images";

// Returns a problem string for a URL that does not resolve in the build, else null.
export function unresolved(href, base) {
  let u;
  try {
    u = new URL(href, SITE_URL + base);
  } catch {
    return `invalid URL "${href}"`;
  }
  if (u.host !== new URL(SITE_URL).host) return null;
  // Netlify Image CDN exists only on Netlify: check the file it reads.
  if (u.pathname === IMAGE_CDN) return unresolved(u.searchParams.get("url") ?? "", base);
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

// Sitemap URL -> its <lastmod>, or undefined when it has none.
export const sitemap = new Map(
  [...readFileSync(join(root, "sitemap.xml"), "utf8").matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => [
    decode(entry.match(/<loc>\s*(.*?)\s*<\/loc>/)[1]),
    entry.match(/<lastmod>\s*(.*?)\s*<\/lastmod>/)?.[1],
  ]),
);
export const jsonLd = (page) =>
  [...page.source.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
// The visible breadcrumb; the current page is not a link.
export const breadcrumb = (page) =>
  [...navByLabel(page.main, "Breadcrumb").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => ({
    name: text(m[1]),
    href: links(m[1])[0]?.href ?? page.url,
  }));

// Title, description, canonical and og:type of a non-book page.
export function checkMetadata(page, fail) {
  const description = page.meta("description") ?? "";
  if (!page.title.endsWith(TITLE_SUFFIX)) fail(page.url, `title "${page.title}" lacks "${TITLE_SUFFIX}"`);
  if ([...page.title].length > TITLE_MAX) fail(page.url, `title is ${[...page.title].length} characters: "${page.title}"`);
  if (!description) fail(page.url, "no description");
  if ([...description].length > DESCRIPTION_MAX) fail(page.url, `description is ${[...description].length} characters: "${description}"`);
  for (const o of pages.values()) {
    if (o === page) continue;
    if (o.title === page.title) fail(page.url, `title also used by ${o.url}: "${page.title}"`);
    if (o.meta("description") === description) fail(page.url, `description also used by ${o.url}: "${description}"`);
  }
  if (page.canonical !== SITE_URL + page.url) fail(page.url, `canonical is "${page.canonical}"`);
  if (page.meta("og:type") !== "website") fail(page.url, `og:type is "${page.meta("og:type")}"`);
  for (const tag of page.metas) if (/"article:/.test(tag)) fail(page.url, `unexpected ${tag}`);
}

// Title, description and their social copies on a book page: short enough for a search result.
const BOOK_TITLE_MAX = 65;
const BOOK_DESCRIPTION_MAX = 160;
export function checkBookMetadata(page, fail) {
  const length = (s) => [...s].length;
  const description = page.meta("description") ?? "";
  const name = page.title.endsWith(TITLE_SUFFIX) ? page.title.slice(0, -TITLE_SUFFIX.length) : page.title;
  const mainTitle = (bookTitle.get(slugOf(page)) ?? "").split(":")[0].trim();
  if (!page.title.endsWith(TITLE_SUFFIX)) fail(page.url, `title "${page.title}" lacks "${TITLE_SUFFIX}"`);
  if (length(page.title) > BOOK_TITLE_MAX) fail(page.url, `title is ${length(page.title)} characters: "${page.title}"`);
  if (!mainTitle || !page.title.startsWith(mainTitle)) fail(page.url, `title "${page.title}" does not start with the book title "${mainTitle}"`);
  for (const key of ["og:title", "twitter:title"]) {
    if (page.meta(key) !== name) fail(page.url, `${key} is "${page.meta(key)}", expected "${name}"`);
  }
  if (!description) fail(page.url, "no description");
  if (length(description) > BOOK_DESCRIPTION_MAX) fail(page.url, `description is ${length(description)} characters: "${description}"`);
  // The description is the blurb's own words: whole sentences, or whole words and an ellipsis.
  const blurb = text(page.main);
  const words = description.replace(/…$/, "");
  const at = blurb.indexOf(words);
  if (at < 0) fail(page.url, `description is not taken from the blurb: "${description}"`);
  else if (/\S/.test(blurb[at + words.length] ?? " ")) fail(page.url, `description is cut inside a word: "${description}"`);
  for (const key of ["og:description", "twitter:description"]) {
    if (page.meta(key) !== description) fail(page.url, `${key} differs from the meta description`);
  }
  for (const o of pages.values()) {
    if (o !== page && o.title === page.title) fail(page.url, `title also used by ${o.url}: "${page.title}"`);
  }
}

export function finish() {
  console.log(`\n${passed} checks passed, ${failed} failed`);
  if (failed) process.exit(1);
}
