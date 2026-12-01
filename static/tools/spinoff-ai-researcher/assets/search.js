/* The hero search of the research note: type a name, ticker or parent and pick a spinoff research report. The suggestions come from
   data/publication/database.json, loaded on first use; nothing is sent anywhere. Keyboard: arrows move, Enter opens, Escape closes.
   With no suggestion picked, Enter opens the database filtered by the query. */
(function () {
  "use strict";
  const S = window.SR, $ = S.$;
  const MAX = 8;
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'");
  const PER = { design: "Design sample", holdout: "Earlier holdout", live: "Live" };

  function score(r, q) {
    const t = norm(r.ticker), n = norm(r.name), ln = norm(r.legal_name), p = norm(r.parent);
    if (t && t === q) return 0;
    if (t && t.startsWith(q)) return 1;
    if (n.startsWith(q)) return 2;
    if (n.split(/[\s,.\-&/()]+/).some(w => w.startsWith(q))) return 3;
    if (n.includes(q)) return 4;
    if (ln && ln.includes(q)) return 5;
    if (p.startsWith(q) || p.split(/[\s,.\-&/()]+/).some(w => w.startsWith(q))) return 5;
    if (p.includes(q) || norm(r.id).includes(q)) return 6;
    return -1;
  }

  function init() {
    const input = $("#heroQ"), list = $("#heroList"), box = $("#heroSearch");
    if (!input || !list) return;
    let rows = null, hits = [], active = -1, loading = null;
    const load = () => loading || (loading = S.json("data/publication/database.json").then(d => { rows = d.rows; return rows; })
      .catch(e => { list.innerHTML = `<li class="none">The list of spinoffs could not be loaded (${S.esc(e.message)}).</li>`; open(true); throw e; }));
    const open = on => { list.hidden = !on; input.setAttribute("aria-expanded", String(on)); box.classList.toggle("open", on); };
    const href = r => "report.html#" + encodeURIComponent(r.id);
    const setActive = i => {
      active = i;
      [...list.querySelectorAll("[role=option]")].forEach((li, k) => li.setAttribute("aria-selected", String(k === i)));
      if (i >= 0) { input.setAttribute("aria-activedescendant", "hs-" + i); list.querySelector("#hs-" + i).scrollIntoView({ block: "nearest" }); }
      else input.removeAttribute("aria-activedescendant");
    };
    const render = () => {
      const q = norm(input.value).trim();
      if (!q || !rows) { hits = []; open(false); return; }
      hits = rows.map(r => [score(r, q), r]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0] || String(b[1].date || "").localeCompare(String(a[1].date || ""))).slice(0, MAX).map(x => x[1]);
      const more = `<li class="more"><a href="database.html#q=${encodeURIComponent(input.value.trim())}">See all matches in the database →</a></li>`;
      list.innerHTML = hits.length ? hits.map((r, i) => `<li role="option" id="hs-${i}" aria-selected="false"><a href="${href(r)}" tabindex="-1">
          <span class="nm">${S.esc(r.name || r.id)}</span>
          <span class="meta">${r.ticker ? `<span class="mono">${S.esc(r.ticker)}</span>` : ""}${r.parent ? `<span>from ${S.esc(r.parent)}</span>` : ""}<span>${S.esc(r.period === "live" && r.status_word && r.status_word.startsWith("upcoming") ? "Live: upcoming" : PER[r.period] || r.period)}</span></span>
          ${S.pill(r.tier)}</a></li>`).join("") + more
        : `<li class="none">No spinoff matches “${S.esc(input.value.trim())}”.</li>` + more;
      setActive(-1);
      open(true);
    };
    input.addEventListener("focus", () => { load().then(render).catch(() => {}); });
    input.addEventListener("input", S.debounce(() => load().then(render).catch(() => {}), 60));
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" && hits.length) { e.preventDefault(); if (list.hidden) render(); setActive((active + 1) % hits.length); }
      else if (e.key === "ArrowUp" && hits.length) { e.preventDefault(); setActive(active <= 0 ? hits.length - 1 : active - 1); }
      else if (e.key === "Escape") { open(false); setActive(-1); }
      else if (e.key === "Enter") {
        e.preventDefault();
        const q = input.value.trim();
        if (active >= 0 && hits[active]) location.href = href(hits[active]);
        else if (hits.length === 1) location.href = href(hits[0]);
        else if (q) location.href = "database.html#q=" + encodeURIComponent(q);
      }
    });
    document.addEventListener("click", e => { if (!box.contains(e.target)) open(false); });
    list.addEventListener("mousemove", e => { const li = e.target.closest("[role=option]"); if (li) setActive(+li.id.slice(3)); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
