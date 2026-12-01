/* The searchable database: data/publication/database.json, filtered and sorted in the browser. The filter state lives in the URL hash
   (database.html#q=...&p=holdout&t=AVOID), so a filtered view can be linked. */
(function () {
  "use strict";
  const S = window.SR, $ = S.$, $$ = S.$$;
  const ST = { SEVERE: "High risk", ELEVATED: "Elevated risk", NONE_FOUND: "None found", NOT_FULLY_CHECKED: "Not fully checked" };
  const PER = [["live", "Live"], ["design", "Design sample 2015–2026"], ["holdout", "Earlier holdout 2010–2014"]];
  const state = { q: "", p: new Set(["live", "design", "holdout"]), t: new Set(["FOCUS", "WATCH", "AVOID"]), s: "", sort: "date", dir: -1 };
  let rows = [];

  const readHash = () => {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.has("q")) state.q = h.get("q");
    if (h.get("p")) state.p = new Set(h.get("p").split(",").filter(x => PER.some(p => p[0] === x)));
    if (h.get("t")) state.t = new Set(h.get("t").split(",").filter(x => ["FOCUS", "WATCH", "AVOID"].includes(x)));
    if (h.has("s")) state.s = h.get("s");
    if (h.get("sort")) { state.sort = h.get("sort"); state.dir = h.get("dir") === "1" ? 1 : -1; }
  };
  const writeHash = () => {
    const h = new URLSearchParams();
    if (state.q) h.set("q", state.q);
    if (state.p.size < 3) h.set("p", [...state.p].join(","));
    if (state.t.size < 3) h.set("t", [...state.t].join(","));
    if (state.s) h.set("s", state.s);
    if (state.sort !== "date" || state.dir !== -1) { h.set("sort", state.sort); h.set("dir", String(state.dir)); }
    history.replaceState(null, "", h.toString() ? "#" + h.toString() : location.pathname);
  };
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'");
  // the checked value (holdout: Amendment 19; design sample: Amendment 20), with the automated (registered or recorded) one beside it where they differ
  const failCell = r => {
    const v = r.failure_36m_shown, rec = r.failure_36m_recorded;
    if (!v) return '<span class="muted">–</span>';
    const word = x => ({ unclassified: "unclear", open: "open" })[x] || x;
    const was = rec && rec !== v ? ` <span class="muted small">(automated: ${S.esc(word(rec))})</span>` : "";
    return (v === "yes" ? `<b class="neg">Yes</b>` : v === "no" ? "No" : `<span class="muted">${S.esc(word(v))}</span>`) + was;
  };
  const listedCell = r => r.listing === "upcoming"
    ? `Upcoming<br>Form 10 filed ${S.esc(S.date(r.filing_date))}`
    : r.listing === "date not confirmed" ? `${S.esc(r.date ? r.date.slice(0, 10) : "–")}<span class="pa" title="First trading day not confirmed: the date is the information statement's filing date">statement filed</span>`
    : S.esc(r.date ? r.date.slice(0, 10) : "–");
  const periodTag = r => `<span class="period" data-p="${r.period}">${r.period === "design" ? "Design" : r.period === "holdout" ? (r.cohort === "supplement" ? "Holdout (supp.)" : "Holdout") : r.status_word && r.status_word.startsWith("upcoming") ? "Live: upcoming" : "Live"}</span>`;

  function draw() {
    const q = norm(state.q).trim();
    const f = rows.filter(r => state.p.has(r.period) && (!r.tier || state.t.has(r.tier)) && (!state.s || r.red_flag_status === state.s) &&
      (!q || norm(`${r.ticker || ""} ${r.name || ""} ${r.legal_name || ""} ${r.parent || ""} ${r.id}`).includes(q)));
    const k = state.sort, dir = state.dir;
    f.sort((a, b) => { const x = a[k], y = b[k]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
    $("#count").textContent = `${f.length} of ${rows.length} spinoffs`;
    $$("#dbTable th").forEach(th => th.setAttribute("aria-sort", th.dataset.k === k ? (dir === 1 ? "ascending" : "descending") : "none"));
    const tb = $("#dbTable tbody");
    if (!f.length) { tb.innerHTML = `<tr><td colspan="8"><div class="empty">No spinoff matches. Clear the search or widen the filters.</div></td></tr>`; return; }
    tb.innerHTML = f.map(r => `<tr data-id="${S.esc(r.id)}" tabindex="0">
      <td class="mono hide-sm">${S.esc(r.ticker || "–")}</td>
      <td><a class="nm" href="report.html#${encodeURIComponent(r.id)}">${S.esc(r.name || r.id)}</a><span class="pa"><span class="show-sm mono">${S.esc(r.ticker || "")} </span>${r.parent ? "from " + S.esc(r.parent) : ""}</span></td>
      <td class="hide-sm">${periodTag(r)}</td>
      <td class="num listed" title="${S.esc(r.date_basis || "")}">${listedCell(r)}</td>
      <td>${S.pill(r.tier)}${r.tier_original ? ` <span class="muted small">was ${S.esc(S.tierWord(r.tier_original))}</span>` : ""}</td>
      <td class="hide-sm small">${S.esc(ST[r.red_flag_status] || "–")}</td>
      <td class="num ${S.sgn(r.excess_12m_vs_spy_pp)}">${r.excess_12m_vs_spy_pp == null ? '<span class="muted">–</span>' : S.ppn(r.excess_12m_vs_spy_pp)}</td>
      <td class="hide-sm">${failCell(r)}</td></tr>`).join("");
  }

  function chips() {
    const cnt = (k, v) => rows.filter(r => r[k] === v).length;
    $("#periodChips").innerHTML = `<span class="small muted">Period</span>` + PER.map(([k, l]) => `<button type="button" class="chip" data-p="${k}" aria-pressed="${state.p.has(k)}">${S.esc(l)} <span class="c">${cnt("period", k)}</span></button>`).join("");
    $("#tierChips").innerHTML = `<span class="small muted">Tier</span>` + ["FOCUS", "WATCH", "AVOID"].map(t => `<button type="button" class="chip t-${t}" data-t="${t}" aria-pressed="${state.t.has(t)}">${S.tierWord(t)} <span class="c">${cnt("tier", t)}</span></button>`).join("");
    $("#status").innerHTML = `<option value="">Any red-flag status</option>` + Object.entries(ST).map(([k, l]) => `<option value="${k}"${state.s === k ? " selected" : ""}>${l} (${cnt("red_flag_status", k)})</option>`).join("");
  }

  async function main() {
    readHash();
    let D;
    try { D = await S.json("data/publication/database.json"); }
    catch (e) { $("#dbTable tbody").innerHTML = `<tr><td colspan="8"><div class="empty">The database could not be loaded (${S.esc(e.message)}).</div></td></tr>`; return; }
    rows = D.rows;
    $("#q").value = state.q;
    chips(); draw();
    $("#q").addEventListener("input", S.debounce(() => { state.q = $("#q").value; writeHash(); draw(); }, 120));
    $("#status").addEventListener("change", () => { state.s = $("#status").value; writeHash(); draw(); });
    $("#periodChips").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.p; state.p.has(k) && state.p.size > 1 ? state.p.delete(k) : state.p.add(k); chips(); writeHash(); draw(); });
    $("#tierChips").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.t; state.t.has(k) && state.t.size > 1 ? state.t.delete(k) : state.t.add(k); chips(); writeHash(); draw(); });
    $$("#dbTable th.sortable").forEach(th => th.addEventListener("click", () => { const k = th.dataset.k; state.dir = state.sort === k ? -state.dir : (k === "name" || k === "ticker" ? 1 : -1); state.sort = k; writeHash(); draw(); }));
    $("#dbTable tbody").addEventListener("click", e => { if (e.target.closest("a")) return; const tr = e.target.closest("tr[data-id]"); if (tr) location.href = "report.html#" + encodeURIComponent(tr.dataset.id); });
    $("#dbTable tbody").addEventListener("keydown", e => { const tr = e.target.closest("tr[data-id]"); if (tr && e.key === "Enter") location.href = "report.html#" + encodeURIComponent(tr.dataset.id); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main); else main();
})();
