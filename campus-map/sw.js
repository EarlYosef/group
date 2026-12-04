/* =====================================================================
   Service worker: saves the app on the phone, so it opens with NO internet
   and NO load.

   1. First visit (with internet): every file in the two lists below is saved.
   2. Next visits: the saved copy opens right away.
   3. If there is internet, new copies are downloaded in the background.
      You will see your changes the NEXT time you open the app.

   When you change any file, change CACHE_NAME below (v1 -> v2) so phones refresh.
   If you ADD a new file to the project, add its name to NEEDED_FILES.
   ===================================================================== */

const CACHE_NAME = "sac-map-v81";

// The app cannot work without these. If one is missing on the server, nothing is saved.
const NEEDED_FILES = [
  "./", "index.html", "style.css", "manifest.webmanifest",
  "campus-view.html", "data.js", "my-layout.js", "my-navigator.js", "layout.js", "plan.js",
  "graph.js", "artmap.js", "ar.js", "zone.js", "share.js", "effects.js", "app.js",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"     // the 3D library
];

// Nice to have: the app still works if one of these fails
const EXTRA_FILES = [
  "icon-192.png", "icon-512.png",
  "https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const save = (file) => cache.add(new Request(file, { cache: "reload" }));   // always a new copy
    await Promise.all(NEEDED_FILES.map(save));
    await Promise.all(EXTRA_FILES.map((file) => save(file).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();                                  // delete the old versions
    await Promise.all(names.filter((n) => n.startsWith("sac-map-") && n !== CACHE_NAME).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith("http")) return;
  event.respondWith(savedFirst(event));
});

// The saved copy first: no waiting, even with a weak signal or no load
async function savedFirst(event) {
  const request = event.request;
  const isOwn = new URL(request.url).origin === self.location.origin;
  const key = isOwn ? request.url.split("?")[0] : request.url;         // "index.html?..." is the same file
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(key, { ignoreVary: true });
  if (saved && !isOwn) return saved;                                    // the library and fonts never change

  const download = fetch(request, isOwn ? { cache: "no-cache" } : {}).then(async (fresh) => {
    if ((fresh.ok && !fresh.redirected) || fresh.type === "opaque") await cache.put(key, fresh.clone());
    return fresh;
  });
  if (saved) {
    event.waitUntil(download.catch(() => {}));                          // update quietly for next time
    return saved;
  }
  return download.catch((error) => {
    if (request.mode === "navigate") return cache.match(new URL("index.html", self.location).href);
    throw error;
  });
}