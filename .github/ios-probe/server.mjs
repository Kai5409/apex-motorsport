/* Kleiner Server für die Probe: liefert die Seite aus und ergänzt im HTML ein Messskript, das Lage und Größen meldet. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const TYP = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".ics": "text/calendar", ".xml": "application/xml" };
const MESSEN = `<script>(()=>{
  const feld=(e)=>{const q=document.querySelector(e);if(!q||!q.getClientRects().length)return null;const b=q.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(x=>Math.round(x*10)/10)};
  const hoehe=(h)=>{const d=document.createElement("div");d.style.cssText="position:fixed;left:0;top:0;width:0;visibility:hidden;height:"+h;document.body.appendChild(d);const w=d.getBoundingClientRect().height;d.remove();return Math.round(w*10)/10};
  const rand=()=>{const d=document.createElement("div");d.style.cssText="position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";document.body.appendChild(d);const w=getComputedStyle(d).padding;d.remove();return w};
  const sende=(a)=>{const v=window.visualViewport,p=document.querySelector(".anav-unten");
    fetch("/__messung",{method:"POST",keepalive:true,body:JSON.stringify({a,ort:location.pathname+location.hash,y:Math.round(scrollY),seite:document.documentElement.scrollHeight,fenster:[innerWidth,innerHeight],
      sicht:v?[v.width,v.height,v.offsetTop,v.scale].map(x=>Math.round(x*100)/100):null,vh:["100svh","100lvh","100dvh"].map(hoehe),rand:rand(),kopf:feld(".gbar"),pille:feld(".anav-unten"),
      weg:!!p&&p.classList.contains("weg"),mehr:document.documentElement.classList.contains("mehr-offen"),blatt:feld(".amehr"),fensterAuf:feld(".veil.on .sheet,.veil.on>div"),
      ziele:Object.fromEntries([["kal",'.anav-unten [data-p="kal"]'],["we",'.anav-unten [data-p="we"]'],["ser",'.anav-unten [data-p="ser"]'],["wer",'.anav-unten [data-p="wer"]'],["mehr",'.anav-unten [data-p="mehr"]'],["abo","#abo"],["ort","#ort"]].map(([k,e])=>[k,feld(e)])),
      an:[...document.querySelectorAll("[data-p][aria-current]")].filter(x=>x.getClientRects().length).map(x=>x.dataset.p).join(),design:document.documentElement.dataset.design||"dunkel"})}).catch(()=>{})};
  window.__sende=sende; let t=0;
  addEventListener("scroll",()=>{clearTimeout(t);t=setTimeout(()=>sende("gescrollt"),300)},{passive:true});
  addEventListener("load",()=>setTimeout(()=>sende("geladen"),900));
  addEventListener("pageshow",e=>setTimeout(()=>sende(e.persisted?"zurück aus dem Zwischenspeicher":"gezeigt"),500));
  addEventListener("popstate",()=>setTimeout(()=>sende("Verlauf"),600));
  addEventListener("click",()=>setTimeout(()=>sende("Tipp"),700),true);
  addEventListener("touchstart",e=>{const f=e.touches[0];fetch("/__messung",{method:"POST",keepalive:true,body:JSON.stringify({a:"Finger",x:f.clientX,y:f.clientY})}).catch(()=>{})},{passive:true,capture:true});
  addEventListener("resize",()=>setTimeout(()=>sende("Größe"),300));
  addEventListener("error",e=>fetch("/__messung",{method:"POST",keepalive:true,body:JSON.stringify({a:"SKRIPTFEHLER",text:String(e.message)})}));
})()</script>`;
export async function starte(ordner, port, melde) {
  const antworte = (q, a) => {
    if (q.url === "/__messung") { let t = ""; q.on("data", (d) => (t += d)); q.on("end", () => { try { melde(JSON.parse(t)); } catch { /* unlesbar */ } a.writeHead(204); a.end(); }); return; }
    let d = path.join(ordner, decodeURIComponent(q.url.split("?")[0]).replace(/\.\.+/g, ""));
    if (fs.existsSync(d) && fs.statSync(d).isDirectory()) d = path.join(d, "index.html");
    const da = fs.existsSync(d); if (!da) d = path.join(ordner, "404.html");
    const typ = TYP[path.extname(d)] || "application/octet-stream";
    let b = fs.readFileSync(d); if (path.extname(d) === ".html") b = Buffer.from(String(b).replace("</body>", MESSEN + "</body>"));
    a.writeHead(da ? 200 : 404, { "content-type": typ, "content-length": b.length }); a.end(b);
  };
  for (const h of ["127.0.0.1", "::1"]) await new Promise((r) => http.createServer(antworte).on("error", (e) => { console.log("Server", h, e.message); r(); }).listen(port, h, r));   // localhost in beiden Schreibweisen
}
