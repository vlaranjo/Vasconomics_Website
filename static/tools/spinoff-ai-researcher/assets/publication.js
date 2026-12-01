/* The research note page: binds the quoted numbers to data/publication/headline.json, runs the chapter bar (smooth scroll unless the
   reader prefers reduced motion, scroll-spy, hash updates) and draws the exhibits. */
(function () {
  "use strict";
  const S = window.SR, X = S.EX, $ = S.$, $$ = S.$$;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const FMT = {
    int: v => String(Math.round(v)), usd: v => "$" + v.toFixed(2), usd100: v => S.usd100(v), inv: v => S.inv(v), pp: v => S.pp(v), pct: v => S.pct(v), pct0: v => S.pct(v, 0), r1: v => S.minus(v.toFixed(1)),
    r2: v => S.minus(v.toFixed(2)), r3: v => S.minus(v.toFixed(3)), r4: v => S.minus(v.toFixed(4))
  };

  // ---------- chapter bar
  // the strip scrolls only when the chapters do not fit; then a fade and an arrow show on each side that has more
  function affordances(bar) {
    const ol = $("ol", bar), prev = $(".ch-arrow.prev", bar), next = $(".ch-arrow.next", bar);
    const update = () => {
      const max = ol.scrollWidth - ol.clientWidth;
      bar.classList.toggle("can-left", max > 2 && ol.scrollLeft > 2);
      bar.classList.toggle("can-right", max > 2 && ol.scrollLeft < max - 2);
    };
    const step = dir => ol.scrollBy({ left: dir * Math.max(120, ol.clientWidth * 0.6), behavior: reduce.matches ? "auto" : "smooth" });
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    ol.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", S.debounce(update, 80));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
    update();
    return update;
  }
  const openMethods = () => { const m = $("#methodsBox"); if (m) m.open = true; };
  function chapters() {
    const bar = $(".chapters"), links = $$(".chapters a"), ids = links.map(a => a.getAttribute("href").slice(1));
    const secs = ids.map(id => document.getElementById(id)).filter(Boolean);
    const updateArrows = affordances(bar);
    let current = null, lock = 0;
    const setCurrent = (id, fromScroll) => {
      if (id === current) return;
      current = id;
      links.forEach(a => a.setAttribute("aria-current", id && a.getAttribute("href") === "#" + id ? "true" : "false"));
      const a = id && links.find(x => x.getAttribute("href") === "#" + id);
      if (a) {                                                    // keep the active chapter visible in the strip (narrow screens), clear of the arrows
        const ol = a.closest("ol"), r = a.getBoundingClientRect(), rr = ol.getBoundingClientRect();
        if (r.left < rr.left + 34 || r.right > rr.right - 34) ol.scrollTo({ left: Math.max(0, a.offsetLeft - 40), behavior: reduce.matches ? "auto" : "smooth" });
        setTimeout(updateArrows, reduce.matches ? 0 : 350);
      }
      // replaceState never scrolls; but the URL is only touched by a scroll the reader made, never on load (a fragment written while the page is
      // still loading is a navigation target to the browser, and it scrolled the hero away). Back above the first chapter the hash is dropped.
      if (fromScroll && Date.now() > lock) history.replaceState(null, "", id ? "#" + id : location.pathname + location.search);
    };
    const spy = () => {
      // no chapter is current until the bar has reached the top of the window, i.e. the reader has scrolled past the hero and Live now
      if (bar.getBoundingClientRect().top > 1) return setCurrent(null, true);
      const y = bar.getBoundingClientRect().bottom + 24;
      let id = secs[0].id;
      for (const s of secs) if (s.getBoundingClientRect().top <= y) id = s.id;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) id = secs[secs.length - 1].id;
      setCurrent(id, true);
    };
    let ticking = false;
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; spy(); }); } }, { passive: true });
    const go = (id, push) => {
      const el = document.getElementById(id); if (!el) return;
      if (id === "methods") openMethods();                          // the collapsed section opens when the bar (or any link) goes to it
      lock = Date.now() + (reduce.matches ? 50 : 900);
      el.scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth", block: "start" });
      setCurrent(id, false);
      if (push) history.pushState(null, "", "#" + id); else history.replaceState(null, "", "#" + id);
    };
    links.forEach(a => a.addEventListener("click", e => { e.preventDefault(); go(a.getAttribute("href").slice(1), true); }));
    $$('a[href^="#"]').filter(a => !a.closest(".chapters") && ids.includes(a.getAttribute("href").slice(1)))
      .forEach(a => a.addEventListener("click", e => { e.preventDefault(); go(a.getAttribute("href").slice(1), true); }));
    window.addEventListener("popstate", () => { const id = location.hash.slice(1); if (ids.includes(id)) go(id, false); });
    const h = location.hash.slice(1);
    // on load: a chapter hash goes to that chapter; no hash stays at the top, and nothing is written to the URL until the reader scrolls
    if (ids.includes(h)) { if (h === "methods") openMethods(); requestAnimationFrame(() => { document.getElementById(h).scrollIntoView({ block: "start" }); setCurrent(h, false); }); }
    return { spy };
  }

  // ---------- the period selector of chapter 6 (exhibits 9 to 12; exhibit 13 always shows the full record)
  const TABBED = ["#ex9", "#ex9b", "#ex10", "#ex11", "#ex11b", "#ex13"];
  // a period whose run is not yet computed (the full record before its run existed): a banner and a note in place of every chart
  function drawPending(P) {
    $$(".pf-chip").forEach(c => { c.outerHTML = `<span class="pf-chip period" data-p="full">${S.esc(P.label)}</span>`; });
    const ban = $("#pf-banner");
    ban.className = "banner full";
    ban.innerHTML = `<b>${S.esc(P.label)}: not yet computed.</b> This view shows its results once the full-record simulation has been run.`;
    S.charts = S.charts.filter(c => !TABBED.some(id => c.el.closest(id)));
    TABBED.forEach(id => { const c = $(id + " .chart"); if (c) c.innerHTML = `<p class="muted small">Not yet computed.</p>`; });
    ["#ex9-legend", "#ex9-note", "#ex9b-legend", "#ex9b-note", "#t-ex10", "#ex11-details", "#ex13-legend", "#t-ex13"].forEach(id => { const e = $(id); if (e) e.innerHTML = ""; });
    TABBED.forEach(id => $$(id + " [data-loading]").forEach(e => e.removeAttribute("data-loading")));
  }
  // what each period is, in plain words (the banner above the tabbed exhibits)
  const BANNER = {
    design: "The rules were built on these spinoffs, so results here flatter the screen. Buying on the fifth day and the Focus + Watch books were chosen after early results on these years were seen.",
    holdout: "The rules were locked before any of these filings was read, and every score was recorded before any outcome was fetched.",
    full: "Both periods simulated together in one book: a description, not a test, since half of it is the design sample."
  };
  const LONG = { design: "Design sample 2015–2026", holdout: "Earlier holdout 2010–2014", full: "Full record 2010–2026" };
  function portfolio(pf) {
    const seg = $("#pf-period");
    const order = pf.order;
    const sel = { p: S.store.get("sr-pf-period") || "design" };
    if (!order.includes(sel.p)) sel.p = "design";
    const SHORT = { design: "Design 2015–26", holdout: "Holdout 2010–14", full: "Full 2010–26" };
    seg.innerHTML = order.map(k => `<button type="button" data-v="${k}" aria-pressed="${k === sel.p}"><span class="l-long">${S.esc(LONG[k] || pf.periods[k].label)}</span><span class="l-short">${SHORT[k]}</span></button>`).join("");
    const draw = () => {
      const P = pf.periods[sel.p];
      $$("#pf-period button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === sel.p)));
      if (P.pending) { drawPending(P); return; }
      $$(".pf-chip").forEach(c => { c.outerHTML = `<span class="pf-chip period" data-p="${sel.p}">${S.esc(LONG[sel.p] || P.label)}</span>`; });
      const ban = $("#pf-banner");
      ban.className = "banner " + ({ design: "ins", holdout: "oos", full: "full" }[sel.p]);
      ban.innerHTML = `<b>${S.esc(LONG[sel.p] || P.label)}</b>, ${S.esc(S.date(P.start))} to ${S.esc(S.date(P.end))}. ${S.esc(BANNER[sel.p] || "")}`;
      S.charts = S.charts.filter(c => !TABBED.some(id => c.el.closest(id)));
      X.ex9($("#ex9 .chart"), P, $("#ex9-legend"), $("#t-ex9"), $("#ex9-note"));
      X.ex9b($("#ex9b .chart"), P, $("#ex9b-legend"), $("#t-ex9b"), $("#ex9b-note"));
      X.ex10($("#ex10 .chart"), P, $("#t-ex10"));
      X.ex11($("#ex11 .chart"), $("#ex11b .chart"), P, $("#ex11-details"));
      X.ex13($("#ex13 .chart"), P, $("#ex13-legend"), $("#t-ex13"));
      TABBED.forEach(id => $$(id + " [data-loading]").forEach(e => e.removeAttribute("data-loading")));
    };
    seg.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; sel.p = b.dataset.v; S.store.set("sr-pf-period", sel.p); draw(); });
    draw();
    const F = pf.periods.full;                                         // exhibit 13: the full record, whatever the tab
    if (F && !F.pending) X.ex12($("#ex12 .chart"), F, $("#ex12-legend"), $("#t-ex12"));
    else $("#ex12 .chart").innerHTML = `<p class="muted small">Not yet computed.</p>`;
    $$("#ex12 [data-loading]").forEach(e => e.removeAttribute("data-loading"));
    $("#pfRules").textContent = pf.rules;
    $("#pfCaveats").innerHTML = pf.caveats.map(c => `<li>${S.esc(c)}</li>`).join("");
  }

  // ---------- exhibits 5 and 6 (data ex15, ex16): the holding-period study, each with its own period buttons
  const PLAB = { design: ["Design sample 2015–2026", "Design 2015–26"], holdout: ["Earlier holdout 2010–2014", "Holdout 2010–14"], full: ["Full record 2010–2026", "Full 2010–26"] };
  function tabs(seg, keys, def, onPick) {
    seg.innerHTML = keys.map(k => `<button type="button" data-v="${k}" aria-pressed="${k === def}"><span class="l-long">${S.esc(PLAB[k][0])}</span><span class="l-short">${S.esc(PLAB[k][1])}</span></button>`).join("");
    seg.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
      $$("button", seg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); onPick(b.dataset.v); });
    onPick(def);
  }
  function holding(E) {
    const d15 = E.ex15, d16 = E.ex16;
    $("#t-ex15").textContent = d15.title;
    tabs($("#ex15-period"), ["design", "holdout"], "design", p => {
      S.charts = S.charts.filter(c => !c.el.closest("#ex15"));
      X.ex15({ median: $("#ex15a"), mean: $("#ex15b") }, d15, p, $("#ex15-legend"), $("#ex15-table"));
    });
    $("#ex15-details").innerHTML = X.notes(d15.notes);
    tabs($("#ex16-period"), ["design", "holdout", "full"], "full", p => X.ex16($("#ex16t"), d16, p));
    $("#ex16-details").innerHTML = X.notes(d16.notes);
    $$("#ex15 [data-loading], #ex16 [data-loading]").forEach(e => e.removeAttribute("data-loading"));
  }

  async function main() {
    const nav = chapters();
    let H, E, PF;
    try {
      [H, E, PF] = await Promise.all([S.json("data/publication/headline.json"), S.json("data/publication/exhibits.json"), S.json("data/publication/portfolio.json")]);
    } catch (e) {
      $$("[data-loading]").forEach(el => { el.removeAttribute("data-loading"); el.innerHTML = `<p class="muted small">The data could not be loaded (${S.esc(e.message)}). Open the site through a web server, not from the file system.</p>`; });
      return;
    }
    $$("[data-h]").forEach(el => { const v = get(H, el.dataset.h); if (v != null && isFinite(v)) el.textContent = (FMT[el.dataset.f] || String)(v); });
    $("#noteDate").textContent = new Date(H.as_of + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    $("#asof2").textContent = S.date(H.as_of);
    $("#asof3").textContent = S.date(H.as_of);
    const done = sel => $$(sel + " [data-loading]").forEach(e => e.removeAttribute("data-loading"));

    X.live($("#liveCards"), $("#liveCal"), $("#liveNotes"), E.ex14); done("#live");
    X.ex1($("#ex1 .chart"), E.ex01, $("#ex1-legend"), $("#ex1-details")); done("#ex1");
    X.ex3($("#ex3 .chart"), E.ex03, $("#ex3-details")); done("#ex3");
    X.ex6({ a: $("#ex6a"), b: $("#ex6b"), c: $("#ex6c") }, E.ex06, $("#ex6-legend"), $("#ex6-details"), $("#ex6-rules")); done("#ex6");
    holding(E);
    X.ex7($("#ex7 .ex7-panels"), E.ex07); done("#ex7");
    $("#t-ex7").textContent = E.ex07.title_tier;
    X.ex7details($("#ex7-details"), E.ex07);
    X.ex8($("#ex8 .chart"), E.ex08, $("#ex8-legend"), $("#ex8-details")); done("#ex8");
    portfolio(PF);
    $("#tierRule").textContent = E.ex03.tier_rule;
    nav.spy();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main); else main();
})();
