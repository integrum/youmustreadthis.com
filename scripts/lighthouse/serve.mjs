// Serves the production build in _site/ to Lighthouse the way Netlify does: clean URLs, compressed text, the 404
// page, and covers resized to WebP at /.netlify/images, which otherwise exists only on Netlify.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";
import sharp from "sharp";

const ROOT = resolve("_site");
const PORT = Number(process.argv[2]);
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};
const COMPRESSED = /^text\/|svg|xml/;

const home = join(ROOT, "index.html");
if (!existsSync(home) || !readFileSync(home, "utf8").includes("/.netlify/images")) {
  console.error("_site/ is not a production build. Run `JEKYLL_ENV=production npm run build` first.");
  process.exit(1);
}

// The file a URL path names inside _site/, or null.
function fileFor(pathname) {
  let file = resolve(join(ROOT, decodeURIComponent(pathname)));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return null;
  if (pathname.endsWith("/")) file = join(file, "index.html");
  return existsSync(file) && statSync(file).isFile() ? file : null;
}

async function respond(url) {
  if (url.pathname === "/.netlify/images") {
    const source = fileFor(url.searchParams.get("url") ?? "");
    if (!source) return { status: 404, type: "text/plain", body: "No such image" };
    const body = await sharp(source)
      .resize({ width: Number(url.searchParams.get("w")), withoutEnlargement: true })
      .webp({ quality: Number(url.searchParams.get("q") ?? 75) })
      .toBuffer();
    return { status: 200, type: "image/webp", body };
  }
  const file = fileFor(url.pathname);
  const served = file ?? join(ROOT, "404.html");
  return { status: file ? 200 : 404, type: TYPES[extname(served)] ?? "application/octet-stream", body: readFileSync(served) };
}

// Each response is made once, like a warm CDN, so the first run is not slower than the rest.
const cache = new Map();

createServer(async (request, response) => {
  try {
    if (!cache.has(request.url)) cache.set(request.url, respond(new URL(request.url, "http://localhost")));
    const { status, type, body } = await cache.get(request.url);
    const headers = { "content-type": type };
    const gzip = COMPRESSED.test(type) && /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
    if (gzip) headers["content-encoding"] = "gzip";
    response.writeHead(status, headers).end(gzip ? gzipSync(body) : body);
  } catch (error) {
    console.error(`${request.url}: ${error.message}`);
    response.writeHead(500).end();
  }
}).listen(PORT, "localhost", () => console.log(`Serving _site/ at http://localhost:${PORT}`));
