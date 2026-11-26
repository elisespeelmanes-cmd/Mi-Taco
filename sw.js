const V = "taco-v2";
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

// iPhone vraagt audio in stukjes op ("Range"); die stukjes geven we uit de opslag terug.
async function rangeResponse(req) {
  const url = req.url.split("#")[0];
  let res = await caches.match(url, { ignoreSearch: true });
  if (!res) {
    res = await fetch(url);
    if (!res.ok) return res;
    const c = await caches.open(V);
    await c.put(url, res.clone());
  }
  const buf = await res.arrayBuffer();
  const len = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  let start = 0, end = len - 1;
  if (m) {
    if (m[1] === "" && m[2] !== "") { start = Math.max(0, len - Number(m[2])); }
    else { start = Number(m[1] || 0); if (m[2] !== "") end = Math.min(Number(m[2]), len - 1); }
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "audio/mp4",
      "Content-Range": `bytes ${start}-${end}/${len}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes"
    }
  });
}

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  if (r.headers.get("range")) { e.respondWith(rangeResponse(r)); return; }
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => {
      const cp = res.clone();
      caches.open(V).then(c => c.put("index.html", cp));
      return res;
    }).catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => m || fetch(r).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
    return res;
  })));
});
