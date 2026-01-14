const CACHE = "mpgbpl-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./schedule.html",
  "./teams.html",
  "./venues.html",
  "./points.html",
  "./rules.html",
  "./admin.html",
  "./match.html",
  "./nomination.html",
  "./css/theme.css",
  "./js/app.js",
  "./js/scoring.js",
  "./data/tournament.json",
  "./assets/icons/shield.svg",
  "./manifest.json",
  "./docs/IOM_02.01.2026_MPGB_Premier_League.pdf",
  "./docs/MPGB_Premier_League_Revised_Schedule.pdf"
];

self.addEventListener("install", e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener("activate", e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e=>{
  const req = e.request;
  const url = new URL(req.url);
  // Only cache same-origin
  if(url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req).then(cached=>{
      return cached || fetch(req).then(res=>{
        const copy = res.clone();
        caches.open(CACHE).then(c=>c.put(req, copy)).catch(()=>{});
        return res;
      }).catch(()=>cached);
    })
  );
});
