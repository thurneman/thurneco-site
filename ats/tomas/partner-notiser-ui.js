const pxNotiser = (() => {
  const host = document.getElementById("px-notiser");
  const button = document.getElementById("px-notiser-knapp");
  const popup = document.getElementById("px-notiser-panel");
  const rail = document.getElementById("px-notisurval");
  let actor = null, state, rows = [], selection = null, showRead = false, toastItems = [];
  // Notiser nere till höger som ligger kvar tills man klickar, flera i kö (Filip 10 dec 2026, partnerns önskemål).
  const toastHost = document.createElement("div");
  toastHost.id = "px-toasts"; toastHost.setAttribute("aria-live", "polite"); toastHost.setAttribute("aria-label", "Nya händelser");
  document.body.appendChild(toastHost);
  function paintToasts() {
    const unread = state ? rows.filter(r => !r.read && state.get("toast." + r.key) !== "1") : [];
    const items = [];
    for (const r of unread.filter(r => r.kind === "replies")) items.push({keys:[r.key], open:r.key, title:r.title + " har svarat", detail:r.detail});
    for (const r of unread.filter(r => r.kind === "applications")) items.push({keys:[r.key], open:r.key, title:r.title + " har sökt", detail:r.detail});
    for (const r of unread.filter(r => r.kind === "deadline")) items.push({keys:[r.key], open:r.key, title:r.detail, detail:r.title});
    const byRole = new Map();
    for (const r of unread.filter(r => r.kind === "matches")) { if (!byRole.has(r.role)) byRole.set(r.role, []); byRole.get(r.role).push(r); }
    for (const list of byRole.values()) items.push({keys:list.map(r => r.key), open:list[0].key, title:list.length === 1 ? "En ny kandidat har anlänt" : list.length + " nya kandidater har anlänt", detail:list[0].detail});
    const nya = unread.filter(r => r.kind === "roles");
    if (nya.length) items.push({keys:nya.map(r => r.key), open:nya[0].key, title:nya.length === 1 ? "Ett nytt uppdrag i dag" : nya.length + " nya uppdrag i dag", detail:nya.length === 1 ? nya[0].title : ""});
    toastItems = items;
    const shown = items.slice(0, 4), rest = items.length - shown.length;
    const html = shown.map((it, i) => '<div class="px-toast"><button type="button" class="px-toast-main" data-toast-open="' + i + '"><strong>' + t(it.title) + '</strong>' +
      (it.detail ? '<small>' + t(it.detail) + '</small>' : '') + '</button><button type="button" class="px-toast-x" data-toast-x="' + i + '" aria-label="Stäng notisen">×</button></div>').join("") +
      (rest > 0 ? '<button type="button" class="px-toast-more" data-toast-more="">' + rest + (rest === 1 ? " notis till" : " notiser till") + '</button>' : '');
    if (toastHost._html !== html) { toastHost.innerHTML = html; toastHost._html = html; }
  }
  toastHost.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || !state) return;
    if (b.hasAttribute("data-toast-more")) { setTimeout(() => { paint(); openMenu(true); }, 0); return; }
    const opens = b.dataset.toastOpen !== undefined, it = toastItems[Number(opens ? b.dataset.toastOpen : b.dataset.toastX)];
    if (!it) return;
    for (const k of it.keys) state.put("toast." + k, "1");
    if (opens) { const row = rows.find(r => r.key === it.open); if (row) openRow(row, visibleGroup(row.kind)); }
    paint();
  });

  function openMenu(on) {
    popup.hidden = !on;
    button.setAttribute("aria-expanded", String(on));
    if (on) document.querySelector(".px-menu")?.removeAttribute("open");
  }
  function clearSelection() {
    selection = null;
    rail.hidden = true;
    document.getElementById("main").classList.remove("has-notisurval");
  }
  function personalState(id) {
    if (actor !== id) {
      actor = id;
      let storage; try { storage = window.localStorage; } catch {}
      state = id ? PartnerNotiser.personalStore(id, storage) : null;
      openMenu(false); clearSelection(); showRead = false;
      popup.innerHTML = ""; popup._notisHTML = null;
      rail.innerHTML = ""; rail._notisHTML = null;
    }
    return state;
  }
  function keepFocus(el, html) {
    if (el._notisHTML === html) return;
    const previous = el.contains(document.activeElement) ? document.activeElement : null;
    const attr = previous && [...previous.attributes].find(a => a.name.startsWith("data-notis-"));
    el.innerHTML = html; el._notisHTML = html;
    if (attr) {
      const next = [...el.querySelectorAll("[" + attr.name + "]")].find(b => b.getAttribute(attr.name) === attr.value);
      (next || (el === popup ? button : rail.querySelector("button")))?.focus({preventScroll:true});
    }
  }
  function visibleGroup(kind) {
    return rows.filter(row => row.kind === kind && (showRead || !row.read));
  }
  function rowButton(row) {
    return '<button type="button" class="px-notis-row" data-notis-row="' + esc(row.key) + '"' +
      (selection?.current === row.key ? ' aria-current="true"' : '') + '><strong>' + t(row.title) + '</strong>' +
      (row.detail ? '<small>' + t(row.detail) + '</small>' : '') + '<small>' +
      (row.observed ? 'Först visad ' : '') + esc(SenastInkomna.format(row.at)) + (row.read ? ' · Läst' : '') + '</small></button>';
  }
  function acknowledger(row) {
    return row.read ? '' : '<button type="button" class="tbtn px-notis-ok" data-notis-ok="' + esc(row.key) +
      '" aria-label="Markera som läst: ' + t(row.title) + '">OK</button>';
  }
  function paint() {
    if (!host || !personalState(pxWorkActor())) {
      if (host) host.hidden = true;
      rows = []; try { paintToasts(); } catch (e) {}
      return;
    }
    host.hidden = false;
    const sources = ["roles","candidates","matches","ändringar"];
    const ready = sources.every(s => arbetsdagRead.has(s) && !arbetsdagFailed.has(s));
    const teamReady = pxTeamState.actor === actor && pxTeamState.phase === "ready";
    const owned = new Set([...(pxTeamRows()?.values() || [])].filter(r => r.owned_by_me === true).map(r => r.role_id));
    rows = ready ? PartnerNotiser.collect({
      now:Date.now(), actor, roles, matches, people:cands, owned,
      order:m => ordersState === "ok" ? findOrder(m) : null,
      sentReplies:arbetsdagRead.has("partnersvar") && !arbetsdagFailed.has("partnersvar") ? svarP.values() : [],
      roleTitle:pxRoleName, stamp:SenastInkomna.createdTime,
      visible:r => pxVisibleCatalogRole(r) && !!r.title,
      reviewable:m => !m.dismissed && !pxClosedPair(m) && !hiddenRole(roles.get(m.roleId)) && !sistaDagPasserad(roles.get(m.roleId)),
      complete:teamReady
    }, state) : [];
    try { if (ready && teamReady) for (const id of owned) { // kort tid kvar och kandidater som ingen tagit ställning till
      const role = roles.get(id); if (!role || !pxVisibleCatalogRole(role)) continue;
      const y = pxSvarsdag(role), left = y ? daysLeft(y) : null;
      if (left === null || left < 0 || left > 3) continue;
      const n = [...matches.values()].filter(m => m.roleId === id && !m.dismissed && !pxClosedPair(m) && cands.has(m.candId) && !pxOwnCandidate(m) && !["dialog","inskickad"].includes(procOf(m))).length;
      if (!n) continue;
      const key = JSON.stringify(["deadline", id, y, left]);
      rows.push({kind:"deadline", key, role:id, title:pxRoleName(role), detail:(left === 0 ? "Svarsdag i dag" : left + (left === 1 ? " dag kvar" : " dagar kvar")) + ", " + n + (n === 1 ? " obehandlad kandidat" : " obehandlade kandidater"), at:new Date().setHours(0,0,0,0), read:state.get("read." + key) === "1"});
    } } catch (e) { console.warn("notis kort tid", e); }
    try { paintToasts(); } catch (e) { console.warn("notiser nere till höger", e); }
    const unread = rows.filter(row => !row.read).length;
    button.setAttribute("aria-label", unread ? "Notiser, " + unread + " olästa" : "Notiser");
    const count = document.getElementById("px-notis-antal");
    count.hidden = !unread; count.textContent = String(unread);
    const sections = PartnerNotiser.order.map(kind => {
      const list = visibleGroup(kind);
      if (!list.length) return "";
      // New roles and candidates open a filtered work list. Replies also link directly to each conversation.
      const links = (kind === "replies" || kind === "deadline" || kind === "applications") ? '<ul>' + list.map(r => '<li>' + rowButton(r) + acknowledger(r) + '</li>').join("") + '</ul>' : '';
      return '<section><button type="button" class="px-notis-group" data-notis-group="' + kind + '">' +
        t(PartnerNotiser.groups[kind]) + ' <b>' + list.length + '</b></button>' + links + '</section>';
    }).join("");
    const unavailable = !ready || !teamReady || ordersState !== "ok" || !arbetsdagRead.has("partnersvar") || arbetsdagFailed.has("partnersvar");
    let message = sections ? "" : (unavailable ? "" : (showRead ? "Inga notiser att visa." : "Inga olästa notiser."));
    if (unavailable) message += (message ? " " : "") + (sources.some(s => arbetsdagFailed.has(s)) || ordersState === "fel" || ["error","disabled"].includes(pxTeamState.phase) || arbetsdagFailed.has("partnersvar") ? "Vissa notiser kan inte läsas." : "Hämtar notiser …");
    keepFocus(popup, '<h2>Notiser</h2>' + sections + (message ? '<p role="status">' + t(message) + '</p>' : '') +
      (rows.some(r => r.read) ? '<button type="button" class="tbtn" data-notis-read="" aria-pressed="' + String(showRead) + '">' + (showRead ? "Dölj lästa" : "Visa lästa") + '</button>' : ''));
    if (!selection) return;
    const available = new Map(rows.map(r => [r.key, r]));
    const filtered = selection.keys.map(key => available.get(key)).filter(Boolean);
    if (!filtered.length || !["rollkort","matchning"].includes(view)) { clearSelection(); return; }
    const current = filtered.find(row => (row.kind === "roles" || row.kind === "deadline") ? view === "rollkort" && row.role === selected : view === "matchning" && row.match === focusPick[selected]);
    if (!current) { clearSelection(); return; }
    if (!filtered.some(r => r.key === selection.current && r.match === current.match && r.role === current.role)) selection.current = current.key;
    rail.hidden = false; document.getElementById("main").classList.add("has-notisurval");
    keepFocus(rail, '<div class="px-notis-head"><h2>' + t(PartnerNotiser.groups[selection.kind]) + ' (' + filtered.length + ')</h2>' +
      '<button type="button" class="tbtn" data-notis-close-list="" aria-label="Stäng urvalet">Stäng</button></div><ul>' +
      filtered.map(r => '<li>' + rowButton(r) + acknowledger(r) + '</li>').join("") + '</ul>');
  }
  function openRow(row, list) {
    if (!row || pxWorkActor() !== actor) return;
    const nextSelection = {kind:row.kind, keys:list.map(r => r.key), current:row.key};
    openMenu(false);
    selection = nextSelection;
    if (row.kind === "roles" || row.kind === "deadline") openRole(row.role); else openMatch(row.match);
    if (row.kind === "replies" && view === "matchning" && focusPick[row.role] === row.match) {
      selectTab("dialog", false);
      const entries = [...document.querySelectorAll("#panel-dialog [data-notis-historik]")];
      const target = (row.contact && entries.find(el => el.dataset.notisKontakt === row.contact)) ||
        entries.find(el => Date.parse(el.dataset.notisHistorik) === row.at) || document.getElementById("tab-dialog");
      target?.focus({preventScroll:true}); target?.scrollIntoView({block:"center"});
    } else {
      const heading = document.querySelector("#detail h1");
      if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); heading.scrollIntoView({block:"nearest"}); }
    }
  }
  function sequence(m) {
    if (selection?.kind !== "matches" || !selection.keys.includes(rows.find(row => row.kind === "matches" && row.match === m.id)?.key)) return null;
    const available = new Map(rows.filter(r => r.kind === "matches").map(r => [r.key, r.match]));
    return selection.keys.map(k => matches.get(available.get(k))).filter(Boolean);
  }
  button.addEventListener("click", () => { paint(); openMenu(popup.hidden); });
  document.addEventListener("click", e => {
    if (!host.contains(e.target)) openMenu(false);
    if (!host.contains(e.target) && !rail.contains(e.target)) return;
    const control = e.target.closest("button"); if (!control || control === button) return;
    const key = control.dataset.notisRow, ack = control.dataset.notisOk;
    if (!pxWorkActor() || pxWorkActor() !== actor) { paint(); return; }
    if (ack) {
      if (!rows.some(r => r.key === ack)) return;
      state.put("read." + ack, "1"); paint(); return;
    }
    if (control.hasAttribute("data-notis-close-list")) { clearSelection(); renderDetail(); button.focus(); return; }
    if (control.hasAttribute("data-notis-read")) { showRead = !showRead; paint(); return; }
    if (key) {
      const row = rows.find(r => r.key === key);
      if (row) openRow(row, rail.contains(control) && selection ? rows.filter(r => selection.keys.includes(r.key)) : visibleGroup(row.kind));
    } else if (Object.hasOwn(PartnerNotiser.groups, control.dataset.notisGroup)) {
      const list = visibleGroup(control.dataset.notisGroup); if (list.length) openRow(list[0], list);
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !popup.hidden) { openMenu(false); button.focus(); e.preventDefault(); }
  });
  document.addEventListener("focusin", e => { if (!host.contains(e.target)) openMenu(false); });
  window.addEventListener("storage", e => { if (state) { state.invalidate(e.key); paint(); } });
  return {paint, sequence};
})();
