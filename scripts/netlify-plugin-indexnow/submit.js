import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const ENDPOINT = "https://api.indexnow.org/indexnow";
export const HOST = "youmustreadthis.com";
// Public by design: IndexNow checks it against https://youmustreadthis.com/<key>.txt (repo root).
export const KEY = "46843dddcba386c52be20aac7d637764";
const TIMEOUT_MS = 10_000;

// Submits every URL in the built sitemap to IndexNow, on production deploys only.
// Never throws: a failure is logged as a warning, so it cannot fail a build or deploy.
export async function submitSitemap(publishDir, { context = process.env.CONTEXT, fetch = globalThis.fetch, log = console } = {}) {
  if (context !== "production") {
    log.log(`IndexNow: skipped (deploy context is "${context}", not production)`);
    return;
  }
  try {
    const xml = await readFile(join(publishDir, "sitemap.xml"), "utf8");
    const urlList = [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => m[1].replaceAll("&amp;", "&"));
    if (urlList.length === 0) throw new Error("no URLs in sitemap.xml");
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const result = `HTTP ${response.status} for ${urlList.length} URLs`;
    if (response.ok) log.log(`IndexNow: ${result}`);
    else log.warn(`WARNING: IndexNow submission failed: ${result}`);
  } catch (err) {
    log.warn(`WARNING: IndexNow submission failed: ${err.message}${err.cause ? ` (${err.cause.message})` : ""}`);
  }
}
