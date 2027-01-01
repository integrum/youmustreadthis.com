// Run with "npm run test:indexnow". Nothing here reaches the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ENDPOINT, KEY, submitSitemap } from "./submit.js";

const SITEMAP =
  "<urlset><url><loc>https://youmustreadthis.com/</loc></url>\n<url>\n<loc>https://youmustreadthis.com/books/nvc/</loc>\n</url></urlset>";

async function run(t, { context = "production", sitemap = SITEMAP, respond = () => ({ ok: true, status: 200 }) } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "indexnow-"));
  t.after(() => rmSync(dir, { recursive: true }));
  if (sitemap !== null) writeFileSync(join(dir, "sitemap.xml"), sitemap);
  const requests = [];
  const logs = [];
  const warnings = [];
  await submitSitemap(dir, {
    context,
    fetch: async (url, options) => {
      requests.push({ url, ...options });
      return respond();
    },
    log: { log: (m) => logs.push(m), warn: (m) => warnings.push(m) },
  });
  return { requests, logs, warnings };
}

test("the key file at the repo root holds the key", () => {
  assert.equal(readFileSync(new URL(`../../${KEY}.txt`, import.meta.url), "utf8").trim(), KEY);
});

test("a production deploy submits the sitemap's URLs and logs the response code", async (t) => {
  const { requests, logs, warnings } = await run(t);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, ENDPOINT);
  assert.equal(requests[0].method, "POST");
  assert.deepEqual(JSON.parse(requests[0].body), {
    host: "youmustreadthis.com",
    key: KEY,
    keyLocation: `https://youmustreadthis.com/${KEY}.txt`,
    urlList: ["https://youmustreadthis.com/", "https://youmustreadthis.com/books/nvc/"],
  });
  assert.deepEqual(logs, ["IndexNow: HTTP 200 for 2 URLs"]);
  assert.deepEqual(warnings, []);
});

for (const context of ["deploy-preview", "branch-deploy", "dev", ""]) {
  test(`context "${context}" submits nothing`, async (t) => {
    assert.deepEqual((await run(t, { context })).requests, []);
  });
}

const failures = {
  "an error status": [{ respond: () => ({ ok: false, status: 403 }) }, /HTTP 403/],
  "a network error": [{ respond: () => { throw new TypeError("fetch failed", { cause: new Error("ENOTFOUND") }); } }, /ENOTFOUND/],
  "a missing sitemap": [{ sitemap: null }, /ENOENT/],
  "an empty sitemap": [{ sitemap: "<urlset></urlset>" }, /no URLs/],
};
for (const [name, [options, message]] of Object.entries(failures)) {
  test(`${name} logs a warning and does not throw`, async (t) => {
    const { warnings } = await run(t, options);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], message);
  });
}
