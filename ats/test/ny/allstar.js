// All star (Filips order 1 december 2026 kl 14.20, A1). En enda stjärna per matchning, satt och borttagen av systemet:
// tänds när alla fem steg i remsan är fyllda och skallkraven är styrkta, släcks när ett steg töms eller ett hinder konstateras.
// Ingen sätter den för hand. Data kommer från databasfunktionen ats_allstar, som bara svarar för matchningar den inloggade har rätt till.
// Sidan anropar ATS_ALLSTAR.html(matchId) och ATS_ALLSTAR.har(matchId), lyssnar på "ats-allstar" och får en diskret länk "All stars"
// bredvid Logga ut som öppnar listan med en del "Tidigare".
(function () {
  "use strict";
  var TITEL = "All star: allt underlag finns och skallkraven är styrkta";
  var data = new Map(), laddad = false, tidigare = "";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
  var dag = function (t) { var d = new Date(t); return isNaN(d) ? "" : d.toLocaleDateString("sv-SE", { day: "numeric", month: "short", year: "numeric" }); };
  function rt() { return window.ATS_RUNTIME; }

  async function hamta() {
    if (!rt() || typeof rt().rpc !== "function") return;
    try {
      var r = await rt().rpc("ats_allstar", {});
      if (r.error) throw r.error;
      var ny = JSON.stringify(r.data || []);
      if (ny === tidigare) return;
      tidigare = ny; data.clear();
      (r.data || []).forEach(function (x) { data.set(x.match_id, x); });
      laddad = true;
      document.dispatchEvent(new CustomEvent("ats-allstar"));
      if (document.getElementById("ats-allstars")) visaLista();
    } catch (e) { /* stjärnan är ett stöd, sidan fungerar utan den */ }
  }
  function start() {
    var r = rt();
    if (r && r.ready && typeof r.ready.then === "function") r.ready.then(hamta, function () {});
    else setTimeout(hamta, 1500);
    setInterval(hamta, 120000);
    lankFinns();
  }

  function har(matchId) { var a = data.get(matchId); return !!(a && a.aktiv); }
  function html(matchId) { return har(matchId) ? '<span class="allstar" title="' + TITEL + '" aria-label="' + TITEL + '">★</span>' : ""; }
  function antalForRoll(roleId) { var n = 0; data.forEach(function (a) { if (a.aktiv && a.role_id === roleId) n++; }); return n; }
  function logg(matchId) {
    var a = data.get(matchId);
    return a ? (a.logg || []).map(function (x) { return { at: x.at, text: x.tand ? "All star tändes" : "All star släcktes: " + (x.orsak || "") }; }) : [];
  }

  // Länken ligger diskret bredvid Logga ut, inte bland huvudflikarna.
  function lankFinns() {
    var ut = document.querySelector(".ats-logout");
    if (!ut) { setTimeout(lankFinns, 1000); return; }
    if (document.getElementById("ats-allstars-lank")) return;
    var a = document.createElement("a"); a.id = "ats-allstars-lank"; a.href = "#allstars"; a.className = "ats-logout"; a.textContent = "All stars";
    a.style.marginRight = "12px";
    a.addEventListener("click", function (e) { e.preventDefault(); visaLista(); });
    ut.parentNode.insertBefore(a, ut);
  }
  function stang() { var p = document.getElementById("ats-allstars"); if (p) p.remove(); }
  function rad(a, del) {
    var lank = a.match_id ? '<a href="#match=' + esc(a.match_id) + '" data-allstar-oppna="' + esc(a.match_id) + '">Öppna</a>' : "";
    return "<tr><td>" + esc(a.cand_namn) + "</td><td>" + esc(a.roll_titel || a.role_id) + "</td><td>" + (del === "nu" ? dag(a.tand_at) : dag(a.slackt_at)) + "</td>" +
      (del === "nu" ? "" : "<td>" + esc(a.slackt_orsak || "") + "</td>") + "<td>" + lank + "</td></tr>";
  }
  function visaLista() {
    stang();
    var nu = [], forr = [];
    data.forEach(function (a) { (a.aktiv ? nu : forr).push(a); });
    nu.sort(function (x, y) { return String(y.tand_at).localeCompare(String(x.tand_at)); });
    forr.sort(function (x, y) { return String(y.slackt_at).localeCompare(String(x.slackt_at)); });
    var p = document.createElement("div"); p.id = "ats-allstars"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "All stars");
    p.innerHTML = '<div class="as-kort"><div class="as-topp"><h2>★ All stars</h2><button type="button" data-as-stang>Stäng</button></div>' +
      (laddad ? "" : "<p>Läser in.</p>") +
      (nu.length ? '<table><thead><tr><th>Kandidat</th><th>Uppdrag</th><th>Tändes</th><th></th></tr></thead><tbody>' + nu.map(function (a) { return rad(a, "nu"); }).join("") + "</tbody></table>" : (laddad ? "<p>Ingen matchning har stjärnan just nu.</p>" : "")) +
      (forr.length ? '<h3>Tidigare</h3><table><thead><tr><th>Kandidat</th><th>Uppdrag</th><th>Släcktes</th><th>Vad som föll bort</th><th></th></tr></thead><tbody>' + forr.map(function (a) { return rad(a, "forr"); }).join("") + "</tbody></table>" : "") +
      "</div>";
    p.addEventListener("click", function (e) {
      if (e.target === p || e.target.closest("[data-as-stang]")) { stang(); return; }
      var o = e.target.closest("[data-allstar-oppna]");
      if (o) { e.preventDefault(); stang(); var id = o.getAttribute("data-allstar-oppna"); location.hash = (rt() && rt().vy === "partner") ? "kandidat=" + id : "match=" + id; }
    });
    document.body.appendChild(p);
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") stang(); });

  var css = document.createElement("style");
  css.textContent = ".allstar{color:#e0b100;font-size:15px;line-height:1;margin:0 4px;cursor:help;vertical-align:middle}" +
    "#ats-allstars{position:fixed;inset:0;z-index:9998;background:#0009;display:flex;align-items:flex-start;justify-content:center;padding:6vh 12px;overflow:auto}" +
    "#ats-allstars .as-kort{background:var(--surface,#1b1f24);color:var(--fg,#eee);border:1px solid var(--line-strong,#444);border-radius:10px;padding:18px 20px;max-width:900px;width:100%}" +
    "#ats-allstars .as-topp{display:flex;justify-content:space-between;align-items:center;gap:12px}#ats-allstars h2{margin:0;font-size:18px}#ats-allstars h3{margin:18px 0 6px;font-size:14px;color:var(--muted,#aaa)}" +
    "#ats-allstars table{width:100%;border-collapse:collapse;font-size:14px;margin-top:8px}#ats-allstars td,#ats-allstars th{text-align:left;padding:6px 8px;border-top:1px solid var(--line,#333)}" +
    "#ats-allstars th{font-weight:600;color:var(--muted,#aaa);font-size:12px}#ats-allstars button{font:inherit;background:transparent;color:inherit;border:1px solid var(--line-strong,#555);border-radius:6px;padding:4px 12px;cursor:pointer}";
  document.head.appendChild(css);

  window.ATS_ALLSTAR = Object.freeze({ html: html, har: har, antalForRoll: antalForRoll, logg: logg, hamta: hamta, visa: visaLista });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
