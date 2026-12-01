/* Spinoff Research public site: shared helpers. Static: every page reads JSON files under data/ (a copy of the site data pack) and
   nothing else. No form posts, no API, no computation of scores or reports. */
(function () {
  "use strict";
  const S = window.SR = window.SR || {};
  S.$ = (s, el = document) => el.querySelector(s);
  S.$$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  S.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = S.store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  // theme: follows the system unless the reader chose one
  const root = document.documentElement;
  const saved = store.get("sr-theme");
  if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);
  S.isDark = () => (root.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
  S.onTheme = [];
  document.addEventListener("DOMContentLoaded", () => {
    const b = S.$("#themeBtn");
    if (b) {
      const label = () => { b.textContent = S.isDark() ? "Light" : "Dark"; b.setAttribute("aria-label", S.isDark() ? "Switch to light theme" : "Switch to dark theme"); };
      label();
      b.addEventListener("click", () => { const next = S.isDark() ? "light" : "dark"; root.setAttribute("data-theme", next); store.set("sr-theme", next); label(); S.onTheme.forEach(f => f()); });
    }
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (!root.getAttribute("data-theme")) S.onTheme.forEach(f => f()); });
  });

  // data
  const cache = {};
  S.json = p => (cache[p] = cache[p] || fetch(p).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); }));

  // formatting
  S.css = v => getComputedStyle(root).getPropertyValue(v).trim();
  S.tierColor = t => ({ FOCUS: S.css("--focus"), WATCH: S.css("--watch-fill"), AVOID: S.css("--avoid") }[t] || S.css("--ink-2"));
  S.TIER_NAME = { FOCUS: "Focus", WATCH: "Watch", AVOID: "Avoid" };              // how running text and chart labels write the three scores
  S.tierWord = t => S.TIER_NAME[t] || t;
  S.pill = t => t ? `<span class="pill t-${S.esc(t)}">${S.esc(t)}</span>` : `<span class="muted">–</span>`;
  S.PERIOD = { design: "Design sample 2015–2026", holdout: "Earlier holdout 2010–2014", holdout_supp: "Earlier holdout 2010–2014, with supplement",
               live: "Live, from 15 Oct 2026", full: "Full record 2010–2026" };
  S.periodChip = (p, txt) => `<span class="period" data-p="${S.esc(p)}">${S.esc(txt || S.PERIOD[p] || p)}</span>`;
  S.minus = s => String(s).replace(/^-/, "−");
  S.pp = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + " pp";
  S.ppn = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  S.pct = (v, d = 1) => v == null || !isFinite(v) ? "–" : S.minus((v * 100).toFixed(d)) + "%";
  S.pctS = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
  S.ratio = (v, d = 2) => v == null || !isFinite(v) ? "–" : S.minus(v.toFixed(d));
  S.date = s => { if (!s) return "–"; const d = new Date(String(s).slice(0, 10) + "T00:00:00Z"); return isNaN(d) ? s : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); };
  S.monthEnd = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0));
  // "about 1 time in N" for a probability: N rounded to a readable figure (10, 40, 90, 7,000)
  S.inv = v => { if (v == null || !(v > 0)) return "–"; const n = 1 / v; const r = n < 20 ? Math.round(n) : n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 1000) * 1000; return r.toLocaleString("en-US"); };
  S.usd100 = v => v == null || !isFinite(v) ? "–" : "$" + Math.round(v * 100).toLocaleString("en-US");     // $100 invested became (v = 1 + cumulative return)
  S.sgn = v => v == null || !isFinite(v) ? "" : v > 0 ? "pos" : v < 0 ? "neg" : "";
  S.debounce = (f, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

  // charts: Observable Plot with the page's tokens; every chart is redrawn on resize (width change) and theme change
  S.charts = [];
  S.chart = (el, draw) => {
    const rec = { el, draw, w: 0 };
    const render = () => {
      const w = Math.floor(el.clientWidth || el.getBoundingClientRect().width || 600);
      if (!w) return;
      rec.w = w;
      el.innerHTML = "";
      try { const node = draw(w); if (node) el.append(node); }
      catch (e) { el.innerHTML = `<p class="muted small">This chart could not be drawn: ${S.esc(e.message)}</p>`; console.error(e); }
    };
    rec.render = render;
    S.charts.push(rec);
    render();
    return rec;
  };
  const redrawAll = () => S.charts.forEach(c => c.el.isConnected && c.render());
  S.onTheme.push(redrawAll);
  let lastW = window.innerWidth;
  window.addEventListener("resize", S.debounce(() => { if (Math.abs(window.innerWidth - lastW) > 4) { lastW = window.innerWidth; redrawAll(); } }, 180));
  S.plotStyle = () => ({ background: "transparent", color: S.css("--ink"), fontFamily: S.css("--font-body"), fontSize: "12px", overflow: "visible" });
  S.small = w => w < 560;

  // a tiny markdown renderer for the archive (headings, paragraphs, lists, tables, emphasis, code, links)
  const inline = s => S.esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  S.md = text => {
    const lines = String(text || "").replace(/\r/g, "").split("\n");
    const out = []; let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim() || /^-{3,}\s*$/.test(l)) { i++; continue; }
      let m;
      if ((m = l.match(/^(#{2,6})\s+(.*)$/))) { const n = Math.min(4, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
      if (/^\s*\|/.test(l)) {
        const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
        const head = cells(rows[0]); const body = rows.slice(rows[1] && /^[\s|:-]+$/.test(rows[1]) ? 2 : 1).map(cells);
        out.push(`<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
        const ordered = /^\s*\d+\./.test(l); const items = [];
        while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          if (/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "")); else items[items.length - 1] += " " + lines[i].trim();
          i++;
        }
        out.push(`<${ordered ? "ol" : "ul"}>${items.map(x => `<li>${inline(x)}</li>`).join("")}</${ordered ? "ol" : "ul"}>`);
        continue;
      }
      const para = []; while (i < lines.length && lines[i].trim() && !/^(#{2,6}\s|\s*\||\s*([-*]|\d+\.)\s+)/.test(lines[i])) para.push(lines[i++].trim());
      out.push(`<p>${inline(para.join(" "))}</p>`);
    }
    return out.join("");
  };

  // footer as-of date from the data pack
  document.addEventListener("DOMContentLoaded", () => {
    const f = S.$("#asof");
    if (f) S.json("data/meta.json").then(m => { f.textContent = `Data as of ${S.date(m.as_of)}.`; }).catch(() => {});
  });
})();
