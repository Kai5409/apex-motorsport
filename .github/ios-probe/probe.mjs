/* Probe der Seite in Safari auf dem neuesten iPhone im Simulator:  node probe.mjs ORDNER AUSGABE
 *   1. Bildschirmfotos über simctl: Startseite, formel-1/, Wertung – hell und dunkel
 *   2. echte Wischgesten über Appium/XCUITest: runter, hoch, „Mehr“, Wertung, Zurück-Wischen, Kalender-Fenster, Seitenende, Eingabe, quer
 * Die Seite meldet Lage und Größen selbst (server.mjs). Bilder stehen verkleinert als Base64 im Protokoll (#BILD … #ENDE). */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { starte } from "./server.mjs";

const [ordner, aus] = process.argv.slice(2), PORT = 8000, B = `http://localhost:${PORT}/`;
const lauf = promisify(execFile), warte = (ms) => new Promise((r) => setTimeout(r, ms));
const schreibe = (t) => new Promise((r) => process.stdout.write(t + "\n", r));   // wartet, bis alles im Protokoll steht
const t0 = Date.now(), uhr = () => `[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, sag = (...x) => console.log(uhr(), ...x);
fs.mkdirSync(aus, { recursive: true });

/* ── Meldungen der Seite ── */
const MELDUNGEN = [];
let versatz = [0, 0], finger = null;   // Lage der Seite auf dem Bildschirm, aus dem letzten Tippen bzw. Wischen
await starte(ordner, PORT, (m) => {
  if (m.a === "Finger") { if (finger) { versatz = [Math.round(finger[0] - m.x), Math.round(finger[1] - m.y)]; finger = null; } return; }
  if (m.a === "SKRIPTFEHLER") { sag("✗ SKRIPTFEHLER", m.text); return; }
  MELDUNGEN.push(m);
});
const letzte = () => MELDUNGEN[MELDUNGEN.length - 1];
async function bis(f, ms = 15000) { const ab = MELDUNGEN.length, ende = Date.now() + ms; while (Date.now() < ende) { const m = MELDUNGEN.slice(ab).find(f); if (m) return m; await warte(100); } return null; }
const zeige = (m) => m && sag("  #MESSUNG", JSON.stringify({ ...m, ziele: undefined }), "Versatz", versatz.join("/"));
let fehler = 0;
async function schluss(code) { await schreibe(`${uhr()} FERTIG, ${fehler} Fehler`); process.exit(code); }
setTimeout(() => { sag("✗ Zeit um"); schluss(1); }, 26 * 60000);   // vor der Grenze des Laufs, damit das Protokoll vollständig ist
process.on("unhandledRejection", (e) => { fehler++; sag("✗ UNERWARTET", String(e && e.stack || e).slice(0, 900)); schluss(1); });
const pruef = (ok, text) => { if (!ok) fehler++; sag(ok ? "  ✓" : "  ✗", text); };

/* ── Simulator ── */
const sim = async (...a) => (await lauf("xcrun", ["simctl", ...a], { maxBuffer: 1 << 26, timeout: 420000 })).stdout;
const alles = JSON.parse(await sim("list", "-j"));
const zahl = (v) => { const [a, b = 0, c = 0] = String(v).split(".").map(Number); return a * 1e6 + b * 1e3 + c; };
const laufzeit = alles.runtimes.filter((r) => r.isAvailable && /^iOS/.test(r.name)).sort((a, b) => zahl(b.version) - zahl(a.version))[0];
const nr = (n) => +(/^iPhone (\d+) Pro$/.exec(n) || [0, 0])[1];
let geraet = (alles.devices[laufzeit.identifier] || []).filter((d) => d.isAvailable && nr(d.name)).sort((a, b) => nr(b.name) - nr(a.name))[0] || (alles.devices[laufzeit.identifier] || []).filter((d) => d.isAvailable && /^iPhone/.test(d.name)).pop();
if (!geraet) {
  const typ = alles.devicetypes.filter((d) => nr(d.name)).sort((a, b) => nr(b.name) - nr(a.name))[0];
  geraet = { name: typ.name, udid: (await sim("create", "Probe", typ.identifier, laufzeit.identifier)).trim() };
}
const ID = geraet.udid;
sag("Gerät", geraet.name, "·", laufzeit.name);

/* Appium parallel zum Start des Geräts holen */
const werkzeug = path.join(aus, "werkzeug");
fs.mkdirSync(werkzeug, { recursive: true });
fs.writeFileSync(path.join(werkzeug, "package.json"), JSON.stringify({ name: "werkzeug", private: true, dependencies: { appium: process.env.APPIUM || "4.1.0", "appium-xcuitest-driver": process.env.TREIBER || "13.9.8" } }));
const geholt = lauf("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], { cwd: werkzeug, maxBuffer: 1 << 26, timeout: 600000 }).then(() => { sag("Appium ist da"); return true; }, (e) => { sag("✗ Appium nicht geholt:", String(e.stderr || e.message).slice(-800)); return false; });

await sim("bootstatus", ID, "-b"); sag("Gerät läuft");
await sim("status_bar", ID, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100", "--cellularBars", "4", "--wifiBars", "3").catch(() => {});

async function bild(name) {
  const png = path.join(aus, name + ".png"), jpg = path.join(aus, name + ".jpg");
  try {
    await sim("io", ID, "screenshot", "--type=png", png);
    await lauf("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "62", "-Z", "1500", png, "--out", jpg], { timeout: 60000 });
    await schreibe(`#BILD ${name}\n${fs.readFileSync(jpg).toString("base64").replace(/.{1000}/g, "$&\n")}\n#ENDE ${name}`);
  } catch (e) { sag("✗ Bild", name, String(e.message).slice(0, 300)); }
}
async function oeffne(pfad, ms = 40000) {
  for (let i = 1; i <= 3; i++) {   // direkt nach dem Start nimmt das Gerät die Adresse manchmal erst beim zweiten Mal an
    const m = bis((x) => (x.a === "geladen" || x.a === "Verlauf") && (x.ort === "/" + pfad || !pfad.includes("#") && x.ort.startsWith("/" + pfad)), ms);
    try { await sim("openurl", ID, B + pfad); } catch (e) { sag("  openurl, Versuch", i, String(e.message).slice(-200)); await warte(4000); continue; }
    const r = await m; if (r) { await warte(900); return r; }
    sag("  keine Meldung von /" + pfad, "Versuch", i);
  }
  return null;
}

/* ── 1. Bildschirmfotos ── */
for (const [design, name] of [["light", "hell"], ["dark", "dunkel"]]) {
  await sim("ui", ID, "appearance", design);
  for (const [n, pfad] of [["start", ""], ["formel-1", "formel-1/"], ["wertung", "#v=standings"]]) {
    sag(`== ${n} ${name}`);
    const erstes = n === "start" && name === "hell", m = await oeffne(pfad, erstes ? 90000 : 15000);
    if (erstes) await warte(5000); zeige(m || letzte()); await bild(`a-${n}-${name}`);
    pruef(!!m, "Seite meldet sich"); if (m) { pruef(m.design === name, `Design ${m.design}`); pruef(m.pille && m.pille[3] <= m.fenster[1] && !m.weg, `Pille ganz im Fenster: ${m.pille} von ${m.fenster}`); }
  }
}
await sim("ui", ID, "appearance", "light");

/* ── 2. Gesten ── */
if (!(await geholt)) { fehler++; sag("ohne Gesten"); await schluss(1); }
const log = path.join(aus, "appium.log");
const appium = spawn(path.join(werkzeug, "node_modules/.bin/appium"), ["server", "--port", "4723", "--log-level", "info", "--log", log, "--log-no-colors"], { cwd: werkzeug, env: { ...process.env, APPIUM_HOME: werkzeug }, stdio: "ignore" });
function ruf(art, weg, inhalt) {   // http statt fetch: Der erste Aufruf baut das Hilfsprogramm und dauert Minuten
  return new Promise((ja, nein) => {
    const t = inhalt === undefined ? "" : JSON.stringify(inhalt);
    const q = http.request({ host: "127.0.0.1", port: 4723, path: weg, method: art, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(t) } }, (a) => {
      let r = ""; a.on("data", (d) => (r += d)); a.on("end", () => { let w; try { w = JSON.parse(r).value; } catch { return nein(new Error(r.slice(0, 300))); } a.statusCode < 400 ? ja(w) : nein(new Error((w && w.message || r).slice(0, 900))); });
    });
    q.on("error", nein); q.end(t);
  });
}
let S = null;
try {
  for (let i = 0; i < 60; i++) { try { await ruf("GET", "/status"); break; } catch { await warte(1000); } }
  sag("Sitzung wird aufgebaut …");
  const s = await ruf("POST", "/session", { capabilities: { alwaysMatch: { platformName: "iOS", "appium:automationName": "XCUITest", "appium:udid": ID, "appium:platformVersion": laufzeit.version, "appium:bundleId": "com.apple.mobilesafari",
    "appium:noReset": true, "appium:forceAppLaunch": false, "appium:shouldTerminateApp": false, "appium:isHeadless": true, "appium:newCommandTimeout": 900, "appium:wdaLaunchTimeout": 720000, "appium:wdaConnectionTimeout": 720000, "appium:waitForIdleTimeout": 0 }, firstMatch: [{}] } });
  S = "/session/" + s.sessionId; sag("Sitzung steht");
} catch (e) {
  sag("✗ Sitzung:", e.message); console.log(fs.existsSync(log) ? fs.readFileSync(log, "utf8").split("\n").slice(-60).join("\n") : "kein Protokoll");
  appium.kill(); fehler++; await schluss(1);
}
const flaeche = await ruf("GET", S + "/window/rect"); let W = flaeche.width, H = flaeche.height; sag("Bildschirm", W, "×", H);
const zug = (schritte) => ruf("POST", S + "/actions", { actions: [{ type: "pointer", id: "finger1", parameters: { pointerType: "touch" }, actions: schritte }] });
async function wisch(x1, y1, x2, y2, ms = 350, halt = 120) {
  finger = [x1, y1];
  await zug([{ type: "pointerMove", duration: 0, x: Math.round(x1), y: Math.round(y1) }, { type: "pointerDown", button: 0 }, { type: "pause", duration: 40 }, { type: "pointerMove", duration: ms, x: Math.round(x2), y: Math.round(y2) }, { type: "pause", duration: halt }, { type: "pointerUp", button: 0 }]);
}
async function tippeBei(x, y) { finger = [x, y]; await zug([{ type: "pointerMove", duration: 0, x: Math.round(x), y: Math.round(y) }, { type: "pointerDown", button: 0 }, { type: "pause", duration: 70 }, { type: "pointerUp", button: 0 }]); }
async function tippe(ziel) { const r = letzte().ziele[ziel]; if (!r) throw new Error(`Ziel ${ziel} nicht auf der Seite`); await tippeBei((r[0] + r[2]) / 2 + versatz[0], (r[1] + r[3]) / 2 + versatz[1]); }
const runter = (weit = 0.42, ms) => wisch(W * 0.5, H * 0.74, W * 0.5, H * (0.74 - weit), ms), hoch = (weit = 0.25, ms) => wisch(W * 0.5, H * 0.35, W * 0.5, H * (0.35 + weit), ms);
async function schritt(name, tu, nach) {
  sag(`== ${name}`); const ab = MELDUNGEN.length;
  try { await tu(); await warte(1500); } catch (e) { fehler++; sag("  ✗ FEHLER", e.message); }
  MELDUNGEN.slice(ab).forEach(zeige); await bild("b-" + name);
  try { if (nach) nach(letzte()); } catch (e) { fehler++; sag("  ✗ Auswertung", e.message); }
}
let stelle = 0;
const start = await oeffne(""); zeige(start);
await schritt("01-start", async () => {}, (m) => pruef(!m.weg && m.an === "kal", "Pille da, „Kalender“ markiert"));
await schritt("02-runter", async () => { await runter(); await warte(500); await runter(); }, (m) => { pruef(m.y > 200, `gescrollt: ${m.y}`); pruef(m.weg, "Pille weg"); });
await schritt("03-hoch", () => hoch(), (m) => { pruef(!m.weg, "Pille wieder da"); pruef(m.pille[3] <= m.fenster[1], `Pille ganz im Fenster: ${m.pille} von ${m.fenster}`); stelle = m.y; });
await schritt("04-mehr", () => tippe("mehr"), (m) => { pruef(m.mehr, "„Mehr“ offen"); pruef(m.blatt && Math.abs(m.blatt[3] - m.fenster[1]) < 1.5, `Blatt bis zum unteren Rand: ${m.blatt} von ${m.fenster}`); });
await schritt("05-mehr-zu", () => tippeBei(W / 2, H * 0.14), (m) => pruef(!m.mehr && Math.abs(m.y - stelle) < 3, `„Mehr“ zu, Stelle ${m.y} statt ${stelle}`));
await schritt("06-wertung", () => tippe("wer"), (m) => pruef(m.ort === "/#v=standings" && m.an === "wer", `Ansicht ${m.ort}, markiert ${m.an}`));
await schritt("07-zurueck-wischen", () => wisch(1, H * 0.5, W * 0.88, H * 0.5, 450, 60), (m) => pruef(m.ort === "/" && Math.abs(m.y - stelle) < 3, `zurück in der Zeitleiste: ${m.ort}, Stelle ${m.y} statt ${stelle}`));
await schritt("08-serien", async () => { await tippe("ser"); await warte(1200); }, (m) => pruef(m.ort === "/serien/", `Seite ${m.ort}`));
await schritt("09-zurueck-mitte", async () => { const w = wisch(1, H * 0.5, W * 0.6, H * 0.5, 1800, 2600); await warte(3000); await bild("b-09-zurueck-mitte-unterwegs"); await w; await warte(700); }, (m) => pruef(m.ort === "/" && Math.abs(m.y - stelle) < 3, `zurück von der Seite: ${m.ort}, Stelle ${m.y} statt ${stelle} (${m.a})`));
await schritt("10-formel-1", async () => { await oeffne("formel-1/"); await runter(0.3); }, (m) => pruef(!!m.ziele.abo, `Knopf „Mit Kalender verbinden“ bei ${m.ziele.abo}`));
await schritt("11-kalender-fenster", async () => { await tippe("abo"); }, (m) => pruef(m.fensterAuf && m.fensterAuf[3] <= m.fenster[1] + 1, `Fenster ${m.fensterAuf} in ${m.fenster}`));
await schritt("12-seitenende", async () => { await oeffne("datenschutz/"); for (let i = 0; i < 9; i++) { await runter(0.5, 160); await warte(350); } }, (m) => { pruef(m.y + m.fenster[1] >= m.seite - 3, `am Ende: ${m.y} + ${m.fenster[1]} von ${m.seite}`); pruef(!m.weg, "Pille am Seitenende wieder da"); });
await schritt("13-eingabe", async () => { await oeffne("in-der-naehe/"); await runter(0.12); await warte(600); await tippe("ort"); await warte(1500); }, (m) => pruef(m.sicht && Math.abs(m.sicht[3] - 1) < 0.02, `kein Zoom beim Eingabefeld: ${m.sicht}`));
await schritt("14-quer-start", async () => { await ruf("POST", S + "/orientation", { orientation: "LANDSCAPE" }); await warte(1500); await oeffne(""); }, (m) => pruef(m.fenster[0] > m.fenster[1] && m.kopf && m.kopf[0] === 0, `quer ${m.fenster}, Kopfleiste ${m.kopf}, Ränder ${m.rand}`));
await schritt("15-quer-serie", async () => { await oeffne("formel-1/"); }, () => {});
await ruf("POST", S + "/orientation", { orientation: "PORTRAIT" }).catch(() => {});
await ruf("DELETE", S).catch(() => {}); appium.kill();
await schluss(0);
