/* APEX – Serienseiten und Serienübersicht: Interaktionen.
   Die Seiten sind fertiges HTML; dieses Skript ergänzt nur Bedienung und rückt „Nächstes Rennen“
   nach dem heutigen Datum vor. Es lädt nur eigene Dateien nach: auf der Seite „In der Nähe“ bei Bedarf die Ortsliste
   (beim Tippen ins Suchfeld) und die Karte einer anderen Region (beim Kartenwechsel), auf der Seite „Änderungen“ und den
   Serienseiten die Meldungen (data/aenderungen.json). Es speichert nur die Einstellung „Ergebnisse verbergen“, die
   Serienauswahl und das gewählte Design (gleiche Schlüssel wie in der App), auf der Seite „In der Nähe“ den gewählten
   Startort und auf der Seite „Änderungen“, welche Meldungen in der Zeitleiste ausgeblendet sind. Es meldet den Service Worker der App an (sw.js im Hauptordner, Bereich
   wie in der App), damit die Seiten auch ohne vorherigen Besuch der App offline verfügbar werden. */
/* ═══ Navigation: Anfang – dieser Block steht wortgleich in serienseiten.js und index.html ═══
   Kopfleiste, Pille und Blatt „Mehr“ stehen fest im HTML jeder Seite; das Skript ergänzt nur die Bedienung. */
/* Android-Zurück (und Zurück-Wischen) schließt ein offenes Fenster, statt die Seite zu verlassen (CloseWatcher, wo es ihn gibt).
   zu = schließt das Fenster; beim Schließen auf anderem Weg destroy() aufrufen */
function zurueckSchliesst(zu){
  if(typeof CloseWatcher!=="function")return null;
  try{const w=new CloseWatcher();w.onclose=zu;return w;}catch(e){return null;}
}
/* o.fokus(ev,fenster) = Tab im Fenster halten; o.klick(p) = Reiter selbst erledigen (App: Ansichten), true = erledigt.
   p: Kürzel des Reiters (data-p). Rückgabe: markiere(p) setzt den aktiven Reiter, zeigen(true) holt die Pille zurück */
function navigation(o){
  const h=document.documentElement, leiste=document.querySelector(".gbar-nav"), pille=document.querySelector(".anav-unten"), blatt=document.querySelector(".amehr"), grund=document.querySelector(".amehr-hg");
  const breit=matchMedia("(min-width:700px)"), sichtbar=x=>x.getClientRects().length>0;
  /* Zusatz-Reiter stehen ab diesen Fensterbreiten in der Kopfleiste (Stufen im CSS), sonst im Blatt – dann ist „Mehr“ markiert */
  const STUFEN={str:1004,nah:1130,reg:1224,tv:1360}, stufe={};
  let aktiv=(document.querySelector(".gbar-nav .an,.anav-unten .an")||{dataset:{}}).dataset.p;
  function setze(nav,p){
    if(nav)nav.querySelectorAll("[data-p]").forEach(x=>{const an=x.dataset.p===p;x.classList.toggle("an",an);if(an)x.setAttribute("aria-current","page");else x.removeAttribute("aria-current");});
  }
  function markiere(p){
    if(p)aktiv=p;
    setze(leiste,stufe[aktiv]&&!stufe[aktiv].matches?"mehr":aktiv); setze(pille,stufe[aktiv]?"mehr":aktiv);
  }
  Object.keys(STUFEN).forEach(k=>{stufe[k]=matchMedia("(min-width:"+STUFEN[k]+"px)");if(stufe[k].addEventListener)stufe[k].addEventListener("change",()=>markiere());});
  markiere();

  /* Blatt „Mehr“: Esc, Tipp daneben und Android-Zurück schließen, der Fokus kehrt zum Knopf zurück */
  const knoepfe=[...document.querySelectorAll('[data-p="mehr"]')], offen=()=>h.classList.contains("mehr-offen");
  let von=null, waechter=null;
  function schalte(an){h.classList.toggle("mehr-offen",an);knoepfe.forEach(b=>b.setAttribute("aria-expanded",String(an)));}
  function auf(knopf){
    von=knopf; schalte(true); waechter=zurueckSchliesst(()=>{waechter=null;zu();});
    const ziel=breit.matches?[...blatt.querySelectorAll("a")].find(sichtbar):blatt.querySelector(".amehr-zu"); if(ziel)ziel.focus({preventScroll:true});
  }
  function zu(still){
    if(!offen())return;
    schalte(false); if(waechter){const w=waechter;waechter=null;w.destroy();}
    const ziel=von&&sichtbar(von)?von:knoepfe.find(sichtbar); if(!still&&ziel)ziel.focus({preventScroll:true});
  }
  if(grund)grund.addEventListener("click",()=>zu());
  if(blatt)blatt.querySelector(".amehr-zu").addEventListener("click",()=>zu());
  document.addEventListener("keydown",e=>{if(offen()){if(e.key==="Escape")zu();else o.fokus(e,blatt);}});
  /* aus dem Zwischenspeicher des Browsers zurück: Blatt geschlossen */
  window.addEventListener("pagehide",()=>zu(true));

  /* Tippen auf Reiter, Einträge und Logo. Der Reiter der gezeigten Seite führt an ihren Anfang */
  const LINKS=":is(.gbar-nav,.anav-unten,.amehr) a,.gbar-logo", ohneDatei=u=>u.split("#")[0].split("?")[0].replace(/index\.html$/,"");
  document.querySelectorAll(LINKS).forEach(a=>{if(ohneDatei(a.href)===ohneDatei(location.href))a.dataset.hier="";});
  document.addEventListener("click",e=>{
    const x=e.target.closest&&e.target.closest(LINKS+',[data-p="mehr"]'); if(!x||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const p=x.dataset.p||(x.closest("li")||{dataset:{}}).dataset.k||(x.classList.contains("gbar-logo")?"kal":"");
    if(p==="mehr"){if(offen())zu();else auf(x);return;}
    if(o.klick&&o.klick(p)){e.preventDefault();zu(true);}
    else if(x.dataset.hier!=null&&!x.hash){e.preventDefault();zu(true);window.scrollTo({top:0});}
  });

  /* Handy: Beim Runterscrollen gleitet die Pille weg (und der Knopf „Heute“ rutscht nach), beim Hochscrollen kommt sie zurück.
     Es zählt nur, was von Hand gescrollt wird – Sprünge und die Tab-Taste zeigen sie, ebenso Anfang und Ende der Seite */
  let weg=false, y0=window.scrollY||0, strecke=0, vonHand=false;
  function zeigen(an){
    if(weg===!an||!pille)return; weg=!an; pille.classList.toggle("weg",weg);
    const heute=document.getElementById("jumpnow"); if(heute)heute.classList.toggle("tief",weg);
  }
  const hand=()=>{vonHand=true;}, ruhe=()=>{vonHand=false;strecke=0;};
  window.addEventListener("touchmove",hand,{passive:true});
  window.addEventListener("wheel",hand,{passive:true});
  document.addEventListener("keydown",e=>{if(e.key==="Tab")zeigen(true);else if(/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key))hand();});
  document.addEventListener("click",ruhe,true);
  window.addEventListener("pageshow",()=>{ruhe();y0=window.scrollY||0;zeigen(true);});
  window.addEventListener("scroll",()=>{
    const ende=h.scrollHeight-window.innerHeight, y=Math.max(0,Math.min(window.scrollY||0,ende)), d=y-y0; y0=y;
    if(breit.matches||!vonHand||y<40||y>ende-24){strecke=0;zeigen(true);return;}
    if(d*strecke<0)strecke=0;
    strecke+=d;
    if(strecke>24)zeigen(false);else if(strecke<-12)zeigen(true);
  },{passive:true});

  /* Kommt die Seite an einem anderen Tag wieder in den Vordergrund als sie geladen wurde (installierte App, offener Tab), lädt sie
     einmal frisch – sonst stünde „Heute“ auf dem alten Datum. Am selben Tag und ohne Netz nicht */
  const tag=()=>new Date().toDateString(), geladenAm=tag(); let frisch=false;
  function neuerTag(){
    if(frisch||document.visibilityState!=="visible"||navigator.onLine===false||tag()===geladenAm)return;
    frisch=true; location.reload();
  }
  document.addEventListener("visibilitychange",neuerTag);
  window.addEventListener("pageshow",e=>{if(e.persisted)neuerTag();});

  /* Ziele der Navigation beim Überfahren bzw. Antippen vorladen */
  if(typeof HTMLScriptElement==="function"&&HTMLScriptElement.supports&&HTMLScriptElement.supports("speculationrules")){
    const s=document.createElement("script"); s.type="speculationrules";
    s.textContent=JSON.stringify({prerender:[{where:{selector_matches:":is(.gbar,.anav-unten,.amehr) a:not([data-hier])"},eagerness:matchMedia("(hover:hover)").matches?"moderate":"conservative"}]});
    document.head.appendChild(s);
  }else{
    const geladen=new Set();
    ["pointerdown","mouseover","focusin"].forEach(t=>document.addEventListener(t,e=>{
      const a=e.target.closest&&e.target.closest(LINKS), u=a&&a.href.split("#")[0]; if(!u||a.dataset.hier!=null||geladen.has(u))return;
      geladen.add(u); const l=document.createElement("link"); l.rel="prefetch"; l.href=u; document.head.appendChild(l);
    },{passive:true}));
  }
  /* von außen gezeigt („Zurück“ in der App): das Scrollen an die alte Stelle zählt nicht als von Hand */
  return {markiere,zeigen(an){ruhe();zeigen(an);}};
}
/* ═══ Navigation: Ende ═══ */

(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* Kleine Schrift in Serienfarbe: aus var(--s-<serie>) die Textabstufung var(--s-<serie>-text) */
  const schriftFarbe = (c) => String(c).replace(/^var\((--s-[^)]+)\)$/, "var($1-text)");

  /* Service Worker: dieses Skript liegt im Hauptordner neben sw.js – Adresse und Bereich daraus, nicht aus der Seite */
  const skriptUrl = document.currentScript && document.currentScript.src;
  if (skriptUrl && "serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      try { navigator.serviceWorker.register(new URL("sw.js", skriptUrl).href, { scope: new URL("./", skriptUrl).href }).catch(() => {}); } catch (e) {}
    });
  }
  const root = document.documentElement;

  /* Design hell/dunkel: das Skript im <head> setzt es vor dem ersten Zeichnen (eigene Wahl unter apex_design, sonst wie Gerät
     bzw. Browser, auch wenn sich das ändert). Der Knopf ☀/☾ oben wechselt sofort, ohne Neuladen; eine Wahl gleich der
     Geräteeinstellung löscht den Schlüssel (dann folgt die Seite wieder dem Gerät). Teile mit einer Datei je Design (Karten)
     hören auf das Ereignis „apex-design“. */
  const DESIGN = "apex_design";
  const designMQ = window.matchMedia ? matchMedia("(prefers-color-scheme: light)") : null;
  const geraetHell = () => !!(designMQ && designMQ.matches);
  const istHell = () => root.getAttribute("data-design") === "hell";
  let designWahl = null;
  try { const v = localStorage.getItem(DESIGN); designWahl = v === "hell" || v === "dunkel" ? v : null; } catch (e) {}
  /* Kartendatei zum Design: karte/<name>.svg bzw. karte/<name>-hell.svg */
  const kartenDatei = (d) => (istHell() ? d.replace(/(-hell)?\.svg$/, "-hell.svg") : d.replace(/-hell\.svg$/, ".svg"));
  function design() {
    const hell = designWahl ? designWahl === "hell" : geraetHell(), vorher = istHell();
    root.setAttribute("data-design", hell ? "hell" : "dunkel");
    const m = $('meta[name="theme-color"]'); if (m) m.setAttribute("content", hell ? "#f6f3ec" : "#141210");
    $$(".dsw").forEach((b) => { const t = hell ? "Dunkles Design" : "Helles Design"; b.setAttribute("aria-label", t); b.setAttribute("title", t); });
    if (hell !== vorher) document.dispatchEvent(new CustomEvent("apex-design", { detail: hell }));
  }
  $$(".dsw").forEach((b) => b.addEventListener("click", () => {
    const hell = !istHell();
    designWahl = hell === geraetHell() ? null : hell ? "hell" : "dunkel";
    try { if (designWahl) localStorage.setItem(DESIGN, designWahl); else localStorage.removeItem(DESIGN); } catch (e) {}
    design();
  }));
  if (designMQ) { const f = () => { if (!designWahl) design(); }; if (designMQ.addEventListener) designMQ.addEventListener("change", f); else if (designMQ.addListener) designMQ.addListener(f); }
  addEventListener("storage", (e) => { if (e.key === DESIGN || e.key === null) { designWahl = e.newValue === "hell" || e.newValue === "dunkel" ? e.newValue : null; design(); } });
  design();

  const SPOILER = "apex_spoiler";
  /* Archivseiten (<html data-archiv>, Rückblick einer Saison): Ergebnisse immer sichtbar – kein Schalter, apex_spoiler wirkt nicht */
  const ARCHIV = root.hasAttribute("data-archiv");
  /* Seitendaten der Serienseiten (#apex-seite): reihe = Jahres-Pfeile, archiv = Anker archivierter Saisons */
  const SEITE = (() => { const x = document.getElementById("apex-seite"); try { return x ? JSON.parse(x.textContent) : null; } catch (e) { return null; } })();
  const heute = (() => {
    try { return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }); }
    catch (e) { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  })();

  /* Vorschau ohne Ordneradressen (…/formel-1/index.html): Verweise auf Ordner mit index.html ergänzen */
  function ordnerLinks(r) {
    if (/\/index\.html$/.test(location.pathname)) $$("a[href]", r).forEach((a) => {
      const m = /^((?:\.\.?\/)+(?:[\w-]+\/)*|(?:[\w-]+\/)+)([?#].*)?$/.exec(a.getAttribute("href"));
      if (m) a.setAttribute("href", m[1] + "index.html" + (m[2] || ""));
    });
  }
  ordnerLinks();
  navigation({ fokus: fokusHalten });

  /* Kurzer Hinweis unten */
  let uhr = 0;
  function hinweis(t) { const el = $("#toast"); if (!el) return; el.textContent = t; el.classList.add("on"); clearTimeout(uhr); uhr = setTimeout(() => el.classList.remove("on"), 2600); }

  /* Ergebnisse verbergen */
  const schalter = $("#spoiler");
  function spoiler(an, speichern) {
    root.classList.toggle("sp", an);
    $$(".auf").forEach((x) => x.classList.remove("auf"));
    if (schalter) schalter.setAttribute("aria-checked", String(an));
    if (speichern) { try { localStorage.setItem(SPOILER, an ? "1" : "0"); } catch (e) {} hinweis(an ? "Ergebnisse verborgen" : "Ergebnisse sichtbar"); }
  }
  if (schalter) {
    schalter.setAttribute("aria-checked", String(root.classList.contains("sp")));
    schalter.addEventListener("click", () => spoiler(!root.classList.contains("sp"), true));
  }
  if (!ARCHIV) addEventListener("storage", (e) => { if (e.key === SPOILER) spoiler(e.newValue === "1", false); });

  /* Klicks: Zeile aufklappen, Ergebnis aufdecken */
  function oeffnen(li, an) {
    if (an == null) an = !li.classList.contains("open");
    li.classList.toggle("open", an);
    const b = $(".gp", li); if (b) b.setAttribute("aria-expanded", String(an));
  }
  document.addEventListener("click", (ev) => {
    const r = ev.target.closest(".reveal");
    if (r) { const z = r.closest(".race,.wert"); if (z) z.classList.add("auf"); return; }
    const g = ev.target.closest(".race .gp");
    if (g) oeffnen(g.closest(".race"));
  });
  function zuZeile(id, sanft) {
    const li = document.getElementById("r-" + id);
    if (!li) {
      /* Alter Anker eines Events, das jetzt auf der Archivseite seiner Saison steht: dorthin weiterleiten (nur bekannte Anker) */
      const z = SEITE && SEITE.archiv && SEITE.archiv.find((x) => x[1].includes(id));
      if (z) location.replace(z[0] + (/\/index\.html$/.test(location.pathname) ? "index.html" : "") + "#r-" + id);
      return;
    }
    /* Zeile einer anderen Saison: vorher umschalten */
    const s = li.closest(".saison"); if (s && s.hidden) saisonZeigen(s.dataset.saison);
    oeffnen(li, true);
    const erg = li.querySelector("details.erg"); if (erg) erg.open = true;
    li.scrollIntoView({ block: "center", behavior: sanft ? "smooth" : "auto" });
    li.classList.remove("hl"); void li.offsetWidth; li.classList.add("hl");
  }

  /* Wo schauen? – Land umschalten */
  $$(".seg button[data-l]").forEach((b) => b.addEventListener("click", () => {
    $$(".seg button[data-l]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $$(".tvland").forEach((x) => x.classList.toggle("on", x.dataset.land === b.dataset.l));
  }));

  /* Saisons (Serien- und Streckenseiten): Umschalter über den Terminen, gezeigt wird eine Saison */
  const saisons = $$(".saison[data-saison]");
  function saisonZeigen(k) {
    if (!saisons.some((s) => s.dataset.saison === k)) return;
    saisons.forEach((s) => { s.hidden = s.dataset.saison !== k; });
    $$(".saisonseg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.saison === k)));
    jahrNavZeigen(k);
    document.dispatchEvent(new CustomEvent("apex-saison", { detail: k }));   /* Saisonkarte folgt der Saison */
  }
  $$(".saisonseg button").forEach((b) => b.addEventListener("click", () => saisonZeigen(b.dataset.saison)));
  /* Jahres-Pfeile (Serien- und Archivseiten) in der Kopfleiste neben dem Hell/Dunkel-Knopf: in der Mitte die gezeigte Saison, ‹ › daneben
     (Zieljahr nur in title und aria-label). Saisons auf derselben Seite sind Knöpfe (schalten wie der Umschalter um), archivierte
     Saisons und die Serienseite echte Links; am Ende ausgegraut.
     Nach dem Umschalten baut das Skript die Pfeile aus SEITE.reihe ([Schlüssel, Name, Link oder null]) neu. */
  const jahrnav = $(".jahrnav");
  const escJ = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function jnPfeil(r, seite) {
    const z = `<span class="jn-z" aria-hidden="true">${seite === "vor" ? "‹" : "›"}</span>`;
    if (!r) return `<span class="jn-p jn-${seite}" aria-disabled="true">${z}</span>`;
    const t = "Saison " + escJ(r[1]);
    return r[2] != null ? `<a class="jn-p jn-${seite}" href="${escJ(r[2])}" title="${t}" aria-label="${t}">${z}</a>`
      : `<button class="jn-p jn-${seite}" type="button" data-saison="${escJ(r[0])}" title="${t}" aria-label="${t}">${z}</button>`;
  }
  function jahrNavZeigen(k) {
    const R = SEITE && SEITE.reihe; if (!jahrnav || !R || jahrnav.dataset.aktuell === k) return;
    const i = R.findIndex((r) => r[0] === k); if (i < 0) return;
    jahrnav.dataset.aktuell = k;
    jahrnav.innerHTML = jnPfeil(R[i - 1], "vor") + `<b class="jn-jahr">${escJ(R[i][1])}</b>` + jnPfeil(R[i + 1], "nach");
    ordnerLinks(jahrnav);
  }
  if (jahrnav) jahrnav.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-saison]"); if (!b) return;
    const seite = b.classList.contains("jn-vor") ? "vor" : "nach";
    saisonZeigen(b.dataset.saison);
    const n = $(`.jn-${seite}:not([aria-disabled])`, jahrnav) || $(".jn-p:not([aria-disabled])", jahrnav); if (n) n.focus();
  });
  /* Gezeigte Saison: Umschalter oder Jahres-Pfeile */
  const gezeigteSaison = () => { const an = $(".saisonseg button[aria-pressed='true']"); return an ? an.dataset.saison : jahrnav && saisons.some((s) => s.dataset.saison === jahrnav.dataset.aktuell) ? jahrnav.dataset.aktuell : null; };
  /* Farbbalken der Streckenseiten: Serien der gezeigten Saison (data-saisons: je Saison [Kürzel, Farbe]) */
  const balken = $(".bar.serien[data-saisons]");
  if (balken) {
    let BS = null; try { BS = JSON.parse(balken.dataset.saisons); } catch (e) {}
    document.addEventListener("apex-saison", (ev) => {
      const l = BS && BS[ev.detail]; if (!l || !l.length) return;
      balken.title = l.map((x) => x[0]).join(" · ");
      balken.innerHTML = l.map((x) => `<i style="background:${x[1]}"></i>`).join("");
    });
  }
  /* abgeschlossen: alle Termine der Saison liegen vor heute */
  saisons.forEach((s) => { const a = $(".abg", s); if (a && s.dataset.bis && s.dataset.bis < heute) a.hidden = false; });

  /* Seiten „Saison“ und „Testfahrten“: Countdown je Karte und Übersichtszeile nach Kalendertagen (deutsche Zeit) – in N Tagen,
     morgen, heute, läuft (zwischen d0 und d1), nach d1 „gestartet“ bzw. data-nach („vorbei“); ohne JavaScript bleibt das
     Feld leer. Nach dem Tausch der Karte „Nächster Test“ läuft er erneut (countdowns()). */
  const tagNr = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
  const countdowns = () => $$(".sz-cd[data-d0]").forEach((el) => {
    const t = tagNr(el.dataset.d0) - tagNr(heute), d1 = el.dataset.d1 || el.dataset.d0;
    el.classList.remove("live");
    if (t > 1) el.textContent = "in " + t + " Tagen";
    else if (t === 1) el.textContent = "morgen";
    else if (t === 0) { el.textContent = "heute"; el.classList.add("live"); }
    else if (heute <= d1) { el.textContent = "läuft"; el.classList.add("live"); }
    else el.textContent = el.dataset.nach || "gestartet";
  });
  countdowns();
  /* Titelverteidiger (bei „Ergebnisse verbergen“ verdeckt): nur diese Karte aufdecken, nichts gespeichert */
  $$(".sz-tv .tvr").forEach((b) => b.addEventListener("click", () => b.closest(".sz-tv").classList.add("auf")));
  /* Gruppenauswahl: blendet Übersicht und Karten nach Gruppe aus, nichts gespeichert; ohne JavaScript ausgeblendet */
  const szLeiste = $(".sz-leiste");
  if (szLeiste) {
    const kn = $$("button", szLeiste);
    szLeiste.hidden = false;
    kn.forEach((k) => k.addEventListener("click", () => {
      const g = k.dataset.g;
      kn.forEach((x) => x.setAttribute("aria-pressed", String(x === k)));
      $$(".sz[data-gruppe], .sz-ul li[data-gruppe]").forEach((c) => { c.hidden = !!g && c.dataset.gruppe !== g; });
      $$(".sz-monat").forEach((m) => { m.hidden = !$$(".sz", m).some((c) => !c.hidden); });
    }));
  }

  /* Abschnittsnavigation markieren */
  const links = $$(".subnav a");
  if (links.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
    }), { rootMargin: "-40% 0px -55% 0px" });
    links.forEach((a) => { const el = document.getElementById(a.getAttribute("href").slice(1)); if (el) io.observe(el); });
  }

  /* Termine abonnieren */
  const veil = $("#veil"), abo = $("#abo");
  let aboVon = null, aboWacht = null;   /* Knopf oder Textlink, der die Auswahl geöffnet hat (Fokus kehrt dorthin zurück); Android-Zurück schließt */
  function aboZu() {
    if (!veil || !veil.classList.contains("on")) return;
    veil.classList.remove("on"); if (aboWacht) { const w = aboWacht; aboWacht = null; w.destroy(); }
    const z = aboVon && aboVon.isConnected ? aboVon : abo; if (z) z.focus();
  }
  /* Fokus im Fenster halten: Tab nach dem letzten Element zum ersten, Umschalt+Tab umgekehrt */
  function fokusHalten(ev, fenster) {
    if (ev.key !== "Tab") return;
    const els = $$("a[href],button", fenster).filter((x) => x.tabIndex >= 0 && !x.disabled && x.getClientRects().length);
    if (!els.length) return;
    const i = els.indexOf(document.activeElement), ende = els.length - 1;
    const ziel = i < 0 ? (ev.shiftKey ? ende : 0) : ev.shiftKey && i === 0 ? ende : !ev.shiftKey && i === ende ? 0 : -1;
    if (ziel >= 0) { ev.preventDefault(); els[ziel].focus(); }
  }
  /* Android: Hinweiszeile im Fenster zeigen, „iPhone / Apple Kalender“ ausblenden – erkannt nur hier im Browser, nichts wird gesendet */
  const ANDROID = /android/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.userAgent || "");
  if (veil && ANDROID) { const z = $(".android", veil), i = $("a.opt", veil); if (z) z.hidden = false; if (i) i.hidden = true; }
  /* Umschalter „Alle Sessions | Ohne Trainings“: tauscht alle vier Wege und den Text gemeinsam (data-ohne = Ziel bzw. Text
     ohne Trainings). Beim Öffnen immer „Alle Sessions“, die Wahl wird nicht gespeichert. */
  const umKnoepfe = veil ? $$(".um [data-um]", veil) : [], umZiele = veil ? $$("[data-ohne]", veil) : [];
  umZiele.forEach((x) => { x.dataset.alle = x.id === "abotext" ? x.textContent : x.id === "copyabo" ? x.dataset.url : x.getAttribute("href"); });
  function umfang(ohne) {
    umKnoepfe.forEach((b) => { const an = (b.dataset.um === "ohne") === ohne; b.setAttribute("aria-checked", an ? "true" : "false"); b.tabIndex = an ? 0 : -1; });
    umZiele.forEach((x) => { const w = ohne ? x.dataset.ohne : x.dataset.alle; if (x.id === "abotext") x.textContent = w; else if (x.id === "copyabo") x.dataset.url = w; else x.setAttribute("href", w); });
  }
  umKnoepfe.forEach((b) => {
    b.addEventListener("click", () => umfang(b.dataset.um === "ohne"));
    b.addEventListener("keydown", (ev) => {
      if (!/^Arrow/.test(ev.key)) return;
      ev.preventDefault(); const ziel = umKnoepfe.find((x) => x !== b); if (ziel) { umfang(ziel.dataset.um === "ohne"); ziel.focus(); }
    });
  });
  /* Seite „Saison“: ein Fenster für alle Serien (data-mehrere) – Ziele und Text der Serie des Knopfs (data-abo) aus #apex-abo */
  const mehrere = !!veil && veil.hasAttribute("data-mehrere");
  let aboDaten = {};
  if (mehrere) { try { aboDaten = JSON.parse($("#apex-abo").textContent); } catch (e) {} }
  function aboFuellen(sk) {
    const d = aboDaten[sk]; if (!d) return;
    const ziele = [d.w, d.g, d.o], ohne = [d.w2, d.g2, d.o2];
    $$("a.opt", veil).forEach((a, i) => { a.dataset.alle = ziele[i]; a.dataset.ohne = ohne[i] || ""; a.setAttribute("href", ziele[i]); });
    const text = $("#abotext"), kopie = $("#copyabo");
    if (text) { text.dataset.alle = d.t; text.dataset.ohne = d.t2 || ""; text.textContent = d.t; }
    if (kopie) { kopie.dataset.alle = d.u; kopie.dataset.ohne = d.u2 || ""; kopie.dataset.url = d.u; }
    const um = $(".um", veil), hw = $(".umhinweis", veil);
    if (um) um.hidden = !d.w2;
    if (hw) hw.hidden = !d.w2;
    /* „Hilfe zum Verbinden“ und QR-Code: Anleitungsseite mit dem Anker der Serie */
    const h = $(".hilfe", veil), q = $(".qr", veil);
    if (h) h.setAttribute("href", h.dataset.basis + "#" + sk);
    if (q) q.dataset.qr = q.dataset.basis + "#" + sk;
  }
  /* QR-Code (nur am PC: breite Ansicht mit Maus): zeigt die Adresse der Anleitung kalender/#<serie> zum Scannen mit dem Handy.
     qr/qrcode.js (MIT-Lizenz, qr/LIZENZ.txt) liegt im eigenen Ordner und wird erst beim ersten Öffnen am PC geladen. Dunkle
     Punkte auf hellem Grund mit Ruhezone von 4 Modulen – in beiden Designs gleich, damit jede Kamera ihn liest. */
  const qrMQ = window.matchMedia ? matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)") : null;
  let qrLaden = null;
  function qrSkript() {
    if (typeof window.qrcode === "function") return Promise.resolve();
    if (!qrLaden) qrLaden = new Promise((ok, nein) => {
      const s = document.createElement("script");
      s.src = skriptUrl ? new URL("qr/qrcode.js", skriptUrl).href : $(".qr", veil).dataset.skript;
      s.onload = ok; s.onerror = () => { qrLaden = null; nein(); };
      document.head.appendChild(s);
    });
    return qrLaden;
  }
  function qrZeigen() {
    const q = veil && $(".qr", veil); if (!q) return;
    if (!(qrMQ && qrMQ.matches) || !q.dataset.qr) { q.hidden = true; return; }
    const url = q.dataset.qr, bild = $(".qr-bild", q);
    if (bild.dataset.fuer === url) { q.hidden = false; return; }
    qrSkript().then(() => {
      const qr = window.qrcode(0, "M"); qr.addData(url); qr.make();
      const n = qr.getModuleCount(), r = 4, g = n + 2 * r; let d = "";
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += "M" + (x + r) + " " + (y + r) + "h1v1h-1z";
      bild.innerHTML = '<svg viewBox="0 0 ' + g + " " + g + '" width="152" height="152" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><rect width="' + g + '" height="' + g + '" fill="#fff"/><path d="' + d + '" fill="#141210"/></svg>';
      bild.dataset.fuer = url; q.hidden = false;
    }).catch(() => { q.hidden = true; });
  }
  function aboAuf(von) { aboVon = von; if (mehrere && von && von.dataset.abo) aboFuellen(von.dataset.abo); if (umKnoepfe.length) umfang(false); veil.classList.add("on"); aboWacht = zurueckSchliesst(() => { aboWacht = null; aboZu(); }); qrZeigen(); const o = $(".opt:not([hidden])", veil); if (o) o.focus(); }
  if (veil && (abo || mehrere)) {
    if (abo) abo.addEventListener("click", (ev) => { ev.preventDefault(); aboAuf(abo); });
    /* Textlink im Hinweis „Kalender … noch nicht veröffentlicht“ (auch in nachgeladenen Karten): dieselbe Auswahl */
    document.addEventListener("click", (ev) => { const a = ev.target.closest && ev.target.closest("a.abolink"); if (a) { ev.preventDefault(); aboAuf(a); } });
    $("#closeabo").addEventListener("click", aboZu);
    veil.addEventListener("click", (ev) => { if (ev.target === veil) aboZu(); });
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") aboZu(); else if (veil.classList.contains("on")) fokusHalten(ev, veil); });
    $$("a.opt", veil).forEach((a) => a.addEventListener("click", () => setTimeout(aboZu, 300)));
    const kopie = $("#copyabo");
    if (kopie) kopie.addEventListener("click", () => { kopieren(kopie.dataset.url); aboZu(); });
  }
  /* Seite „Kalender verbinden“: „Adresse kopieren“ kopiert die https-Adresse (ohne JavaScript ein Link auf die Datei) */
  document.addEventListener("click", (ev) => { const a = ev.target.closest && ev.target.closest("a.kv-copy"); if (a) { ev.preventDefault(); kopieren(a.dataset.url || a.href); } });
  function kopieren(url) {
    const alt = () => {
      try {
        const t = document.createElement("textarea"); t.value = url; t.setAttribute("readonly", "");
        t.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.appendChild(t); t.select();
        const ok = document.execCommand("copy"); document.body.removeChild(t);
        if (ok) { hinweis("Link kopiert"); return; }
      } catch (e) {}
      window.prompt("Link kopieren:", url);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => hinweis("Link kopiert"), alt);
    else alt();
  }

  /* Nächstes Rennen nach dem heutigen Datum: erstes Event, das noch nicht vorbei ist; bei gleichem Start nach data-rang
     (Hauptserie vor Rahmenserie, sonst Reihenfolge der Serien – wie der Generator) */
  const karte = $("#next .nextcard");
  let NEXT = karte ? karte.dataset.id || "" : "";
  if (karte) {
    const kand = $$("template.naechst").map((t) => ({ id: t.dataset.id, von: t.dataset.von, bis: t.dataset.bis, rang: +t.dataset.rang || 0, t }));
    if (NEXT) kand.push({ id: NEXT, von: karte.dataset.von, bis: karte.dataset.bis, rang: +karte.dataset.rang || 0, t: null });
    kand.sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : a.rang - b.rang));
    const x = kand.find((k) => k.bis >= heute), ende = $("#naechst-ende");
    const neu = x ? x.id : ende ? "" : NEXT;
    if (neu !== NEXT) {
      const q = x ? x.t : ende;
      if (q && q.content) { karte.replaceWith(q.content.cloneNode(true)); NEXT = neu; countdowns(); }
    }
    $$(".race.next").forEach((li) => { if (li.id !== "r-" + NEXT) li.classList.remove("next"); });
    const nl = NEXT && document.getElementById("r-" + NEXT); if (nl) nl.classList.add("next");
  }
  /* Gezeigte Saison: die mit dem nächsten Termin (wie die Karte), sonst die jüngste mit Terminen */
  if (saisons.length > 1) {
    const nl = NEXT && document.getElementById("r-" + NEXT), sn = nl && nl.closest(".saison");
    const mitTermin = saisons.filter((s) => s.dataset.bis).sort((a, b) => (a.dataset.bis < b.dataset.bis ? -1 : 1));
    const s = sn || mitTermin[mitTermin.length - 1] || saisons[0];
    saisonZeigen(s.dataset.saison);
  }
  if (/^#r-/.test(location.hash)) zuZeile(location.hash.slice(3), false);
  addEventListener("hashchange", () => { if (/^#r-/.test(location.hash)) zuZeile(location.hash.slice(3), true); });

  /* Wertung mit zwei Tabellen (Fahrer | Teams, Hypercar | LMGT3 …): Umschalter, gezeigt wird eine (nicht gespeichert) */
  $$(".wseg").forEach((seg) => {
    const body = seg.parentElement;
    $$("button[data-wtab]", seg).forEach((b) => b.addEventListener("click", () => {
      $$("button[data-wtab]", seg).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      $$(".wtab", body).forEach((t) => t.classList.toggle("on", t.dataset.wtab === b.dataset.wtab));
      festPruefen();
    }));
  });

  /* Wertung je Saison: folgt dem Saison-Umschalter (Ereignis „apex-saison“) – Stand-Zeile (.wst), Tabelle (.wquelle,
     data-saisons = Saisons, die sie zeigen) und Verweis auf eine spätere Saison (.wspaeter, stellt den Umschalter um) */
  const wert = $(".wert");
  function wertungZeigen(k) {
    if (!wert || !$$(".wst", wert).some((x) => x.dataset.saison === k)) return;
    $$(".wst", wert).forEach((x) => { x.hidden = x.dataset.saison !== k; });
    $$(".wquelle", wert).forEach((x) => { x.hidden = !String(x.dataset.saisons).split(" ").includes(k); });
    $$(".wspaeter", wert).forEach((x) => { x.hidden = x.dataset.saison !== k; });
    $$(".warchiv", wert).forEach((x) => { x.hidden = x.dataset.saison !== k; });
    festPruefen();
  }
  if (wert) {
    document.addEventListener("apex-saison", (ev) => wertungZeigen(ev.detail));
    $$(".wspaeter", wert).forEach((a) => a.addEventListener("click", (ev) => {
      ev.preventDefault(); saisonZeigen(a.dataset.zu); wert.scrollIntoView({ block: "start" });
    }));
    wertungZeigen(gezeigteSaison() || (($$(".wst", wert).find((x) => !x.hidden) || {}).dataset || {}).saison);
  }

  /* Wertung und lange Zeitpläne: erst gekürzt, auf Wunsch alles */
  $$(".more").forEach((b) => {
    const liste = b.previousElementSibling; if (!liste) return;
    liste.classList.add("kurz"); b.hidden = false; b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => { const kurz = liste.classList.toggle("kurz"); b.textContent = kurz ? b.dataset.alle : b.dataset.weniger; b.setAttribute("aria-expanded", String(!kurz)); festPruefen(); });
  });

  /* Saisonlinie (Saison des nächsten Events). Je Punkt [id, Text, Zustand d/c/u, Beschriftung, Monat, Farbe (optional)] */
  const datenEl = $("#apex-seite");
  const D = datenEl ? JSON.parse(datenEl.textContent) : null;
  let linie = D && D.linien ? (D.linien.find((l) => l.ev.some((x) => x[0] === NEXT)) || D.linien.find((l) => l.key === D.linie)) : null;
  /* Die Saisonlinie folgt dem Saison-Umschalter über dem Kalender (wie die Saisonkarte) */
  document.addEventListener("apex-saison", (ev) => {
    const l = D && D.linien ? D.linien.find((x) => x.key === ev.detail) : null;
    if (l && l !== linie) { linie = l; zeichnen(); }
  });
  /* Lange Saisons (linie.m, gleiche Regel wie die Monatsüberschriften der Liste): Die Linie ist an jedem Monatswechsel unterbrochen,
     unten stehen die Monate (Tippen springt zum Monat in der Liste), und Termine desselben Wochenendes (Punkt[6]) hängen untereinander */
  function zeichnen() {
    const svg = $("#linesvg"); if (!svg || !linie) return;
    const E = linie.ev, n = E.length, ni = E.findIndex((x) => x[0] === NEXT), mon = !!linie.m;
    /* Spalten: je Wochenende eine, das nächste Rennen steht darin oben; neu = erste Spalte eines Monats */
    const SP = [];
    E.forEach((x, i) => { if (mon && x[6] && SP.length) SP[SP.length - 1].i.push(i); else SP.push({ i: [i], neu: mon && i > 0 && x[4] !== E[i - 1][4] }); });
    SP.forEach((s) => { if (s.i.includes(ni)) s.i = [ni].concat(s.i.filter((i) => i !== ni)); });
    /* top: Platz über dem Scheitelpunkt für den Ortsnamen (steht über dem Ring, ohne ihn zu berühren) */
    const W = svg.clientWidth || 600, H = 118, padX = 10, top = 34, BRUCH = 1.9;
    /* Abstände: am Monatswechsel fast doppelt, ebenso neben dem Ring des nächsten Rennens (dort mindestens 19,5 px, sonst berührt er den Nachbarn) */
    const istN = (s) => mon && ni >= 0 && s.i[0] === ni, platz = W - 2 * padX;
    let teile = 0, ringe = 0; SP.forEach((s, k) => { if (!k) return; s.ring = istN(s) || istN(SP[k - 1]); if (s.ring) ringe++; else teile += s.neu ? BRUCH : 1; });
    let eins = platz / Math.max(1, teile + ringe * BRUCH); const neben = Math.max(eins * BRUCH, 19.5); if (ringe) eins = teile ? (platz - ringe * neben) / teile : eins;
    let xk = padX; SP.forEach((s, k) => { if (k) xk += s.ring ? neben : (s.neu ? BRUCH : 1) * eins; s.x = xk; });
    const pr = mon ? Math.max(2.6, Math.min(4.5, (eins - 1.2) / 2 - 0.75)) : 4.5, unter = 2 * pr + 2.4;
    const xs = [], dy = []; let xa = null;
    SP.forEach((s) => { s.i.forEach((i, k) => { xs[i] = s.x; dy[i] = k ? (s.i[0] === ni ? 15.5 + pr + (k - 1) * unter : k * unter) : 0; }); });
    const lastDone = E.reduce((a, x, i) => (x[2] === "d" ? i : a), -1);
    xa = ni >= 0 ? xs[ni] : xs[Math.max(0, lastDone)];
    /* fall: 0 am nächsten Rennen, 1 am Rand. Hängen Punkte untereinander, fällt die Kurve nur so weit, dass alle über den Monaten bleiben */
    const fall = (x) => { const span = x <= xa ? xa - padX : W - padX - xa; return span ? Math.pow(Math.min(1, Math.abs(x - xa) / span), 1.7) : 0; };
    const tiefe = Math.min(H - 24 - top, ...xs.map((x, i) => (H - 24 - top - dy[i]) / Math.max(0.01, fall(x)))), y = (x) => top + tiefe * fall(x);
    /* Stücke der Linie: je Monat eines (mit etwas Überstand), ohne Gliederung ein durchgehendes */
    const rand = mon ? Math.min(7, eins * BRUCH * 0.26) : 0, ST = [];
    SP.forEach((s, k) => { if (!k || s.neu) ST.push({ a: s.x, b: s.x, m: E[s.i[0]][4] }); ST[ST.length - 1].b = s.x; });
    const weg = (a, b) => { let p = ""; for (let x = a; x < b + 4; x += 4) { const z = Math.min(x, b); p += (p ? "L" : "M") + z.toFixed(1) + "," + y(z).toFixed(1); } return p; };
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    let h = "";
    ST.forEach((s) => { h += `<path class="track" d="${weg(Math.max(2, s.a - rand), Math.min(W - 2, s.b + rand))}"/>`; });
    if (lastDone >= 0) ST.filter((s) => s.a <= xs[lastDone]).forEach((s) => { h += `<path class="done-track" d="${weg(s.a, Math.min(s.b, xs[lastDone]) + 0.1)}"/>`; });
    /* Trefferfläche: höchstens bis zur Mitte zum Nachbarn, sonst träfe der Finger bei dichten Punkten den falschen */
    const ziel = mon ? Math.max(6, Math.min(14, eins * 0.8)) : 14;
    E.forEach((x, i) => {
      const cx = +xs[i].toFixed(1), cy = +(y(xs[i]) + dy[i]).toFixed(1);
      let c;
      if (i === ni) c = `<circle class="halo" cx="${cx}" cy="${cy}" r="13" fill="none" stroke="var(--gold-fl)" stroke-width="2.5"/><circle class="core" cx="${cx}" cy="${cy}" r="5" fill="var(--gold-fl)"/>`;
      else if (x[2] === "c") c = `<circle class="core" cx="${cx}" cy="${cy}" r="${pr}" fill="var(--bg)" stroke="var(--faint)" stroke-width="1.5"/><line x1="${cx - 5}" y1="${cy + 5}" x2="${cx + 5}" y2="${cy - 5}" stroke="var(--faint)" stroke-width="1.5"/>`;
      else if (x[2] === "d") c = `<circle class="core" cx="${cx}" cy="${cy}" r="${pr}" fill="${x[5] || "var(--serie)"}"/>`;
      else c = `<circle class="core" cx="${cx}" cy="${cy}" r="${pr}" fill="var(--bg)" stroke="${x[5] || "var(--paper)"}" stroke-width="1.5"/>`;
      h += `<g class="dot" tabindex="0" role="button" data-i="${i}" aria-label="${esc(x[1])}"><circle cx="${cx}" cy="${cy}" r="${ziel}" fill="transparent"/>${c}<circle class="fring" cx="${cx}" cy="${cy}" r="${i === ni ? 18 : 11}"/></g>`;
    });
    if (ni >= 0) h += `<text class="lbl gold" id="linelbl" x="${xs[ni]}" y="${top - 21}" text-anchor="middle">${esc(E[ni][3])}</text>`;
    if (mon) {
      /* Monate mittig unter ihren Stücken, Nachbarn mindestens 27 px auseinander (sonst rücken beide ein wenig) */
      const p = ST.map((s) => (s.a + s.b) / 2), z = p.length - 1;
      for (let k = 0; k < 40; k++) { p[0] = Math.max(11, p[0]); p[z] = Math.min(W - 11, p[z]); for (let i = 1; i <= z; i++) { const f = 27 - p[i] + p[i - 1]; if (f > 0.1) { p[i - 1] -= f / 2; p[i] += f / 2; } } }
      ST.forEach((s, i) => {
        const a = i ? (p[i - 1] + p[i]) / 2 : 0, b = i < z ? (p[i] + p[i + 1]) / 2 : W;
        const lang = new Date(linie.m[i] + "-01T12:00:00Z").toLocaleDateString("de-DE", { month: "long", timeZone: "UTC" });
        h += `<a class="lmon" href="#m-${linie.m[i]}" aria-label="Zum ${lang} springen"><rect x="${a.toFixed(1)}" y="${H - 20}" width="${(b - a).toFixed(1)}" height="26" fill="transparent"/><text class="lbl" x="${p[i].toFixed(1)}" y="${H - 4}" text-anchor="middle">${esc(s.m)}</text></a>`;
      });
    } else {
      h += `<text class="lbl" x="${xs[0]}" y="${H - 4}" text-anchor="start">${esc(E[0][4])}</text>`;
      h += `<text class="lbl" x="${xs[n - 1]}" y="${H - 4}" text-anchor="end">${esc(E[n - 1][4])}</text>`;
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("aria-label", linie.aria); svg.innerHTML = h;
    /* Ortsname: Unterkante 4 px über dem Ring (Radius 13 + halbe Linienstärke), am Rand ganz im Bild */
    const lbl = $("#linelbl", svg);
    if (lbl && lbl.getBBox) {
      const b = lbl.getBBox();
      if (b.width) {
        lbl.setAttribute("y", (+lbl.getAttribute("y") + (top - 13 - 1.25 - 4) - (b.y + b.height)).toFixed(1));
        const links = b.x < 0 ? -b.x : 0, rechts = b.x + b.width > W ? b.x + b.width - W : 0;
        if (links || rechts) lbl.setAttribute("x", (xs[ni] + links - rechts).toFixed(1));
      }
    }
    const tip = $("#tip");
    svg.querySelectorAll(".dot").forEach((g) => {
      const x = E[+g.dataset.i];
      const zeig = () => { const r = g.querySelector("circle").getBBox(); tip.textContent = x[1]; tip.style.left = r.x + r.width / 2 + "px"; tip.style.top = r.y - 6 + "px"; tip.classList.add("on"); };
      const weg = () => tip.classList.remove("on");
      g.addEventListener("mouseenter", zeig); g.addEventListener("focus", zeig);
      g.addEventListener("mouseleave", weg); g.addEventListener("blur", weg);
      g.addEventListener("click", () => zuZeile(x[0], true));
      g.addEventListener("keydown", (k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); zuZeile(x[0], true); } });
    });
    const l = $("#capL"), r = $("#capR");
    if (l) l.innerHTML = linie.capL; if (r) r.textContent = linie.capR;
  }

  /* Saison auf der Karte (Serienseiten): am PC in der Seitenspalte unter „Nächstes Rennen“, am Handy unter der Wertung.
     Gezeigt wird die Saison, die der Umschalter über dem Kalender gerade zeigt (Ereignis „apex-saison“). Daten je Saison:
     [Event-ID, Runde, Name, Ort, Streckenseite, Breite, Länge, Zustand d/c/u, von, bis]; Kartengrundlage wie „In der Nähe“
     (karte/welt.svg, karte/europa.svg, gleiche Projektionen). Eine Karte nur ab KARTE_MIN verschiedenen Orten.
     Weltansicht: Rennen in Europa als ein Kreis mit ihrer Zahl – Tippen öffnet die Europakarte. */
  const kartenEl = $("#skarte"), kartenDat = (() => { const x = $("#apex-karte"); try { return x ? JSON.parse(x.textContent) : null; } catch (e) { return null; } })();
  if (kartenEl && kartenDat) {
    const KARTE_MIN = 5, RAD = Math.PI / 180, HP = Math.PI / 2, tany = (y) => Math.tan((HP + y) / 2);
    const MONK = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];
    const escK = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    function projektion(G) {
      const dreh = (lon) => { const l = lon - G.lon0; return l > 180 ? l - 360 : l < -180 ? l + 360 : l; };
      if (G.art === "natur") return (lat, lon) => { const lam = dreh(lon) * RAD, p = lat * RAD, p2 = p * p, p4 = p2 * p2;
        return [G.tx + G.k * lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), G.ty - G.k * p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; };
      const PY0 = G.par[0] * RAD, PY1 = G.par[1] * RAD, CY0 = Math.cos(PY0);
      const PN = Math.log(CY0 / Math.cos(PY1)) / Math.log(tany(PY1) / tany(PY0)), PF = CY0 * Math.pow(tany(PY0), PN) / PN;
      return (lat, lon) => { const x = dreh(lon) * RAD, r = PF / Math.pow(tany(lat * RAD), PN); return [G.tx + G.k * r * Math.sin(PN * x), G.ty - G.k * (PF - r * Math.cos(PN * x))]; };
    }
    const RG = kartenDat.regionen, PRJ = { welt: projektion(RG.welt), europa: projektion(RG.europa) };
    const inEuropa = (o) => { const [x, y] = PRJ.europa(o.lat, o.lon); return x >= 0 && x <= RG.europa.W && y >= 0 && y <= RG.europa.H; };
    const spanne = (a, b) => { const A = a.split("-").map(Number), B = b.split("-").map(Number);
      return a === b ? A[2] + ". " + MONK[A[1] - 1] : A[1] === B[1] ? A[2] + ".–" + B[2] + ". " + MONK[B[1] - 1] : A[2] + ". " + MONK[A[1] - 1] + " – " + B[2] + ". " + MONK[B[1] - 1]; };
    let saison = null, ansicht = null, gewaehlt = null, orte = [];
    /* Orte einer Saison: Rennen am selben Ort zusammen; Zustand des Punkts: nächstes > kommend > gefahren > abgesagt */
    function orteVon(k) {
      const m = new Map();
      (kartenDat.saisons[k] || []).forEach(([id, rd, name, loc, slug, lat, lon, z, von, bis]) => {
        const zz = id === NEXT ? "n" : z;
        let o = m.get(loc); if (!o) m.set(loc, (o = { loc, slug, lat, lon, ev: [] }));
        o.ev.push({ id, rd, name, z: zz, von, bis });
      });
      const rang = { n: 0, u: 1, d: 2, c: 3 };
      return [...m.values()].map((o) => { o.z = o.ev.map((e) => e.z).sort((a, b) => rang[a] - rang[b])[0]; o.eu = inEuropa(o); return o; });
    }
    /* Ausschnitt um die Punkte (mit Rand), Seitenverhältnis begrenzt, innerhalb der Karte */
    function ausschnitt(G, pts, rand, minV, maxV) {
      let x0 = Math.min(...pts.map((p) => p[0])) - rand, x1 = Math.max(...pts.map((p) => p[0])) + rand;
      let y0 = Math.min(...pts.map((p) => p[1])) - rand, y1 = Math.max(...pts.map((p) => p[1])) + rand;
      let w = x1 - x0, h = y1 - y0;
      if (w / h > maxV) { const nh = w / maxV; y0 -= (nh - h) / 2; h = nh; } else if (w / h < minV) { const nw = h * minV; x0 -= (nw - w) / 2; w = nw; }
      w = Math.min(w, G.W); h = Math.min(h, G.H);
      x0 = Math.max(0, Math.min(x0, G.W - w)); y0 = Math.max(0, Math.min(y0, G.H - h));
      return { x0, y0, w, h };
    }
    const PUNKT = { n: "nächstes Rennen", u: "kommend", d: "gefahren", c: "abgesagt" };
    function info(o) {
      const box = $(".sinfo", kartenEl);
      if (!o) { box.innerHTML = `<p class="sleer">Punkt antippen für Rennen und Strecke.</p>`; return; }
      box.innerHTML = `<h3>${escK(o.loc)}</h3>` + o.ev.map((e) =>
        `<p class="sev ${e.z}"><span class="srd">${e.rd ? "Lauf " + e.rd : "—"}</span><span class="snm">${e.z === "c" ? `<s>${escK(e.name)}</s>` : escK(e.name)}<small>${spanne(e.von, e.bis)}${e.z === "c" && !/abgesagt/i.test(e.name) ? " · abgesagt" : e.z === "n" ? " · nächstes Rennen" : ""}</small></span></p>`).join("") +
        `<p class="sakt">${o.ev.filter((e) => e.z !== "c").map((e) => `<button type="button" class="szeile" data-id="${e.id}">Im Kalender <span aria-hidden="true">↓</span></button>`).slice(0, 1).join("")}` +
        (o.slug ? `<a href="${kartenDat.tiefe || "../"}strecken/${o.slug}/">Zur Streckenseite <span aria-hidden="true">→</span></a>` : "") + `</p>`;
      ordnerLinks(box);
    }
    function zeichnenKarte() {
      const bild = $(".sbild", kartenEl), seg = $(".skopf .seg", kartenEl);
      const eu = orte.filter((o) => o.eu), welt = orte.length > eu.length, europa = eu.length > 0;
      if (ansicht === "europa" && !europa) ansicht = "welt";
      if (ansicht === "welt" && !welt) ansicht = "europa";
      seg.hidden = !(welt && europa && eu.length >= 2);
      $$("button", seg).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ans === ansicht)));
      const G = RG[ansicht], P = PRJ[ansicht];
      /* Weltansicht: Europa als Sammelpunkt (ab 3 Orten), sonst einzeln */
      const sammeln = ansicht === "welt" && eu.length >= 3 && welt;
      const einzeln = ansicht === "europa" ? eu : sammeln ? orte.filter((o) => !o.eu) : orte;
      const pts = einzeln.map((o) => P(o.lat, o.lon));
      let sam = null;
      if (sammeln) { const q = eu.map((o) => P(o.lat, o.lon)); sam = [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length]; pts.push(sam); }
      const A = ansicht === "welt" ? ausschnitt(G, pts, 30, 1.7, 2.4) : ausschnitt(G, pts, 45, 1.05, 1.5);
      const pz = (p) => `left:${((p[0] - A.x0) / A.w * 100).toFixed(2)}%;top:${((p[1] - A.y0) / A.h * 100).toFixed(2)}%`;
      let h = `<div class="sflaeche" style="aspect-ratio:${A.w.toFixed(1)}/${A.h.toFixed(1)}">` +
        `<img src="${kartenDatei(G.datei)}" alt="" style="width:${(G.W / A.w * 100).toFixed(2)}%;left:${(-A.x0 / A.w * 100).toFixed(2)}%;top:${(-A.y0 / A.h * 100).toFixed(2)}%">`;
      /* gefahrene und abgesagte zuerst, damit kommende und das nächste Rennen obenauf liegen */
      const reihe = { c: 0, d: 1, u: 2, n: 3 };
      einzeln.slice().sort((a, b) => reihe[a.z] - reihe[b.z]).forEach((o) => {
        const i = orte.indexOf(o);
        h += `<button type="button" class="spunkt ${o.z}${gewaehlt === i ? " gew" : ""}" data-i="${i}" style="${pz(P(o.lat, o.lon))}" aria-label="${escK(o.loc)}: ${o.ev.map((e) => escK(e.name) + ", " + PUNKT[e.z]).join("; ")}"></button>`;
      });
      if (sam) h += `<button type="button" class="ssammel" style="${pz(sam)}" aria-label="${eu.length} Orte in Europa – Europakarte zeigen">${eu.length}</button>`;
      const nx = einzeln.find((o) => o.z === "n");
      if (nx) { const p = P(nx.lat, nx.lon), rechts = (p[0] - A.x0) / A.w > 0.62;
        h += `<span class="skname${rechts ? " links" : ""}" style="${pz(p)}">${escK(nx.loc)}</span>`; }
      bild.innerHTML = h + `</div>`;
      /* Legende: nur Zustände, die vorkommen */
      const da = new Set(orte.map((o) => o.z)), leg = $(".slegende", kartenEl);
      leg.innerHTML = [["n", "nächstes Rennen"], ["u", "kommend"], ["d", "gefahren"], ["c", "abgesagt"]].filter(([z]) => da.has(z))
        .map(([z, t]) => `<span><i class="spunkt ${z}"></i>${t}</span>`).join("") + (sammeln ? `<span><i class="ssammel">${eu.length}</i>Orte in Europa</span>` : "");
      info(gewaehlt != null ? orte[gewaehlt] : einzeln.find((o) => o.z === "n") || null);
    }
    function karteZeigen(k) {
      saison = k; orte = orteVon(k); gewaehlt = null;
      kartenEl.hidden = orte.length < KARTE_MIN;
      if (kartenEl.hidden) { festPruefen(); return; }
      $("#h-skarte").textContent = "Saison " + ((kartenDat.namen || {})[k] || k) + " auf der Karte";
      /* Start: Weltkarte, wenn Rennen außerhalb Europas, sonst Europa */
      ansicht = orte.some((o) => !o.eu) ? "welt" : "europa";
      zeichnenKarte(); festPruefen();
    }
    kartenEl.addEventListener("click", (ev) => {
      const p = ev.target.closest(".spunkt[data-i]"), s = ev.target.closest(".ssammel"), a = ev.target.closest("button[data-ans]"), z = ev.target.closest(".szeile");
      if (p) { gewaehlt = +p.dataset.i; zeichnenKarte(); const n = $(`.spunkt[data-i="${p.dataset.i}"]`, kartenEl); if (n) n.focus({ preventScroll: true }); }
      else if (s && s.closest(".sbild")) { ansicht = "europa"; gewaehlt = null; zeichnenKarte(); }
      else if (a) { ansicht = a.dataset.ans; gewaehlt = null; zeichnenKarte(); }
      else if (z) zuZeile(z.dataset.id, true);
    });
    document.addEventListener("apex-saison", (ev) => { if (ev.detail !== saison) karteZeigen(ev.detail); });
    document.addEventListener("apex-design", () => { if (!kartenEl.hidden && ansicht) zeichnenKarte(); });
    const an = gezeigteSaison();
    karteZeigen(an && kartenDat.saisons[an] ? an : (Object.keys(kartenDat.saisons).find((k) => (kartenDat.saisons[k] || []).some((x) => x[0] === NEXT)) || Object.keys(kartenDat.saisons)[0]));
  }

  /* Karte bleibt am PC nur stehen, wenn sie unter der Kopfleiste ganz auf den Bildschirm passt. Mit Saisonkarte stehen beide
     gemeinsam (.klebt): passen sie nicht zusammen auf den Bildschirm, bleiben sie an ihrer Unterkante stehen */
  function festPruefen() {
    const n = $(".side .next"); if (!n) return;
    const breit = window.matchMedia ? matchMedia("(min-width:1000px)").matches : false, leiste = $(".gbar"), kopf = leiste ? leiste.offsetHeight : 0;
    n.classList.toggle("fest", breit && kopf + n.offsetHeight + 36 <= innerHeight);
    const w = $(".side .klebt"), k = $(".side .skarte");
    if (w) {
      n.classList.remove("fest");
      const h = w.offsetHeight, passt = breit && kopf + h + 36 <= innerHeight, mitKarte = breit && k && !k.hidden;
      w.classList.toggle("fest", passt || mitKarte);
      w.style.top = passt ? kopf + 18 + "px" : mitKarte ? innerHeight - h - 18 + "px" : "";
    }
  }
  zeichnen(); festPruefen();
  let rz = 0;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { zeichnen(); festPruefen(); }, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(festPruefen);

  /* Serienfilter wie in der App (Seiten „Dieses Wochenende“ und „In der Nähe“): bis 4 Serien einzelne Knöpfe,
     ab 5 (oder immer, mit immerGruppen) Gruppenknöpfe – Tippen klappt die Auswahl der Gruppe auf (oben
     „Alle …-Serien“, darunter die einzelnen Serien). Gleicher Speicher wie die App („apex_filter“, {kürzel: an/aus});
     ohne gespeicherte Auswahl die Standardwerte der App (Rahmenserien aus).
     opt.serien() = gezeigte Serien, opt.geaendert() = nach jeder Änderung der Auswahl */
  const FILTER = "apex_filter";
  function serienFilter(leiste, DAT, opt) {
    const SER = DAT.serien || {}, GRP = DAT.gruppen || {}, FAM = DAT.familien || {}, ALLE = Object.keys(SER), AKTIV = new Set();
    let offen = null, gezeigtOffen = null, famOffen = null;
    function filterLaden() {
      let alt = null; try { alt = JSON.parse(localStorage.getItem(FILTER) || "null"); } catch (e) { alt = null; }
      if (!alt || typeof alt !== "object" || Array.isArray(alt)) alt = {};
      AKTIV.clear();
      ALLE.forEach((sk) => { if (typeof alt[sk] === "boolean" ? alt[sk] : !SER[sk].aus) AKTIV.add(sk); });
      if (!AKTIV.size) ALLE.forEach((sk) => { if (!SER[sk].aus) AKTIV.add(sk); });
      if (!AKTIV.size) ALLE.forEach((sk) => AKTIV.add(sk));
    }
    function filterSpeichern() { try { const o = {}; ALLE.forEach((sk) => { o[sk] = AKTIV.has(sk); }); localStorage.setItem(FILTER, JSON.stringify(o)); } catch (e) {} }
    const gezeigteSerien = () => opt.serien().filter((sk) => SER[sk]);
    const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    function gruppenVon(sks) {
      const gl = Object.keys(GRP).map((g) => ({ g, name: GRP[g].name, short: GRP[g].short, farbe: GRP[g].farbe, sks: sks.filter((sk) => SER[sk].gruppe === g) }));
      const rest = sks.filter((sk) => !GRP[SER[sk].gruppe]);
      if (rest.length) gl.push({ g: "weitere", name: "Weitere", short: "Weitere", farbe: "", sks: rest });
      return gl.filter((x) => x.sks.length);
    }
    const knopf = (sk) => { const S = SER[sk], an = AKTIV.has(sk);
      return `<button class="wf-chip${an ? "" : " aus"}" type="button" data-serie="${sk}" aria-pressed="${an}" title="${escH(S.name)}"><i style="--c:${S.color}"></i><span class="wf-l">${escH(S.name)}</span><span class="wf-s">${escH(S.short)}</span></button>`; };
    /* „Formel-Serien“, „Sportwagen- & GT-Serien“ (wie „Weitere … -Serien“ auf den Serienseiten) */
    const gruppenWort = (x) => (x.g === "weitere" ? "weiteren Serien" : x.name.split(" & ").map((w) => w + "-").join(" & ") + "Serien");
    /* Knöpfe werden neu gezeichnet – der Tastaturfokus wandert auf den neuen Knopf an gleicher Stelle */
    /* Familie (z. B. GT World Challenge): in der Gruppenauswahl ein Knopf an der Stelle ihres ersten Mitglieds; Tippen klappt
       darunter einen eingerückten Bereich auf (oben „Alle …“, darunter die Mitglieder mit fl) – wie in der App */
    const famKnopf = (f, fs) => { const F = FAM[f] || { name: f, short: f }, an = fs.filter((sk) => AKTIV.has(sk)).length, auf = famOffen === f;
      return `<button class="wf-chip wf-fam${an ? "" : " aus"}${auf ? " offen" : ""}" type="button" data-fam="${f}" aria-expanded="${auf}" title="${escH(F.name)}"><i style="--c:${SER[fs[0]].color}"></i><span class="wf-l">${escH(F.name)}</span><span class="wf-s">${escH(F.short)}</span>${an && an < fs.length ? `<span class="wf-fz">${an}/${fs.length}</span>` : ""}<span class="wf-pf" aria-hidden="true">▾</span></button>`; };
    const famMitglied = (sk) => { const S = SER[sk], an = AKTIV.has(sk);
      return `<button class="wf-chip${an ? "" : " aus"}" type="button" data-serie="${sk}" aria-pressed="${an}" title="${escH(S.name)}"><i style="--c:${S.color}"></i><span class="wf-l">${escH(S.fl)}</span><span class="wf-s">${escH(S.fl)}</span></button>`; };
    function chipsMitFamilien(sks) {
      let h = "", block = ""; const gesehen = new Set();
      sks.forEach((sk) => {
        const f = SER[sk].fam; if (!f) { h += knopf(sk); return; }
        if (gesehen.has(f)) return; gesehen.add(f);
        const fs = sks.filter((x) => SER[x].fam === f); h += famKnopf(f, fs);
        if (famOffen === f) { const F = FAM[f] || { name: f }, an = fs.filter((x) => AKTIV.has(x)).length;
          block = `<div class="wf-fpanel" role="group" aria-label="${escH(F.name)}"><button class="switch wf-falle" type="button" role="switch" aria-checked="${an === fs.length}" data-fam="${f}"><span class="track"></span>Alle ${escH(F.name)}</button><div class="wf-chips">${fs.map(famMitglied).join("")}</div></div>`; }
      });
      return `<div class="wf-chips">${h}</div>${block}`;
    }
    const fokusWahl = (el) => el.dataset.serie ? `.wf-chip[data-serie="${el.dataset.serie}"]`
      : el.classList.contains("wf-falle") ? ".wf-falle" : el.dataset.fam ? `.wf-fam[data-fam="${el.dataset.fam}"]`
      : el.classList.contains("wf-alle") ? ".wf-alle" : el.closest(".wf-grp") ? `.wf-grp[data-g="${el.closest(".wf-grp").dataset.g}"] .wf-an` : null;
    function filterZeichnen() {
      if (!leiste) return;
      const sks = gezeigteSerien(), f = document.activeElement, war = gezeigtOffen;
      const fokus = f && f !== document.body && leiste.contains(f) ? fokusWahl(f) : null;
      leiste.hidden = !sks.length;
      let h = "";
      if (sks.length && sks.length <= 4 && !opt.immerGruppen) { offen = null; h = `<div class="wf-leiste">${sks.map(knopf).join("")}</div>`; }
      else if (sks.length) {
        const gl = gruppenVon(sks);
        if (offen && !gl.some((x) => x.g === offen)) offen = null;
        h = `<div class="wf-leiste wf-gruppen">` + gl.map((x) => {
          const an = x.sks.filter((sk) => AKTIV.has(sk)).length, n = x.sks.length, st = !an ? "aus" : an < n ? "teil" : "an", auf = offen === x.g;
          /* Auswahl direkt hinter ihrem Knopf (Tab-Reihenfolge); sie liegt unter der ganzen Leiste */
          return `<div class="wf-grp ${st}${auf ? " offen" : ""}" data-g="${x.g}"${x.farbe ? ` style="--gf:${x.farbe}"` : ""}>` +
            `<button class="wf-an" type="button" aria-expanded="${auf}"${auf ? ' aria-controls="wf-panel"' : ""} aria-label="${escH(x.name)}: ${an} von ${n} Serien ausgewählt" title="${escH(x.name)}"><span class="wf-l">${escH(x.name)}</span><span class="wf-s">${escH(x.short)}</span><span class="wf-pf" aria-hidden="true">▾</span></button>` +
            (st === "teil" ? `<span class="wf-z" aria-hidden="true">${an}/${n}</span>` : "") + `</div>` +
            (auf ? `<div class="wf-panel" id="wf-panel" role="group" aria-label="${escH(x.name)}">` +
              `<button class="switch wf-alle" type="button" role="switch" aria-checked="${an === n}"><span class="track"></span>Alle ${escH(gruppenWort(x))}</button>` +
              `${chipsMitFamilien(x.sks)}</div>` : "");
        }).join("") + "</div>";
      } else offen = null;
      leiste.innerHTML = h; gezeigtOffen = offen;
      /* Fokus zurück; lag er in der gerade geschlossenen Auswahl, auf den Gruppenknopf */
      const neu = fokus && ($(fokus, leiste) || (war && $(`.wf-grp[data-g="${war}"] .wf-an`, leiste))); if (neu) neu.focus({ preventScroll: true });
    }
    /* wie toggleSeries()/toggleGruppe() der App: mindestens eine Serie bleibt ausgewählt */
    const MIND_EINE = "Mindestens eine Serie bleibt ausgewählt";
    function serieUmschalten(sk) { if (AKTIV.has(sk)) { if (AKTIV.size <= 1) { hinweis(MIND_EINE); return; } AKTIV.delete(sk); } else AKTIV.add(sk); geaendert(); }
    /* Schalter „Alle …-Serien“: sind alle Serien der Gruppe an, gehen alle aus – sonst alle an */
    function gruppeUmschalten(g) {
      const x = gruppenVon(gezeigteSerien()).find((y) => y.g === g); if (!x) return;
      if (x.sks.every((sk) => AKTIV.has(sk))) { if (x.sks.length >= AKTIV.size) { hinweis(MIND_EINE); return; } x.sks.forEach((sk) => AKTIV.delete(sk)); }
      else x.sks.forEach((sk) => AKTIV.add(sk));
      geaendert();
    }
    function familieUmschalten(f) {
      const fs = gezeigteSerien().filter((sk) => SER[sk].fam === f); if (!fs.length) return;
      if (fs.every((sk) => AKTIV.has(sk))) { if (fs.length >= AKTIV.size) { hinweis(MIND_EINE); return; } fs.forEach((sk) => AKTIV.delete(sk)); }
      else fs.forEach((sk) => AKTIV.add(sk));
      geaendert();
    }
    function geaendert() { filterSpeichern(); filterZeichnen(); opt.geaendert(); }
    if (leiste) leiste.addEventListener("click", (ev) => {
      const chip = ev.target.closest(".wf-chip"), alle = ev.target.closest(".wf-alle"), an = ev.target.closest(".wf-an"), falle = ev.target.closest(".wf-falle");
      if (chip && chip.dataset.fam) { famOffen = famOffen === chip.dataset.fam ? null : chip.dataset.fam; filterZeichnen(); }
      else if (falle) familieUmschalten(falle.dataset.fam);
      else if (chip) serieUmschalten(chip.dataset.serie);
      else if (alle) gruppeUmschalten(offen);
      else if (an) { const g = an.closest(".wf-grp").dataset.g; offen = offen === g ? null : g; famOffen = null; filterZeichnen(); }
    });
    /* Auswahl schließen: nochmals Tippen auf den Gruppenknopf (oben), Tippen außerhalb des Filters oder Esc (wie in der App) */
    document.addEventListener("click", (ev) => { if (offen && leiste && !leiste.contains(ev.target)) { offen = null; famOffen = null; filterZeichnen(); } }, true);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && offen) { offen = null; famOffen = null; filterZeichnen(); } });
    /* Auswahl aus der App übernehmen: anderer Tab (storage) oder Rückkehr aus dem Browser-Zwischenspeicher */
    const abgleichen = () => { filterLaden(); filterZeichnen(); opt.geaendert(); };
    addEventListener("storage", (ev) => { if (ev.key === FILTER || ev.key === null) abgleichen(); });
    addEventListener("pageshow", (ev) => { if (ev.persisted) abgleichen(); });
    filterLaden();
    return { aktiv: AKTIV, zeichnen: filterZeichnen, schliessen: () => { offen = null; } };
  }

  /* Dieses Wochenende: Wochenende zum heutigen Datum (Donnerstag 00:00 bis Montag 06:00 deutscher Zeit).
     Die Seite enthält jedes Wochenende mit Events (das erste direkt, die übrigen als <template>). Montag bis
     Donnerstag gilt das kommende, Freitag bis Sonntag das laufende Wochenende; ohne Events ein Hinweis und
     das nächste Wochenende mit Events. Dazu: vorbei/läuft, Heute, Serienfilter (wie in der App) und „Trainings ausblenden“. */
  const woche = $("#woche");
  if (woche) {
    const MONL = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    const p2 = (n) => String(n).padStart(2, "0");
    const wand = () => {
      try { const t = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Berlin", hour12: false }); return { datum: t.slice(0, 10), zeit: t.slice(11, 16) }; }
      catch (e) { const d = new Date(); return { datum: d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()), zeit: p2(d.getHours()) + ":" + p2(d.getMinutes()) }; }
    };
    const tag = (x) => { const a = x.split("-").map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2])); };
    const plus = (x, n) => { const d = tag(x); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    /* Donnerstag des Wochenendes; Montag bis 06:00 gehört noch zum Wochenende davor */
    const donnerstag = (j) => { const w = tag(j.datum).getUTCDay(); return w === 1 && j.zeit < "06:00" ? plus(j.datum, -4) : plus(j.datum, w === 0 ? -3 : 4 - w); };
    const spanneText = (von, bis) => { const a = tag(von), b = tag(bis);
      return a.getUTCMonth() === b.getUTCMonth() ? a.getUTCDate() + ".–" + b.getUTCDate() + ". " + MONL[b.getUTCMonth()] + " " + b.getUTCFullYear()
        : a.getUTCDate() + ". " + MONL[a.getUTCMonth()] + (a.getUTCFullYear() !== b.getUTCFullYear() ? " " + a.getUTCFullYear() : "") + " – " + b.getUTCDate() + ". " + MONL[b.getUTCMonth()] + " " + b.getUTCFullYear(); };
    const erste = $(".wk", woche);
    const wochen = (erste ? [{ k: erste.dataset.do, titel: erste.dataset.titel, el: erste }] : [])
      .concat($$("template.wvorlage").map((t) => ({ k: t.dataset.do, t })))
      .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
    let gezeigt = erste ? wochen.find((w) => w.el === erste) : null;
    let ohneTraining = false;

    function waehlen() {
      const j = wand(), k = donnerstag(j);
      const ziel = wochen.find((w) => w.k === k) || wochen.find((w) => w.k > k) || null;
      if (ziel !== gezeigt) {
        if (ziel && !ziel.el) { ziel.el = ziel.t.content.firstElementChild.cloneNode(true); ziel.titel = ziel.el.dataset.titel; }
        woche.replaceChildren(...(ziel ? [ziel.el] : []));
        if (ziel) ordnerLinks(ziel.el);
        gezeigt = ziel;
        /* Balken im Titel: Streifen der Serien des gezeigten Wochenendes (data-balken, Rangfolge), sonst gold */
        const bar = $("#h1 .bar"), ks = ziel ? (ziel.el.dataset.balken || "").split(" ").filter(Boolean) : [];
        if (bar) { bar.className = ks.length ? "bar serien" : "bar"; bar.innerHTML = ks.map((x) => `<i style="background:var(--s-${x})"></i>`).join(""); }
      }
      const leer = $("#wleer"), zr = $("#wzr");
      if (ziel && ziel.k === k) { leer.hidden = true; leer.innerHTML = ""; if (zr) zr.textContent = ziel.titel; }
      else {
        if (zr) zr.textContent = spanneText(plus(k, 1), plus(k, 3));
        leer.innerHTML = "<p><b>An diesem Wochenende finden keine Rennen statt.</b></p>" + (ziel
          ? "<p>Nächstes Rennwochenende: <b>" + ziel.titel + "</b></p>"
          : "<p>Weitere Termine folgen, sobald die Kalender veröffentlicht sind.</p>")
          /* Winterpause: Link zur Seite „Saison“, solange heute ≤ bis (data-saison… schreibt der Generator) */
          + (leer.dataset.saison && wand().datum <= leer.dataset.saisonBis
            ? '<p class="wsaison"><a href="' + leer.dataset.saison + '">Alle Saisonstarts ' + leer.dataset.saisonJahr + ' <span aria-hidden="true">→</span></a></p>' : "");
        ordnerLinks(leer);
        leer.hidden = false;
      }
    }
    /* vorbei (ausgegraut) und läuft – nach der Uhrzeit; „läuft gerade“ und „Heute“ nach dem Datum */
    function zustand() {
      const jetzt = Date.now(), heute = wand().datum;
      $$("li[data-a]", woche).forEach((li) => {
        const vorbei = jetzt >= +li.dataset.e, laeuft = !vorbei && jetzt >= +li.dataset.a, m = $(".wlive", li);
        li.classList.toggle("vorbei", vorbei); li.classList.toggle("laeuft", laeuft);
        if (laeuft && !m) $(".wsi b", li).insertAdjacentHTML("beforeend", ' <span class="wlive">läuft</span>');
        else if (!laeuft && m) m.remove();
      });
      $$("li.ohne", woche).forEach((li) => li.classList.toggle("vorbei", li.dataset.bis < heute));
      $$("[data-von]", woche).forEach((x) => { const l = $(".wlg", x); if (l) l.hidden = !(x.dataset.von <= heute && heute <= x.dataset.bis); });
      $$(".wtag", woche).forEach((t) => { const h = $(".wheute", t); if (h) h.hidden = t.dataset.tag !== heute; });
    }
    /* Serienfilter (serienFilter, unten): nur mit den Serien des gezeigten Wochenendes */
    const DAT = (() => { try { return JSON.parse($("#apex-woche").textContent); } catch (e) { return {}; } })();
    const SER = DAT.serien || {};
    let filterWoche;
    const wochenSerien = () => (gezeigt && gezeigt.el ? gezeigt.el.dataset.serien.split(" ").filter((sk) => SER[sk]) : []);
    const FL = serienFilter($("#wfilter"), DAT, { serien: wochenSerien, geaendert: () => filtern() });

    /* Serienauswahl und „Trainings ausblenden“ wirken nur auf den Zeitplan (Trainings per CSS, Klasse am <html>).
       „Auf dem Programm“ und „Wo läuft was?“ zeigen immer alle Serien des Wochenendes; ausgeblendete gedämpft. */
    /* data-auch: das Event zählt auch zu diesen Serien – sichtbar, wenn eine davon ausgewählt ist */
    const sichtbar = (x) => FL.aktiv.has(x.dataset.serie) || (x.dataset.auch || "").split(" ").some((sk) => FL.aktiv.has(sk));
    function filtern() {
      root.classList.toggle("ohnetraining", ohneTraining);
      let zeilen = 0;
      $$(".wtag", woche).forEach((t) => {
        let n = 0;
        $$(".wsl li", t).forEach((li) => { li.hidden = !sichtbar(li); if (!li.hidden && !(ohneTraining && li.classList.contains("training"))) n++; });
        t.hidden = !n; zeilen += n;
      });
      let evs = 0;
      $$(".wel li", woche).forEach((li) => {
        const an = sichtbar(li), aus = $(".waus", li);
        li.classList.toggle("gedaempft", !an); if (aus) aus.hidden = an; if (an) evs++;
      });
      const nix = $(".wnix", woche);
      if (nix) {
        nix.hidden = zeilen > 0;
        nix.textContent = !evs ? "Keine der ausgewählten Serien fährt an diesem Wochenende – oben weitere Serien auswählen."
          : ohneTraining ? "In diesem Zeitraum stehen nur Trainings auf dem Programm – ohne „Trainings ausblenden“ erscheinen sie." : "Für diese Events liegen noch keine Sessionzeiten vor.";
      }
      const serien = wochenSerien();
      $$(".wtvb").forEach((b) => { b.hidden = !serien.includes(b.dataset.serie); });
      const sender = $("#sender");
      if (sender) sender.hidden = !$$(".wtvb").some((b) => !b.hidden);
      tageAnsicht();
    }

    /* Tage im Zeitplan: schmal (Handy) ein Tag zur Zeit mit Umschalter über dem Zeitplan; ist genug Platz für alle Tage
       nebeneinander (mindestens TAG_MIN px je Tag), ein gemeinsames Raster: Spalten = Tage, Zeilen = Stunden. Sessions derselben
       Stunde stehen so auf einer Höhe, Tage ohne Session in einer Stunde bleiben dort leer. Grundlage sind immer die
       Tageslisten (.wtag) – Serienfilter, „Trainings ausblenden“, vorbei/läuft gelten unverändert. */
    const TAG_MIN = 190, STD_SPALTE = 64;
    let tagWahl = null;   /* am Handy gewählter Tag (data-tag); null = automatisch */
    const stunde = (ms) => { try { return new Date(ms).toLocaleString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", hour12: false }).slice(0, 2); } catch (e) { return p2(new Date(ms).getHours()); } };
    const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    const tagKurz = (d) => { const x = tag(d); return { wt: WT[x.getUTCDay()], dm: x.getUTCDate() + "." + (x.getUTCMonth() + 1) + "." }; };
    function tageAnsicht() {
      const wk = $(".wk", woche), plan = wk && $(".wplan", wk); if (!plan) return;
      $$(".wraster,.wtagwahl", plan).forEach((x) => x.remove());
      const heuteD = wand().datum;
      const sichtbareLi = (t) => $$(".wsl li", t).filter((li) => !li.hidden && !(ohneTraining && li.classList.contains("training")));
      const tage = $$(".wtag", plan).filter((t) => !t.hidden && sichtbareLi(t).length);
      const raster = tage.length > 1 && wk.clientWidth >= STD_SPALTE + tage.length * TAG_MIN;
      wk.classList.toggle("raster", raster);
      $$(".wtag", plan).forEach((t) => t.classList.remove("weg"));
      if (tage.length < 2) return;   /* ein Tag: Liste wie bisher */
      const anker = $(".wnix", plan) || $(".sechead", plan);
      if (raster) {
        tage.forEach((t) => t.classList.add("weg"));
        /* Zeilen: Stunden mit mindestens einer Session; Events ohne Zeitplan („Zeit folgt“) in einer eigenen Zeile oben */
        const zellen = new Map(), stunden = new Set();
        tage.forEach((t, i) => sichtbareLi(t).forEach((li) => {
          const s = li.dataset.a ? stunde(+li.dataset.a) : "ohne"; stunden.add(s);
          const k = s + "|" + i; if (!zellen.has(k)) zellen.set(k, []); zellen.get(k).push(li);
        }));
        const reihen = [...stunden].sort((a, b) => (a === "ohne" ? -1 : b === "ohne" ? 1 : a < b ? -1 : 1));
        const r = document.createElement("div");
        r.className = "wraster"; r.style.setProperty("--tage", tage.length);
        r.setAttribute("role", "table"); r.setAttribute("aria-label", "Zeitplan nach Tagen");
        let h = `<div class="wr-zeile wr-kopfzeile" role="row"><span class="wr-std" role="columnheader"></span>`;
        tage.forEach((t) => {
          const k = tagKurz(t.dataset.tag), lang = (t.querySelector("h3").firstChild || {}).textContent || "";
          h += `<div class="wr-tag${t.dataset.tag === heuteD ? " heute" : ""}" role="columnheader"><b>${lang.split(",")[0]}</b><span>${k.dm}${t.dataset.tag === heuteD ? ' <i class="wheute">Heute</i>' : ""}</span></div>`;
        });
        h += `</div>`;
        let vorher = null;
        reihen.forEach((s) => {
          const luecke = vorher && vorher !== "ohne" && s !== "ohne" && +s - +vorher > 1;
          /* Sprung über Stunden ohne Session: zwei gestrichelte Linien mit kleinem Spalt dazwischen */
          if (luecke) h += `<div class="wr-spalt" aria-hidden="true"></div>`;
          h += `<div class="wr-zeile${luecke ? " luecke" : ""}" role="row"><span class="wr-std" role="rowheader">${s === "ohne" ? "–" : s + ":00"}</span>`;
          tage.forEach((t, i) => { h += `<ul class="wr-zelle${t.dataset.tag === heuteD ? " heute" : ""}" role="cell" data-k="${s}|${i}"></ul>`; });
          h += `</div>`; vorher = s;
        });
        r.innerHTML = h;
        $$(".wr-zelle", r).forEach((u) => (zellen.get(u.dataset.k) || []).forEach((li) => { const c = li.cloneNode(true); c.hidden = false; u.appendChild(c); }));
        anker.after(r);
        ordnerLinks(r);
        return;
      }
      /* Handy: gewählter Tag – sonst heute, sonst der erste Tag, an dem noch etwas kommt, sonst der erste */
      if (!tage.some((t) => t.dataset.tag === tagWahl)) tagWahl = null;
      const wahl = tagWahl || (tage.find((t) => t.dataset.tag === heuteD)
        || tage.find((t) => sichtbareLi(t).some((li) => !li.classList.contains("vorbei"))) || tage[0]).dataset.tag;
      tage.forEach((t) => t.classList.toggle("weg", t.dataset.tag !== wahl));
      const leiste = document.createElement("div");
      leiste.className = "wtagwahl";
      leiste.innerHTML = `<div class="seg" role="group" aria-label="Tag">` + tage.map((t) => {
        const k = tagKurz(t.dataset.tag), heu = t.dataset.tag === heuteD;
        return `<button type="button" data-tag="${t.dataset.tag}" aria-pressed="${t.dataset.tag === wahl}"${heu ? ' class="heute"' : ""}><b>${k.wt}</b><span>${k.dm}</span></button>`;
      }).join("") + `</div>`;
      leiste.addEventListener("click", (ev) => {
        const b = ev.target.closest("button[data-tag]"); if (!b) return;
        tagWahl = b.dataset.tag; tageAnsicht();
        const l = $(".wtagwahl", plan); if (l && l.getBoundingClientRect().top < parseFloat(getComputedStyle(l).top) - 1) l.scrollIntoView({ block: "start" });
      });
      anker.after(leiste);
    }
    let tz = 0;
    addEventListener("resize", () => { clearTimeout(tz); tz = setTimeout(tageAnsicht, 120); });
    const tr = document.getElementById("ohnetraining");
    if (tr) tr.addEventListener("click", () => { ohneTraining = tr.getAttribute("aria-checked") !== "true"; tr.setAttribute("aria-checked", String(ohneTraining)); filtern(); });
    const alles = () => { waehlen(); if (gezeigt !== filterWoche) { filterWoche = gezeigt; FL.schliessen(); FL.zeichnen(); } zustand(); filtern(); };
    alles();
    setInterval(alles, 60000);
  }

  /* In der Nähe: Karte mit allen Strecken der Welt – gezeigt wird die Karte der Region des Startorts (Europa, Nordamerika, Südamerika,
     Naher Osten, Asien, Australien) oder die Weltkarte –, Liste nach Entfernung (Luftlinie) ab dem Startort, ohne Startort nach Datum.
     Die Seite enthält alle Termine ab dem Datenstand; welche noch kommen, entscheidet das heutige Datum.
     Startort lokal unter „apex_ort“, Serienauswahl wie in der App („apex_filter“). Nachgeladen werden nur eigene Dateien der Seite:
     orte-welt.json (Ortssuche, erst beim Tippen ins Suchfeld) und karte/<region>.svg (beim Wechsel der Karte). */
  const nahDaten = $("#apex-naehe");
  if (nahDaten) {
    const N = (() => { try { return JSON.parse(nahDaten.textContent); } catch (e) { return null; } })();
    if (N) nahStarten(N);
  }
  function nahStarten(N) {
    const byId = (id) => document.getElementById(id);
    /* Projektionen wie d3-geo: winkeltreue Kegelprojektion je Region (Werte aus regionen.json), die Weltkarte als Natural Earth (art „natur“) */
    const RAD = Math.PI / 180, HP = Math.PI / 2, tany = (y) => Math.tan((HP + y) / 2);
    function projektion(G) {
      const dreh = (lon) => { const l = lon - G.lon0; return l > 180 ? l - 360 : l < -180 ? l + 360 : l; };
      if (G.art === "natur") return { proj(lat, lon) { const lam = dreh(lon) * RAD, p = lat * RAD, p2 = p * p, p4 = p2 * p2;
        return [G.tx + G.k * lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), G.ty - G.k * p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; } };
      const PY0 = G.par[0] * RAD, PY1 = G.par[1] * RAD, CY0 = Math.cos(PY0);
      const PN = Math.log(CY0 / Math.cos(PY1)) / Math.log(tany(PY1) / tany(PY0)), PF = CY0 * Math.pow(tany(PY0), PN) / PN;
      return {
        proj(lat, lon) { const x = dreh(lon) * RAD, r = PF / Math.pow(tany(lat * RAD), PN); return [G.tx + G.k * r * Math.sin(PN * x), G.ty - G.k * (PF - r * Math.cos(PN * x))]; },
        unproj(X, Y) { const x = (X - G.tx) / G.k, y = (G.ty - Y) / G.k, fy = PF - y, r = Math.sign(PN) * Math.sqrt(x * x + fy * fy); let l = Math.atan2(x, Math.abs(fy)) * Math.sign(fy); if (fy * PN < 0) l -= Math.PI * Math.sign(x) * Math.sign(fy);
          const v = l / PN / RAD + G.lon0; return [(2 * Math.atan(Math.pow(PF / r, 1 / PN)) - HP) / RAD, v > 180 ? v - 360 : v < -180 ? v + 360 : v]; },
      };
    }
    const REGIONEN = N.regionen, REIHE = ["europa", "nordamerika", "suedamerika", "nahost", "asien", "australien"], PRJ = {};
    for (const k in REGIONEN) PRJ[k] = projektion(REGIONEN[k]);
    const imRand = (k, xy, r = 0) => xy[0] >= -r && xy[0] <= REGIONEN[k].W + r && xy[1] >= -r && xy[1] <= REGIONEN[k].H + r;
    /* Region eines Punkts: Europa, wenn er im Ausschnitt der Europakarte liegt, sonst die erste Regionalkarte, die ihn enthält (sonst keine) */
    const regionVon = (lat, lon) => REIHE.find((k) => imRand(k, PRJ[k].proj(lat, lon))) || null;
    /* gezeigte Karte: ANSICHT (eine Region oder „welt“) */
    let ANSICHT = "europa", R = REGIONEN.europa, P = PRJ.europa, W = R.W, H = R.H;
    const proj = (lat, lon) => P.proj(lat, lon), unproj = (X, Y) => P.unproj(X, Y);
    function km(a, b) { const p1 = a[0] * RAD, p2 = b[0] * RAD, dp = p2 - p1, dl = (b[1] - a[1]) * RAD, h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))); }
    function ziel(lat, lon, brg, d) { const a = d / 6371, t = brg * RAD, p1 = lat * RAD, l1 = lon * RAD, p2 = Math.asin(Math.sin(p1) * Math.cos(a) + Math.cos(p1) * Math.sin(a) * Math.cos(t)), l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(a) * Math.cos(p1), Math.cos(a) - Math.sin(p1) * Math.sin(p2)); return [p2 / RAD, l2 / RAD]; }

    /* Hilfen */
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    /* Suche: Groß-/Kleinschreibung, Akzente und Umlaute egal („Sao Paulo“ findet São Paulo, „Muenchen“ und „Munchen“ finden München) */
    const SOND = { ø: "o", đ: "d", ł: "l", æ: "ae", œ: "oe", ı: "i", ð: "d", þ: "th" };
    const norm = (t) => t.toLowerCase().replace(/ß/g, "ss").replace(/[øđłæœıðþ]/g, (c) => SOND[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/ae|oe|ue/g, (m) => m[0]);
    const MON = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
    const JAHR = +heute.slice(0, 4);
    function plusTage(x, n) { const d = new Date(x + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
    function datum(d0, d1) { const a = new Date(d0 + "T12:00:00"), b = new Date(d1 + "T12:00:00"), j = b.getFullYear() !== JAHR ? " " + b.getFullYear() : "";
      if (d0 === d1) return a.getDate() + ". " + MON[a.getMonth()] + j;
      if (a.getMonth() === b.getMonth()) return a.getDate() + ".–" + b.getDate() + ". " + MON[b.getMonth()] + j;
      return a.getDate() + ". " + MON[a.getMonth()] + " – " + b.getDate() + ". " + MON[b.getMonth()] + j; }
    function kmText(d) { const r = d < 50 ? Math.round(d) : Math.round(d / 5) * 5; return "≈ " + r.toLocaleString("de-DE") + " km"; }
    /* ohne Startort nur mit Ziel */
    const route = (o) => `https://www.google.com/maps/dir/?api=1${START ? `&origin=${START.lat},${START.lon}` : ""}&destination=${o.lat},${o.lon}`;

    /* Daten aufbereiten */
    const S = N.serien, G = N.gruppen, SK = Object.keys(S);
    const ORTE = Object.entries(N.strecken).map(([id, v]) => ({ id, name: v[0], land: v[1], typ: v[2], lat: v[3], lon: v[4], slug: v[5] || "", xy: proj(v[3], v[4]) }));
    const ORT_BY = Object.fromEntries(ORTE.map((o) => [o.id, o]));
    const sichtbar = (o) => imRand(ANSICHT, o.xy);   // liegt der Punkt auf der gezeigten Karte?
    /* Rennwochenenden: gleiche Strecke + gleiche Woche = eine Zeile (z. B. MotoGP mit Moto2 und Moto3) */
    function wochenKey(x) { const d = new Date(x + "T12:00:00"); const t = (d.getDay() + 6) % 7; d.setDate(d.getDate() - t); return d.toISOString().slice(0, 10); }
    const ZEILEN = (() => { const m = new Map();
      N.termine.forEach(([v, sk, n, d0, d1, auch]) => { if (!ORT_BY[v] || !S[sk]) return; const k = v + "|" + wochenKey(d1); let z = m.get(k);
        if (!z) { z = { v, d0, d1, ev: [] }; m.set(k, z); } z.d0 = d0 < z.d0 ? d0 : z.d0; z.d1 = d1 > z.d1 ? d1 : z.d1; z.ev.push({ s: sk, n, auch: Array.isArray(auch) ? auch.filter((x) => S[x]) : [] }); });
      return [...m.values()].map((z) => {
        const serien = [...new Set(z.ev.flatMap((e) => [e.s].concat(e.auch)))].sort((a, b) => (S[a].aus - S[b].aus) || (SK.indexOf(a) - SK.indexOf(b)));
        const haupt = serien[0], namen = z.ev.filter((e) => e.s === haupt || e.auch.includes(haupt)).map((e) => e.n);
        let name = namen[0]; if (namen.length > 1) { name = namen[0].replace(/\s+I{1,3}$/, "") + " · " + namen.length + " Rennen"; }
        return { v: z.v, d0: z.d0, d1: z.d1, serien, haupt, name };
      }).sort((a, b) => (a.d0 < b.d0 ? -1 : 1)); })();

    /* Zustand: Startort (lokal gespeichert; ohne gespeicherten Ort keiner – Überblick, Liste nach Datum), Zeitraum, ausgewählte Strecke */
    const ortOK = (o) => o && typeof o === "object" && typeof o.n === "string" && o.n && isFinite(o.lat) && isFinite(o.lon) && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180;
    let START = (() => { try { const o = JSON.parse(localStorage.getItem("apex_ort") || "null"); return ortOK(o) ? { n: o.n, lat: +o.lat, lon: +o.lon } : null; } catch (e) { return null; } })();
    let ZEIT = "12", AUSGEWAEHLT = null;
    const OFFEN_MEHR = new Set();
    const FL = serienFilter(byId("wfilter"), N, { serien: () => SK, immerGruppen: true, geaendert: () => aktualisieren() });
    const AKTIV = FL.aktiv;

    const bisDatum = () => (ZEIT === "3" ? plusTage(heute, 92) : ZEIT === "12" ? plusTage(heute, 365) : N.jahr + "-12-31");
    function sichtbareZeilen() {
      const bis = bisDatum();
      return ZEILEN.filter((z) => z.d1 >= heute && z.d0 <= bis).map((z) => ({ ...z, serien: z.serien.filter((sk) => AKTIV.has(sk)) })).filter((z) => z.serien.length).map((z) => ((z.haupt = z.serien[0]), z));
    }
    function ortListe() {
      const zeilen = sichtbareZeilen(), m = new Map();
      zeilen.forEach((z) => { if (!m.has(z.v)) m.set(z.v, []); m.get(z.v).push(z); });
      /* mit Startort nach Entfernung, ohne nach dem nächsten Termin */
      return [...m.entries()].map(([id, zs]) => { const o = ORT_BY[id]; const gr = [...new Set(zs.map((z) => S[z.haupt].gruppe))];
        return { ...o, zeilen: zs, gruppen: gr, d: START ? km([START.lat, START.lon], [o.lat, o.lon]) : null }; })
        .sort((a, b) => (START ? a.d - b.d : a.zeilen[0].d0 < b.zeilen[0].d0 ? -1 : a.zeilen[0].d0 > b.zeilen[0].d0 ? 1 : a.name.localeCompare(b.name, "de")));
    }
    const farbe = (g) => (G[g] && G[g].farbe) || "var(--muted)";

    /* Karte: Ausschnitt, Zoom, Verschieben */
    const svg = byId("svg"), dyn = byId("dyn"), box = byId("karte");
    let VB = { cx: W / 2, cy: H / 2, w: W };
    function verh() { const r = box.getBoundingClientRect(); return r.height / r.width || H / W; }
    function maxW() { return Math.min(W, H / verh()); }
    function klemmen() { const mw = maxW(); VB.w = Math.max(mw / 8, Math.min(mw, VB.w)); const h = VB.w * verh();
      VB.cx = VB.w >= W ? W / 2 : Math.max(VB.w / 2, Math.min(W - VB.w / 2, VB.cx)); VB.cy = h >= H ? H / 2 : Math.max(h / 2, Math.min(H - h / 2, VB.cy)); }
    function vbSetzen() { klemmen(); const h = VB.w * verh(); svg.setAttribute("viewBox", `${(VB.cx - VB.w / 2).toFixed(2)} ${(VB.cy - h / 2).toFixed(2)} ${VB.w.toFixed(2)} ${h.toFixed(2)}`);
      const z = maxW() / VB.w; box.classList.toggle("gezoomt", z > 1.05); byId("zminus").disabled = z <= 1.01; byId("zplus").disabled = z >= 7.9; byId("zganz").disabled = z <= 1.01; kartenpunkte(); }
    function ppu() { return box.getBoundingClientRect().width / VB.w; }
    function klemmenNurW() { const mw = maxW(); VB.w = Math.max(mw / 8, Math.min(mw, VB.w)); }
    function zoomUm(f, px, py) { const alt = VB.w; VB.w = VB.w / f; klemmenNurW(); const k = VB.w / alt;
      if (px != null) { VB.cx = px + (VB.cx - px) * k; VB.cy = py + (VB.cy - py) * k; } vbSetzen(); }
    function svgPunkt(cx, cy) { const pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy; return pt.matrixTransform(svg.getScreenCTM().inverse()); }
    /* ohne Startort (oder mit einem Startort außerhalb der Karte) der ganze Ausschnitt als Überblick (auch am Handy); auf jeder Regionalkarte derselbe Maßstab wie auf der Europakarte im selben Feld */
    function startAusschnitt() { const [x, y] = START ? proj(START.lat, START.lon) : [W / 2, H / 2];
      const schmal = START && ANSICHT !== "welt" && imRand(ANSICHT, [x, y]) && box.getBoundingClientRect().width < 640, wRef = Math.min(REGIONEN.europa.W, REGIONEN.europa.H / verh());
      VB = { cx: schmal ? x : W / 2, cy: schmal ? y : H / 2, w: schmal ? Math.min(maxW(), wRef) / 1.6 : maxW() }; vbSetzen(); }

    /* Zeichnen */
    const NS = "http://www.w3.org/2000/svg";
    function el(tag, attr, text) { const e = document.createElementNS(NS, tag); for (const k in attr) e.setAttribute(k, attr[k]); if (text != null) e.textContent = text; return e; }
    let LISTE = [];
    function kartenpunkte() {
      const u = 1 / ppu(); dyn.textContent = "";
      const ich = START ? proj(START.lat, START.lon) : null, welt = ANSICHT === "welt", sicht = LISTE.filter(sichtbar);
      /* Ringe 300/600 km (echte Kreise auf der Erde, projiziert) – nur mit Startort in der Nähe der Karte, nicht auf der Weltkarte */
      if (ich && !welt && imRand(ANSICHT, ich, 400)) [300, 600].forEach((r) => { const pts = []; for (let b = 0; b <= 360; b += 4) { const [la, lo] = ziel(START.lat, START.lon, b, r); pts.push(proj(la, lo).map((v) => v.toFixed(1)).join(",")); }
        dyn.append(el("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--gold-fl)", "stroke-opacity": r === 300 ? 0.55 : 0.35, "stroke-width": 1.2 * u, "stroke-dasharray": `${5 * u} ${4 * u}` }));
      });
      /* Strecken */
      const sel = AUSGEWAEHLT;
      sicht.slice().reverse().forEach((o) => { const [x, y] = o.xy; const n = o.zeilen.length, r = (4.2 + Math.min(n, 6) * 0.55) * u;
        const g1 = farbe(o.gruppen[0]), g2 = o.gruppen[1] ? farbe(o.gruppen[1]) : null;
        const grp = el("g", { "data-id": o.id, class: "pt" });
        if (o.id === sel) grp.append(el("circle", { cx: x, cy: y, r: r + 7 * u, fill: "none", stroke: "var(--paper)", "stroke-width": 1.5 * u }));
        grp.append(el("circle", { cx: x, cy: y, r: r + (g2 ? 2.6 * u : 1.6 * u), fill: g2 || "var(--meer)" }));
        if (g2) grp.append(el("circle", { cx: x, cy: y, r: r + 1.1 * u, fill: "var(--meer)" }));
        grp.append(el("circle", { cx: x, cy: y, r, fill: g1 }));
        if (o.typ === "rallye") grp.append(el("circle", { cx: x, cy: y, r: r * 0.38, fill: "var(--meer)" }));
        dyn.append(grp); });
      /* Beschriftungen: die nächsten Strecken auf der Karte + die ausgewählte, ohne Überlappung; die Weltkarte zeigt nur Punkte */
      const z = maxW() / VB.w, anzahl = z < 1.3 ? 5 : z < 2.2 ? 9 : z < 3.5 ? 16 : 99, belegt = [];
      if (ich) { const [ix, iy] = ich, iw = START.n.length * 7.6 * u; belegt.push([ix - iw / 2, iy - 28 * u, ix + iw / 2, iy + 9 * u]); }
      sicht.forEach((o) => { const r = 2.5 * u; belegt.push([o.xy[0] - r, o.xy[1] - r, o.xy[0] + r, o.xy[1] + r]); });
      const kurz = box.getBoundingClientRect().width < 560;
      const vh = VB.w * verh(), v0 = [VB.cx - VB.w / 2 + 4 * u, VB.cy - vh / 2 + 4 * u, VB.cx + VB.w / 2 - 4 * u, VB.cy + vh / 2 - 4 * u];
      belegt.push([v0[2] - 50 * u, v0[1] - 4 * u, v0[2] + 4 * u, v0[1] + 130 * u]);
      const kand = welt ? [] : sicht.slice(0, anzahl); if (!welt && sel && !kand.some((o) => o.id === sel)) { const s0 = sicht.find((o) => o.id === sel); if (s0) kand.unshift(s0); }
      kand.sort((a, b) => (b.id === sel) - (a.id === sel));
      kand.forEach((o) => { const [x, y] = o.xy, mitKm = !!START && (!kurz || o.id === sel), t = o.name + (mitKm ? "  " + kmText(o.d).replace("≈ ", "") : ""), fs = (o.id === sel ? 12.5 : 11.5) * u, w = t.length * fs * 0.56, h = fs * 1.2;
        for (const [dx, anchor] of [[9 * u, "start"], [-9 * u, "end"]]) { const x0 = anchor === "start" ? x + dx : x + dx - w, b = [x0, y - h * 0.75, x0 + w, y + h * 0.35];
          if (b[0] < v0[0] || b[2] > v0[2] || b[1] < v0[1] || b[3] > v0[3]) continue;
          const eigen = (q) => Math.abs((q[0] + q[2]) / 2 - x) < 0.01 && Math.abs((q[1] + q[3]) / 2 - y) < 0.01;
          if (belegt.some((q) => !eigen(q) && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue; belegt.push(b);
          const tx = el("text", { x: x + dx, y: y + fs * 0.35, "text-anchor": anchor, "font-family": "Inter, system-ui, sans-serif", "font-weight": o.id === sel ? 700 : 600, "font-size": fs, fill: o.id === sel ? "var(--paper)" : "var(--paper2)", "paint-order": "stroke", stroke: "var(--meer)", "stroke-width": 3.2 * u, "stroke-linejoin": "round" });
          tx.append(document.createTextNode(o.name + (mitKm ? " " : ""))); if (mitKm) tx.append(el("tspan", { "font-weight": 500, fill: "var(--gold)" }, kmText(o.d).replace("≈ ", "")));
          dyn.append(tx); break; } });
      /* Startort */
      if (!ich || !imRand(ANSICHT, ich, 40)) return;
      const [ix, iy] = ich;
      dyn.append(el("circle", { cx: ix, cy: iy, r: 11 * u, fill: "var(--gold-fl)", "fill-opacity": 0.16 }));
      dyn.append(el("circle", { cx: ix, cy: iy, r: 5.5 * u, fill: "var(--bg)", stroke: "var(--gold-fl)", "stroke-width": 2.4 * u }));
      dyn.append(el("circle", { cx: ix, cy: iy, r: 1.8 * u, fill: "var(--gold-fl)" }));
      if (!welt) dyn.append(el("text", { x: ix, y: iy - 15 * u, "text-anchor": "middle", "font-family": "Inter, system-ui, sans-serif", "font-weight": 700, "font-size": 12 * u, fill: "var(--gold)", "paint-order": "stroke", stroke: "var(--meer)", "stroke-width": 3.2 * u }, START.n));
    }

    /* Liste */
    function zeileHTML(z) { const hs = S[z.haupt];
      const rest = z.serien.slice(1).map((sk) => S[sk].short).join(" · ");
      return `<li><time datetime="${z.d0}">${datum(z.d0, z.d1)}</time><a href="../${(N.klseiten && N.klseiten[z.name]) || hs.seite + "/"}"><span class="sk" style="color:${schriftFarbe(hs.color)}">${esc(hs.short)}${rest ? ` <small>· ${esc(rest)}</small>` : ""}</span><span class="en">${esc(z.name)}</span></a></li>`; }
    function listeZeichnen() {
      const bands = [[300, "Bis 300 km"], [600, "300 bis 600 km"], [1000, "600 bis 1.000 km"], [3000, "1.000 bis 3.000 km"], [1e9, "Über 3.000 km"]];
      let h = "", b = -1;
      if (!LISTE.length) h = `<p class="leer">Im gewählten Zeitraum gibt es für diese Serien keine Termine.</p>`;
      LISTE.forEach((o) => { const nb = START ? bands.findIndex((x) => o.d <= x[0]) : -1;
        if (START && nb !== b) { b = nb; const n = LISTE.filter((q) => bands.findIndex((x) => q.d <= x[0]) === nb).length; h += `<div class="band"><span><b>${bands[nb][1]}</b> Luftlinie</span><span>${n} ${n === 1 ? "Strecke" : "Strecken"}</span></div>`; }
        const offen = OFFEN_MEHR.has(o.id), zs = offen ? o.zeilen : o.zeilen.slice(0, 3);
        const g1 = farbe(o.gruppen[0]), g2 = o.gruppen[1] ? farbe(o.gruppen[1]) : "transparent";
        const typ = { rallye: "Rallye-Zentrum", stadt: "Stadtkurs", gelaende: "Motocross-Strecke", stadion: "Stadion" }[o.typ] || "Rennstrecke";
        h += `<article class="ort${o.id === AUSGEWAEHLT ? " aktiv" : ""}" id="o-${o.id}" data-id="${o.id}">
      <button class="ort-kopf" type="button" data-id="${o.id}" style="--pc:${g1};--pr:${g2}"><span class="p"></span><b>${esc(o.name)}</b>${START ? `<span class="km">${kmText(o.d)}<small>Luftlinie</small></span>` : ""}</button>
      <p class="ort-meta">${esc(o.land)} · ${typ} · ${o.zeilen.length} ${o.zeilen.length === 1 ? "Termin" : "Termine"}</p>
      <ul class="ev">${zs.map(zeileHTML).join("")}</ul>
      ${o.zeilen.length > 3 ? `<button class="mehr" type="button" data-mehr="${o.id}">${offen ? "Weniger zeigen" : "Alle " + o.zeilen.length + " Termine zeigen"}</button><br>` : ""}
      ${o.slug ? `<a class="zurs" href="../strecken/${o.slug}/">Zur Streckenseite <span aria-hidden="true">→</span></a>` : ""}<a class="route" href="${route(o)}" target="_blank" rel="noopener noreferrer">Route planen ↗</a>
    </article>`; });
      const liste = byId("liste"); liste.innerHTML = h; ordnerLinks(liste);
      const zr = ZEIT === "3" ? "nächste 3 Monate" : ZEIT === "12" ? "nächste 12 Monate" : "bis Ende " + N.jahr;
      const anz = `${LISTE.length} ${LISTE.length === 1 ? "Strecke" : "Strecken"}`;
      byId("lsub").textContent = START ? `Luftlinie ab ${START.n} · ${anz} · ${zr}` : `${anz} · ${zr} · nach Datum`;
      byId("lh").textContent = START ? "Nach Entfernung" : "Nächste Termine";
      byId("lhint").hidden = !!START; legende();
      const offen = N.offen.filter((sk) => S[sk] && AKTIV.has(sk)).map((sk) => S[sk].name);
      byId("offen").innerHTML = ZEIT !== "3" && offen.length ? `Kalender ${N.jahr} noch nicht veröffentlicht: <b>${esc(offen.join(", "))}</b> – diese Termine kommen dazu, sobald sie feststehen.` : "";
    }

    /* Legende: Startort und Ringe nur mit Startort, Ringe nicht auf der Weltkarte */
    function legende() { byId("lg-start").hidden = !START; byId("lg-ringe").hidden = !START || ANSICHT === "welt"; }

    /* Info-Karte in der Karte */
    function infoZeigen() { const i = byId("info"), o = LISTE.find((q) => q.id === AUSGEWAEHLT);
      if (!o) { i.hidden = true; return; } const z = o.zeilen[0], hs = S[z.haupt];
      i.innerHTML = `<button class="zu" type="button" aria-label="Schließen">×</button><h3>${esc(o.name)}</h3><p class="m">${START ? `<b>${kmText(o.d)}</b> Luftlinie · ` : ""}${esc(o.land)}</p>
    <p class="n"><b style="color:${schriftFarbe(hs.color)}">${esc(hs.short)}</b> ${esc(z.name)} · ${datum(z.d0, z.d1)}</p><div class="akt"><button class="alle" type="button">${o.zeilen.length > 1 ? "Alle " + o.zeilen.length + " Termine" : "In der Liste"}</button><a href="${route(o)}" target="_blank" rel="noopener noreferrer">Route planen ↗</a></div>${o.slug ? `<a class="zurs" href="../strecken/${o.slug}/">Zur Streckenseite <span aria-hidden="true">→</span></a>` : ""}`;
      ordnerLinks(i); i.hidden = false; }
    function auswaehlen(id, { scroll = false, zentrieren = false } = {}) { AUSGEWAEHLT = id;
      $$(".ort.aktiv").forEach((e) => e.classList.remove("aktiv"));
      const a = id && byId("o-" + id); if (a) a.classList.add("aktiv");
      if (id && zentrieren && maxW() / VB.w > 1.05) { const o = ORT_BY[id]; VB.cx = o.xy[0]; VB.cy = o.xy[1]; vbSetzen(); } else kartenpunkte();
      infoZeigen(); if (scroll && a) a.scrollIntoView({ behavior: "smooth", block: "center" }); }

    /* Alles neu */
    function aktualisieren() { LISTE = ortListe(); if (AUSGEWAEHLT && !LISTE.some((o) => o.id === AUSGEWAEHLT)) AUSGEWAEHLT = null; listeZeichnen(); kartenpunkte(); infoZeigen();
      byId("ort").value = START ? START.n : ""; byId("orthinweis").innerHTML = "";
      /* × nur mit gewähltem Startort */
      byId("ortweg").hidden = !START; }

    /* Startort setzen */
    function ortSetzen(o, speichernOk = true) { START = o; if (speichernOk) { try { localStorage.setItem("apex_ort", JSON.stringify({ n: o.n, lat: o.lat, lon: o.lon })); } catch (e) {} } aktualisieren(); }
    function naechsterOrt(lat, lon) { let best = null; (ORTSLISTE || []).forEach((o) => { const d = km([lat, lon], [o.lat, o.lon]); if (!best || d < best.d) best = { n: o.n, d }; }); return best; }

    /* Ortssuche weltweit: Die Ortsliste (orte-welt.json, etwa 100 KB) wird erst beim Fokussieren oder Tippen ins Suchfeld geladen (und beim
       Wählen auf der Karte, für den Namen des Punkts); gesucht wird nur im Browser, das Eingetippte wird nicht übertragen. Der Rang einer
       Stadt ist ihre Stelle in der Liste (nach Einwohnern absteigend). */
    let ORTSLISTE = null, ORTE_LADEN = null;
    const gradText = (v, plus, minus) => Math.abs(v).toFixed(1).replace(".", ",") + "° " + (v >= 0 ? plus : minus);
    function ortenLaden() {
      if (ORTSLISTE) return Promise.resolve(ORTSLISTE);
      if (!ORTE_LADEN) ORTE_LADEN = fetch("orte-welt.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => {
        const liste = j.orte.map((o) => ({ n: o[0], land: j.laender[o[1]], lat: o[2], lon: o[3], k: norm(o[0]), region: o[4] || "" })), zaehl = new Map();
        liste.forEach((o) => { const k = o.k + "|" + o.land; zaehl.set(k, (zaehl.get(k) || 0) + 1); });
        /* gleicher Name im selben Land (z. B. zwei Orte „Portland“): die Region unterscheidet sie („Madison · Wisconsin, Vereinigte Staaten“),
           ohne Region die Lage; Kurzform ohne Land, falls die Zeile am Handy sonst umbräche */
        liste.forEach((o) => { if (zaehl.get(o.k + "|" + o.land) > 1) {
          if (o.region) { o.zusatz = o.region + ", " + o.land; o.kurz = o.region; }
          else { o.kurz = gradText(o.lat, "N", "S") + ", " + gradText(o.lon, "O", "W"); o.zusatz = o.land + " · " + o.kurz; } } });
        return (ORTSLISTE = liste); }).catch(() => { ORTE_LADEN = null; return null; });
      return ORTE_LADEN;
    }
    const inp = byId("ort"), vl = byId("vorschlaege"); let TREFFER = [], AKT = -1;
    /* Name gleich, dann Treffer am Wortanfang, dann mitten im Wort – je nach Einwohnern */
    function suchen(q) { const a = [], b = [], c = [];
      for (const o of ORTSLISTE) { if (o.k === q) a.push(o); else if (o.k.startsWith(q) || o.k.includes(" " + q)) b.push(o); else if (o.k.includes(q)) c.push(o); }
      const t = a.concat(b, c).slice(0, 8);
      /* ohne Treffer im Namen: Orte des Landes („Monaco“, „Japan“) */
      return t.length ? t : ORTSLISTE.filter((o) => norm(o.land).startsWith(q)).slice(0, 8); }
    function zeileZeigen(text) { TREFFER = []; AKT = -1; vl.innerHTML = `<li role="option" aria-disabled="true">${text}</li>`; vl.hidden = false; inp.setAttribute("aria-expanded", "true"); }
    function vorschlaege() { const q = inp.value.trim(), t = norm(q); if (!t) { vl.hidden = true; inp.setAttribute("aria-expanded", "false"); return; }
      if (!ORTSLISTE) { zeileZeigen("Orte werden geladen …"); ortenLaden().then((l) => { if (inp.value.trim() !== q) return; if (l) vorschlaege(); else zeileZeigen("Die Ortssuche ist gerade nicht verfügbar – „Auf der Karte wählen“ nutzen"); }); return; }
      TREFFER = suchen(t); AKT = TREFFER.length ? 0 : -1;
      if (!TREFFER.length) { zeileZeigen("Kein Ort gefunden – „Auf der Karte wählen“ nutzen"); return; }
      vl.innerHTML = TREFFER.map((o, i) => `<li role="option" id="v${i}" data-i="${i}" aria-selected="${i === AKT}"${o.kurz ? ` data-kurz="${esc(o.kurz)}"` : ""}>${esc(o.n)} <small>· ${esc(o.zusatz || o.land)}</small></li>`).join("");
      vl.hidden = false; inp.setAttribute("aria-expanded", "true");
      /* gleichnamige Orte stehen in einer Zeile: passt eine nicht, entfällt in allen das Land */
      const gleichnamig = $$("li[data-kurz]", vl);
      if (gleichnamig.some((li) => li.scrollWidth > li.clientWidth + 1)) gleichnamig.forEach((li) => { $("small", li).textContent = "· " + li.dataset.kurz; }); }
    function waehlen(i) { const o = TREFFER[i]; if (!o) return; vl.hidden = true; inp.setAttribute("aria-expanded", "false"); ortSetzen({ n: o.n, lat: o.lat, lon: o.lon }); ansichtSetzen(ansichtFuerStart()); inp.blur(); }
    inp.addEventListener("input", vorschlaege);
    /* Klick ins Feld: der bisherige Ort verschwindet sofort (steht als Platzhalter da); ohne neue Eingabe kommt er beim Verlassen zurück */
    const PLATZHALTER = inp.placeholder;
    inp.addEventListener("focus", () => { ortenLaden(); if (START && inp.value === START.n) { inp.value = ""; inp.placeholder = START.n + " – neuen Ort eingeben"; } else if (inp.value) vorschlaege(); });
    inp.addEventListener("blur", () => { setTimeout(() => { if (document.activeElement === inp) return; if (!inp.value.trim() && START) inp.value = START.n; inp.placeholder = PLATZHALTER; vl.hidden = true; }, 150); });
    inp.addEventListener("keydown", (e) => { if (vl.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!TREFFER.length) return; AKT = (AKT + (e.key === "ArrowDown" ? 1 : -1) + TREFFER.length) % TREFFER.length; $$("li", vl).forEach((li, i) => li.setAttribute("aria-selected", i === AKT)); }
      else if (e.key === "Enter") { e.preventDefault(); waehlen(AKT); } else if (e.key === "Escape") { vl.hidden = true; } });
    vl.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); waehlen(+li.dataset.i); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".suche")) vl.hidden = true; });
    /* × entfernt den Startort ganz (auch aus dem Speicher) und führt zurück zum Überblick über Europa */
    byId("ortweg").addEventListener("click", () => { inp.value = ""; vl.hidden = true; START = null; AUSGEWAEHLT = null; try { localStorage.removeItem("apex_ort"); } catch (e) {} aktualisieren(); ansichtSetzen("europa"); });

    /* Karte wechseln: die Region des Startorts (ohne Startort Europa, ohne Region die Weltkarte), eine andere Region oder die Welt.
       Der Startort bleibt, wie er ist; die gezeigte Karte wird nicht gespeichert. */
    const ansichtFuerStart = () => (START ? regionVon(START.lat, START.lon) || "welt" : "europa");
    /* linker Knopf des Umschalters: die gezeigte Region, in der Weltansicht die Region des Startorts (ohne Startort Europa); ohne Region (z. B. Kapstadt) gibt es nur „Welt“ */
    const linkeRegion = () => (ANSICHT !== "welt" ? ANSICHT : START ? regionVon(START.lat, START.lon) : "europa");
    /* Verweis von den Streckenseiten: #karte=<region> öffnet die Karte dieser Region (der Startort bleibt, wie er ist) */
    const startAnsicht = () => { const m = /^#karte=([a-z]+)$/.exec(location.hash); return m && REGIONEN[m[1]] ? m[1] : ansichtFuerStart(); };
    const kw = byId("kartenwahl"), rz = byId("regionen");
    rz.innerHTML = "<span>Zur Region:</span>" + REIHE.map((k) => `<button type="button" data-r="${k}">${esc(REGIONEN[k].name)}</button>`).join("");
    function ansichtSetzen(k) {
      ANSICHT = k; R = REGIONEN[k]; P = PRJ[k]; W = R.W; H = R.H;
      /* Weltkarte: Rahmen im Seitenverhältnis der Karte (kein leerer Raum darunter), Infokarte unter der Karte statt darüber; die Regionen behalten das Feld und die Infokarte in der Karte */
      box.style.aspectRatio = k === "welt" ? W + " / " + H : "";
      const info = byId("info"); info.classList.toggle("unter", k === "welt"); if (k === "welt") box.after(info); else box.append(info);
      const bild = byId("basis-bild"); byId("basis-europa").style.display = k === "europa" ? "" : "none"; bild.style.display = k === "europa" ? "none" : ""; bild.textContent = "";
      if (k !== "europa") bild.append(el("rect", { x: -W, y: -H, width: 3 * W, height: 3 * H, fill: "var(--meer)" }), el("image", { x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none", href: kartenDatei("../" + R.datei) }));
      svg.setAttribute("aria-label", (k === "welt" ? "Weltkarte" : "Karte " + R.name) + " – alle Rennstrecken mit Terminen im gewählten Zeitraum");
      ORTE.forEach((o) => { o.xy = proj(o.lat, o.lon); }); LISTE.forEach((o) => { o.xy = proj(o.lat, o.lon); });
      if (k === "welt" && WAHL) wahlmodus(false);
      byId("ortwahl").hidden = k === "welt";
      const l = kw.querySelector('[data-k="region"]'), lr = linkeRegion(); l.hidden = !lr; if (lr) l.textContent = REGIONEN[lr].name;
      l.setAttribute("aria-checked", String(k !== "welt")); kw.querySelector('[data-k="welt"]').setAttribute("aria-checked", String(k === "welt"));
      rz.hidden = k !== "welt"; legende(); startAusschnitt(); }
    document.addEventListener("apex-design", () => { const b = byId("basis-bild").querySelector("image"); if (b) b.setAttribute("href", kartenDatei(b.getAttribute("href"))); });
    kw.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k === "welt" ? "welt" : linkeRegion(); if (k && k !== ANSICHT) ansichtSetzen(k); });
    rz.addEventListener("click", (e) => { const b = e.target.closest("button[data-r]"); if (b) ansichtSetzen(b.dataset.r); });

    /* Zeitraum */
    byId("zeitraum").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; ZEIT = b.dataset.z;
      $$("button", byId("zeitraum")).forEach((x) => x.setAttribute("aria-checked", x === b)); aktualisieren(); });

    /* Liste: Klicks */
    byId("liste").addEventListener("click", (e) => { const m = e.target.closest("[data-mehr]"); if (m) { const id = m.dataset.mehr; OFFEN_MEHR.has(id) ? OFFEN_MEHR.delete(id) : OFFEN_MEHR.add(id); listeZeichnen(); return; }
      const k = e.target.closest(".ort-kopf"); if (k) { const o = ORT_BY[k.dataset.id]; if (o && !sichtbar(o)) ansichtSetzen(regionVon(o.lat, o.lon) || "welt");
        auswaehlen(k.dataset.id, { zentrieren: true }); if (window.matchMedia("(max-width:979px)").matches) box.scrollIntoView({ behavior: "smooth", block: "center" }); } });
    byId("info").addEventListener("click", (e) => { if (e.target.closest(".zu")) { auswaehlen(null); return; } if (e.target.closest(".alle")) auswaehlen(AUSGEWAEHLT, { scroll: true }); });

    /* Karte: Tippen, Ziehen, Zwei-Finger-Zoom */
    const zeiger = new Map(); let start = null, pinch = null;
    svg.addEventListener("pointerdown", (e) => { svg.setPointerCapture(e.pointerId); zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (zeiger.size === 1) start = { x: e.clientX, y: e.clientY, cx: VB.cx, cy: VB.cy, t: Date.now(), bewegt: false };
      if (zeiger.size === 2) { const [a, b] = [...zeiger.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), w: VB.w }; if (start) start.bewegt = true; } });
    svg.addEventListener("pointermove", (e) => { if (!zeiger.has(e.pointerId)) return; zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && zeiger.size === 2) { const [a, b] = [...zeiger.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = svgPunkt((a.x + b.x) / 2, (a.y + b.y) / 2); const f = VB.w / (pinch.w * pinch.d / d); zoomUm(f, m.x, m.y); return; }
      if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.bewegt && Math.hypot(dx, dy) > 6 && maxW() / VB.w > 1.05) { start.bewegt = true; box.classList.add("zieht"); }
      if (start.bewegt && !pinch) { const k = 1 / ppu(); VB.cx = start.cx - dx * k; VB.cy = start.cy - dy * k; vbSetzen(); } });
    function ende(e) { zeiger.delete(e.pointerId); if (zeiger.size < 2) pinch = null;
      if (zeiger.size === 0 && start) { box.classList.remove("zieht");
        if (!start.bewegt && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 6) { tippen(e.clientX, e.clientY); } start = null; } }
    svg.addEventListener("pointerup", ende); svg.addEventListener("pointercancel", (e) => { zeiger.delete(e.pointerId); pinch = null; start = null; box.classList.remove("zieht"); });
    let WAHL = false;
    function wahlmodus(an) { WAHL = an; box.classList.toggle("waehlen", an); byId("wahl").hidden = !an; byId("ortwahl").setAttribute("aria-pressed", an);
      if (an) { ortenLaden(); auswaehlen(null); const r = box.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView({ behavior: "smooth", block: "center" }); } }
    byId("ortwahl").addEventListener("click", () => wahlmodus(!WAHL));
    byId("wahlweg").addEventListener("click", () => wahlmodus(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && WAHL) wahlmodus(false); });
    function tippen(cx, cy) { const pt = svgPunkt(cx, cy), u = 1 / ppu();
      if (WAHL) { const [lat, lon] = unproj(pt.x, pt.y); wahlmodus(false); AUSGEWAEHLT = null;
        const setzen = (no) => ortSetzen({ n: no && no.d < 40 ? "bei " + no.n : "Gewählter Punkt", lat: +lat.toFixed(4), lon: +lon.toFixed(4) });
        if (ORTSLISTE) setzen(naechsterOrt(lat, lon)); else ortenLaden().then((l) => setzen(l ? naechsterOrt(lat, lon) : null));
        return; }
      let best = null; LISTE.forEach((o) => { const d = Math.hypot(o.xy[0] - pt.x, o.xy[1] - pt.y); if (d < 16 * u && (!best || d < best.d)) best = { id: o.id, d }; });
      if (best) { auswaehlen(best.id === AUSGEWAEHLT ? null : best.id); return; }
      if (AUSGEWAEHLT) auswaehlen(null); }
    svg.addEventListener("dblclick", (e) => { const pt = svgPunkt(e.clientX, e.clientY); zoomUm(1.8, pt.x, pt.y); });
    svg.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); const pt = svgPunkt(e.clientX, e.clientY); zoomUm(Math.exp(-e.deltaY * 0.01), pt.x, pt.y); }, { passive: false });
    byId("zplus").addEventListener("click", () => { const st = START && proj(START.lat, START.lon), [x, y] = AUSGEWAEHLT && sichtbar(ORT_BY[AUSGEWAEHLT]) ? ORT_BY[AUSGEWAEHLT].xy : st && imRand(ANSICHT, st) ? st : [VB.cx, VB.cy]; zoomUm(1.6, x, y); });
    byId("zminus").addEventListener("click", () => zoomUm(1 / 1.6));
    byId("zganz").addEventListener("click", () => { VB = { cx: W / 2, cy: H / 2, w: maxW() }; vbSetzen(); });
    if ("ResizeObserver" in window) new ResizeObserver(() => vbSetzen()).observe(box);
    else addEventListener("resize", () => vbSetzen());

    /* Start */
    FL.zeichnen(); aktualisieren(); ansichtSetzen(startAnsicht());
  }

  /* Übersichten (Serien, Strecken): nächstes Event je Serie bzw. Strecke nach dem heutigen Datum */
  const ueb = $("#apex-uebersicht");
  if (ueb) {
    const U = JSON.parse(ueb.textContent);
    $$(".scard[data-serie],.scard[data-strecke]").forEach((c) => {
      const d = U[c.dataset.serie || c.dataset.strecke], el = $(".snext", c); if (!d || !el) return;
      const x = d.kand.find((k) => k[0] >= heute);
      el.innerHTML = x ? x[1] : d.ende;
    });
  }

  /* Seite „Änderungen“ (aenderungen/): alle Meldungen der letzten 14 Tage aus data/aenderungen.json, neueste oben,
     Serienfilter wie in der App (gleicher Speicher). Eine Meldung erscheint, sobald eine ihrer Serien eingeblendet ist.
     Die Liste „Betroffene Termine“ (bisher → jetzt) entsteht aus den Angaben je Event; formuliert ist nur der Absatz.
     „×“ der Leiste in der App (apex_aend_aus) blendet hier nichts aus – die Meldung bekommt nur den Hinweis darauf.
     Lädt nur die eigene Datei data/aenderungen.json nach. */
  const aendListe = $("#aend-liste");
  if (aendListe) {
    const DAT = (() => { try { return JSON.parse($("#apex-aend").textContent); } catch (e) { return {}; } })();
    const SER = DAT.serien || {}, TAGE = 14, AUS = "apex_aend_aus";
    const MONK = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];
    const ART = { veroeffentlicht: "Kalender veröffentlicht", geaendert: "Kalender geändert", abgesagt: "Abgesagt", neu: "Neu im Kalender", umbenannt: "Umbenannt" };
    const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const pd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
    const plus = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
    const datumLang = (s) => { const d = pd(s); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); };
    function spanne(z) {
      const a = pd(z.d0), b = pd(z.d1);
      if (z.d0 === z.d1) return `${a.getDate()}. ${MONK[a.getMonth()]} ${a.getFullYear()}`;
      if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}.–${b.getDate()}. ${MONK[b.getMonth()]} ${b.getFullYear()}`;
      return `${a.getDate()}. ${MONK[a.getMonth()]}${a.getFullYear() !== b.getFullYear() ? " " + a.getFullYear() : ""} – ${b.getDate()}. ${MONK[b.getMonth()]} ${b.getFullYear()}`;
    }
    const ausLaden = () => { try { const v = JSON.parse(localStorage.getItem(AUS) || "[]"); return new Set(Array.isArray(v) ? v : []); } catch (e) { return new Set(); } };
    let ALLE = null;
    const FL = serienFilter($("#wfilter"), DAT, { serien: () => Object.keys(SER), immerGruppen: true, geaendert: () => zeichnen() });

    /* Kurzform für die große Datumsspalte wie im Serienkalender: „16“ + „Apr 2027“ */
    const MONS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
    function gross(z) {
      const a = pd(z.d0), b = pd(z.d1 || z.d0), tag = String(a.getDate()).padStart(2, "0");
      const bis = z.d1 && z.d1 !== z.d0 ? "–" + String(b.getDate()).padStart(2, "0") : "";
      return `${tag}${bis}<small>${MONS[b.getMonth()]} ${b.getFullYear()}</small>`;
    }
    /* Sachliche Kennzeichnung je Termin, ohne Einordnung */
    const NEU_ART = { neu: 1, veroeffentlicht: 1 };
    const datumAnders = (ev) => !!(ev.vorher && ev.vorher.d0 && ev.jetzt && (ev.vorher.d0 !== ev.jetzt.d0 || (ev.vorher.d1 || ev.vorher.d0) !== (ev.jetzt.d1 || ev.jetzt.d0)));
    function kennung(ev, art) {
      if (ev.abgesagt) return ["abgesagt", "abg"];
      if (datumAnders(ev)) return [ev.jetzt.d0 > ev.vorher.d0 || (ev.jetzt.d0 === ev.vorher.d0 && ev.jetzt.d1 > ev.vorher.d1) ? "verschoben" : "vorgezogen", "neu"];
      if (ev.vorher && ev.vorher.loc) return [ev.notiz || "neuer Ort", "neu"];
      return [ev.notiz || (NEU_ART[art] ? "neu" : "Datum unverändert"), NEU_ART[art] ? "neu" : "gl"];
    }
    /* Zeile unter dem Namen: bisheriges Datum bzw. bisheriger Ort durchgestrichen, sonst „Datum unverändert“ */
    function bisherHTML(ev, art) {
      if (ev.vorher && ev.vorher.d0 && (ev.abgesagt || datumAnders(ev))) return `<span class="loc">bisher <s>${spanne({ d0: ev.vorher.d0, d1: ev.vorher.d1 || ev.vorher.d0 })}</s></span>`;
      if (ev.vorher && ev.vorher.loc) return `<span class="loc">bisher <s>${escH(ev.vorher.loc)}</s>${ev.jetzt && ev.jetzt.loc ? " · jetzt " + escH(ev.jetzt.loc) : ""}</span>`;
      return NEU_ART[art] ? "" : `<span class="loc">Datum unverändert</span>`;
    }
    const zielVon = (ev) => (ev.rd != null ? ev.s + "-" + ev.rd + (ev.sz ? "-" + ev.sz : "") : "");
    const tagVon = (ev) => (ev.abgesagt && ev.vorher && ev.vorher.d0 ? ev.vorher : ev.jetzt && ev.jetzt.d0 ? ev.jetzt : ev.vorher && ev.vorher.d0 ? ev.vorher : null);
    const sortiert = (a) => (Array.isArray(a.events) ? a.events : []).filter((ev) => ev && typeof ev.name === "string" && tagVon(ev)).sort((x, y) => (tagVon(x).d0 < tagVon(y).d0 ? -1 : tagVon(x).d0 > tagVon(y).d0 ? 1 : 0));
    const textVon = (a) => a.text || "";
    const quelleHTML = (a) => (a.quelle && a.quelle.url ? `<p class="aq">Quelle: <a href="${escH(a.quelle.url)}" rel="noopener" target="_blank">${escH(a.quelle.name || a.quelle.url)}</a>${a.quelle.datum ? ` · Mitteilung vom ${datumLang(a.quelle.datum)}` : ""}</p>` : "");
    const ausHTML = (a, aus) => (aus ? `<p class="aaus">In der Zeitleiste ausgeblendet · <button type="button" data-zeigen="${escH(a.id)}">wieder zeigen</button></p>` : "");
    function serienZeile(a, sks) {
      return sks.map((sk) => `<a href="../${SER[sk].seite.includes("#") ? SER[sk].seite : SER[sk].seite + "/"}" style="color:${schriftFarbe(SER[sk].color)}">${escH(SER[sk].name)}</a>`).join(`<i aria-hidden="true">·</i>`);
    }
    function datumWort(s) { const d = pd(s); return d.getDate() + ". " + ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"][d.getMonth()] + " " + d.getFullYear(); }

    /* Eine Meldung wie ein Abschnitt der Serienseite: mit Anton-Überschrift, darunter die betroffenen Termine als
       Kalenderzeilen (Lauf · großes neues Datum · Name mit bisherigem Datum · Kennzeichnung) */
    function eintragA(a, aus, sks, haupt) {
      const zeilen = sortiert(a).map((ev) => {
        const z = zielVon(ev), S = SER[ev.s], [k, kk] = kennung(ev, a.art), geaendert = ev.abgesagt || datumAnders(ev) || !!(ev.vorher && ev.vorher.loc);
        const lauf = ev.rd != null && ev.rd > 0 && ev.rd < 90 ? ev.rd : "";
        const bisher = bisherHTML(ev, a.art);
        const name = z && S && S.seite ? `<a class="gp" href="../${S.seite.includes("#") ? S.seite : S.seite + "/#r-" + z}">${escH(ev.name)}</a>` : `<span class="gp">${escH(ev.name)}</span>`;
        return `<li class="race ae-r${ev.abgesagt ? " cancel" : ""}${geaendert ? " ae-neu" : ""}"><div class="rh">` +
          `<span class="rd">${lauf}</span><span class="when">${gross(tagVon(ev))}</span>` +
          `<span class="what">${name}${bisher}</span><span class="start"><span class="ae-k ae-${kk}">${escH(k)}</span></span></div></li>`;
      }).join("") + (Array.isArray(a.weitere) ? a.weitere : []).filter((w) => w && typeof w.was === "string" && typeof w.jetzt === "string").map((w) =>
        `<li class="race ae-r ae-w"><div class="rh"><span class="rd"></span><span class="when ae-wn">${escH(w.jetzt)}</span>` +
        `<span class="what"><span class="gp">${escH(w.was)}</span>${w.vorher ? `<span class="loc">bisher <s>${escH(w.vorher)}</s></span>` : ""}</span><span class="start"><span class="ae-k ae-neu">umbenannt</span></span></div></li>`).join("");
      const text = textVon(a);
      return `<section class="ae sc sc-${escH(haupt)}" id="a-${escH(a.id)}" style="--ae-c:${SER[haupt].color}">` +
        `<div class="ae-kopf"><p class="ae-ser">${serienZeile(a, sks)}</p><h2 class="sec">${escH(a.titel)}</h2>` +
        `<p class="ae-meta">${datumWort(a.datum)} · ${ART[a.art] || ""}</p></div>` +
        (text ? `<p class="ae-text">${escH(text)}</p>` : "") +
        (zeilen ? `<ul class="races ae-races">${zeilen}</ul>` : "") + quelleHTML(a) + ausHTML(a, aus) + `</section>`;
    }

    function eintrag(a, aus) {
      const sks = a.serien.filter((sk) => SER[sk] && SER[sk].seite), haupt = sks.find((sk) => FL.aktiv.has(sk)) || sks[0];
      return eintragA(a, aus, sks, haupt);
    }
    function zeichnen() {
      if (!ALLE) return;
      const h = heute, aus = ausLaden();
      const zeit = ALLE.filter((a) => a.datum <= h && plus(a.datum, TAGE - 1) >= h && a.serien.some((sk) => SER[sk] && SER[sk].seite))
        .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
      const sicht = zeit.filter((a) => a.serien.some((sk) => FL.aktiv.has(sk))), weg = zeit.filter((a) => !sicht.includes(a));
      const wegSer = [...new Set(weg.flatMap((a) => a.serien.filter((sk) => SER[sk])))].map((sk) => SER[sk].short);
      let html = sicht.length ? sicht.map((a) => eintrag(a, aus.has(a.id))).join("")
        : `<p class="aen-leer">${zeit.length ? "Für die gewählten Serien gibt es" : "Es gibt"} in den letzten 14 Tagen keine Änderungen.</p>`;
      if (weg.length) html += `<p class="aen-weg">Im Filter ausgeblendet: ${weg.length} Meldung${weg.length === 1 ? "" : "en"} (${wegSer.map(escH).join(", ")})</p>`;
      aendListe.innerHTML = html;
      ordnerLinks(aendListe);
    }
    aendListe.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-zeigen]"); if (!b) return;
      const v = [...ausLaden()].filter((x) => x !== b.dataset.zeigen);
      try { localStorage.setItem(AUS, JSON.stringify(v)); } catch (e) {}
      zeichnen();
    });
    addEventListener("storage", (ev) => { if (ev.key === AUS) zeichnen(); });
    fetch(aendListe.dataset.quelle, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => {
        ALLE = (d && Array.isArray(d.eintraege) ? d.eintraege : []).filter((a) => a && typeof a.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.datum || "") && Array.isArray(a.serien) && typeof a.titel === "string");
        FL.zeichnen(); zeichnen();
        /* Sprung zum Eintrag (#a-…) aus der Leiste – erst nach dem Zeichnen vorhanden */
        const ziel = location.hash && document.getElementById(location.hash.slice(1));
        if (ziel) { ziel.scrollIntoView({ block: "start" }); ziel.classList.add("flash"); }
      })
      .catch(() => { aendListe.innerHTML = `<p class="aen-leer">Die Meldungen konnten nicht geladen werden.</p>`; });
    FL.zeichnen(); zeichnen();
  }

  /* Hinweis „Änderungen“ auf den Serienseiten (unter der Unterzeile): die neueste Meldung der letzten 14 Tage, die diese
     Serie betrifft (auch Meldungen mehrerer Serien), als einzeilige Leiste wie in der App – ohne „×“ und ohne Filter; bei
     mehreren „+N weitere“. Tippen führt zur Seite „Änderungen“. Ohne passende Meldung bleibt der Platz leer und verborgen.
     Lädt nur die eigene Datei data/aenderungen.json nach. */
  const aendHinweis = $("#aend-hinweis");
  if (aendHinweis && aendHinweis.dataset.serie && window.fetch) {
    const sk = aendHinweis.dataset.serie, seite = aendHinweis.dataset.seite || "../aenderungen/";
    const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const bis = (s) => { const a = s.split("-").map(Number), d = new Date(Date.UTC(a[0], a[1] - 1, a[2] + 13)); return d.toISOString().slice(0, 10); };
    fetch(aendHinweis.dataset.quelle, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => {
        const L = (d && Array.isArray(d.eintraege) ? d.eintraege : [])
          .filter((a) => a && typeof a.id === "string" && /^[a-z0-9-]+$/.test(a.id) && /^\d{4}-\d{2}-\d{2}$/.test(a.datum || "") && Array.isArray(a.serien) && a.serien.includes(sk) && typeof a.titel === "string" && a.titel)
          .filter((a) => a.datum <= heute && bis(a.datum) >= heute)
          .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
        if (!L.length) return;
        aendHinweis.innerHTML = `<div class="aend" role="region" aria-label="Änderungen"><span class="aend-lab" aria-hidden="true">Änderungen</span>` +
          `<a class="aend-ev" href="${seite}#a-${L[0].id}"><i class="aend-bar"></i><span class="aend-tit">${escH(L[0].titel)}</span><span class="aend-pf" aria-hidden="true">›</span></a>` +
          (L.length > 1 ? `<a class="aend-mehr" href="${seite}" aria-label="Alle ${L.length} Meldungen">+${L.length - 1}<span class="aend-mw"> weitere</span></a>` : "") + `</div>`;
        ordnerLinks(aendHinweis);
        aendHinweis.hidden = false;
      })
      .catch(() => {});
  }
  /* Favoriten (apex_favoriten, dieselbe Liste wie in der App): auf Serien- und Archivseiten (<body class="sc sc-<serie>">)
     Namen in den Wertungen und Ergebnislisten hervorheben – Goldton und ★, nichts zum Antippen. Das Fahrerverzeichnis
     (data/fahrer.json, eine Datei der Website) wird nur geladen, wenn es Favoriten gibt. Verdeckte Ergebnisse bleiben
     verdeckt (die Markierung steht in der Zeile). */
  {
    const favSk = (/(?:^|\s)sc-([a-z0-9]+)(?:\s|$)/.exec((document.body && document.body.className) || "") || [])[1];
    const favZeilen = favSk ? $$(".tbl li") : [];
    const SUCH_SOND={ø:"o",đ:"d",ł:"l",æ:"ae",œ:"oe",ı:"i",ð:"d",þ:"th"};
    const suchNorm=t=>String(t).toLowerCase().replace(/ß/g,"ss").replace(/[øđłæœıðþ]/g,c=>SUCH_SOND[c]).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim().replace(/ae|oe|ue/g,m=>m[0]);
    function fvBauen(x){
      if(!x||typeof x!=="object"||!Array.isArray(x.fahrer))return null;
      const v={};
      x.fahrer.forEach(p=>{
        if(!p||typeof p!=="object"||typeof p.name!=="string"||!p.name.trim()||!p.namen||typeof p.namen!=="object"||Array.isArray(p.namen))return;
        Object.keys(p.namen).forEach(sk=>[].concat(p.namen[sk]).forEach(t=>{if(typeof t==="string"&&t){if(!v[sk])v[sk]={};v[sk][t]=p.name;}}));
      });
      return v;
    }
    /* Vorkommen eines Namens der Serie sk: [{t: Text, teil: Crew-Teil?, p: voller Name aus dem Verzeichnis oder "", k: Inhaber (suchNorm) oder ""}] */
    function favVorkommenVon(text,sk,v){
      const t=String(text), e=v&&Object.prototype.hasOwnProperty.call(v,sk)?v[sk]:null;
      const von=(x,teil)=>e&&Object.prototype.hasOwnProperty.call(e,x)?{t:x,teil:teil,p:e[x],k:suchNorm(e[x])}:{t:x,teil:teil,p:"",k:teil?"":suchNorm(x)};
      const r=[von(t,false)];
      if(t.indexOf(" / ")>=0)t.split(" / ").forEach(x=>{x=x.trim();if(x)r.push(von(x,true));});
      return r;
    }
    /* Trifft der Name (Serie sk) einen der Favoriten? → {n: Favorit, ueber: nur über einen Crew-Teil} oder null */
    function favTrifft(text,sk,favs,v){
      if(!favs||!favs.length)return null;
      const o=favVorkommenVon(text,sk,v), fk=favs.map(f=>suchNorm(f));
      for(let i=0;i<o.length;i++){if(!o[i].k)continue;const j=fk.indexOf(o[i].k);if(j>=0)return {n:favs[j],ueber:o[i].teil};}
      return null;
    }
    /* Ende Favoriten-Zuordnung */
    let favFV = null, favLaedt = false;
    const favLesen = () => { try { const f = JSON.parse(localStorage.getItem("apex_favoriten") || "[]"); return Array.isArray(f) ? f.filter((x) => typeof x === "string" && x.trim()) : []; } catch (e) { return []; } };
    function favMarkieren() {
      const favs = favLesen();
      favZeilen.forEach((li) => {
        const nm = $(".nm", li); if (!nm) return;
        const text = Array.from(nm.childNodes).filter((c) => c.nodeType === 3).map((c) => c.textContent).join("").trim();
        const h = text ? favTrifft(text, favSk, favs, favFV) : null, alt = $(".ft-mark", nm);
        li.classList.toggle("ft-fav", !!h);
        if (alt) alt.remove();
        if (!h) return;
        const s = document.createElement("span"), t = h.ueber ? h.n + " (über das Fahrerverzeichnis)" : "Favorit";
        s.className = "ft-mark"; s.textContent = "★"; s.title = t; s.setAttribute("role", "img"); s.setAttribute("aria-label", t);
        nm.insertBefore(s, $(".champ, .tm", nm));
      });
      if (favs.length && !favFV && !favLaedt && skriptUrl) {
        favLaedt = true;
        fetch(new URL("data/fahrer.json", skriptUrl).href, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then((x) => { favFV = fvBauen(x) || {}; favMarkieren(); })
          .catch(() => { favFV = {}; });
      }
    }
    if (favZeilen.length) {
      favMarkieren();
      addEventListener("storage", (e) => { if (e.key === "apex_favoriten" || e.key === null) favMarkieren(); });
    }
  }
})();
/* Große Rennen: „Sieger anzeigen“ deckt die Zeile „Sieger <Vorjahr>“ auf (nur bei „Ergebnisse verbergen“ sichtbar); Terminkarte
   mit Abstand in Tagen bis zum Rennstart (data-ge-start) bzw. bis zum Beginn – ohne Sekunden, „morgen“, „heute“, „läuft“, „vorbei“ */
(function () {
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest(".ge-rev"); if (b) { const w = b.closest(".ge-sieger"); if (w) w.classList.add("auf"); } });
  const k = document.querySelector("[data-ge-von]"), el = k && k.querySelector(".ge-count");
  if (!el) return;
  const tag = (s) => { const p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  const jetzt = new Date(), heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  const von = tag(k.dataset.geVon), bis = tag(k.dataset.geBis), st = k.dataset.geStart || "";
  const n = Math.round(((st ? tag(st) : von) - heute) / 864e5);
  let t;
  if (heute > bis) t = "vorbei";
  else if (n === 0) t = "heute";
  else if (n < 0) t = "läuft";
  else if (n === 1) t = "morgen";
  else t = `in ${n}<small>Tagen</small>`;
  el.innerHTML = t;
})();
