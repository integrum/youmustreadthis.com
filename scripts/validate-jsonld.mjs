#!/usr/bin/env node
// Validates the JSON-LD structured data on the built homepage (Story 1.5) and the
// BreadcrumbList and author Persons on every book page (Stories 1.11, 1.16) and author page (1.23), read from books/ and authors/ next to the homepage file.
// Usage: node scripts/validate-jsonld.mjs [path/to/index.html]   (default: _site/index.html)
// Exits non-zero on the first failed check.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";

const SITE_URL = "https://youmustreadthis.com";
const CURATOR_ID = `${SITE_URL}/#curator`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const EXPECTED_BOOKS = 10;
const EXPECTED_ISBNS = 10;
const EXPECTED_WIKIDATA = 7; // three books have no Wikidata item
const EXPECTED_OPENLIBRARY = 10;

const file = process.argv[2] ?? "_site/index.html";
const html = readFileSync(file, "utf8");

let passed = 0;
function check(label, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok   ${label}`);
  } catch (err) {
    console.error(`FAIL ${label}\n     ${err.message.split("\n").join("\n     ")}`);
    process.exit(1);
  }
}

const isAbsoluteHttps = (u) => typeof u === "string" && /^https:\/\/[^/]+\//.test(u);
const nonEmpty = (s) => typeof s === "string" && s.trim().length > 0;
const assertCuratorRef = (ref, where) => {
  assert.equal(ref?.["@type"], "Person", `${where}: curator @type`);
  assert.equal(ref?.["@id"], CURATOR_ID, `${where}: curator @id`);
  assert.ok(nonEmpty(ref?.name), `${where}: curator name`);
};

// Extract blocks
const blockRe = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
const raw = [...html.matchAll(blockRe)].map((m) => m[1]);
let blocks = [];
check(`found ${raw.length} application/ld+json blocks in ${file}`, () => {
  assert.ok(raw.length > 0, "no JSON-LD blocks found");
});
check("every block parses as JSON", () => {
  blocks = raw.map((src, i) => {
    try {
      return JSON.parse(src);
    } catch (err) {
      throw new Error(`block ${i}: ${err.message}`);
    }
  });
  for (const b of blocks) assert.equal(b["@context"], "https://schema.org", "@context");
});

// Flatten nodes (top-level objects and @graph members)
const nodes = blocks.flatMap((b) => (Array.isArray(b["@graph"]) ? b["@graph"] : [b]));
const ofType = (t) => nodes.filter((n) => n["@type"] === t);

// AC 4: WebSite + Person
check("WebSite node has @id, name, url, description, publisher, author", () => {
  const sites = ofType("WebSite");
  assert.equal(sites.length, 1, "exactly one WebSite node");
  const w = sites[0];
  assert.equal(w["@id"], WEBSITE_ID);
  assert.ok(nonEmpty(w.name), "name");
  assert.equal(w.url, SITE_URL);
  assert.ok(nonEmpty(w.description), "description");
  assertCuratorRef(w.publisher, "WebSite.publisher");
  assertCuratorRef(w.author, "WebSite.author");
});
check("Person (curator) node has @id, name, url, sameAs[]", () => {
  const people = ofType("Person").filter((p) => p["@id"] === CURATOR_ID);
  assert.equal(people.length, 1, "exactly one top-level curator Person node");
  const p = people[0];
  assert.ok(nonEmpty(p.name), "name");
  assert.match(p.url, /^https:\/\/\S+$/, "url");
  assert.ok(Array.isArray(p.sameAs) && p.sameAs.length > 0, "sameAs array");
  for (const s of p.sameAs) assert.match(s, /^https:\/\//, `sameAs entry ${s}`);
});

// AC 5: ItemList
let list;
check(`ItemList has name, author, itemListOrder, numberOfItems=${EXPECTED_BOOKS}`, () => {
  const lists = ofType("ItemList");
  assert.equal(lists.length, 1, "exactly one ItemList");
  list = lists[0];
  assert.ok(nonEmpty(list.name), "name");
  assertCuratorRef(list.author, "ItemList.author");
  assert.equal(list.itemListOrder, "https://schema.org/ItemListUnordered");
  assert.equal(list.numberOfItems, EXPECTED_BOOKS);
});
check(`ItemList has ${EXPECTED_BOOKS} ListItems with positions 1..${EXPECTED_BOOKS}, url, name`, () => {
  const items = list.itemListElement;
  assert.ok(Array.isArray(items), "itemListElement array");
  assert.equal(items.length, EXPECTED_BOOKS);
  items.forEach((it, i) => {
    assert.equal(it["@type"], "ListItem", `item ${i} @type`);
    assert.equal(it.position, i + 1, `item ${i} position`);
    assert.ok(isAbsoluteHttps(it.url), `item ${i} url`);
    assert.ok(nonEmpty(it.name), `item ${i} name`);
  });
});

// AC 5: Books
const books = ofType("Book");
check(`${EXPECTED_BOOKS} Book nodes with @id=url, name, author Person(s), absolute image`, () => {
  assert.equal(books.length, EXPECTED_BOOKS);
  for (const b of books) {
    assert.ok(isAbsoluteHttps(b.url), `url ${b.url}`);
    assert.equal(b["@id"], b.url, `@id equals url for ${b.url}`);
    assert.ok(nonEmpty(b.name), `name for ${b.url}`);
    if (Array.isArray(b.author)) assert.ok(b.author.length > 1, `single author is not an array for ${b.url}`);
    for (const a of [b.author].flat()) {
      assert.equal(a?.["@type"], "Person", `author @type for ${b.url}`);
      assert.ok(nonEmpty(a.name), `author name for ${b.url}`);
      assert.equal(a.name, a.name.trim(), `author name trimmed for ${b.url}`);
      assert.doesNotMatch(a.name, /[,&]|\b(and|with)\b/, `one name per author Person for ${b.url}`);
    }
    assert.match(b.image, /^https:\/\/youmustreadthis\.com\/img\/[^/]+$/, `image for ${b.url}`);
  }
});
check(`${EXPECTED_ISBNS} Books carry an isbn (ISBN-10 strings)`, () => {
  const withIsbn = books.filter((b) => "isbn" in b);
  assert.equal(withIsbn.length, EXPECTED_ISBNS);
  for (const b of withIsbn) assert.match(b.isbn, /^\d{9}[\dX]$/, `isbn for ${b.url}`);
});
// Story 1.22: each Book points at its own Wikidata item and Open Library work
check(`Book sameAs values are absolute https URLs: ${EXPECTED_WIKIDATA} Wikidata items, ${EXPECTED_OPENLIBRARY} Open Library works`, () => {
  const all = [];
  for (const b of books.filter((b) => "sameAs" in b)) {
    assert.ok(Array.isArray(b.sameAs) && b.sameAs.length > 0, `sameAs array for ${b.url}`);
    for (const u of b.sameAs) {
      assert.ok(isAbsoluteHttps(u), `sameAs is not an absolute https URL for ${b.url}: ${u}`);
      assert.match(
        u,
        /^https:\/\/(www\.wikidata\.org\/wiki\/Q[1-9]\d*|openlibrary\.org\/works\/OL[1-9]\d*W)$/,
        `sameAs is not a Wikidata item or Open Library work for ${b.url}`,
      );
    }
    const hosts = b.sameAs.map((u) => new URL(u).host);
    assert.equal(new Set(hosts).size, hosts.length, `one sameAs per site for ${b.url}`);
    all.push(...b.sameAs);
  }
  assert.equal(new Set(all).size, all.length, "two Books share a sameAs URL");
  assert.equal(all.filter((u) => u.includes("wikidata.org")).length, EXPECTED_WIKIDATA, "Wikidata count");
  assert.equal(all.filter((u) => u.includes("openlibrary.org")).length, EXPECTED_OPENLIBRARY, "Open Library count");
});
check("every Book has a Review by the curator with plain-text body and 5/5 rating", () => {
  for (const b of books) {
    const r = b.review;
    assert.equal(r?.["@type"], "Review", `review for ${b.url}`);
    assertCuratorRef(r.author, `Review.author for ${b.url}`);
    assert.ok(nonEmpty(r.reviewBody), `reviewBody for ${b.url}`);
    assert.doesNotMatch(r.reviewBody, /<[a-z/][^>]*>|\n/i, `reviewBody plain text for ${b.url}`);
    assert.equal(r.reviewRating?.["@type"], "Rating", `Rating for ${b.url}`);
    assert.equal(r.reviewRating.ratingValue, 5, `ratingValue for ${b.url}`);
    assert.equal(r.reviewRating.bestRating, 5, `bestRating for ${b.url}`);
  }
});
check("ItemList urls/names equal Book urls/names in order", () => {
  assert.deepEqual(
    list.itemListElement.map((it) => [it.url, it.name]),
    books.map((b) => [b.url, b.name]),
  );
});
check("each #<slug> book anchor exists as an id in the HTML, in render order", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const anchors = list.itemListElement.map((it) => {
    const u = new URL(it.url);
    if (!u.hash) return null; // book has its own page; no anchor to check
    return u.hash.slice(1);
  });
  for (const a of anchors.filter(Boolean)) assert.ok(ids.includes(a), `id="${a}" missing`);
  const present = anchors.filter(Boolean);
  const order = present.map((a) => ids.indexOf(a));
  assert.deepEqual(order, [...order].sort((x, y) => x - y), "anchor order matches ItemList order");
});

// Story 1.11: book pages
const booksDir = join(dirname(file), "books");
check(`${EXPECTED_BOOKS} book pages each have WebSite, Person, their Book and a Home > book BreadcrumbList`, () => {
  const slugs = readdirSync(booksDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  assert.equal(slugs.length, EXPECTED_BOOKS, "book page count");
  for (const slug of slugs) {
    const page = readFileSync(join(booksDir, slug, "index.html"), "utf8");
    const pageBlocks = [...page.matchAll(blockRe)].map((m) => JSON.parse(m[1]));
    for (const b of pageBlocks) assert.equal(b["@context"], "https://schema.org", `${slug}: @context`);
    const pageNodes = pageBlocks.flatMap((b) => b["@graph"] ?? [b]);
    assert.deepEqual(pageNodes.map((n) => n["@type"]), ["WebSite", "Person", "Book", "BreadcrumbList"], `${slug}: node types`);
    const canonical = page.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(canonical, `${SITE_URL}/books/${slug}/`, `${slug}: canonical`);
    const book = books.find((b) => b.url === canonical);
    assert.ok(book, `${slug}: no homepage Book with this url`);
    assert.deepEqual(pageNodes[2], book, `${slug}: Book differs from the homepage's`);
    // Story 1.16: the Person names, in order, are the visible byline without its separators
    const byline = page.match(/<\/h1>\s*<p\b[^>]*>\s*by ([\s\S]*?)<\/p>/)?.[1].replace(/<[^>]*>/g, "");
    assert.ok(nonEmpty(byline), `${slug}: visible byline`);
    assert.deepEqual(
      [book.author].flat().map((a) => a.name),
      byline.split(/,|&amp;|&|\band\b|\bwith\b/).map((name) => name.trim()).filter(Boolean),
      `${slug}: author Persons differ from the byline`,
    );
    assert.deepEqual(
      pageNodes[3].itemListElement,
      [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: book.name, item: canonical },
      ],
      `${slug}: BreadcrumbList`,
    );
  }
});

// Story 1.23: author pages
check("every author page has WebSite, Person, the Person of its Books and a Home > Books > author BreadcrumbList", () => {
  const authorsDir = join(dirname(file), "authors");
  const credits = new Map(); // Person @id -> that Person in each Book
  for (const a of books.flatMap((b) => [b.author].flat())) credits.set(a["@id"], [...(credits.get(a["@id"]) ?? []), a]);
  const slugs = readdirSync(authorsDir);
  assert.deepEqual(slugs.map((slug) => `${SITE_URL}/authors/${slug}/#person`).sort(), [...credits.keys()].sort(), "author pages differ from the Books' authors");
  for (const slug of slugs) {
    const page = readFileSync(join(authorsDir, slug, "index.html"), "utf8");
    const pageBlocks = [...page.matchAll(blockRe)].map((m) => JSON.parse(m[1]));
    for (const b of pageBlocks) assert.equal(b["@context"], "https://schema.org", `${slug}: @context`);
    const pageNodes = pageBlocks.flatMap((b) => b["@graph"] ?? [b]);
    assert.deepEqual(pageNodes.map((n) => n["@type"]), ["WebSite", "Person", "Person", "BreadcrumbList"], `${slug}: node types`);
    const url = `${SITE_URL}/authors/${slug}/`;
    assert.equal(page.match(/<link rel="canonical" href="([^"]+)"/)?.[1], url, `${slug}: canonical`);
    const { name, alternateName = [], ...person } = pageNodes[2];
    assert.deepEqual(person, { "@context": "https://schema.org", "@type": "Person", "@id": `${url}#person`, url }, `${slug}: Person`);
    assert.ok(nonEmpty(name), `${slug}: Person name`);
    // A Book keeps the name its byline uses, so a second form of it must be an alternateName here.
    for (const credit of credits.get(person["@id"])) {
      assert.equal(credit.url, url, `${slug}: url of the Book's Person`);
      assert.ok([name, ...alternateName].includes(credit.name), `${slug}: a Book names this Person "${credit.name}"`);
    }
    assert.deepEqual(
      pageNodes[3].itemListElement.map((it) => [it.position, it.name, it.item]),
      [[1, "Home", `${SITE_URL}/`], [2, "Books", `${SITE_URL}/books/`], [3, name, url]],
      `${slug}: BreadcrumbList`,
    );
  }
});

console.log(`\n${passed} checks passed`);
