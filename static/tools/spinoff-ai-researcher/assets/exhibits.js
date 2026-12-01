/* Exhibits of the research note. Each function takes the stored data (data/publication/*.json) and draws into the given element with
   Observable Plot; nothing is estimated here: the charts only arrange numbers that were computed and stored by the pipeline.
   Exhibit numbers on the page (1 to 13) differ from the data keys (ex01 ... ex16) and element ids, which are kept stable. */
(function () {
  "use strict";
  const S = window.SR, X = S.EX = {};
  const TIERS = ["FOCUS", "WATCH", "AVOID"];
  const W = S.tierWord;
  const ink = () => S.css("--ink"), ink2 = () => S.css("--ink-2"), ink3 = () => S.css("--ink-3");
  const leg = (el, items) => { if (el) el.innerHTML = items.map(([c, t, k]) => `<span><i class="${k || ""}" style="background:${c};color:${c}"></i>${S.esc(t)}</span>`).join(""); };
  const tierLeg = el => leg(el, TIERS.map(t => [S.tierColor(t), W(t)]));
  const table = (head, rows, cls = "") => `<div class="table-wrap"><table class="${cls}"><thead><tr>${head.map(h => `<th${h.startsWith("#") ? ' class="num"' : ""}>${S.esc(h.replace(/^#/, ""))}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${head[i] && head[i].startsWith("#") ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const notes = ns => `<ul>${(ns || []).map(n => `<li>${S.esc(n)}</li>`).join("")}</ul>`;
  X.notes = notes; X.table = table; X.leg = leg;
  // a chart with its x-axis title written as HTML under the plot: it can never collide with the tick labels, at any width
  const withXTitle = (node, text) => { const d = document.createElement("div"); d.append(node); const t = document.createElement("div"); t.className = "axis-title"; t.textContent = text; d.append(t); return d; };

  // ---------- 1 universe timeline
  X.ex1 = (el, d, legEl, detEl) => {
    tierLeg(legEl);
    const pts = d.points.map(p => {
      let h = 0; for (const c of String(p.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      return { ...p, t: new Date(p.date + "T00:00:00Z"), y: TIERS.indexOf(p.tier) + ((h % 1000) / 1000 - 0.5) * 0.7, mv: p.market_value_musd };
    });
    const bands = d.bands.map(b => ({ ...b, x1: new Date(b.start + "T00:00:00Z"), x2: new Date(b.end + "T00:00:00Z") }));
    S.chart(el, w => Plot.plot({
      width: w, height: S.small(w) ? 320 : 360, marginLeft: 56, marginTop: 26, style: S.plotStyle(),
      x: { type: "utc", label: null, grid: false },
      y: { domain: [-0.6, 2.6], ticks: [0, 1, 2], tickFormat: i => W(TIERS[i]), label: null, reverse: true },
      r: { range: [1.5, S.small(w) ? 10 : 14], domain: [0, 120000] },
      marks: [
        Plot.rect(bands, { x1: "x1", x2: "x2", fill: b => b.period === "design" ? S.css("--p-design") : b.period === "live" ? S.css("--p-live") : S.css("--p-holdout"), fillOpacity: S.isDark() ? 0.13 : 0.07 }),
        Plot.text(bands.filter(b => b.period !== "live"), { x: b => new Date((+b.x1 + +b.x2) / 2), y: -0.6, text: b => S.small(w) ? b.label.replace(/ \d{4}–\d{4}$/, "") : b.label, dy: -14, fill: ink2(), fontWeight: 600, fontSize: 11 }),
        Plot.text(bands.filter(b => b.period === "live"), { x: "x2", y: -0.6, text: () => "Live →", textAnchor: "end", dy: -14, fill: S.css("--p-live"), fontWeight: 700, fontSize: 11 }),
        Plot.dot(pts.filter(p => p.mv == null), { x: "t", y: "y", r: 2.5, stroke: p => S.tierColor(p.tier), fill: "none", strokeWidth: 1.2 }),
        Plot.dot(pts.filter(p => p.mv != null), { x: "t", y: "y", r: "mv", fill: p => S.tierColor(p.tier), fillOpacity: 0.55, stroke: p => S.tierColor(p.tier), strokeWidth: 0.8 }),
        Plot.tip(pts, Plot.pointer({ x: "t", y: "y", title: p => `${p.name}${p.ticker ? " (" + p.ticker + ")" : ""}\n${W(p.tier)} · ${S.PERIOD[p.period]}\n${p.date_basis}: ${S.date(p.date)}\n${p.mv != null ? "Market value $" + Math.round(p.mv).toLocaleString("en-US") + "m" : "Market value not available"}` }))
      ]
    }));
    if (detEl) {
      const c = d.counts;
      detEl.innerHTML = table(["Period", "#Names", "#Focus", "#Watch", "#Avoid", "#With market value"],
        ["holdout", "design", "live"].map(p => [S.periodChip(p), c[p].n, c[p].FOCUS, c[p].WATCH, c[p].AVOID, c[p].with_market_value])) + notes(d.notes);
    }
  };

  // ---------- 3 the screening factors
  X.ex3 = (el, d, detEl) => {
    const rate = (v, k) => `<div class="rate"><span class="num">${Math.round(v * 100)}%</span><i><b style="width:${Math.round(v * 100)}%;background:${k === "positive" ? S.css("--good") : k === "severe" ? S.css("--bad") : S.css("--watch-fill")}"></b></i></div>`;
    let prev = null;
    const rows = d.rules.map(r => {
      const sep = prev && prev !== r.kind; prev = r.kind;
      return `<tr${sep ? ' class="sep"' : ""}><td><span class="kind ${r.kind}">${S.esc(r.kind_label)}</span><br><b>${S.esc(r.name)}</b><span class="what">${S.esc(r.measures)}</span></td>
        <td class="small">${S.esc(r.evidence_grade)}</td><td>${rate(r.rate_design, r.kind)}</td><td>${rate(r.rate_holdout, r.kind)}</td></tr>`;
    }).join("");
    el.innerHTML = `<div class="table-wrap"><table class="rules-table"><thead><tr><th>Factor and what it measures</th><th>Evidence strength</th><th>Triggered: design sample</th><th>Triggered: earlier holdout</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    if (detEl) detEl.innerHTML = `<p><b>Thresholds.</b> ${S.esc(d.tier_rule)}</p>` + table(["Factor", "Research behind it", "#Design sample", "#Earlier holdout"],
      d.rules.map(r => [S.esc(r.name), S.esc(r.literature_plain), `${r.fired_design} of ${r.n_design}`, `${r.fired_holdout} of ${r.n_holdout}`])) + notes(d.notes);
  };

  // ---------- 4 (data ex06) timing
  X.ex6 = (els, d, legEl, detEl, rulesEl) => {
    leg(legEl, [...TIERS.map(t => [S.tierColor(t), W(t), "line"]), [ink2(), "All spinoffs", "dash"]]);
    const rows = [];
    for (const t of [...TIERS, "ALL"]) d.days.forEach((x, i) => rows.push({ t, x, m: d.paths[t].mean[i], lo: d.paths[t].band_lower[i], hi: d.paths[t].band_upper[i] }));
    S.chart(els.a, w => withXTitle(Plot.plot({
      width: w, height: S.small(w) ? 260 : 300, marginLeft: 46, marginRight: S.small(w) ? 64 : 84, marginBottom: 28, style: S.plotStyle(),
      x: { label: null, domain: [0, 90] }, y: { label: "↑ Average excess return vs SPY (pp)", grid: true },
      marks: [
        Plot.ruleY([0], { stroke: ink2() }),
        Plot.ruleX([5], { stroke: S.css("--signal"), strokeDasharray: "3 3" }),
        Plot.text([5], { x: v => v, frameAnchor: "top", text: () => "day 5", dx: 4, textAnchor: "start", fill: S.css("--signal"), fontSize: 11 }),
        Plot.areaY(rows.filter(r => r.t !== "ALL"), { x: "x", y1: "lo", y2: "hi", z: "t", fill: r => S.tierColor(r.t), fillOpacity: 0.1 }),
        Plot.lineY(rows.filter(r => r.t !== "ALL"), { x: "x", y: "m", z: "t", stroke: r => S.tierColor(r.t), strokeWidth: 2.2 }),
        Plot.lineY(rows.filter(r => r.t === "ALL"), { x: "x", y: "m", stroke: ink2(), strokeDasharray: "4 3", strokeWidth: 1.4 }),
        Plot.text(rows.filter(r => r.x === 90 && r.t !== "ALL"), { x: "x", y: "m", text: r => `${W(r.t)} ${S.ppn(r.m)}`, dx: 6, textAnchor: "start", fill: ink(), fontWeight: 700, fontSize: 11 }),
        Plot.tip(rows.filter(r => r.t !== "ALL"), Plot.pointerX({ x: "x", y: "m", title: r => `${W(r.t)}, day ${r.x}: ${S.pp(r.m)} (range ${S.ppn(r.lo)} to ${S.ppn(r.hi)})` }))
      ]
    }), "Trading days after the first close"));
    const er = d.entry_rules_spy;
    S.chart(els.b, w => withXTitle(Plot.plot({
      width: w, height: 210, marginLeft: S.small(w) ? 150 : 166, marginRight: 14, marginBottom: 24, style: S.plotStyle(),
      x: { label: null, grid: true, tickFormat: v => (v > 0 ? "+" : "") + v }, y: { domain: er.map(r => r.rule), label: null },
      marks: [
        Plot.ruleX([0], { stroke: ink2() }),
        Plot.ruleY(er, { y: "rule", x1: "ci_low", x2: "ci_high", stroke: r => r.rule === "Day 5" ? S.css("--signal") : ink2(), strokeWidth: 1.6 }),
        Plot.dot(er, { x: "value", y: "rule", r: 5, fill: r => r.rule === "Day 5" ? S.css("--signal") : ink2() }),
        Plot.tip(er, Plot.pointer({ x: "value", y: "rule", title: r => `${r.rule}: ${S.pp(r.value)} vs SPY (95% range ${r.ci_low.toFixed(1)} to ${r.ci_high.toFixed(1)}); ${r.n} spinoffs` }))
      ]
    }), "Gain in 12-month return over SPY against buying at the first close (pp)"));
    const iwm = Object.fromEntries(d.entry_rules.map(r => [r.rule, r]));
    if (rulesEl) rulesEl.innerHTML = ["After a drawdown recovers", "After RSI recovers", "At the estimated easing day"].map(k => `<dt>${S.esc(k)}</dt><dd>${S.esc(iwm[k].what)}${k === "At the estimated easing day" ? " Not in the chart: measured against the Russell 2000 only (details)." : ""}</dd>`).join("");
    const bins = d.trough_hist.map(b => `${b.from}–${b.to}`);
    const hist = []; d.trough_hist.forEach(b => TIERS.forEach(t => hist.push({ bin: `${b.from}–${b.to}`, t, n: b[t] })));
    S.chart(els.c, w => withXTitle(Plot.plot({
      width: w, height: 210, marginLeft: 36, marginBottom: w < 420 ? 40 : 24, style: S.plotStyle(),
      x: { label: null, domain: bins, tickRotate: w < 420 ? -40 : 0 }, y: { label: "↑ Spinoffs", grid: true },
      color: { domain: TIERS, range: TIERS.map(S.tierColor) },
      marks: [Plot.barY(hist, { x: "bin", y: "n", fill: "t", order: TIERS, insetLeft: 1, insetRight: 1 }), Plot.ruleY([0], { stroke: ink2() }),
              Plot.tip(hist, Plot.pointer({ x: "bin", y: "n", fill: "t", title: r => `${W(r.t)}, trough on days ${r.bin}: ${r.n} spinoffs` }))]
    }), `Trading day of the trough (${d.trough_n} spinoffs; colours as above)`));
    if (detEl) {
      const spy = Object.fromEntries(er.map(r => [r.rule, r]));
      const rng = r => r ? `${S.pp(r.value)} <span class="muted">(${S.minus(r.ci_low.toFixed(1))} to ${S.minus(r.ci_high.toFixed(1))})</span>` : '<span class="muted">not measured</span>';
      const d5 = iwm["Day 5"], wf = d.walk_forward;
      detEl.innerHTML = table(["Entry rule", "What it does", "#vs SPY (95% range)", "#vs Russell 2000 (95% range)"],
          d.entry_rules.map(r => [`<b>${S.esc(r.rule)}</b>`, `<span class="small">${S.esc(r.what)}</span>`, rng(spy[r.rule]), rng(r)])) +
        `<p><b>Why two benchmarks.</b> The study’s planned test measured excess returns against the Russell 2000 ETF, a small-cap benchmark closer in size to most spinoffs. This note uses SPY throughout, so the chart shows the SPY figures; the Russell 2000 figures sit beside them here and tell the same story. Against the Russell 2000, and allowing for the five rules tested, a five-day gain as large as ${S.pp(d5.value)} would arise by chance about 1 time in ${S.inv(d5.p_adj)}.</p>` +
        `<p><b>Not confirmed.</b> Choosing the entry rule year by year, using only spinoffs that listed earlier, gave a median gain of ${S.pp(wf.value)} on ${wf.n} spinoffs; a result like that would arise by chance about 1 time in ${S.inv(wf.p)}, so no rule was adopted. All figures are from the design years (2015–2026).</p>` +
        table(["Score", "#Spinoffs", "#Median trough day", "#Median depth of the trough vs SPY"], TIERS.map(t => [S.pill(t).replace(/>(FOCUS|WATCH|AVOID)</, `>${W(t)}<`), d.paths[t].n, d.trough_median[t].day ?? "–", S.pp(d.trough_median[t].depth_pp)])) + notes(d.notes);
    }
  };

  // ---------- 5 (data ex07) failure by score: one panel per period (design sample, earlier holdout, both combined)
  X.ex7 = (wrapEl, d) => {
    const order = d.panel_order || ["holdout"];
    const share = b => (b.n ? b.failed / b.n : 0);
    const maxShare = Math.max(0.12, ...order.flatMap(k => TIERS.map(t => share(d.panels[k].by_tier[t]))));
    const dom = [0, Math.ceil(maxShare * 1.25 * 20) / 20];
    const chip = { design: "design", holdout: "holdout", pooled: "full" };
    const sub = { design: "Rules built on these names; only names whose three years have passed", holdout: "Rules locked before any filing was read", pooled: "Combined after the results were seen; a description, not a test" };
    wrapEl.innerHTML = order.map(k => { const P = d.panels[k];
      return `<div class="pnl${k === "pooled" ? " pooled" : ""}"><h4>${S.periodChip(chip[k], k === "pooled" ? "Both periods" : P.label)}</h4>
        <div class="sub">${S.esc(sub[k])}</div>
        <div class="chart" data-k="${k}"></div>
        ${P.not_ended ? `<div class="foot">Not counted: ${P.not_ended.n} names whose three years have not passed (${P.not_ended.failed_so_far} failure so far).</div>` : ""}</div>`; }).join("");
    order.forEach(k => {
      const el = wrapEl.querySelector(`.chart[data-k="${k}"]`);
      const rows = TIERS.map(t => ({ t, ...d.panels[k].by_tier[t], rate: share(d.panels[k].by_tier[t]) }));
      S.chart(el, w => Plot.plot({
        width: w, height: 120, marginLeft: 52, marginRight: 58, marginTop: 4, marginBottom: 24, style: S.plotStyle(),
        x: { domain: dom, tickFormat: v => Math.round(v * 100) + "%", ticks: w < 300 ? 2 : 4, label: null, grid: true },
        y: { domain: TIERS, label: null, tickFormat: W },
        marks: [
          Plot.barX(rows, { x: "rate", y: "t", fill: r => S.tierColor(r.t), fillOpacity: 0.9, insetTop: 5, insetBottom: 5 }),
          Plot.ruleX([0], { stroke: ink2() }),
          Plot.text(rows, { x: "rate", y: "t", dx: 6, textAnchor: "start", fill: ink(), fontSize: 12, fontWeight: 700, text: r => `${r.failed} of ${r.n}` }),
          Plot.tip(rows, Plot.pointerY({ x: "rate", y: "t", title: r => `${W(r.t)}: ${r.failed} of ${r.n} failed within three years (${(r.rate * 100).toFixed(1)}%)` }))
        ]
      }));
    });
  };
  // per period: the automated count and the checked count, what changed and why, and how likely such a gap is by chance
  X.ex7details = (detEl, d) => {
    const L = d.lines.registered_cohort, D = d.design_sample;
    const c = (x, t) => `${x.by_tier[t].failed ?? x.by_tier[t].failures} of ${x.by_tier[t].n}`;
    const hold = [["Automated reading", L.registered], ["Checked (shown)", L.amendment19]];
    let html = `<p>${S.esc(d.definition)}</p><p><b>Earlier holdout 2010–2014</b></p>` +
      table(["Count", "#Focus", "#Watch", "#Avoid", "Chance of a gap this large"], hold.map(([lab, v]) => [lab, c(v, "FOCUS"), c(v, "WATCH"), c(v, "AVOID"),
        `about 1 in ${S.inv(v.avoid_vs_others.p)} <span class="muted small">(1 in ${S.inv(v.avoid_vs_others.p_holm)} allowing for four tests)</span>`])) +
      `<p><b>What changed and why.</b> Checking each filing removed ${L.registered.by_tier.AVOID.failed - L.amendment19.by_tier.AVOID.failed} Avoid failures:</p><ul>
        <li>Three bankruptcies that happened before the listing, to a parent or predecessor company, and were only recounted in the spinoff’s own first filings (Tribune Media, Rouse Properties, New Media Investment Group).</li>
        <li>One deregistration that covered a retirement-plan interest, not the common shares (Lands’ End).</li></ul>`;
    if (D && D.measured) {
      const R = D.recorded, A = D.amendment20 || D.recorded;
      const row = (lab, v) => [lab, ...TIERS.map(t => `${v.by_tier[t].failures} of ${v.by_tier[t].n}`), `about 1 in ${S.inv(v.avoid_vs_others.p)}`];
      html += `<p><b>Design sample 2015–2026</b> (rules built on these names; only the ${D.population.complete_windows} names whose three years have passed)</p>` +
        table(["Count", "#Focus", "#Watch", "#Avoid", "Chance of a gap this large"], [row("Automated reading", R), row("Checked (shown)", A)]) +
        `<p><b>What changed and why.</b> Ferrari’s routine change of share registration at the end of its separation had been read as a delisting; it is not a failure. Four unclear cases (two kinds of units, rights, and a bankruptcy filed by a counterparty) were settled as no failure. ${D.incomplete_windows} younger names are not counted (${D.incomplete_failures_so_far} failure so far).</p>`;
    }
    if (d.panels.pooled) html += `<p><b>Both periods combined:</b> ${TIERS.map(t => `${W(t)} ${d.panels.pooled.by_tier[t].failed} of ${d.panels.pooled.by_tier[t].n}`).join(", ")}. ${S.esc(d.panels.pooled.note)}</p>`;
    html += `<p>“Chance of a gap this large” is how often a gap between Avoid and the other names at least this wide would appear if red flags had nothing to do with failure. All checks were made after the results were seen; the definition of failure did not change, and the automated counts stay on record.</p>` +
      `<p>Failures are rare, so this finding rests on a handful of companies.</p>`;
    detEl.innerHTML = html;
  };

  // ---------- 6 (data ex08) 12-month median excess by score, both periods
  X.ex8 = (el, d, legEl, detEl) => {
    leg(legEl, [[ink2(), "Median"], [ink2(), "Individual 2010–2014 names", "hollow"]]);
    const P = [{ k: "design", lab: "Design sample 2015–2026" }, { k: "holdout", lab: "Earlier holdout 2010–2014" }];
    const bars = [], ci = [], dots = [];
    for (const p of P) for (const t of TIERS) {
      const v = d[p.k][t];
      bars.push({ p: p.lab, t, m: v.median, n: v.n });
      if (p.k === "design") ci.push({ p: p.lab, t, lo: v.ci_low, hi: v.ci_high });
      else (v.values || []).forEach(x => dots.push({ p: p.lab, t, x }));
    }
    S.chart(el, w => withXTitle(Plot.plot({
      width: w, height: 320, marginLeft: 56, marginRight: 62, marginBottom: 26, style: S.plotStyle(),
      fy: { domain: P.map(p => p.lab), label: null, tickFormat: l => l.replace(/^Design sample /, "Design ").replace(/^Earlier holdout /, "Holdout ").replace(" ", "\n") }, y: { domain: TIERS, label: null, tickFormat: W },
      x: { label: null, grid: true, domain: [-60, 70], clamp: true },
      marks: [
        Plot.ruleX([0], { stroke: ink2() }),
        Plot.barX(bars, { fy: "p", y: "t", x: "m", fill: r => S.tierColor(r.t), fillOpacity: 0.85, insetTop: 7, insetBottom: 7 }),
        Plot.ruleY(ci, { fy: "p", y: "t", x1: "lo", x2: "hi", stroke: ink(), strokeWidth: 1.2 }),
        Plot.dot(dots, { fy: "p", y: "t", x: "x", r: 2.6, stroke: ink(), strokeOpacity: 0.65, fill: "none" }),
        ...[[true, 6, "start"], [false, -6, "end"]].map(([pos, dx, textAnchor]) => Plot.text(bars.filter(r => (r.m >= 0) === pos),
          { fy: "p", y: "t", x: "m", text: r => `${S.ppn(r.m)} (n ${r.n})`, dx, textAnchor, dy: -11, fill: ink(), fontSize: 10.5, fontWeight: 600 }))
      ]
    }), "Median 12-month excess return over SPY (pp)"));
    if (detEl) detEl.innerHTML = table(["Score", "#Design median", "#95% range", "#n", "#2010–2014 median", "#n"],
      [...TIERS, "ALL"].map(t => [t === "ALL" ? "All" : W(t), S.pp(d.design[t].median), `${S.ppn(d.design[t].ci_low)} to ${S.ppn(d.design[t].ci_high)}`, d.design[t].n,
                                  S.pp(d.holdout[t].median), d.holdout[t].n])) + notes(d.notes);
  };

  // ---------- 5 (data ex15) how long to hold: median and average excess over SPY by score at 3, 6, 12 and 24 months, one period at a time
  X.ex15 = (els, d, period, legEl, tableEl) => {
    leg(legEl, [...TIERS.map(t => [S.tierColor(t), W(t), "line"]), [ink2(), "All spinoffs", "dash"]]);
    const P = d.paths[period], H = d.horizons, mo = d.months;
    const rows = [];
    for (const g of [...TIERS, "ALL"]) for (const h of H) { const v = P[h][g]; if (v.n) rows.push({ g, h, x: mo[h], mean: v.mean, median: v.median, n: v.n }); }
    const all = rows.flatMap(r => [r.mean, r.median]);
    const dom = [Math.min(-10, ...all) - 4, Math.max(10, ...all) + 4];
    const draw = (el, key, label) => S.chart(el, w => withXTitle(Plot.plot({
      width: w, height: S.small(w) ? 240 : 260, marginLeft: 44, marginRight: S.small(w) ? 46 : 58, marginTop: 14, marginBottom: 26, style: S.plotStyle(),
      x: { domain: [0, 25], ticks: [3, 6, 12, 24], tickFormat: v => v + "m", label: null, grid: false },
      y: { domain: dom, label: label, grid: true, tickFormat: v => (v > 0 ? "+" : "") + v },
      marks: [
        Plot.ruleY([0], { stroke: ink2() }),
        Plot.lineY(rows.filter(r => r.g !== "ALL"), { x: "x", y: key, z: "g", stroke: r => S.tierColor(r.g), strokeWidth: 2.2 }),
        Plot.dot(rows.filter(r => r.g !== "ALL"), { x: "x", y: key, fill: r => S.tierColor(r.g), r: 3.5 }),
        Plot.lineY(rows.filter(r => r.g === "ALL"), { x: "x", y: key, stroke: ink2(), strokeDasharray: "4 3", strokeWidth: 1.4 }),
        Plot.text(rows.filter(r => r.h === "24m" && r.g !== "ALL"), { x: "x", y: key, text: r => S.ppn(r[key]), dx: 7, textAnchor: "start", fill: ink(), fontWeight: 700, fontSize: 10.5 }),
        Plot.tip(rows, Plot.pointer({ x: "x", y: key, title: r => `${r.g === "ALL" ? "All spinoffs" : W(r.g)}, ${mo[r.h]} months: median ${S.pp(r.median)}, average ${S.pp(r.mean)} (${r.n} names)` }))
      ]
    }), "Months after the first close"));
    draw(els.median, "median", "↑ Median excess return vs SPY (pp)");
    draw(els.mean, "mean", "↑ Average excess return vs SPY (pp)");
    if (tableEl) tableEl.innerHTML = table(["Score", ...H.map(h => `#${mo[h]} months`)],
      [...TIERS, "ALL"].map(g => [g === "ALL" ? "All spinoffs" : W(g), ...H.map(h => { const v = P[h][g];
        return v.n ? `${S.pp(v.median)} <span class="muted small">/ ${S.pp(v.mean)}</span><br><span class="muted small">${v.n} names</span>` : '<span class="muted">–</span>'; })]), "hold-table");
  };

  // ---------- 6 (data ex16) exits after 6, 12 and 24 months: the long-only books and SPY and CSD over the same dates, one period at a time
  X.ex16 = (el, d, period) => {
    const R = d.runs[period];
    const NM = { long_focus: "Focus, long only", long_focus_watch: "Focus + Watch, long only", ew_all: "All spinoffs, equal weight", spy: "SPY (S&P 500 ETF)", csd: "CSD (spinoff ETF)" };
    const EX = { "6m": "Exit after 6 months", "12m": "Exit after 12 months (official)", "24m": "Exit after 24 months" };
    const body = d.exits.map(x => { const r = R[x];
      const head = `<tr class="grp${x === d.adopted ? " adopted" : ""}"><th colspan="5">${S.esc(EX[x])} <span class="muted small">· ${S.esc(S.date(r.first_day))} to ${S.esc(S.date(r.long_focus.end))}</span></th></tr>`;
      return head + [...d.books, ...d.benchmarks].map(k => { const m = r[k];
        return `<tr class="${d.benchmarks.includes(k) ? "bench" : ""}${x === d.adopted ? " adopted" : ""}"><td>${S.esc(NM[k])}</td><td class="num"><span class="${S.sgn(m.annualised_return)}">${S.pct(m.annualised_return)}</span></td>
          <td class="num">${S.pct(m.volatility)}</td><td class="num">${m.sharpe == null ? "–" : S.ratio(m.sharpe)}</td><td class="num">${S.pct(m.max_drawdown, 0)}</td></tr>`; }).join(""); }).join("");
    el.innerHTML = `<div class="table-wrap"><table class="hold-books"><thead><tr><th>Book or benchmark</th><th class="num">Return a year</th><th class="num">Volatility</th><th class="num">Sharpe</th><th class="num">Deepest fall</th></tr></thead><tbody>${body}</tbody></table></div>`;
  };

  // ---------- portfolio helpers (exhibits 9 to 13)
  const BOOK_STYLE = {
    long_focus: () => ({ c: S.css("--focus"), w: 2.4 }), long_focus_watch: () => ({ c: S.css("--watch-fill"), w: 2 }), ew_all: () => ({ c: ink2(), w: 1.6 }),
    ls_focus_avoid: () => ({ c: S.css("--avoid"), w: 2.2 }), ls_focuswatch_avoid: () => ({ c: S.css("--signal"), w: 1.8 }),
    spy: () => ({ c: ink(), w: 1.6, dash: "6 3" }), csd: () => ({ c: S.css("--p-design"), w: 1.6, dash: "2 3" }), ftls: () => ({ c: S.css("--navy"), w: 1.8, dash: "8 3 2 3" }),
    tbill: () => ({ c: ink3(), w: 1.4, dash: "1 3" })
  };
  X.BOOK_STYLE = BOOK_STYLE;
  // reader-facing names: long for legends and tables, short for chart labels
  const NAME = { long_focus: "Focus, long only", long_focus_watch: "Focus + Watch, long only", ew_all: "All spinoffs, equal weight", ls_focus_avoid: "Long Focus, short Avoid",
    ls_focuswatch_avoid: "Long Focus + Watch, short Avoid", spy: "SPY (S&P 500 ETF)", csd: "CSD (spinoff ETF)", ftls: "FTLS (long-short equity ETF)", tbill: "3-month T-bills" };
  const SHORT = { long_focus: "Focus", long_focus_watch: "Focus + Watch", ew_all: "All spinoffs", ls_focus_avoid: "Long Focus / short Avoid", ls_focuswatch_avoid: "Long F+W / short Avoid",
    spy: "SPY", csd: "CSD", ftls: "FTLS", tbill: "T-bills" };
  const TINY = { ...SHORT, long_focus_watch: "F+W", ew_all: "All", ls_focus_avoid: "LS Focus", ls_focuswatch_avoid: "LS F+W" };
  const LONG_ONLY = ["long_focus", "long_focus_watch", "ew_all", "spy", "csd"], LONG_SHORT = ["ls_focus_avoid", "ls_focuswatch_avoid", "ftls", "tbill"];
  const levels = monthly => {           // month-end index, starting at 1 at the start of the first month with a return
    const out = []; let lv = 1, started = false;
    for (const m of monthly) {
      const r = m[1];
      if (r == null) { if (started) out.push({ d: S.monthEnd(m[0]), v: lv }); continue; }
      if (!started) { const d0 = new Date(Date.UTC(+m[0].slice(0, 4), +m[0].slice(5, 7) - 1, 1)); out.push({ d: d0, v: 1 }); started = true; }
      lv *= 1 + r; out.push({ d: S.monthEnd(m[0]), v: lv });
    }
    return out;
  };
  const drawdowns = lv => { let pk = -Infinity; return lv.map(p => { pk = Math.max(pk, p.v); return { d: p.d, dd: p.v / pk - 1 }; }); };
  X.levels = levels;
  const series = (P, k) => P.books[k] ? P.books[k].monthly : P.benchmarks[k].monthly;
  const met = (P, k, w = "since_inception") => (P.books[k] || P.benchmarks[k]).metrics[w];
  const grew = (P, k) => { const m = met(P, k); if (m && m.cumulative_return != null) return 1 + m.cumulative_return; const l = levels(series(P, k)); return l.length ? l[l.length - 1].v : null; };  // stored cumulative return
  const firstMonth = (P, k) => { const m = series(P, k).find(x => x[1] != null); return m ? m[0] : null; };
  const monthName = m => m ? new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "–";
  const $100 = v => S.usd100(v);

  const growthChart = (el, P, keys, labelKeys, from) => {       // from: "YYYY-MM", the first month of the comparison (every line starts at $100 there)
    const rows = keys.flatMap(k => levels(series(P, k).filter(m => !from || m[0] >= from)).map(p => ({ k, d: p.d, v: 100 * p.v })));
    S.chart(el, w => Plot.plot({
      width: w, height: S.small(w) ? 280 : 330, marginLeft: 50, marginRight: S.small(w) ? 12 : 64, style: S.plotStyle(),
      x: { type: "utc", label: null }, y: { type: "log", label: "↑ Value of $100 (log scale)", grid: true, tickFormat: v => "$" + Math.round(v).toLocaleString("en-US") },
      marks: [
        Plot.ruleY([100], { stroke: ink2() }),
        ...keys.map(k => { const s = BOOK_STYLE[k](); return Plot.lineY(rows.filter(r => r.k === k), { x: "d", y: "v", stroke: s.c, strokeWidth: s.w, strokeDasharray: s.dash }); }),
        S.small(w) ? null : Plot.text(labelKeys.map(k => { const l = rows.filter(r => r.k === k); return l[l.length - 1] && { k, ...l[l.length - 1] }; }).filter(Boolean),
          { x: "d", y: "v", text: r => $100(r.v / 100), dx: 5, textAnchor: "start", fill: ink(), fontSize: 10.5, fontWeight: 600 }),
        Plot.tip(rows, Plot.pointer({ x: "d", y: "v", title: r => `${NAME[r.k]}\n${r.d.toISOString().slice(0, 7)}: ${$100(r.v / 100)}` }))
      ]
    }));
  };
  const styleLeg = keys => keys.map(k => { const s = BOOK_STYLE[k](); return [s.c, NAME[k], s.dash ? "dash" : "line"]; });

  // 7a: long-only books against SPY and CSD
  X.ex9 = (el, P, legEl, titleEl, noteEl) => {
    leg(legEl, styleLeg(LONG_ONLY));
    const f = grew(P, "long_focus"), s = grew(P, "spy"), c = grew(P, "csd"), fw = grew(P, "long_focus_watch");
    if (titleEl) titleEl.textContent = P.key === "full"
      ? `Over 2010–2026, a spinoff book that excluded red-flagged names grew $100 to ${$100(fw)}, against ${$100(s)} for SPY and ${$100(c)} for the spinoff ETF CSD, with more risk`
      : `Growth of $100: the Focus book ended at ${$100(f)} and Focus + Watch at ${$100(fw)}, against ${$100(s)} for SPY and ${$100(c)} for CSD`;
    if (noteEl) noteEl.textContent = P.key === "full"
      ? `Focus + Watch holds every score but Avoid; Focus alone ended at ${$100(f)}. Volatility ${S.pct(met(P, "long_focus_watch").volatility)} against ${S.pct(met(P, "spy").volatility)} for SPY; deepest fall ${S.pct(met(P, "long_focus_watch").max_drawdown, 0)} against ${S.pct(met(P, "spy").max_drawdown, 0)}. The Focus + Watch book was added after the first design-sample results were seen.`
      : "";
    growthChart(el, P, LONG_ONLY, ["long_focus", "long_focus_watch", "spy"]);
  };
  // long-short books against FTLS and T-bills. Full record: the comparison starts in FTLS's first full month (October 2014), every line at $100
  // there (P.ftls_window, chained in spinoff/site/publication.py from the stored monthly returns), so FTLS is compared like with like.
  X.ex9b = (el, P, legEl, titleEl, noteEl) => {
    leg(legEl, styleLeg(LONG_SHORT));
    const fw = P.ftls_window;
    if (fw) {
      const g = fw.growth;
      if (titleEl) titleEl.textContent = `From ${monthName(fw.from)}, when FTLS starts: $100 in long Focus / short Avoid became ${$100(g.ls_focus_avoid)} and in long Focus + Watch / short Avoid ${$100(g.ls_focuswatch_avoid)}, against ${$100(g.ftls)} in FTLS and ${$100(g.tbill)} in T-bills`;
      if (noteEl) noteEl.textContent = `FTLS began trading in ${monthName(fw.from)}, so this comparison starts there: every line starts at $100 at the beginning of that month. ` + (P.key === "full"
        ? "The long-short books’ earlier record is in the earlier-holdout tab, the performance table and the drawdown exhibit."
        : "The long-short books’ record before that month is in the performance table and the drawdown exhibit.");
      growthChart(el, P, LONG_SHORT, ["ls_focus_avoid", "ls_focuswatch_avoid", "ftls"], fw.from);
      return;
    }
    const a = grew(P, "ls_focus_avoid"), b = grew(P, "ls_focuswatch_avoid"), t = grew(P, "tbill");
    if (titleEl) titleEl.textContent = `Growth of $100: long Focus / short Avoid ended at ${$100(a)} and long Focus + Watch / short Avoid at ${$100(b)}; T-bills ${$100(t)}`;
    const f0 = firstMonth(P, "ftls"), p0 = firstMonth(P, "ls_focus_avoid");
    if (noteEl) noteEl.textContent = `FTLS starts in ${monthName(f0)}, its first full month of trading${f0 && p0 && f0 > p0 ? ", so its line starts at $100 there" : ""}; $100 in FTLS became ${$100(grew(P, "ftls"))} by the end of the period.`;
    growthChart(el, P, LONG_SHORT, ["ls_focus_avoid", "ls_focuswatch_avoid", "ftls"]);
  };

  // 8: risk against return; labels pushed apart so none overlaps another
  X.ex10 = (el, P, titleEl) => {
    const keys = [...LONG_ONLY.slice(0, 3), "ls_focus_avoid", "ls_focuswatch_avoid", "spy", "csd", "ftls"];
    const pts = keys.map(k => ({ k, ...met(P, k), book: !!P.books[k] })).filter(p => p.volatility != null && p.annualised_return != null);
    const spy = pts.find(p => p.k === "spy");
    if (titleEl && spy) {
      const books = pts.filter(p => p.book);
      const all = books.every(p => p.volatility > spy.volatility && (p.sharpe ?? -9) < spy.sharpe);
      titleEl.textContent = all ? "Every book took more risk than SPY and earned a lower Sharpe ratio"
        : `${books.filter(p => (p.sharpe ?? -9) < spy.sharpe).length} of ${books.length} books earned a lower Sharpe ratio than SPY`;
    }
    S.chart(el, w => {
      const small = S.small(w), H = small ? 470 : 440, mL = 52, mR = 16, mT = 18, mB = 26, fs = small ? 10 : 10.5;
      const vmax = Math.max(...pts.map(p => p.volatility)), rmin = Math.min(0, ...pts.map(p => p.annualised_return)), rmax = Math.max(...pts.map(p => p.annualised_return));
      const pad = (rmax - rmin) * 0.1;
      const xd = [0, vmax * 1.08], yd = [rmin - pad, rmax + pad];
      const sx = v => mL + (v - xd[0]) / (xd[1] - xd[0]) * (w - mL - mR), sy = v => H - mB - (v - yd[0]) / (yd[1] - yd[0]) * (H - mT - mB);
      const iy = py => yd[0] + (H - mB - py) / (H - mT - mB) * (yd[1] - yd[0]);
      // place each label beside its point, then push overlapping labels apart vertically (greedy, top to bottom, then back up if pushed off)
      const lab = pts.map(p => { const text = `${(small ? TINY : SHORT)[p.k]} · S ${p.sharpe != null ? S.ratio(p.sharpe) : "–"}`, tw = text.length * fs * 0.56, px = sx(p.volatility);
        const right = px + 8 + tw <= w - mR; return { p, text, tw, px, py: sy(p.annualised_return), right, x0: right ? px + 8 : px - 8 - tw, x1: right ? px + 8 + tw : px - 8, y: sy(p.annualised_return) }; })
        .sort((a, b) => a.y - b.y);
      const gap = fs + 3, clash = (a, b) => a.x0 < b.x1 + 4 && b.x0 < a.x1 + 4;
      for (let pass = 0; pass < 4; pass++) {
        lab.forEach((a, i) => { for (let j = 0; j < i; j++) { const b = lab[j]; if (clash(a, b) && a.y - b.y < gap) a.y = b.y + gap; } });
        const lo = H - mB - 4; lab.slice().reverse().forEach((a, i, r) => { if (a.y > lo) a.y = lo; for (let j = 0; j < i; j++) { const b = r[j]; if (clash(a, b) && b.y - a.y < gap) a.y = b.y - gap; } });
        lab.sort((a, b) => a.y - b.y);
      }
      const L = lab.map(a => ({ ...a.p, text: a.text, right: a.right, ly: iy(a.y), moved: Math.abs(a.y - a.py) > 3 }));
      return withXTitle(Plot.plot({
        width: w, height: H, marginLeft: mL, marginRight: mR, marginTop: mT, marginBottom: mB, style: S.plotStyle(),
        x: { domain: xd, label: null, tickFormat: v => Math.round(v * 100) + "%", grid: true },
        y: { domain: yd, label: "↑ Annualised return", tickFormat: v => Math.round(v * 100) + "%", grid: true },
        marks: [
          Plot.ruleY([0], { stroke: ink2() }),
          Plot.link(L.filter(l => l.moved), { x1: "volatility", y1: "annualised_return", x2: "volatility", y2: "ly", stroke: ink3(), strokeWidth: 0.8 }),
          ...[["circle", p => p.book && !p.k.startsWith("ls_")], ["square", p => p.k.startsWith("ls_")], ["diamond", p => !p.book]].map(([symbol, f]) =>
            Plot.dot(pts.filter(f), { x: "volatility", y: "annualised_return", r: 6, symbol, fill: p => BOOK_STYLE[p.k]().c, stroke: S.css("--surface"), strokeWidth: 1.5 })),
          Plot.text(L.filter(l => l.right), { x: "volatility", y: "ly", text: "text", dx: 8, textAnchor: "start", fontSize: fs, fill: ink(), fontWeight: 600 }),
          Plot.text(L.filter(l => !l.right), { x: "volatility", y: "ly", text: "text", dx: -8, textAnchor: "end", fontSize: fs, fill: ink(), fontWeight: 600 }),
          Plot.tip(pts, Plot.pointer({ x: "volatility", y: "annualised_return", title: p => `${NAME[p.k]}\nReturn ${S.pct(p.annualised_return)} a year · volatility ${S.pct(p.volatility)}\nSharpe ${S.ratio(p.sharpe)} · deepest fall ${S.pct(p.max_drawdown, 0)} · $100 became ${$100(1 + p.cumulative_return)}` }))
        ]
      }), "Volatility (annualised)");
    });
  };

  // 9a / 9b: annualised returns by window, risk, and what $100 became
  const WINS = [["1y", "1 year"], ["3y", "3 years"], ["5y", "5 years"], ["since_inception", "Since start"]];
  const perfTable = (P, keys, nBooks) => {
    const cell = (k, w) => { const m = (P.books[k] || P.benchmarks[k]).metrics[w]; if (!m) return '<span class="muted">n/a</span>'; const v = m.annualised_return ?? m.cumulative_return; return v == null ? "–" : `<span class="${S.sgn(v)}">${S.pct(v)}</span>`; };
    const rows = keys.map(k => [`<span style="display:inline-block;width:10px;height:3px;background:${BOOK_STYLE[k]().c};vertical-align:middle;margin-right:6px"></span>${S.esc(NAME[k])}${P.books[k] && P.books[k].added_after ? " †" : ""}`,
      ...WINS.map(([w]) => cell(k, w)), S.pct(met(P, k).volatility), met(P, k).sharpe == null ? '<span class="muted" title="Not defined: T-bills are the risk-free rate the Sharpe ratio subtracts">n/a</span>' : S.ratio(met(P, k).sharpe),
      S.pct(met(P, k).max_drawdown, 0), met(P, k).cumulative_return == null ? "–" : $100(1 + met(P, k).cumulative_return)]);
    return table(["Book or benchmark", ...WINS.map(w => "#" + w[1]), "#Volatility", "#Sharpe", "#Deepest fall", "#$100 became"],
      rows.slice(0, nBooks).concat([[`<b>Benchmarks</b>`, "", "", "", "", "", "", "", ""]], rows.slice(nBooks)));
  };
  X.ex11 = (elA, elB, P, detEl) => {
    elA.innerHTML = perfTable(P, LONG_ONLY, 3);
    elB.innerHTML = perfTable(P, LONG_SHORT, 2);
    if (detEl) {
      const win = P.books.long_focus.windows;
      detEl.innerHTML = `<p>Annualised return over each window ending on the last date (cumulative where the period is shorter than a year); volatility, Sharpe ratio (over 3-month T-bills), deepest fall from a peak and what $100 became, from the start of the period. “n/a” = the period is shorter than the window; T-bills have no Sharpe ratio because they are the risk-free rate. FTLS figures start in ${monthName(firstMonth(P, "ftls"))}, its first full month. † Added after the first design-sample results were seen.</p>` +
        table(["Window", "From", "To"], WINS.filter(([w]) => win[w]).map(([w, l]) => [l, S.date(win[w].start), S.date(win[w].end)]));
    }
  };

  // 10: holdings over time
  X.ex13 = (el, P, legEl, titleEl) => {
    const keys = ["long_focus", "long_focus_watch"];
    leg(legEl, [...keys.map(k => [BOOK_STYLE[k]().c, NAME[k], "line"]), [S.css("--avoid"), "Avoid shorts (long-short book)", "dash"]]);
    const rows = keys.flatMap(k => P.books[k].monthly.map(m => ({ k, d: S.monthEnd(m[0]), n: m[2] })));
    const shorts = P.books.ls_focus_avoid.monthly.map(m => ({ k: "short", d: S.monthEnd(m[0]), n: m[3] }));
    const med = k => { const a = P.books[k].monthly.map(m => m[2]).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : 0; };
    if (titleEl) titleEl.textContent = `Holdings over time: the Focus book held a median of ${med("long_focus")} stock${med("long_focus") === 1 ? "" : "s"}; Focus + Watch held ${med("long_focus_watch")}`;
    S.chart(el, w => Plot.plot({
      width: w, height: 240, marginLeft: 36, style: S.plotStyle(),
      x: { type: "utc", label: null }, y: { label: "↑ Positions at month-end", grid: true },
      marks: [
        Plot.ruleY([5], { stroke: ink3(), strokeDasharray: "3 3" }),
        Plot.text([5], { y: v => v, frameAnchor: "right", text: () => "5 positions", dy: -7, fill: ink3(), fontSize: 10 }),
        Plot.areaY(rows.filter(r => r.k === "long_focus_watch"), { x: "d", y: "n", curve: "step-after", fill: BOOK_STYLE.long_focus_watch().c, fillOpacity: 0.15 }),
        ...keys.map(k => Plot.lineY(rows.filter(r => r.k === k), { x: "d", y: "n", curve: "step-after", stroke: BOOK_STYLE[k]().c, strokeWidth: BOOK_STYLE[k]().w })),
        Plot.lineY(shorts, { x: "d", y: "n", curve: "step-after", stroke: S.css("--avoid"), strokeWidth: 1.2, strokeDasharray: "3 2" }),
        Plot.ruleY([0], { stroke: ink2() }),
        Plot.tip(rows, Plot.pointerX({ x: "d", y: "n", title: r => `${NAME[r.k]}\n${r.d.toISOString().slice(0, 7)}: ${r.n} positions` }))
      ]
    }));
  };

  // 11: drawdowns of every strategy over the full record (independent of the period tabs), SPY for reference
  X.ex12 = (el, P, legEl, titleEl) => {
    const keys = ["long_focus", "long_focus_watch", "ew_all", "ls_focus_avoid", "ls_focuswatch_avoid", "spy"];
    leg(legEl, styleLeg(keys));
    const rows = keys.flatMap(k => drawdowns(levels(series(P, k))).map(p => ({ k, ...p })));
    if (titleEl) {
      const mx = k => Math.min(...rows.filter(r => r.k === k).map(r => r.dd));
      titleEl.textContent = `Drawdowns, 2010–2026: long-short books fell up to ${Math.round(-mx("ls_focus_avoid") * 100)}% from their peak; long-only books up to ${Math.round(-Math.min(mx("long_focus"), mx("long_focus_watch"), mx("ew_all")) * 100)}%, against ${Math.round(-mx("spy") * 100)}% for SPY`;
    }
    S.chart(el, w => Plot.plot({
      width: w, height: 300, marginLeft: 44, style: S.plotStyle(),
      x: { type: "utc", label: null }, y: { label: "↑ Fall from previous peak", tickFormat: v => Math.round(v * 100) + "%", grid: true, domain: [-1, 0.02] },
      marks: [
        ...keys.map(k => { const s = BOOK_STYLE[k](); return Plot.lineY(rows.filter(r => r.k === k), { x: "d", y: "dd", stroke: s.c, strokeWidth: Math.min(s.w, 1.8), strokeDasharray: s.dash }); }),
        Plot.ruleY([0], { stroke: ink2() }),
        Plot.tip(rows, Plot.pointer({ x: "d", y: "dd", title: r => `${NAME[r.k]}\n${r.d.toISOString().slice(0, 7)}: ${S.pct(r.dd, 0)}` }))
      ]
    }));
  };

  // ---------- Live now (data ex14): cards and the calendar of when the answers arrive
  const short = s => String(s || "").replace(/,? Inc\.?$/, "").trim();
  X.live = (cardsEl, calEl, notesEl, d) => {
    const nm = Object.fromEntries(d.names.map(n => [n.ticker, short(n.name) || n.ticker]));
    const first12 = t => (d.events.find(e => e.ticker === t && e.what.startsWith("12-month")) || {}).date;
    cardsEl.innerHTML = d.names.map(n => {
      const corr = (n.corrections || []).length ? `<div class="meta">First recorded as ${W(n.tier_recorded)}; corrected the same day to ${W(n.tier_current)} once missing figures were read from the filing’s own tables. Both entries are kept.</div>` : "";
      const status = n.recorded
        ? S.esc(n.recorded.text).replace(/^Upcoming/, "<b>Upcoming</b>")
        : n.provisional
        ? `<b>Upcoming</b> · Form 10 filed ${S.date(n.filing_date)}. Provisional score; the official score is recorded on the first trading day.`
        : `<b>Listed</b> ${S.date(n.first_trading_day)} · scored at listing and recorded · first 12-month result ${S.esc(monthName((first12(n.ticker) || "").slice(0, 7)))} (estimate)`;
      return `<a class="lcard" href="report.html#${encodeURIComponent(n.ticker)}"><div class="top"><span><b>${S.esc(short(n.name) || n.ticker)}</b>${n.provisional ? "" : ` <span class="tk">${S.esc(n.ticker)}</span>`}</span>${S.pill(n.tier_current)}</div>
        <div class="meta">Spun off from ${S.esc(short(n.parent) || "–")}</div><div class="meta">${status}</div>${corr}</a>`;
    }).join("");
    const today = d.as_of;
    const ev = [...d.events];
    const idx = ev.findIndex(e => e.date > today);
    ev.splice(idx < 0 ? ev.length : idx, 0, { date: today, what: "Today (data as of)", today: true });
    calEl.innerHTML = ev.map(e => `<li class="${e.done ? "done" : ""}${e.today ? " today" : ""}"><span class="d">${S.esc(S.date(e.date))}${e.estimated && !e.done ? " *" : ""}</span><span class="m"></span><span>${e.ticker ? `<span class="tk">${S.esc(nm[e.ticker] || e.ticker)}</span>` : ""}${S.esc(e.what)}</span></li>`).join("");
    if (notesEl) notesEl.innerHTML = notes(["* estimated date.", ...d.notes]);
  };
})();
