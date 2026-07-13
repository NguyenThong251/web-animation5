#!/usr/bin/env node
/*
 * serve.mjs — dependency-free static server for a captured/cloned site.
 *
 * Serves a directory verbatim with correct MIME types (so ES-module bundles
 * execute) and `Access-Control-Allow-Origin: *` (so a crossorigin="anonymous"
 * entry script's runtime errors surface instead of opaque "Script error").
 * SPA fallback: unknown extensionless routes serve index.html.
 *
 * Usage:  node serve.mjs [dir=./public] [port=3100]
 *   or:   PORT=3200 node serve.mjs ./shelby/public
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname, resolve } from "node:path";

const ROOT = resolve(process.argv[2] || "./public");
const PORT = Number(process.env.PORT) || Number(process.argv[3]) || 3100;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ttf": "font/ttf", ".otf": "font/otf", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".avif": "image/avif", ".ico": "image/x-icon", ".mp4": "video/mp4", ".webm": "video/webm",
  ".wasm": "application/wasm", ".map": "application/json; charset=utf-8",
  // .riv (Rive), .lottie, .glb, .hdr fall through to octet-stream — fetched as arraybuffer, fine.
};

createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const origExt = extname(pathname); // "" for routes / trailing-slash paths
    const p = pathname.endsWith("/") ? pathname + "index.html" : pathname;
    let target = normalize(join(ROOT, p));
    if (!target.startsWith(ROOT)) return void res.writeHead(403).end("Forbidden");
    let body;
    try {
      if ((await stat(target)).isDirectory()) target = join(target, "index.html");
      body = await readFile(target);
    } catch {
      // SPA fallback: route-like requests (no real-asset extension, or .html) →
      // index.html so the client router handles the deep link. Real assets 404.
      if (!origExt || origExt === ".html") { target = join(ROOT, "index.html"); body = await readFile(target); }
      else { res.writeHead(404).end("Not found"); return; }
    }
    res.writeHead(200, {
      "Content-Type": MIME[extname(target)] || "application/octet-stream",
      "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*",
    });
    res.end(body);
  } catch (e) { res.writeHead(e.code === "ENOENT" ? 404 : 500).end(String(e)); }
}).listen(PORT, "0.0.0.0", () => console.log(`serving ${ROOT} on http://localhost:${PORT}`));
