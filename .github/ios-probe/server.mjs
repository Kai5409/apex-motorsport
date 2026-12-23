/* Kleiner Server für die Probe: liefert die Seite aus und ergänzt im HTML ein Messskript. Es meldet Lage und Größen und führt
   Befehle der Probe aus (tippen, scrollen, zurück) – ohne Finger, also ohne die Reaktion der Adressleiste. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const TYP = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".ics": "text/calendar", ".xml": "application/xml" };
const MESSEN = `<script>(()=>{
  const k=Math.random().toString(36).slice(2,8), sichtbar=()=>document.visibilityState==="visible";
  const feld=(e)=>{const q=document.querySelector(e);if(!q||!q.getClientRects().length)return null;const b=q.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(x=>Math.round(x*10)/10)};
  const hoehe=(h)=>{const d=document.createElement("div");d.style.cssText="position:fixed;left:0;top:0;width:0;visibility:hidden;height:"+h;document.body.appendChild(d);const w=d.getBoundingClientRect().height;d.remove();return Math.round(w*10)/10};
  const rand=()=>{const d=document.createElement("div");d.style.cssText="position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";document.body.appendChild(d);const w=getComputedStyle(d).padding;d.remove();return w};
  const post=(u,x)=>fetch(u,{method:"POST",keepalive:true,body:JSON.stringify(x)}).catch(()=>{});
  const sende=(a)=>{if(!sichtbar())return;const v=window.visualViewport,p=document.querySelector(".anav-unten");
    post("/__messung",{a,k,ort:location.pathname+location.hash,y:Math.round(scrollY),seite:document.documentElement.scrollHeight,fenster:[innerWidth,innerHeight],
      sicht:v?[v.width,v.height,v.offsetTop,v.scale].map(x=>Math.round(x*100)/100):null,vh:["100svh","100lvh","100dvh"].map(hoehe),rand:rand(),kopf:feld(".gbar"),pille:feld(".anav-unten"),
      weg:!!p&&p.classList.contains("weg"),mehr:document.documentElement.classList.contains("mehr-offen"),blatt:feld(".amehr"),fensterAuf:feld(".veil.on .sheet,.veil.on>div"),fuss:feld("footer"),
      an:[...document.querySelectorAll("[data-p][aria-current]")].filter(x=>x.getClientRects().length).map(x=>x.dataset.p).join(),design:document.documentElement.dataset.design||"dunkel",
      schatten:p?getComputedStyle(p).boxShadow:"",iphone:CSS.supports("-webkit-touch-callout","none"),browser:matchMedia("(display-mode:browser)").matches,art:(performance.getEntriesByType("navigation")[0]||{}).type})};
  let t=0;
  addEventListener("scroll",()=>{clearTimeout(t);t=setTimeout(()=>sende("gescrollt"),300)},{passive:true});
  addEventListener("load",()=>setTimeout(()=>sende("geladen"),900));
  addEventListener("pageshow",e=>setTimeout(()=>sende(e.persisted?"zurück aus dem Zwischenspeicher":"gezeigt"),500));
  addEventListener("popstate",()=>setTimeout(()=>sende("Verlauf"),600));
  addEventListener("click",()=>setTimeout(()=>sende("Tipp"),700),true);
  addEventListener("error",e=>post("/__messung",{a:"SKRIPTFEHLER",text:String(e.message)}));
  const tue={tipp:s=>document.querySelector(s).click(),rolle:d=>{dispatchEvent(new Event("wheel"));scrollBy(0,d)},zu:y=>scrollTo(0,y),zurueck:n=>history.go(-(n||1)),gehe:u=>{location.href=u},miss:()=>sende("Messung"),stil:s=>{const e=document.createElement("style");e.textContent=s;document.head.append(e)}};
  let uhr=0,wartet=false;
  const horche=async()=>{
    clearTimeout(uhr); if(wartet||!sichtbar())return; wartet=true; let b=null;
    try{const r=await fetch("/__befehl",{method:"POST",body:k});if(r.status===200)b=await r.json()}catch(e){}
    wartet=false; uhr=setTimeout(horche,b?(/^(miss|stil)$/.test(b[0])?200:2500):300);
    if(b)try{tue[b[0]](b[1])}catch(e){post("/__messung",{a:"SKRIPTFEHLER",text:"Befehl "+b.join(" ")+": "+e.message})}
  };
  addEventListener("load",()=>setTimeout(horche,900));
  addEventListener("pageshow",e=>{if(e.persisted){wartet=false;clearTimeout(uhr);uhr=setTimeout(horche,600)}});
  document.addEventListener("visibilitychange",()=>{if(sichtbar())horche()});
})()</script>`;
const OFFEN = new Map(), warte = (ms) => new Promise((r) => setTimeout(r, ms));
/* Befehl an die Seite mit der Kennung k: wartet, bis sie nachfragt */
export async function befehl(k, b, ms = 20000) {
  for (const ende = Date.now() + ms; Date.now() < ende; await warte(50)) {
    const a = OFFEN.get(k); if (!a) continue;
    OFFEN.delete(k); a.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); a.end(JSON.stringify(b)); return;
  }
  throw new Error(`Seite ${k} fragt nicht nach Befehlen`);
}
export async function starte(ordner, port, melde) {
  const antworte = (q, a) => {
    if (q.method === "POST") {
      let t = ""; q.on("data", (d) => (t += d)); q.on("end", () => {
        const leer = () => { a.writeHead(204, { "cache-control": "no-store" }); a.end(); };
        if (q.url === "/__messung") { try { melde(JSON.parse(t)); } catch { /* unlesbar */ } return leer(); }
        const k = t, alt = OFFEN.get(k); if (alt) { alt.writeHead(204); alt.end(); }
        OFFEN.set(k, a); a.on("close", () => { if (OFFEN.get(k) === a) OFFEN.delete(k); });
        setTimeout(() => { if (OFFEN.get(k) === a) { OFFEN.delete(k); leer(); } }, 8000);
      }); return;
    }
    let d = path.join(ordner, decodeURIComponent(q.url.split("?")[0]).replace(/\.\.+/g, ""));
    if (fs.existsSync(d) && fs.statSync(d).isDirectory()) d = path.join(d, "index.html");
    const da = fs.existsSync(d); if (!da) d = path.join(ordner, "404.html");
    const typ = TYP[path.extname(d)] || "application/octet-stream";
    let b = fs.readFileSync(d); if (path.extname(d) === ".html") b = Buffer.from(String(b).replace("</body>", MESSEN + "</body>"));
    a.writeHead(da ? 200 : 404, { "content-type": typ, "content-length": b.length }); a.end(b);
  };
  for (const h of ["127.0.0.1", "::1"]) await new Promise((r) => http.createServer(antworte).on("error", (e) => { console.log("Server", h, e.message); r(); }).listen(port, h, r));   // localhost in beiden Schreibweisen
}
