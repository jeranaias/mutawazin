import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

/** Writes dist/sw.js, which keeps a copy of the whole app so it opens without a connection. */
function offline(): Plugin {
  let dist = "dist";
  return {
    name: "offline",
    apply: "build",
    configResolved: (config) => void (dist = resolve(config.root, config.build.outDir)),
    closeBundle() {
      const files = readdirSync(dist, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !/^sw\.js$|\.(html|txt|png|jpg)$/.test(f.name))
        .map((f) => relative(dist, join(f.parentPath, f.name)).replaceAll("\\", "/"))
        .filter((path) => !path.startsWith("downloads/"))
        .sort();
      const page = readFileSync(join(dist, "index.html"), "utf8");
      const hash = createHash("sha256").update(page);
      for (const path of files) hash.update(path).update(readFileSync(join(dist, path)));
      const urls = files.map((path) => "./" + path);
      writeFileSync(
        join(dist, "sw.js"),
        `const NAME = "mutawazin-${hash.digest("hex").slice(0, 12)}";
// The page travels inside this file. Fetched, it could come old from a cache on the way and ask for scripts that are gone.
const PAGE = ${JSON.stringify(page)};
const FILES = ${JSON.stringify(urls)};
addEventListener("install", (e) => e.waitUntil(caches.open(NAME)
  .then((c) => Promise.all([
    c.put("./", new Response(PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } })),
    c.addAll(FILES.map((url) => new Request(url, { cache: "reload" }))),
  ]))
  .then(() => skipWaiting())));
addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((names) => Promise.all(names.filter((n) => n.startsWith("mutawazin-") && n !== NAME).map((n) => caches.delete(n))))
  .then(() => clients.claim())));
addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const wanted = /\\/(index\\.html)?$/.test(url.pathname) ? "./" : e.request;
  e.respondWith(caches.match(wanted, { ignoreSearch: true }).then((hit) => hit ?? fetch(e.request)));
});
`,
      );
    },
  };
}

export default defineConfig({
  base: "./", // works from any folder on any host
  plugins: [offline()],
  build: { target: "es2022", modulePreload: { polyfill: false }, license: { fileName: "licenses.txt" } },
  optimizeDeps: { exclude: ["harfbuzzjs"] }, // it finds its .wasm file next to itself
});
