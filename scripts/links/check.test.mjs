// Run with "npm run test:links". Only a server on this machine is requested.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("check.mjs", import.meta.url));

// Builds a site from { file: content }, with HOST standing for a server that answers with `respond(request, count)`.
async function run(t, files, respond, { blocked = false, spacing = 0 } = {}) {
  const seen = [];
  const server = createServer((req, res) => {
    seen.push(`${req.method} ${req.url}`);
    const answer = respond(req, seen.filter((s) => s.endsWith(` ${req.url}`)).length);
    if (answer === null) return; // never answers
    const [status, headers = {}, body = ""] = [answer].flat();
    res.writeHead(status, headers).end(body);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const dir = mkdtempSync(join(tmpdir(), "links-"));
  t.after(() => {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true });
  });
  const host = `http://127.0.0.1:${server.address().port}`;
  for (const [file, content] of Object.entries({ "index.html": "", "sitemap.xml": "<urlset/>", ...files })) {
    mkdirSync(join(dir, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), content.replaceAll("HOST", host));
  }
  const config = join(dir, "config.json");
  const botBlockingHosts = blocked ? { "127.0.0.1": { why: "test", challenge: "captcha" } } : {};
  const spacingMs = { [host.slice("http://".length)]: spacing };
  writeFileSync(config, JSON.stringify({ timeoutMs: 300, attempts: 3, retryDelayMs: 5, perHost: 2, spacingMs, botBlockingHosts }));
  const env = { ...process.env, GITHUB_ACTIONS: "" };
  const { code, output } = await new Promise((done) =>
    execFile(process.execPath, [SCRIPT, dir, config], { env }, (err, stdout, stderr) =>
      done({ code: err ? err.code : 0, output: (stdout + stderr).replaceAll(host, "HOST") }),
    ),
  );
  return { code, output, seen };
}

const link = (path) => `<a href="HOST${path}">x</a>`;

test("a clean run passes, asking once per URL with HEAD", async (t) => {
  const files = { "index.html": link("/a") + link("/a#part"), "books/one/index.html": link("/a") };
  const { code, output, seen } = await run(t, files, () => 200);
  assert.equal(code, 0, output);
  assert.match(output, /1 external links: 1 ok, 0 warnings, 0 broken/);
  assert.deepEqual(seen, ["HEAD /a"]);
});

test("a broken link fails the run and is named with every page it is on", async (t) => {
  const files = { "index.html": link("/ok"), "books/one/index.html": link("/gone"), "books/two/index.html": link("/gone") };
  const { code, output } = await run(t, files, (req) => (req.url === "/gone" ? 404 : 200));
  assert.equal(code, 1);
  assert.match(output, /FAIL HOST\/gone \(HTTP 404\) on \/books\/one\/, \/books\/two\/\n/);
  assert.match(output, /1 ok, 0 warnings, 1 broken/);
});

test("GET decides when HEAD is refused", async (t) => {
  const { code, output, seen } = await run(t, { "index.html": link("/a") }, (req) => (req.method === "HEAD" ? 405 : 200));
  assert.equal(code, 0, output);
  assert.deepEqual(seen, ["HEAD /a", "GET /a"]);
});

test("a passing error is retried, a lasting one fails", async (t) => {
  const files = { "index.html": link("/flaky") + link("/down") };
  const { code, output } = await run(t, files, (req, count) => (req.url === "/flaky" && count > 2 ? 200 : 503));
  assert.equal(code, 1);
  assert.match(output, /FAIL HOST\/down \(HTTP 503\) on \/\n/);
  assert.doesNotMatch(output, /flaky/);
});

test("a server that never answers fails", async (t) => {
  const { code, output } = await run(t, { "index.html": link("/a") }, () => null);
  assert.equal(code, 1);
  assert.match(output, /FAIL HOST\/a \(no answer in 0\.3s\) on \//);
});

test("a redirect to a missing page fails", async (t) => {
  const respond = (req) => (req.url === "/old" ? [301, { location: "/new" }] : 404);
  const { code, output } = await run(t, { "index.html": link("/old") }, respond);
  assert.equal(code, 1);
  assert.match(output, /FAIL HOST\/old \(HTTP 404\)/);
});

test("a refusal from a bot-blocking host is a warning with its page", async (t) => {
  const { code, output } = await run(t, { "books/one/index.html": link("/a") }, () => 503, { blocked: true });
  assert.equal(code, 0, output);
  assert.match(output, /warn HOST\/a \(HTTP 503; .*\) on \/books\/one\//);
  assert.match(output, /0 ok, 1 warnings, 0 broken/);
});

test("a captcha page with status 200 is a warning, a real page passes", async (t) => {
  const files = { "index.html": link("/captcha") + link("/book") };
  const respond = (req) => [200, {}, req.url === "/captcha" ? "<form action=captcha>" : "a book"];
  const { code, output, seen } = await run(t, files, respond, { blocked: true });
  assert.equal(code, 0, output);
  assert.match(output, /warn HOST\/captcha \(HTTP 200 with a captcha page; /);
  assert.match(output, /1 ok, 1 warnings, 0 broken/);
  assert.deepEqual(seen.sort(), ["GET /book", "GET /captcha"]); // HEAD proves nothing on these hosts
});

test("a host with spacing gets its links one by one with the pause between them", async (t) => {
  const times = [];
  const files = { "index.html": link("/a") + link("/b") + link("/c") };
  const { code, output } = await run(t, files, () => (times.push(performance.now()), 200), { spacing: 100 });
  assert.equal(code, 0, output);
  assert.equal(times.length, 3);
  for (const i of [1, 2]) assert.ok(times[i] - times[i - 1] >= 90, `${times[i] - times[i - 1]} ms`);
});

test("a 404 from a bot-blocking host still fails", async (t) => {
  const { code, output } = await run(t, { "index.html": link("/a") }, () => 404, { blocked: true });
  assert.equal(code, 1);
  assert.match(output, /FAIL HOST\/a \(HTTP 404\)/);
});

test("links are found in markup, JSON-LD, the feed and llms.txt, and nowhere else", async (t) => {
  const { code, output, seen } = await run(
    t,
    {
      "index.html": `<a title="a > b" href='HOST/single'>x</a><img src="HOST/img" srcset="HOST/s1 1x, HOST/s2 2x"><a href="HOST/q?a=1&amp;b=2">x</a>
        <!-- ${link("/comment")} --><link rel="preconnect" href="HOST/preconnect"><a href="https://youmustreadthis.com/x">x</a><a href="/y">y</a>
        <script type="application/ld+json">{"@context":"https://schema.org","sameAs":["HOST/record"]}</script>`,
      "feed.xml": `<feed xmlns="HOST/ns"><uri>HOST/uri</uri><content type="html">&lt;a href=&quot;HOST/entry&quot;&gt;x&lt;/a&gt;</content></feed>`,
      "llms.txt": "- [Book](HOST/llms): text",
    },
    () => 200,
  );
  assert.equal(code, 0, output);
  const expected = ["/entry", "/img", "/llms", "/q?a=1&b=2", "/record", "/s1", "/s2", "/single", "/uri"];
  assert.deepEqual(seen.sort(), expected.map((path) => `HEAD ${path}`));
});
