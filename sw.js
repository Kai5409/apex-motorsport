/* APEX Service Worker — Netzwerk zuerst (frische Daten), Cache als Offline-Fallback */
const CACHE = "apex-v137";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
              "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon-32.png",
              "./favicon-16.png", "./apex-2026.ics",
              "./data/serien.json", "./data/sender.json",
              "./data/termine-2026.json", "./data/termine-2027.json",
              "./data/wertungen-2026.json", "./data/wertungen-2027.json", "./data/regeln.json",
              "./data/strecken.json", "./data/aenderungen.json", "./data/fahrer.json", "./data/grossevents.json",
              "./fonts/anton-latin-400-normal.woff2",
              "./fonts/ibm-plex-mono-latin-400-normal.woff2",
              "./fonts/ibm-plex-mono-latin-500-normal.woff2",
              "./fonts/ibm-plex-mono-latin-600-normal.woff2",
              "./fonts/inter-latin-400-normal.woff2",
              "./fonts/inter-latin-500-normal.woff2",
              "./fonts/inter-latin-600-normal.woff2",
              "./fonts/inter-latin-700-normal.woff2",
              "./serienseiten.css", "./serienseiten.js", "./logo-apex-klein.png", "./logo-apex-klein-hell.png", "./strecken.js", "./karte/europa.svg", "./karte/europa-hell.svg",
              "./serien/", "./dieses-wochenende/", "./in-der-naehe/", "./motorsport-im-tv/", "./aenderungen/", "./datenschutz/", "./strecken/", "./formel-1/", "./formel-e/", "./indycar/", "./formel-2/", "./formel-3/",
              "./f1-academy/", "./formel-4/", "./motogp/", "./superbike-wm/", "./motocross-wm/", "./idm/", "./motorrad-langstrecken-wm/", "./moto2/", "./moto3/", "./supersport-wm/", "./us-supercross/", "./wec/", "./european-le-mans-series/", "./imsa/",
              "./gt-world-challenge-europe/", "./gt-world-challenge/", "./gt-world-challenge-america/", "./gt-world-challenge-asia/", "./gt-world-challenge-australia/", "./intercontinental-gt-challenge/", "./dtm/", "./adac-gt-masters/", "./nls/", "./truck-em/", "./deutsche-truck-meisterschaft/", "./porsche-supercup/", "./porsche-carrera-cup-deutschland/", "./adac-gt4-germany/", "./spezial-tourenwagen-trophy/", "./wrc/", "./erc/", "./drm/",
              "./rallye-dakar/", "./rally-raid-wm/", "./rallye-monte-carlo/", "./24h-daytona/", "./daytona-500/", "./24h-nuerburgring/", "./indy-500/", "./isle-of-man-tt/", "./24h-le-mans/", "./24h-spa/", "./8h-suzuka/", "./truck-grand-prix/"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
/* Ohne Netz: Seite aus dem Speicher. Eine nicht gespeicherte Seite führt zur Startseite (Weiterleitung, damit die Startseite
   unter ihrer eigenen Adresse läuft und ihre Daten findet); die Startseite selbst kommt direkt aus dem Speicher */
const START = new URL("./", self.location).href;
function ohneNetz(request) {
  return caches.match(request, { ignoreSearch: true }).then(r => r || (request.mode !== "navigate" ? Response.error() :
    caches.match("./index.html").then(s => !s ? Response.error() : request.url.split(/[?#]/)[0] === START ? s : Response.redirect(START))));
}
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && e.request.url.startsWith(self.location.origin)) {
        const clone = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return r;
    }).catch(() => ohneNetz(e.request))
  );
});
