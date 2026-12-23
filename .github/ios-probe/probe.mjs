/* Probe der Seite in Safari auf dem neuesten iPhone im Simulator:  node probe.mjs ORDNER AUSGABE [voll|varianten]
 *   1. Bildschirmfotos: Startseite, formel-1/, Wertung – hell und dunkel
 *   2. Zustände, die die Seite selbst herstellt (ohne Finger): Pille weg und wieder da, „Mehr“, Wertung und Zurück, Seite und Zurück,
 *      weit zurück, Kalender-Fenster, Seitenende – dazu „Mehr“ und Fenster dunkel
 * „varianten“ zeigt statt dessen dieselbe Stelle mit verschiedenen Regeln: Verschwinden der Pille, Fläche hinter „Mehr“.
 * Die Seite meldet Lage und Größen selbst (server.mjs). Bilder stehen verkleinert als Base64 im Protokoll (#BILD … #ENDE). */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { starte, befehl } from "./server.mjs";

const [ordner, aus, teil = "voll"] = process.argv.slice(2), PORT = 8000, B = `http://localhost:${PORT}/`;
const lauf = promisify(execFile), warte = (ms) => new Promise((r) => setTimeout(r, ms));
const schreibe = (t) => new Promise((r) => process.stdout.write(t + "\n", r));   // wartet, bis alles im Protokoll steht
const t0 = Date.now(), uhr = () => `[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, sag = (...x) => console.log(uhr(), ...x);
fs.mkdirSync(aus, { recursive: true });

/* ── Meldungen der Seite ── */
const MELDUNGEN = []; let fehler = 0;
await starte(ordner, PORT, (m) => { if (m.a === "SKRIPTFEHLER") { fehler++; sag("  ✗ SKRIPTFEHLER", m.text); return; } MELDUNGEN.push(m); });
const letzte = () => MELDUNGEN[MELDUNGEN.length - 1];
async function bis(f, ms) { const ab = MELDUNGEN.length, ende = Date.now() + ms; while (Date.now() < ende) { const m = MELDUNGEN.slice(ab).find(f); if (m) return m; await warte(50); } return null; }
const zeige = (m) => m && sag("  #MESSUNG", JSON.stringify(m)), pruef = (ok, text) => { if (!ok) fehler++; sag(ok ? "  ✓" : "  ✗", text); };
async function schluss(code) { await schreibe(`${uhr()} FERTIG, ${fehler} Fehler`); process.exit(code); }
setTimeout(() => { fehler++; sag("✗ Zeit um"); schluss(1); }, 26 * 60000);   // vor der Grenze des Laufs, damit das Protokoll vollständig ist
process.on("unhandledRejection", (e) => { fehler++; sag("✗ UNERWARTET", String(e && e.stack || e).slice(0, 900)); schluss(1); });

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
await sim("bootstatus", ID, "-b"); sag("Gerät läuft");
await sim("status_bar", ID, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100", "--cellularBars", "4", "--wifiBars", "3").catch(() => {});

async function bild(name, hoehe = "1500") {
  const png = path.join(aus, name + ".png"), jpg = path.join(aus, name + ".jpg");
  try {
    await sim("io", ID, "screenshot", "--type=png", png);
    await lauf("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "62", "-Z", hoehe, png, "--out", jpg], { timeout: 60000 });
    await schreibe(`#BILD ${name}\n${fs.readFileSync(jpg).toString("base64").replace(/.{1000}/g, "$&\n")}\n#ENDE ${name}`);
  } catch (e) { fehler++; sag("  ✗ Bild", name, String(e.message).slice(0, 300)); }
}
async function oeffne(pfad, ms = 40000) {
  for (let i = 1; i <= 3; i++) {   // direkt nach dem Start nimmt das Gerät die Adresse manchmal erst beim zweiten Mal an
    const m = bis((x) => (x.a === "geladen" || x.a === "Verlauf") && x.ort === "/" + pfad, ms);
    try { await sim("openurl", ID, B + pfad); } catch (e) { sag("  openurl, Versuch", i, String(e.message).slice(-200)); await warte(4000); continue; }
    const r = await m; if (r) { await warte(900); return r; }
    sag("  keine Meldung von /" + pfad, "Versuch", i);
  }
  return null;
}

const pilleDa = (m) => pruef(m.pille && m.pille[3] <= m.fenster[1] && !m.weg, `Pille ganz im Fenster: ${m.pille} von ${m.fenster}`);
/* ── 1. Bildschirmfotos ── */
if (teil === "voll") for (const [design, name] of [["light", "hell"], ["dark", "dunkel"]]) {
  await sim("ui", ID, "appearance", design);
  for (const [n, pfad] of [["start", ""], ["formel-1", "formel-1/"], ["wertung", "#v=standings"]]) {
    sag(`== a-${n}-${name}`);
    const erstes = n === "start" && name === "hell", m = await oeffne(pfad, erstes ? 90000 : 15000);
    if (erstes) await warte(5000); zeige(m || letzte()); await bild(`a-${n}-${name}`);
    pruef(!!m, "Seite meldet sich"); if (m) { pruef(m.design === name, `Design ${m.design}`); pilleDa(m); }
  }
}

/* ── 2. Zustände ── */
/* Befehl an die sichtbare Seite, dann auf ihre Meldung warten */
async function tu(b, f, ms = 20000) { const m = bis(f, ms); await befehl(letzte().k, b); const r = await m; if (!r) throw new Error(`keine Meldung nach „${b.join(" ")}“`); await warte(500); return r; }
const gehe = (pfad) => tu(["gehe", "/" + pfad], (m) => m.a === "geladen" && m.ort === "/" + pfad);
async function schritt(name, mach, nach, foto = true) {
  sag(`== b-${name}`);
  try { const w = await mach(); await warte(600); if (foto) await bild("b-" + name); const m = await tu(["miss"], (x) => x.a === "Messung"); zeige({ ...m, weg_dorthin: w && w.a }); nach(m, w); } catch (e) { fehler++; sag("  ✗ FEHLER", e.message); if (foto) await bild("b-" + name + "-fehler"); }
}
await sim("ui", ID, "appearance", "light");
if (teil === "varianten") { await varianten(); await schluss(fehler ? 1 : 0); }
let stelle = -1; const daheim = (m, w) => pruef(m.ort === "/" && m.an === "kal" && Math.abs(m.y - stelle) <= 3, `zurück in der Zeitleiste: ${m.ort}, Stelle ${m.y} statt ${stelle} (${w.a}, ${m.art})`);
await oeffne("");
await schritt("01-runter", () => tu(["rolle", 900], (m) => m.a === "gescrollt"), (m) => { pruef(m.y > 200, `gescrollt: ${m.y}`); pruef(m.weg, "Pille weg"); });
await schritt("02-hoch", () => tu(["rolle", -60], (m) => m.a === "gescrollt"), (m) => { pilleDa(m); pruef(m.iphone && m.browser && m.schatten.includes("2px 8px"), `Schatten: ${m.schatten} (iPhone ${m.iphone}, Browser ${m.browser})`); stelle = m.y; });
await schritt("03-mehr", () => tu(["tipp", '.anav-unten [data-p="mehr"]'], (m) => m.mehr), (m) => pruef(m.mehr && m.blatt && Math.abs(m.blatt[3] - m.fenster[1]) < 1.5, `„Mehr“ bis zum unteren Rand: ${m.blatt} von ${m.fenster}`));
await schritt("04-mehr-zu", () => tu(["tipp", ".amehr-zu"], (m) => m.a === "Tipp" && !m.mehr), (m) => pruef(!m.mehr && Math.abs(m.y - stelle) <= 3, `„Mehr“ zu, Stelle ${m.y} statt ${stelle}`));
await schritt("05-wertung", () => tu(["tipp", '.anav-unten [data-p="wer"]'], (m) => m.ort === "/#v=standings"), (m) => pruef(m.ort === "/#v=standings" && m.an === "wer", `Ansicht ${m.ort}, markiert ${m.an}`), false);
await schritt("06-zurueck", () => tu(["zurueck"], (m) => m.ort === "/"), daheim);
await schritt("07-serien", () => tu(["tipp", '.anav-unten [data-p="ser"]'], (m) => m.a === "geladen" && m.ort === "/serien/"), (m) => pruef(m.ort === "/serien/" && m.an === "ser", `Seite ${m.ort}, markiert ${m.an}`));
await schritt("08-zurueck-seite", () => tu(["zurueck"], (m) => m.ort === "/" && m.a !== "gezeigt"), daheim);
await schritt("09-weit-zurueck", async () => { for (const p of ["strecken/", "formel-1/", "testfahrten/", "in-der-naehe/", "kalender/", "motogp/"]) await gehe(p); return tu(["zurueck", 6], (m) => m.ort === "/" && m.a !== "gezeigt"); }, daheim);
await schritt("10-kalender-fenster", async () => { await gehe("formel-1/"); return tu(["tipp", "#abo"], (m) => m.fensterAuf); }, (m) => pruef(m.fensterAuf && Math.abs(m.fensterAuf[3] - m.fenster[1]) < 1.5, `Fenster bis zum unteren Rand: ${m.fensterAuf} von ${m.fenster}`));
await schritt("10b-fenster-zu", () => tu(["tipp", "#closeabo"], (m) => m.a === "Tipp" && !m.fensterAuf), (m) => pruef(!m.fensterAuf, "Fenster zu"));
await schritt("11-seitenende", async () => { await gehe("formel-1/"); return tu(["zu", 1e6], (m) => m.a === "gescrollt"); }, (m) => { pruef(m.y + m.fenster[1] >= m.seite - 3, `am Ende: ${m.y} + ${m.fenster[1]} von ${m.seite}`); pilleDa(m); pruef(m.fuss && m.fuss[3] <= m.pille[1], `Fußzeile über der Pille: ${m.fuss} / ${m.pille}`); });
await schritt("12-startseite-ende", async () => { await gehe(""); return tu(["zu", 1e6], (m) => m.a === "gescrollt"); }, (m) => { pilleDa(m); pruef(m.fuss && m.fuss[3] <= m.pille[1], `Fußzeile über der Pille: ${m.fuss} / ${m.pille}`); });
await sim("ui", ID, "appearance", "dark");
await schritt("13-mehr-dunkel", async () => { await gehe(""); return tu(["tipp", '.anav-unten [data-p="mehr"]'], (m) => m.mehr); }, (m) => pruef(m.mehr && m.design === "dunkel", `„Mehr“ offen, Design ${m.design}`));
await schritt("14-fenster-dunkel", async () => { await gehe("formel-1/"); return tu(["tipp", "#abo"], (m) => m.fensterAuf); }, (m) => pruef(m.fensterAuf && m.design === "dunkel", `Fenster offen, Design ${m.design}`));
await schluss(fehler ? 1 : 0);

/* ── Varianten: dieselbe Stelle mit verschiedenen Regeln, je in einem neuen Tab ── */
async function varianten() {
  const GLEITEN = ".anav-unten.weg{transform:translateY(calc(100% + 16px))!important}", LANGSAM = ".anav-unten,.anav-unten.weg{transition-duration:6s!important;transition-delay:0s!important;transition-timing-function:linear!important}";
  const fall = async (name, pfad, css, mach) => {
    sag(`== ${name}`);
    try { if (!await oeffne(pfad, 20000)) throw new Error("Seite meldet sich nicht"); if (css) { await befehl(letzte().k, ["stil", css]); await warte(500); } await mach((x) => bild(`v-${name}${x || ""}`, "1000")); zeige(await tu(["miss"], (m) => m.a === "Messung")); }
    catch (e) { fehler++; sag("  ✗ FEHLER", e.message); await bild(`v-${name}-fehler`, "1000"); }
  };
  const rolle = (d) => tu(["rolle", d], (m) => m.a === "gescrollt"), mehr = () => tu(["tipp", '.anav-unten [data-p="mehr"]'], (m) => m.mehr);
  const hin = async (b) => { await rolle(900); await rolle(-60); await b("-1"); await rolle(-60); await b("-2"); };
  const zeitlupe = async (b) => { await rolle(900); await warte(6000); await rolle(-60); await warte(600); await b("-mitte"); await warte(6000); await b("-ende"); };
  await oeffne("", 90000); await warte(4000);
  await fall("p0-gleiten", "", GLEITEN, hin);
  await fall("p1-am-platz", "", "", hin);
  await fall("p2-gleiten-langsam", "", GLEITEN + LANGSAM, zeitlupe);
  await fall("p3-am-platz-langsam", "", LANGSAM, zeitlupe);
  await fall("m0-mehr", "", "", async (b) => { await mehr(); await b("-1"); await warte(4000); await b("-2"); await tu(["tipp", ".amehr-zu"], (m) => m.a === "Tipp" && !m.mehr); await b("-zu"); });
  await fall("m1-flaeche-72", "", ".amehr-hg{background:rgba(10,9,8,.72)!important}", async (b) => { await mehr(); await b(); });
  await fall("m2-flaeche-60", "", ".amehr-hg{background:rgba(10,9,8,.6)!important}", async (b) => { await mehr(); await b(); });
  await fall("m3-kopf-lose", "", ".gbar{position:static!important}", async (b) => { await mehr(); await b(); });
  await fall("m4-kopf-dunkel", "", ".mehr-offen .gbar{background:#7f7e79!important}", async (b) => { await mehr(); await b(); });
  await fall("m5-formel-1", "formel-1/", "", async (b) => { await mehr(); await b(); });
}
