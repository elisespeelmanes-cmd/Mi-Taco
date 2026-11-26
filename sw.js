const V = "taco-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png",
  "fonts/young-serif-latin-400-normal.woff2", "fonts/figtree-latin-400-normal.woff2",
  "fonts/figtree-latin-600-normal.woff2", "fonts/figtree-latin-700-normal.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  // Pagina: eerst internet (voor updates), anders de opgeslagen versie
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => {
      const cp = res.clone();
      caches.open(V).then(c => c.put("index.html", cp));
      return res;
    }).catch(() => caches.match("index.html")));
    return;
  }
  // Al het andere (audio, lettertypes, iconen): eerst uit de opslag
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => m || fetch(r).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
    return res;
  })));
});
