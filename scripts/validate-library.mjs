#!/usr/bin/env node
// Validates the /books/ library and book finder in the built site (Story 2.9).
// Usage: node scripts/validate-library.mjs [site/dir]   (default: _site)
// Books and paths are discovered from the build. Runs every check, then exits non-zero if any failed.
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  SITE_URL, attr, bookPages, bookTitle, breadcrumb, check, checkMetadata, finish, hasLink, headingLink, home, items,
  jsonLd, links, navByLabel, pages, paths, root, same, sitemap, slugOf, text, unresolved,
} from "./built-site.mjs";

const LIBRARY = "/books/";
const SCRIPT = "/assets/js/library.js";

const library = pages.get(LIBRARY);
const main = library?.main ?? "";

// Elements of one tag name with an attribute; they never nest another element of the same name.
const elements = (html, name, marker) =>
  [...html.matchAll(new RegExp(`(<${name}\\b[^>]*\\s${marker}(?=[\\s=>])[^>]*>)([\\s\\S]*?)</${name}>`, "g"))].map((m) => ({
    tag: m[1],
    html: m[2],
  }));
const openTags = (marker) => main.match(new RegExp(`<\\w+\\b[^>]*\\s${marker}(?=[\\s=>])[^>]*>`, "g")) ?? [];
const isHidden = (tag) => /\shidden(?=[\s=>])/.test(tag.replace(/"[^"]*"/g, '""'));
const marked = (html, marker) => text(elements(html, "\\w+", marker)[0]?.html ?? "");
const sorted = (list) => [...list].sort();

const cards = items(main, "library-book").map((c, i) => ({ ...c, tag: openTags("data-library-book")[i] }));
const goals = elements(main, "fieldset", "data-finder-goal").map((f) => ({ ...f, slug: attr(f.tag, "data-finder-goal") }));
const results = elements(main, "article", "data-finder-result");
// [{ value, label }] for each radio wrapped in its label.
const options = (html) => elements(html, "label", "class").map((l) => ({ value: attr(l.html.match(/<input\b[^>]*>/)?.[0] ?? "", "value"), label: text(l.html) }));
const optionsOf = (slug) => options(goals.find((g) => g.slug === slug)?.html ?? "");
const focusOf = (book) => marked(book.html, "data-focus");
const authorOf = (page) => text(page.main.match(/<\/h1>\s*<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "").replace(/^by /, "");
const author = new Map(bookPages.map((p) => [slugOf(p), authorOf(p)]));

check("/books/ exists", (fail) => {
  if (!library) fail(LIBRARY, "page missing");
});

check(`one card per book page (${bookPages.length}), with title, author and reading paths`, (fail) => {
  const [got, want] = [sorted(cards.map((c) => c.slug)), sorted(bookPages.map(slugOf))];
  if (!same(got, want)) fail(LIBRARY, `cards are [${got}], expected [${want}]`);
  for (const { slug, html, tag } of cards) {
    const link = headingLink(html);
    if (link?.href !== `/books/${slug}/` || link.text !== bookTitle.get(slug)) fail(slug, `title link is "${link?.text}" (${link?.href})`);
    if (!author.get(slug) || !text(html).includes(author.get(slug))) fail(slug, `author "${author.get(slug)}" not shown`);
    const inPaths = paths.filter((p) => p.books.some((b) => b.slug === slug));
    const slugs = attr(tag, "data-paths").split(" ").filter(Boolean);
    if (!same(sorted(slugs), sorted(inPaths.map((p) => p.slug)))) fail(slug, `data-paths is [${slugs}]`);
    const shown = links(html).filter((l) => l.href?.startsWith("/paths/")).map((l) => `${l.href} ${l.text}`);
    if (!same(sorted(shown), sorted(inPaths.map((p) => `${p.page.url} ${p.title}`)))) fail(slug, `path links are [${shown}]`);
  }
});

check("data-search holds title, author, path titles, topics and focus lines", (fail) => {
  for (const { slug, tag } of cards) {
    const search = attr(tag, "data-search") ?? "";
    const wanted = [bookTitle.get(slug), author.get(slug)];
    for (const path of paths)
      for (const book of path.books)
        if (book.slug === slug) wanted.push(path.title, focusOf(book), optionsOf(path.slug).find((o) => o.value === slug)?.label);
    for (const value of wanted) if (!value || !search.includes(value)) fail(slug, `data-search lacks "${value}"`);
  }
});

check("chips are All plus every path, and only All is pressed", (fail) => {
  const chips = elements(main, "button", "data-filter-path").map((b) => [attr(b.tag, "data-filter-path"), text(b.html), attr(b.tag, "aria-pressed")]);
  const [all, ...rest] = chips;
  if (!same(all, ["", "All", "true"])) fail(LIBRARY, `first chip is ${JSON.stringify(all)}`);
  const want = paths.map((p) => [p.slug, p.title, "false"]);
  if (!same(sorted(rest.map(String)), sorted(want.map(String)))) fail(LIBRARY, `chips are ${JSON.stringify(rest)}`);
});

check("finder goals are the paths, and each focus list is that path's books", (fail) => {
  const goalField = elements(main, "fieldset", "data-finder-goals")[0]?.html ?? "";
  const got = options(goalField).map((o) => `${o.value} ${o.label}`);
  if (!same(sorted(got), sorted(paths.map((p) => `${p.slug} ${p.title}`)))) fail(LIBRARY, `goals are [${got}]`);
  if (!same(sorted(goals.map((g) => g.slug)), sorted(paths.map((p) => p.slug)))) fail(LIBRARY, `focus lists for [${goals.map((g) => g.slug)}]`);
  for (const path of paths) {
    const focus = optionsOf(path.slug);
    if (!same(focus.map((o) => o.value), path.books.map((b) => b.slug))) fail(path.slug, `focus options are [${focus.map((o) => o.value)}]`);
    for (const o of focus) if (!o.label) fail(path.slug, `"${o.value}" has no topic`);
    if (new Set(focus.map((o) => o.label)).size !== focus.length) fail(path.slug, "topics are not distinct");
  }
});

check("every goal and focus pair has exactly one correct result", (fail) => {
  const pairs = paths.flatMap((p) => p.books.map((b, i) => ({ path: p, book: b, position: `Book ${i + 1} of ${p.books.length}` })));
  if (results.length !== pairs.length) fail(LIBRARY, `${results.length} results, expected ${pairs.length}`);
  for (const { path, book, position } of pairs) {
    const where = `${path.slug} + ${book.slug}`;
    const found = results.filter((r) => attr(r.tag, "data-goal") === path.slug && attr(r.tag, "data-focus") === book.slug);
    if (found.length !== 1) {
      fail(where, `${found.length} results`);
      continue;
    }
    const { html } = found[0];
    const shown = ["title", "author", "focus"].map((name) => marked(html, `data-result-${name}`));
    const want = [bookTitle.get(book.slug), author.get(book.slug), focusOf(book)];
    if (!same(shown, want)) fail(where, `shows ${JSON.stringify(shown)}, expected ${JSON.stringify(want)}`);
    const hrefs = links(html).map((l) => l.href);
    if (!same(hrefs, [`/books/${book.slug}/`, path.page.url])) fail(where, `links to [${hrefs}]`);
    if (!text(html).includes(position)) fail(where, `lacks "${position}"`);
  }
});

check("CollectionPage and BreadcrumbList match the page", (fail) => {
  const nodes = library ? jsonLd(library) : [];
  const one = (type) => {
    const found = nodes.filter((n) => n["@type"] === type);
    if (found.length !== 1) fail(LIBRARY, `${found.length} ${type} blocks, expected 1`);
    return found[0] ?? {};
  };
  const collection = one("CollectionPage");
  const list = collection.mainEntity ?? {};
  const listed = (list.itemListElement ?? []).map((it) => [it.position, it.url, it.name]);
  const visible = cards.map((c, i) => [i + 1, SITE_URL + headingLink(c.html)?.href, headingLink(c.html)?.text]);
  if (list["@type"] !== "ItemList" || !same(listed, visible)) fail(LIBRARY, `ItemList ${JSON.stringify(listed)} differs from the cards`);
  if (list.numberOfItems !== cards.length) fail(LIBRARY, `numberOfItems ${list.numberOfItems}`);
  if (list.itemListOrder !== "https://schema.org/ItemListUnordered") fail(LIBRARY, `itemListOrder ${list.itemListOrder}`);
  if (collection.url !== SITE_URL + LIBRARY) fail(LIBRARY, `CollectionPage url ${collection.url}`);
  if (collection.name !== text(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "")) fail(LIBRARY, `CollectionPage name "${collection.name}"`);
  if (collection.description !== library?.meta("description")) fail(LIBRARY, "CollectionPage description differs from the meta description");
  if (collection.isPartOf?.["@id"] !== `${SITE_URL}/#website`) fail(LIBRARY, "isPartOf is not the WebSite");

  const crumbs = (one("BreadcrumbList").itemListElement ?? []).map((it) => [it.position, it.item, it.name]);
  const shown = library ? breadcrumb(library) : [];
  if (!same(shown.map((c) => c.name), ["Home", "Books"])) fail(LIBRARY, `breadcrumb is ${shown.map((c) => c.name).join(" > ")}`);
  if (!same(crumbs, shown.map((c, i) => [i + 1, SITE_URL + c.href, c.name]))) fail(LIBRARY, `BreadcrumbList is ${JSON.stringify(crumbs)}`);
  for (const [, url] of [...listed, ...crumbs]) if (unresolved(url, LIBRARY)) fail(LIBRARY, `JSON-LD: ${unresolved(url, LIBRARY)}`);
});

check("metadata and sitemap entry", (fail) => {
  if (library) checkMetadata(library, fail);
  if (!sitemap.has(SITE_URL + LIBRARY)) fail("/sitemap.xml", `missing ${SITE_URL + LIBRARY}`);
});

check("without JavaScript: controls are hidden, cards and path links are not", (fail) => {
  for (const marker of ["data-library-controls", "data-library-empty", "data-finder-controls", "data-finder-goal", "data-finder-result"]) {
    const tags = openTags(marker);
    if (tags.length === 0) fail(LIBRARY, `no [${marker}]`);
    if (!tags.every(isHidden)) fail(LIBRARY, `[${marker}] is not hidden`);
  }
  if ([...cards.map((c) => c.tag), ...openTags("data-no-js")].some(isHidden)) fail(LIBRARY, "a card or [data-no-js] is hidden");
  const fallback = elements(main, "div", "data-no-js")[0]?.html ?? "";
  for (const p of paths) if (!hasLink(fallback, p.page.url)) fail(LIBRARY, `[data-no-js] does not link ${p.page.url}`);
});

check(`only /books/ loads ${SCRIPT}`, (fail) => {
  if (!existsSync(join(root, SCRIPT))) fail(SCRIPT, "file missing");
  for (const page of pages.values())
    if (page.html.includes(`src="${SCRIPT}?v=`) !== (page === library)) fail(page.url, page === library ? "script missing" : "loads the script");
});

check("the homepage and book pages link the library", (fail) => {
  for (const href of [LIBRARY, `${LIBRARY}#finder`]) if (!hasLink(home.main, href)) fail("/", `no link to ${href}`);
  for (const page of bookPages) if (!hasLink(navByLabel(page.main, "Breadcrumb"), LIBRARY)) fail(page.url, `breadcrumb lacks ${LIBRARY}`);
});

finish();
