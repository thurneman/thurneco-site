// Remsan på konsultkortet (Filips order 1 december 2026 kl 14.00 punkt 2 och 14.20 A1).
// Fem steg: mejl, telefon, CV, kontakt har skett, kandidatens OK bekräftad. "3 av 5", färg från rött till grönt.
// Håller man över ett tomt steg står vad som saknas. Läget och historiken kommer från databasfunktionen ats_remsa,
// som bara svarar för kandidater den inloggade får se. Sidan anropar ATS_REMSA.html(candId) och ATS_REMSA.lyft(candId)
// och lyssnar på händelsen "ats-remsa" för att rita om.
(function () {
  "use strict";
  var STEG = [["mejl", "Mejl", "Mejladress saknas"], ["telefon", "Telefon", "Telefonnummer saknas"], ["cv", "CV", "CV saknas"],
              ["kontakt", "Kontakt", "Ingen kontakt har skett än"], ["ok", "OK", "Kandidatens OK är inte bekräftat"]];
  var FARG = ["#c0392b", "#d35400", "#d68910", "#b7950b", "#7dab3a", "#2e9e5b"];
  var data = new Map(), onskade = new Set(), timer = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
  function rt() { return window.ATS_RUNTIME; }

  function begar(id) {
    if (!id || data.has(id) || onskade.has(id)) return;
    onskade.add(id);
    if (!timer) timer = setTimeout(hamta, 150);   // samla ihop alla kort som ritas i samma omgång till ett anrop
  }
  async function hamta() {
    timer = null;
    var ids = Array.from(onskade); onskade.clear(); var andrad = false;
    if (!ids.length || !rt() || typeof rt().rpc !== "function") return;
    try {
      for (var i = 0; i < ids.length; i += 400) {
        var r = await rt().rpc("ats_remsa", { p_cands: ids.slice(i, i + 400) });
        if (r.error) throw r.error;
        (r.data || []).forEach(function (x) {
          var ny = { steg: x.steg || {}, antal: x.antal || 0, logg: x.logg || [] };
          if (JSON.stringify(data.get(x.cand_id)) !== JSON.stringify(ny)) andrad = true;
          data.set(x.cand_id, ny);
        });
        ids.slice(i, i + 400).forEach(function (id) { if (!data.has(id)) { data.set(id, null); andrad = true; } });
      }
      if (andrad) document.dispatchEvent(new CustomEvent("ats-remsa"));   // rita bara om när något ändrats
    } catch (e) { /* remsan är ett stöd, kortet fungerar utan den */ }
  }
  function ladda(id) { data.delete(id); begar(id); }
  // Läs om alla kort som visats varannan minut, så att ett nytt steg syns utan att sidan laddas om.
  setInterval(function () { data.forEach(function (v, id) { onskade.add(id); }); if (onskade.size && !timer) timer = setTimeout(hamta, 50); }, 120000);

  function html(candId) {
    var d = data.get(candId);
    if (d === undefined) { begar(candId); return '<span class="remsa remsa-laddar" aria-hidden="true"></span>'; }
    if (!d) return "";
    var f = FARG[d.antal] || FARG[0];
    var delar = STEG.map(function (s) {
      var pa = !!d.steg[s[0]];
      return '<span class="remsa-s' + (pa ? " pa" : "") + '" style="' + (pa ? "background:" + f : "") + '" title="' + esc(pa ? s[1] : s[2]) + '" aria-label="' + esc(pa ? s[1] + " finns" : s[2]) + '"></span>';
    }).join("");
    return '<span class="remsa" role="img" aria-label="Remsan ' + d.antal + ' av 5">' + delar + '</span><span class="remsa-n" style="color:' + f + '">' + d.antal + " av 5</span>";
  }
  function antal(candId) { var d = data.get(candId); if (d === undefined) begar(candId); return d ? d.antal : 0; }
  // Fem av fem tillsammans med styrkta skallkrav (kravstatus verifierad) lyfter kandidaten överst i uppdragets lista.
  function lyft(candId, match) { return antal(candId) === 5 && !!match && String(match.kravstatus || "") === "verifierad"; }
  function logg(candId) {
    var d = data.get(candId), namn = {}; STEG.forEach(function (s) { namn[s[0]] = s[1]; });
    return d ? d.logg.map(function (x) { return { at: x.at, av: x.av || "Systemet", text: "Remsan: " + (namn[x.steg] || x.steg) + (x.fylld === false ? " tömdes" : " fylldes i") + ", " + (x.av || "Systemet") }; }) : [];
  }
  // Historiken som en kort lista, senaste först (ägarvyns kandidatlåda).
  function historikHTML(candId) {
    var l = logg(candId).slice().reverse();
    if (!l.length) return "";
    return '<ul class="remsa-hist">' + l.slice(0, 12).map(function (x) {
      var t = new Date(x.at); var ts = isNaN(t) ? "" : t.toLocaleString("sv-SE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      return "<li><time>" + esc(ts) + "</time> " + esc(x.text.replace(/^Remsan: /, "")) + "</li>";
    }).join("") + "</ul>";
  }

  var css = document.createElement("style");
  css.textContent = ".remsa{display:inline-flex;gap:2px;vertical-align:middle}.remsa-s{width:16px;height:6px;border-radius:2px;background:var(--line,#3a3a3a)}" +
    ".remsa-n{margin-left:6px;font-size:11px;white-space:nowrap}.remsa-hist{list-style:none;margin:6px 0 0;padding:0;font-size:12px;color:var(--muted,#9aa)}.remsa-hist time{margin-right:6px}.remsa-laddar{width:88px;height:6px}";
  document.head.appendChild(css);

  window.ATS_REMSA = Object.freeze({ html: html, antal: antal, lyft: lyft, logg: logg, historikHTML: historikHTML, ladda: ladda });
})();
