#!/usr/bin/env node
// Validates the reading paths and every internal link in the built site (Story 2.8).
// Usage: node scripts/validate-paths.mjs [site/dir]   (default: _site)
// Paths and books are discovered from the build. Runs every check, then exits non-zero if any failed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  IMAGE_CDN, SITE_URL, attr, authorPages, bookPages, bookTitle, breadcrumb, byline, check, checkBookMetadata, checkMetadata, covers, decode, finish, hasLink, headingLink, home, items,
  jsonLd, links, navByLabel, pages, pathPages, paths, root, same, sitemap, slugOf, text, unresolved,
} from "./built-site.mjs";
import { KEY as INDEXNOW_KEY } from "./netlify-plugin-indexnow/submit.js";

const PATHS_RANGE = [3, 4];
const BOOKS_RANGE = [3, 8];
const index = pages.get("/paths/");

// A JPEG's pixel size, from its start-of-frame segment.
function jpegSize(file) {
  for (let at = 2; at < file.length; at += 2 + file.readUInt16BE(at + 2)) {
    const marker = file[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { width: file.readUInt16BE(at + 7), height: file.readUInt16BE(at + 5) };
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

check("each book page links every other book, with previous and next in homepage order (Story 1.8)", (fail) => {
  // Homepage order: the book title headings, top to bottom.
  const order = [...home.main.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)]
    .map((m) => links(m[1])[0]?.href?.match(/^\/books\/([^/]+)\/$/)?.[1])
    .filter(Boolean);
  if (!same([...order].sort(), bookPages.map(slugOf).sort())) fail("/", `homepage lists [${order}], not every book page`);
  for (const page of bookPages) {
    const slug = slugOf(page);
    const others = order.filter((s) => s !== slug);
    const more = items(page.main, "more-book");
    if (!same(more.map((m) => m.slug), others)) fail(page.url, `more books are [${more.map((m) => m.slug)}], expected [${others}]`);
    for (const m of more) {
      const link = links(m.html)[0];
      if (link?.href !== `/books/${m.slug}/` || link.text !== bookTitle.get(m.slug))
        fail(page.url, `"${m.slug}" link is "${link?.text}" (${link?.href})`);
      if (covers(m.html).length !== 1) fail(page.url, `"${m.slug}" has no cover`);
    }
    const at = order.indexOf(slug);
    const nav = navByLabel(page.main, "Previous and next book");
    for (const [rel, want] of [["prev", order[at - 1]], ["next", order[at + 1]]]) {
      const got = nav.match(new RegExp(`<a\\b[^>]*\\sdata-book-nav="${rel}"[^>]*>`))?.[0];
      const href = got && attr(got, "href");
      if (href !== (want && `/books/${want}/`)) fail(page.url, `${rel} link is ${href}, expected ${want ?? "none"}`);
    }
  }
});

check("the homepage groups every book once, under its first path and in that path's order (Story 2.3)", (fail) => {
  const pathOrder = items(index?.main ?? "", "path-card").map((c) => c.slug);
  const seen = new Set();
  const want = pathOrder.map((slug) => {
    const path = paths.find((p) => p.slug === slug);
    const books = (path?.books ?? []).map((b) => b.slug).filter((b) => !seen.has(b));
    books.forEach((b) => seen.add(b));
    return { slug, title: path?.title, books };
  }).filter((g) => g.books.length);
  const got = [...home.main.matchAll(/<section\b[^>]*\sdata-book-group="([^"]*)"[^>]*>([\s\S]*?)<\/section>/g)].map(([, slug, html]) => ({
    slug,
    title: text(html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? ""),
    books: [...html.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => links(m[1])[0]?.href?.split("/")[2]),
  }));
  if (!same(got, want)) fail("/", `groups are ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
});

check("path and index JSON-LD match the visible lists and breadcrumbs", (fail) => {
  const listed = [
    ...paths.map((p) => ({ page: p.page, visible: p.books.map((b) => headingLink(b.html)) })),
    ...(index ? [{ page: index, visible: items(index.main, "path-card").map((c) => headingLink(c.html)) }] : []),
  ];
  for (const { page, visible } of listed) {
    let nodes;
    try {
      nodes = jsonLd(page);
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
      const shown = breadcrumb(page);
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

check("each path page links every other path, with its description, and /paths/ (Story 1.18)", (fail) => {
  // The index cards give the order; the index check above makes sure they are complete.
  const order = items(index?.main ?? "", "path-card").map((c) => c.slug);
  for (const { page, slug } of paths) {
    const others = items(page.main, "other-path");
    const want = order.filter((s) => s !== slug);
    if (!same(others.map((o) => o.slug), want)) fail(page.url, `other paths are [${others.map((o) => o.slug)}], expected [${want}]`);
    for (const other of others) {
      const target = paths.find((p) => p.slug === other.slug);
      const link = headingLink(other.html);
      if (!target || link?.href !== target.page.url || link.text !== target.title) fail(page.url, `"${other.slug}" link is "${link?.text}" (${link?.href})`);
      const description = text(other.html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "");
      if (!description || description !== target?.page.meta("description")) fail(page.url, `"${other.slug}" description is "${description}"`);
    }
    // Outside the breadcrumb, so a reader who finishes the path finds it.
    if (!links(page.main).some((l) => l.href === "/paths/" && l.text === "See all reading paths")) fail(page.url, "no link to /paths/ after the books");
  }
});

// Story 1.23: author pages
const nameOf = (page) => text(page?.main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "").replace(/^Books by /, "");
check(`${authorPages.length} author pages: each lists exactly the books that link to it, with cover, title and metadata`, (fail) => {
  const linked = new Map(); // author page URL -> book slugs, from the book pages' bylines
  for (const page of bookPages) {
    const html = page.main.match(/<\/h1>\s*<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
    const names = byline(page).split(/,|&|\band\b|\bwith\b/).map((name) => name.trim()).filter(Boolean);
    if (!names.length || !same(links(html).map((l) => l.text), names)) fail(page.url, `byline links [${links(html).map((l) => l.text)}], expected [${names}]`);
    for (const { href } of links(html)) linked.set(href, [...(linked.get(href) ?? []), slugOf(page)]);
  }
  const [got, want] = [authorPages.map((p) => p.url).sort(), [...linked.keys()].sort()];
  if (!want.length || !same(got, want)) fail("/authors/", `pages are [${got}], bylines link [${want}]`);

  for (const page of authorPages) {
    const shown = items(page.main, "author-book");
    if (!same(shown.map((b) => b.slug).sort(), (linked.get(page.url) ?? []).sort())) fail(page.url, `lists [${shown.map((b) => b.slug)}], expected [${linked.get(page.url)}]`);
    const description = page.meta("description") ?? "";
    for (const b of shown) {
      const link = headingLink(b.html);
      if (link?.href !== `/books/${b.slug}/` || link.text !== bookTitle.get(b.slug)) fail(page.url, `"${b.slug}" link is "${link?.text}" (${link?.href})`);
      if (covers(b.html).length !== 1) fail(page.url, `"${b.slug}" has no cover`);
    }
    // jekyll-seo-tag curls the apostrophes in a description.
    if (!shown.some((b) => description.replaceAll("’", "'").includes(bookTitle.get(b.slug).split(":")[0].replaceAll("’", "'")))) fail(page.url, `description names no book: "${description}"`);
    if (!nameOf(page) || !page.title.includes(nameOf(page)) || !description.includes(nameOf(page))) fail(page.url, "title or description lacks the author's name");
    checkMetadata(page, fail);
    const lastmod = sitemap.get(SITE_URL + page.url);
    if (!(Date.parse(lastmod) <= Date.now())) fail(page.url, `sitemap <lastmod> is "${lastmod}"`);
    if (!hasLink(pages.get("/404.html").main, page.url)) fail("/404.html", `no link to ${page.url}`);
  }
});

check("path and index metadata: title, description, canonical, og:type", (fail) => {
  for (const page of [index, ...pathPages].filter(Boolean)) checkMetadata(page, fail);
});

check(`all ${bookPages.length} book pages: title, description and their social copies fit a search result`, (fail) => {
  for (const page of bookPages) checkBookMetadata(page, fail);
});

check(`all ${bookPages.length} book pages share as a large card of their own cover; the homepage keeps its card`, (fail) => {
  const checkCard = (page, image) => {
    const card = page.meta("twitter:card");
    if (card !== "summary_large_image") fail(page.url, `twitter:card is "${card}"`);
    if (page.meta("twitter:image") !== image) fail(page.url, `twitter:image is "${page.meta("twitter:image")}", expected "${image}"`);
    const broken = unresolved(image, page.url);
    if (broken) fail(page.url, broken);
  };
  for (const page of bookPages) {
    // The page's own cover comes first; production builds wrap its file in an image CDN URL.
    const src = new URL(attr(covers(page.main)[0] ?? "", "src") ?? "", SITE_URL);
    checkCard(page, SITE_URL + (src.pathname === IMAGE_CDN ? src.searchParams.get("url") : src.pathname));
  }
  checkCard(home, `${SITE_URL}/img/social-card.png`);
});

check("/books/, /paths/ and every path share as a large card of their own image", (fail) => {
  const used = new Map();
  for (const page of [pages.get("/books/"), index, ...pathPages]) {
    const image = page.meta("og:image") ?? "";
    if (!image.startsWith(`${SITE_URL}/img/social/`)) {
      fail(page.url, `og:image is "${image}"`);
      continue;
    }
    if (used.has(image)) fail(page.url, `og:image also used by ${used.get(image)}`);
    used.set(image, page.url);
    if (page.meta("twitter:image") !== image) fail(page.url, `twitter:image is "${page.meta("twitter:image")}"`);
    if (page.meta("twitter:card") !== "summary_large_image") fail(page.url, `twitter:card is "${page.meta("twitter:card")}"`);
    if (!page.meta("og:image:alt")) fail(page.url, "no og:image:alt");
    const broken = unresolved(image, page.url);
    if (broken) {
      fail(page.url, broken);
      continue;
    }
    const file = readFileSync(join(root, new URL(image).pathname));
    if (file.length > 300_000) fail(page.url, `${image} is ${file.length} bytes`);
    const size = jpegSize(file);
    const meta = { width: Number(page.meta("og:image:width")), height: Number(page.meta("og:image:height")) };
    if (!same(size, meta)) fail(page.url, `og:image size is ${JSON.stringify(meta)}, the file's is ${JSON.stringify(size)}`);
  }
});

check("sitemap.xml lists the index and every path", (fail) => {
  for (const url of ["/paths/", ...pathPages.map((p) => p.url)]) if (!sitemap.has(SITE_URL + url)) fail("/sitemap.xml", `missing ${SITE_URL + url}`);
});

check("sitemap.xml has a <lastmod> for /books/, /paths/ and every book and path (Story 1.17)", (fail) => {
  for (const url of ["/books/", "/paths/", ...bookPages.map((p) => p.url), ...pathPages.map((p) => p.url)]) {
    const lastmod = sitemap.get(SITE_URL + url);
    if (!lastmod) fail(url, "no <lastmod>");
    else if (!(Date.parse(lastmod) <= Date.now())) fail(url, `<lastmod> "${lastmod}" is not a past date`);
  }
});

check("the homepage body links the index and every path", (fail) => {
  for (const url of ["/paths/", ...pathPages.map((p) => p.url)]) if (!hasLink(home.main, url)) fail("/", `no link to ${url}`);
});

check(`all ${pages.size} pages have the main nav and footer links`, (fail) => {
  for (const page of pages.values()) {
    const main = navByLabel(page.html, "Main");
    for (const href of ["/books/", "/books/#finder", "/paths/"]) if (!hasLink(main, href)) fail(page.url, `main nav lacks ${href}`);
    const footer = navByLabel(page.html, "Footer");
    for (const href of ["/books/", "/paths/"]) if (!hasLink(footer, href)) fail(page.url, `footer lacks ${href}`);
  }
});

check("404.html is noindex, not in the sitemap, and links the homepage and every book (Story 1.9)", (fail) => {
  const page = pages.get("/404.html");
  if (!page) return fail("/404.html", "page missing");
  if (page.meta("robots") !== "noindex") fail(page.url, `robots is "${page.meta("robots")}"`);
  for (const url of sitemap.keys()) if (/\/404(\.html|\/)?$/.test(url)) fail("/sitemap.xml", `lists ${url}`);
  for (const url of ["/", ...bookPages.map((p) => p.url)]) if (!hasLink(page.main, url)) fail(page.url, `no link to ${url}`);
  // It is served at any depth, so a page-relative URL would break.
  for (const m of page.html.matchAll(/\s(?:href|src)="([^"]*)"/g))
    if (!/^(\/|#|https?:)/.test(m[1])) fail(page.url, `relative URL "${m[1]}"`);
  for (const other of pages.values()) if (other !== page && other.meta("robots")) fail(other.url, "unexpected robots meta");
});

check("llms.txt lists /books/, /paths/, every book, every author and every path with its books in order (Story 1.20)", (fail) => {
  const file = join(root, "llms.txt");
  if (!existsSync(file)) return fail("/llms.txt", "file missing");
  const [head, ...sections] = readFileSync(file, "utf8").split(/^## /m);
  if (!/^# You Must Read This\n\n> \S.*\n\n$/.test(head)) fail("/llms.txt", `does not start with the site name and a one-line summary: ${JSON.stringify(head)}`);
  const entry = (title, url, notes) => `[${title}](${SITE_URL}${url}): ${notes}`;
  const compare = (name, want) => {
    const body = sections.find((s) => s.startsWith(`${name}\n`));
    if (!body) return fail("/llms.txt", `no "${name}" section`);
    const got = body.split("\n").slice(1).filter((line) => line.trim());
    for (const line of want) if (!got.includes(line)) fail("/llms.txt", `"${name}" lacks: ${line}`);
    for (const line of got) if (!want.includes(line)) fail("/llms.txt", `"${name}" has an unexpected line: ${line}`);
    if (got.length === want.length && got.every((line) => want.includes(line)) && !same(got, want)) fail("/llms.txt", `"${name}" is out of order`);
  };

  compare("Browse", ["/books/", "/paths/"].map((url) => {
    const page = pages.get(url);
    return `- ${entry(text(page.main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]), url, page.meta("description"))}`;
  }));

  // A book's summary is its topic in each path, which the finder on /books/ shows as its answers.
  const order = items(index?.main ?? "", "path-card").map((c) => c.slug);
  const topics = new Map(bookPages.map((p) => [slugOf(p), []]));
  for (const slug of order)
    for (const m of pages.get("/books/").main.matchAll(new RegExp(`name="focus-${slug}" value="([^"]*)"[^>]*>([\\s\\S]*?)</label>`, "g")))
      if (!topics.get(m[1])?.includes(text(m[2]))) topics.get(m[1])?.push(text(m[2]));
  compare("Books", items(pages.get("/books/").main, "library-book").map(({ slug }) => {
    if (!topics.get(slug).length) fail("/llms.txt", `"${slug}" has no summary`);
    return `- ${entry(bookTitle.get(slug), `/books/${slug}/`, `by ${byline(pages.get(`/books/${slug}/`))}. ${topics.get(slug).join("; ")}`)}`;
  }));

  // In the order the 404 page lists them.
  compare("Authors", items(pages.get("/404.html").main, "author").map(({ slug }) => {
    const page = pages.get(`/authors/${slug}/`);
    return `- ${entry(nameOf(page), page.url, items(page.main, "author-book").map((b) => bookTitle.get(b.slug)).join("; "))}`;
  }));

  compare("Reading paths", order.flatMap((slug) => {
    const { page, title, books } = paths.find((p) => p.slug === slug);
    return [
      `- ${entry(title, page.url, page.meta("description"))}`,
      ...books.map((b, i) => {
        const focus = text(b.html.match(/<p\b[^>]*\sdata-focus[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "");
        return `  ${i + 1}. ${entry(bookTitle.get(b.slug), `/books/${b.slug}/`, focus)}`;
      }),
    ];
  }));
});

check("feed.xml is an Atom feed of every book, and every page links it (Story 1.15)", (fail) => {
  for (const page of pages.values()) {
    const tags = [...page.html.matchAll(/<link\b[^>]*type="application\/atom\+xml"[^>]*>/g)].map((m) => m[0]);
    if (tags.length !== 1 || attr(tags[0], "rel") !== "alternate" || attr(tags[0], "title") !== "You Must Read This" || attr(tags[0], "href") !== "/feed.xml")
      fail(page.url, `feed link is ${JSON.stringify(tags)}`);
  }
  const file = join(root, "feed.xml");
  if (!existsSync(file)) return fail("/feed.xml", "file missing");
  const [head, ...entries] = readFileSync(file, "utf8").split("<entry>");
  if (!head.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"')) fail("/feed.xml", "does not start as an Atom feed");
  const all = (xml, name) => [...xml.matchAll(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "g"))].map((m) => decode(m[1]));
  const linkTo = (xml, rel) => attr(xml.match(new RegExp(`<link rel="${rel}"[^>]*>`))?.[0] ?? "", "href");
  const isPast = (date) => /^\d{4}-\d\d-\d\dT[\d:]{8}(Z|[+-]\d\d:\d\d)$/.test(date) && Date.parse(date) <= Date.now();
  if (linkTo(head, "self") !== `${SITE_URL}/feed.xml`) fail("/feed.xml", `self link is "${linkTo(head, "self")}"`);

  const got = entries.map((entry) => linkTo(entry, "alternate"));
  const want = items(pages.get("/books/").main, "library-book").map(({ slug }) => pages.get(`/books/${slug}/`).canonical);
  if (!want.length || !same(got, want)) fail("/feed.xml", `lists [${got}], expected [${want}]`);
  for (const entry of entries) {
    const url = linkTo(entry, "alternate");
    const page = pages.get(url?.replace(SITE_URL, ""));
    if (!page) continue; // reported above
    const book = jsonLd(page).find((n) => n["@type"] === "Book");
    const expected = {
      id: [url],
      title: [bookTitle.get(slugOf(page))],
      name: [book.author].flat().map((a) => a.name),
      summary: [book.review.reviewBody],
    };
    for (const [name, values] of Object.entries(expected))
      if (!values.every(Boolean) || !same(all(entry, name), values)) fail("/feed.xml", `${url}: <${name}> is ${JSON.stringify(all(entry, name))}, expected ${JSON.stringify(values)}`);
    const [[published], [updated]] = [all(entry, "published"), all(entry, "updated")];
    if (!isPast(published) || !isPast(updated) || Date.parse(published) > Date.parse(updated)) fail("/feed.xml", `${url}: published "${published}", updated "${updated}"`);
  }
  const newest = Math.max(...entries.map((entry) => Date.parse(all(entry, "updated")[0])));
  if (Date.parse(all(head, "updated")[0]) !== newest) fail("/feed.xml", `<updated> is "${all(head, "updated")[0]}", not the newest entry's`);
});

// /assets/* is cached for a week (netlify.toml), so an unversioned URL would outlive a deploy.
check("every /assets/ URL carries a build version", (fail) => {
  for (const page of pages.values())
    for (const m of page.html.matchAll(/\s(?:href|src)="(\/assets\/[^"]*)"/g))
      if (!/\?v=\d+$/.test(m[1])) fail(page.url, `unversioned "${m[1]}"`);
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

// Production builds serve covers through Netlify Image CDN; other builds use the original files.
const viaCdn = covers(home.main).some((tag) => attr(tag, "srcset"));
check(`every cover has its size and ${viaCdn ? "a WebP srcset from the image CDN" : "its original file (not a production build)"}`, (fail) => {
  for (const page of pages.values()) {
    for (const tag of covers(page.html)) {
      const src = attr(tag, "src");
      const width = Number(attr(tag, "width"));
      if (!width || !Number(attr(tag, "height"))) fail(page.url, `no width or height: ${tag}`);
      if (!viaCdn) {
        if (!/^\/img\/[^/]+$/.test(src) || attr(tag, "srcset")) fail(page.url, `not the original file: ${tag}`);
        continue;
      }
      if (!attr(tag, "sizes")) fail(page.url, `no sizes: ${tag}`);
      const candidates = (attr(tag, "srcset") ?? "").split(", ").map((c) => c.split(" "));
      if (!candidates.some(([url]) => url === src)) fail(page.url, `src is not in srcset: ${tag}`);
      const file = new URL(src, SITE_URL).searchParams.get("url");
      let last = 0;
      for (const [url, descriptor] of candidates) {
        const u = new URL(url, SITE_URL);
        const w = Number(u.searchParams.get("w"));
        if (u.pathname !== IMAGE_CDN || u.searchParams.get("fm") !== "webp" || !file?.startsWith("/img/") || u.searchParams.get("url") !== file)
          fail(page.url, `unexpected srcset URL ${url}`);
        // The CDN never enlarges, so a descriptor above the original width would be false.
        if (descriptor !== `${w}w` || w <= last || w > width) fail(page.url, `bad srcset width ${descriptor} for ${url}`);
        last = w;
        if (unresolved(url, page.url)) fail(page.url, unresolved(url, page.url));
      }
    }
  }
});

check("the IndexNow key file is served at the site root", () => {
  const served = readFileSync(join(root, `${INDEXNOW_KEY}.txt`), "utf8").trim();
  if (served !== INDEXNOW_KEY) throw new Error(`/${INDEXNOW_KEY}.txt holds "${served}"`);
});

finish();
