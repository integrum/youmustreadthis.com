// Requests every external link in a built site and reports the broken ones with the pages they appear on.
//   npm run check:links                                       (checks _site)
//   node scripts/links/check.mjs <site dir> <config file>
// It needs the network, so it has its own workflow (.github/workflows/links.yml) apart from the validators.
//
// config.json holds the timings and the hosts that refuse bots. A refusal, error or timeout from one of those is a
// warning, because it says nothing about the link; 404 and 410 are answers about the page, so they fail on any host.
// Those hosts get GET only: Amazon answers HEAD with 200 even for a product that does not exist. `challenge` is a
// pattern in the body of a page a host sends to bots with status 200, which is a warning too.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { SITE_URL, decode, jsonLd, pages, root } from "../built-site.mjs";

const config = JSON.parse(readFileSync(process.argv[3] ?? new URL("config.json", import.meta.url), "utf8"));
const HEADERS = { "user-agent": "Mozilla/5.0 (compatible; link-check/1.0)", accept: "text/html,*/*;q=0.8" };
const GONE = [404, 410];
const TRANSIENT = [408, 425, 429, 500, 502, 503, 504];
const MAX_RETRY_AFTER_MS = 15000;
const PAGES_SHOWN = 5;

// Collect: URL -> the pages it is on
const found = new Map();
const invalid = new Map();
const note = (map, key, page) => map.set(key, (map.get(key) ?? new Set()).add(page));
function add(href, page) {
  if (!/^\s*(https?:)?\/\//i.test(href)) return;
  let url;
  try {
    url = new URL(href.trim(), SITE_URL);
  } catch {
    return note(invalid, href, page);
  }
  if (url.host === new URL(SITE_URL).host) return; // validate-paths.mjs checks internal links
  url.hash = "";
  note(found, url.href, page);
}

const TAG = /<[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const URL_ATTRIBUTE = /\s(href|src|srcset|action|poster|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
function addMarkup(html, page) {
  for (const [tag] of html.matchAll(TAG)) {
    if (/\srel=["'](preconnect|dns-prefetch)["']/i.test(tag)) continue; // a host, not a page
    for (const [, name, double, single] of tag.matchAll(URL_ATTRIBUTE)) {
      const value = decode(double ?? single);
      const urls = name.toLowerCase() === "srcset" ? value.split(/,\s+/).map((c) => c.trim().split(/\s+/)[0]) : [value];
      for (const url of urls) add(url, page);
    }
  }
}
// JSON-LD is where the Open Library and Wikidata records are. schema.org URLs there are vocabulary, not links.
function addData(value, page) {
  if (typeof value === "string") {
    if (/^https?:\/\/\S+$/.test(value) && !/^https?:\/\/schema\.org(\/|$)/.test(value)) add(value, page);
  } else if (value && typeof value === "object") {
    for (const inner of Object.values(value)) addData(inner, page);
  }
}
for (const page of pages.values()) {
  addMarkup(page.html, page.url);
  addData(jsonLd(page), page.url);
}
const read = (name) => (existsSync(join(root, name)) ? readFileSync(join(root, name), "utf8") : "");
const feed = read("feed.xml");
addMarkup(feed, "/feed.xml");
addMarkup(decode(feed), "/feed.xml"); // entries hold escaped HTML
for (const [, url] of feed.matchAll(/<uri>\s*(.*?)\s*<\/uri>/g)) add(decode(url), "/feed.xml");
for (const [, url] of read("llms.txt").matchAll(/\]\((\S+?)\)/g)) add(url, "/llms.txt");

// Request
function botBlocker(url) {
  const { hostname } = new URL(url);
  const host = Object.keys(config.botBlockingHosts).find((h) => hostname === h || hostname.endsWith(`.${h}`));
  return host && config.botBlockingHosts[host];
}
async function request(method, url) {
  try {
    const response = await fetch(url, { method, headers: HEADERS, signal: AbortSignal.timeout(config.timeoutMs) });
    const { challenge } = botBlocker(response.url || url) ?? {};
    let challenged = false;
    if (challenge && method === "GET" && response.ok) challenged = new RegExp(challenge).test(await response.text());
    else await response.body?.cancel();
    return {
      ok: response.ok && !challenged,
      status: response.status,
      reason: `HTTP ${response.status}${challenged ? " with a captcha page" : ""}`,
      url: response.url || url,
      retryAfterMs: Number(response.headers.get("retry-after")) * 1000 || 0,
    };
  } catch (err) {
    const reason = err.name === "TimeoutError" ? `no answer in ${config.timeoutMs / 1000}s` : (err.cause?.code ?? err.cause?.message ?? err.message);
    return { ok: false, reason, url, retryAfterMs: 0 };
  }
}
// Hosts that left a link unanswered after every retry. Their other links get one try each until one answers, so an
// outage is reported in about a minute.
const down = new Set();
async function checkLink(url) {
  const { host } = new URL(url);
  let result = botBlocker(url) ? undefined : await request("HEAD", url);
  if (result?.ok && !botBlocker(result.url)) return { ...result, level: "ok" };
  for (let attempt = 1; ; attempt += 1) {
    result = await request("GET", url);
    const answered = result.status !== undefined;
    if (answered) down.delete(host);
    if (result.ok) return { ...result, level: "ok" };
    if ((botBlocker(url) ?? botBlocker(result.url)) && !GONE.includes(result.status)) return { ...result, level: "warning" };
    if (answered && !TRANSIENT.includes(result.status)) return { ...result, level: "error" };
    if (attempt >= config.attempts || (!answered && down.has(host))) {
      if (!answered) down.add(host);
      return { ...result, level: "error" };
    }
    await sleep(Math.min(Math.max(result.retryAfterMs, config.retryDelayMs * attempt), MAX_RETRY_AFTER_MS));
  }
}

// Hosts run side by side, each with at most `perHost` requests at a time. A host in `spacingMs` stops answering after a
// burst, so its links go one by one with that pause between them.
const queues = Map.groupBy([...found.keys()].sort(), (url) => new URL(url).host);
const results = new Map();
await Promise.all(
  [...queues].flatMap(([host, queue]) => {
    const spacing = config.spacingMs?.[host];
    return Array.from({ length: spacing ? 1 : config.perHost }, async () => {
      while (queue.length) {
        const url = queue.shift();
        results.set(url, await checkLink(url));
        if (spacing && queue.length) await sleep(spacing);
      }
    });
  }),
);

// Report; on GitHub the lines are also annotations on the run
const on = (set) => {
  const list = [...set].sort();
  const more = list.length - PAGES_SHOWN;
  return `on ${list.slice(0, PAGES_SHOWN).join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
};
const print = (level, url, reason, where) => {
  const message = `${url} (${reason}) ${on(where)}`;
  if (process.env.GITHUB_ACTIONS) console.log(`::${level}::${message.replace(/%/g, "%25")}`);
  else console.log(`${level === "error" ? "FAIL" : "warn"} ${message}`);
};
const at = (level) => [...results].filter(([, r]) => r.level === level).sort(([a], [b]) => (a < b ? -1 : 1));
for (const [url, r] of at("warning")) print("warning", url, `${r.reason}; this host blocks bots, check it by hand`, found.get(url));
for (const [url, r] of at("error")) print("error", url, r.reason, found.get(url));
for (const [href, where] of invalid) print("error", href, "invalid URL", where);

const broken = at("error").length + invalid.size;
console.log(`\n${found.size + invalid.size} external links: ${at("ok").length} ok, ${at("warning").length} warnings, ${broken} broken`);
if (broken) process.exit(1);
