// Bedömningen synlig (Filips order 1 december 14.20 A2 och nattorder 3 december C2).
// Visar "Stark", "Kanske" eller "Inte relevant" och raden "X av Y skallkrav styrkta, Z okända, N hinder".
// Ingen matchprocent och ingen ordlikhet som siffra. Bygger bara på det som redan finns på matchningen:
// belagt räknas som styrkt, verifiera som okänt, saknas som hinder. En uttalad bedömning i extra.cvGranskning går före.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
  var arr = function (x) { if (Array.isArray(x)) return x; if (typeof x === "string") { try { var p = JSON.parse(x); return Array.isArray(p) ? p : []; } catch (e) { return []; } } return []; };
  function uttalad(m) {
    var g = m && m.extra && m.extra.cvGranskning;
    if (typeof g === "string") { try { g = JSON.parse(g); } catch (e) { g = null; } }
    var b = g && g.bedomning ? String(g.bedomning).toLowerCase() : "";
    if (b.indexOf("stark") === 0) return "Stark";
    if (b.indexOf("kanske") === 0) return "Kanske";
    if (b.indexOf("inte") === 0) return "Inte relevant";
    return "";
  }
  function siffror(m) {
    var s = arr(m && m.belagt).length, z = arr(m && m.verifiera).length, n = arr(m && m.saknas).length;
    if (m && m.praktisktStatus === "stopp" || m && m.praktiskt_status === "stopp") n += 1;
    return { s: s, z: z, n: n, y: s + z + arr(m && m.saknas).length };
  }
  // Har domaren dömt per skallkrav gäller den bilden, och ingen etikett sätts: slutbedömningen gör människan (Filip 10 dec 2026).
  function dom(m) { var k = m && (m.skallkrav || (m.extra && m.extra.skallkrav)); if (typeof k === "string") { try { k = JSON.parse(k); } catch (e) { k = null; } } k = k && k.krav; return Array.isArray(k) && k.length ? k : null; }
  function etikett(m) {
    var u = uttalad(m); if (u) return u;
    if (dom(m)) return "";
    var f = siffror(m);
    if (!f.y) return "";
    if (f.n > 0) return "Inte relevant";
    if (f.z > 0) return "Kanske";
    return "Stark";
  }
  function rad(m) {
    var k = dom(m);
    if (k) { var c = function (st) { return k.filter(function (x) { return x.status === st; }).length; }; return c("belagt") + " av " + k.length + " skallkrav styrkta" + (c("delvis") ? ", " + c("delvis") + " delvis" : "") + (c("saknas") ? ", " + c("saknas") + " saknas" : "") + (c("okant") ? ", " + c("okant") + " okända" : ""); }
    var f = siffror(m);
    if (!f.y) return "Skallkraven är inte bedömda än";
    return f.s + " av " + f.y + " skallkrav styrkta, " + f.z + " okända, " + f.n + " hinder";
  }
  function html(m) {
    if (!m) return "";
    var e = etikett(m), r = rad(m);
    var kl = e === "Stark" ? "bd-stark" : e === "Kanske" ? "bd-kanske" : e ? "bd-inte" : "bd-ingen";
    return '<span class="bd ' + kl + '">' + (e ? "<b>" + esc(e) + "</b> · " : "") + esc(r) + "</span>";
  }
  var css = document.createElement("style");
  css.textContent = ".bd{display:inline-block;font-size:12px;margin:2px 6px 2px 0;color:var(--muted,#a9b0b8)}.bd b{font-weight:600}.bd-stark b{color:#2e9e5b}.bd-kanske b{color:#d4a017}.bd-inte b{color:#c0392b}";
  document.head.appendChild(css);
  window.ATS_BED = Object.freeze({ html: html, etikett: etikett, rad: rad });
})();
