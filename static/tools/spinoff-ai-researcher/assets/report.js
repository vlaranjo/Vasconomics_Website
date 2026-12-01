/* One spinoff's report (report.html#ID): read from the static data pack, never computed here. Three report sources share one shape:
   design-sample names (data/reports), live names (data/reports, ledger or provisional) and earlier-holdout names (data/holdout/reports).
   The public build publishes each report as its plain-language copy (spinoff/site/public_report.py): fact names, reasons and notes arrive
   in plain words, and the "About this report" panel reads its `about` block. Keep public_report.rendered_strings() in step with this file. */
(function () {
  "use strict";
  const S = window.SR, $ = S.$;
  const STATE = { fired: "found", clear: "clear", unknown: "not decided", pending: "pending" };
  const KIND = { severe: "Severe red flag", elevated: "Moderate red flag", quality: "Quality factor", information: "Information", moderate: "Moderate red flag", positive: "Quality factor" };
  const W = S.tierWord;
  // the failure definition in plain words (the stored records carry the specification's own wording, with its amendment numbers)
  const FAIL_DEF = "A failure is a bankruptcy filing, or a delisting or deregistration of the shares not explained by an acquisition or a move to another exchange, within three years of the first trading day (or of the information statement's filing date where no first trading day is confirmed)";
  const FACT = { spinco_revenue: "Spinoff revenue", parent_revenue_pre: "Parent revenue", spinco_ebitda: "EBITDA", pro_forma_total_debt: "Pro forma debt", pro_forma_cash: "Pro forma cash",
    cash_distribution_to_parent: "Cash paid to parent", shares_outstanding_post: "Shares after spin", net_income: "Net income", cfo: "Operating cash flow", total_assets: "Total assets",
    capex: "Capital expenditure", revenue_growth_2y: "Revenue growth, 2 years", ceo_from_parent_division: "CEO from parent division", insider_ownership_pct: "Insider ownership",
    founders_grant_pct: "Founders' grant", takeover_defences_count: "Takeover defences", takeover_defenses_count: "Takeover defences", dual_class_or_controlled: "Dual class or controlled",
    stated_rationale: "Stated rationale", tsa_dependence: "Parent dependence", activist_involvement: "Activist involvement", going_concern_or_material_weakness: "Going concern / material weakness",
    tax_treatment: "Tax treatment" };
  const val = f => { if (f.value == null || f.value === "") return `<span class="muted">${S.esc(f.status === "ok" ? "–" : String(f.status || "–").replace(/_/g, " "))}</span>`;
    const v = typeof f.value === "number" ? f.value.toLocaleString("en-US") : Array.isArray(f.value) ? f.value.join(", ") : String(f.value); return S.esc(v) + (f.unit ? ` <span class="muted small">${S.esc(f.unit)}</span>` : ""); };
  const quote = e => e && e.quote ? `<blockquote><span class="qt">“${S.esc(e.quote)}”</span>${e.section ? `<span class="sec">${S.esc(e.section)}</span>` : ""}</blockquote>` : "";

  function periodOf(rep, row) {
    if (rep.period === "holdout" || rep.source === "holdout") return { p: rep.cohort === "supplement" ? "holdout_supp" : "holdout", label: rep.cohort === "supplement" ? "Earlier holdout 2010–2014, found by a second search" : "Earlier holdout 2010–2014",
      what: "The rules were locked before this filing was read; the score was recorded and sealed before any outcome was fetched." };
    if (rep.source === "panel") return { p: "design", label: "Design sample 2015–2026", what: "The rules were built on these spinoffs, by people who had seen earlier results on them. Read the score as a description, not a test." };
    if (rep.source === "prelisting") return { p: "live", label: "Live: upcoming (recorded before listing)", what: (rep.recorded || {}).text || "Scored from the Form 10 before listing and recorded. Returns will be measured from the first trading day." };
    if (rep.source === "provisional") return { p: "live", label: "Live: upcoming (provisional)", what: "Scored from the Form 10 before listing. The official score is recorded on the first trading day." };
    return { p: "live", label: "Live, from 15 Oct 2026", what: "Scored after the screen was locked and recorded in a sealed ledger before any outcome existed: a clean test." };
  }

  function verdictPanel(rep) {
    const sc = rep.screen || {}, rf = rep.red_flag_status || {};
    const vo = rep.verdict_original, vc = rep.verdict_current;
    const corr = vo && vc && vo.tier !== vc.tier ? `<div class="flag-note">Recorded as <b>${S.esc(W(vo.tier))}</b> (net ${vo.net_score}, ${Math.round(vo.coverage * 100)}% of facts found) on the day it was scored; the current score is <b>${S.esc(W(vc.tier))}</b> after a correction that read missing figures from the filing's own tables. The first entry stays the official record.</div>` : "";
    const tier = (vc && vc.tier) || sc.tier;
    return `<section class="panel verdict"><h2>Score</h2>
      <div style="display:flex;gap:14px;align-items:baseline;flex-wrap:wrap"><span class="big t-${S.esc(tier || "NA")}">${S.esc(tier || "–")}</span>
      <span class="pill ${({ SEVERE: "t-AVOID", ELEVATED: "t-WATCH", NONE_FOUND: "t-FOCUS" })[rf.status] || "t-NA"}">${S.esc(rf.label || "status –")}</span></div>
      ${sc.available === false ? `<p class="muted">${S.esc(sc.note || "No stored extraction for this name.")}</p>` : sc.detail === false ? `<p class="muted small">${S.esc(sc.note)}</p>` : `
      <div class="counts"><div><span class="v">${sc.n_severe ?? "–"}</span><span class="l">severe red flags</span></div><div><span class="v">${sc.n_moderate ?? "–"}</span><span class="l">moderate red flags</span></div><div><span class="v">${sc.n_positive ?? "–"}</span><span class="l">quality factors</span></div></div>
      <dl class="kv"><dt>Net score</dt><dd class="num">${sc.net_score ?? "–"}</dd><dt>Facts found</dt><dd class="num">${sc.coverage != null ? Math.round(sc.coverage * 100) + "%" : "–"}${sc.low_coverage ? " (low)" : ""}</dd>
      <dt>Screen</dt><dd>version ${S.esc(sc.spec_version || "1.0")}, rules locked</dd></dl>`}
      ${corr}
      <p class="small muted">Focus = research first; Watch = no strong signal either way; Avoid = red flags found: high risk, not "ignore". The red-flag status uses only facts whose source sentence was found in the filing; no AI rating is an input.</p></section>`;
  }

  function flagsPanel(rep) {
    const rf = rep.red_flag_status;
    if (!rf) return "";
    const checks = (rf.checks || []).filter(c => c.kind === "severe" || c.kind === "elevated");
    const found = checks.filter(c => c.state === "fired"), undec = checks.filter(c => c.state === "unknown" || c.state === "pending"), clear = checks.filter(c => c.state === "clear");
    const item = c => `<div class="check one"><div><h3>${S.esc(c.label)}<span class="state ${c.state}">${STATE[c.state] || c.state}</span></h3>
      <div class="rule">${S.esc(KIND[c.kind] || c.kind)} · ${S.esc(c.rule || "")}</div>
      ${(c.evidence || []).map(e => `<div class="small" style="margin-top:6px"><b>${S.esc(FACT[e.fact] || e.fact)}</b>: ${val(e)}</div>${quote(e)}`).join("")}
      ${c.state !== "fired" && c.state !== "clear" ? (c.inputs || []).filter(i => i.state !== "known").map(i => `<div class="small muted" style="margin-top:4px">${S.esc(i.input)}: ${S.esc(i.basis || "missing")}</div>`).join("") : ""}</div></div>`;
    const why = (rf.why_not_decided || []).length ? `<ul class="small">${rf.why_not_decided.map(w => `<li>${S.esc(w)}</li>`).join("")}</ul>` : "";
    return `<section class="panel"><h2>Red flags found</h2>
      ${found.length ? found.map(item).join("") : `<p>No severe or moderate red flag found.${rf.checks && rf.checks.length ? "" : " (Committed status only; detail not available.)"}</p>`}
      ${(rf.severe_found || []).length && !rf.checks.length ? `<p>Severe: ${rf.severe_found.join(", ")}; warnings: ${(rf.warning_found || []).join(", ") || "none"}.</p>` : ""}
    </section>
    <section class="panel"><h2>Unknowns: checks not decided</h2>
      ${undec.length ? undec.map(item).join("") : (rf.not_decided || []).length ? `<p>${S.esc(rf.not_decided.join(", "))}</p>` : "<p>Every red-flag check could be decided from the filing.</p>"}
      <p class="small muted">A check is not decided when the facts it needs are missing or their source sentence could not be found, or when the part of the filing that would contain them could not be read in full.</p>${!undec.length ? why : ""}
    </section>
    ${clear.length ? `<details class="panel more"><summary>Checks that came back clear (${clear.length})</summary><div class="body">${clear.map(c => `<div>${S.esc(c.label)}: <span class="pos">clear</span></div>`).join("")}</div></details>` : ""}`;
  }

  function rulesPanel(rep) {
    const tr = (rep.screen || {}).triggered || [];
    if (!tr.length) return "";
    return `<details class="panel more"><summary>The ${tr.length} screening factors triggered, with the filing’s own sentences</summary><div class="body">
      ${tr.map(t => `<div class="check one"><div><h3>${S.esc(t.label)} <span class="kind ${t.kind}">${S.esc(KIND[t.kind] || t.kind)}</span></h3>
        <div class="rule">Evidence strength ${S.esc(t.evidence_grade)}</div>
        ${(t.evidence || []).map(e => `<div class="small" style="margin-top:6px"><b>${S.esc(FACT[e.fact] || e.fact)}</b>: ${val(e)}${e.rationale ? ` <span class="muted">(${S.esc(e.rationale)})</span>` : ""}</div>${quote(e)}`).join("")}</div></div>`).join("")}</div></details>`;
  }

  function outcomePanel(rep, row) {
    const o = rep.outcomes;
    if (!o) return `<section class="panel"><h2>Outcome</h2><p>Not yet known. ${S.esc(rep.outcomes_note || (rep.provisional ? "The name has not started trading." : ""))}</p></section>`;
    const H = ["3m", "6m", "12m", "24m"].map(h => [h, o["horizon_" + h]]).filter(([, b]) => b);
    const bar = v => { if (v == null) return `<div class="track"><span class="zero"></span></div>`; const c = Math.max(-100, Math.min(100, v)); const w = Math.abs(c) / 2;
      return `<div class="track"><span class="zero"></span><i style="left:${c >= 0 ? 50 : 50 - w}%;width:${w}%;background:${c >= 0 ? S.css("--good") : S.css("--bad")}"></i></div>`; };
    const rows = H.map(([h, b]) => `<div class="outrow"><span>${h} <span class="muted small">${b.status === "ok" ? "" : S.esc(String(b.status || "").replace(/_/g, " "))}</span></span>${bar(b.excess_vs_spy_pp)}<span class="num ${S.sgn(b.excess_vs_spy_pp)}" style="text-align:right">${b.excess_vs_spy_pp == null ? "–" : S.ppn(b.excess_vs_spy_pp)}</span></div>`).join("");
    const f = o.failure_36m;
    const shown = f ? (f.amendment19 || f.corrected) : null;
    const fail = f ? `<div style="border-top:1px solid var(--line);padding-top:10px"><h3 style="font-size:0.95rem">Failure within three years</h3>
      <dl class="kv"><dt>Checked (shown)</dt><dd><b class="${shown.value === "yes" ? "neg" : ""}">${S.esc(shown.value)}</b>${shown.date ? `, ${S.esc(String(shown.kind || "").replace(/_/g, " "))} ${S.esc(S.date(shown.date))}` : ""}</dd>
      <dt>Automated reading</dt><dd>${S.esc(f.registered.value)}${f.registered.date ? `, ${S.esc(String(f.registered.kind || "").replace(/_/g, " "))} ${S.esc(S.date(f.registered.date))}` : ""}</dd>
      <dt>Window</dt><dd>${S.esc(S.date(f.anchor))} to ${S.esc(S.date(f.window_end))} (from the ${S.esc(f.anchor_basis === "day0" ? "first trading day" : "information statement's filing date")})</dd>
      ${f.acquired_date ? `<dt>Acquired</dt><dd>${S.esc(S.date(f.acquired_date))}</dd>` : ""}</dl>
      <p class="small muted">${S.esc(FAIL_DEF)}. An automated reading of SEC filings decided each case; after the results were seen, each failure was checked against the filing.${shown.value !== f.registered.value ? " The check changed this name’s outcome; the automated value stays on record." : ""}</p></div>` : "";
    const dv = row && row.period === "design" ? row.failure_36m_shown : null;
    const dWord = x => ({ yes: "yes", no: "no", unclassified: "unclear", open: "three years not yet passed" })[x] || x;
    const dfail = dv ? `<div style="border-top:1px solid var(--line);padding-top:10px"><h3 style="font-size:0.95rem">Failure within three years (design sample: the rules were built here)</h3>
      <dl class="kv"><dt>Checked (shown)</dt><dd><b class="${dv === "yes" ? "neg" : ""}">${S.esc(dWord(dv))}</b></dd>
      <dt>Automated reading</dt><dd>${S.esc(dWord(row.failure_36m_recorded || "–"))}</dd></dl>
      <p class="small muted">${S.esc(FAIL_DEF)}. Each automated finding was checked against the filing after the results were seen. A name whose three years have not passed is not counted.</p></div>` : "";
    const closed = o.running && (o.running.window_closed ?? o.running.trading_days >= 252);       // the name's day 0 to the as-of date: 252 trading days close the 12-month window
    const run = o.running ? `<p class="small">${closed ? "To date" : "Running"}, ${o.running.trading_days} trading days to ${S.esc(S.date(o.running.as_of))}: return ${S.pctS(o.running.return_pct / 100)}, vs SPY ${S.pp(o.running.excess_vs_spy_pp)}. ${closed ? "The 12-month window has closed; this is the return to date, and the official 12-month outcome is the one above." : "Not an outcome: the 12-month window has not closed."}</p>` : "";
    const matured = o.label_status_12m === "ok" || o.matured;
    return `<section class="panel"><h2>Outcome</h2>
      ${H.length ? `<p class="small muted">Excess return over SPY from the first close, percentage points${o.price_basis ? " · " + S.esc(o.price_basis) : ""}.</p>${rows}` : ""}
      ${run}${fail}${dfail}
      ${!matured && !o.running && !f ? `<p>${S.esc(o.official_outcomes || rep.outcomes_note || "Pending.")}</p>` : ""}
      ${rep.period === "holdout" && rep.size_class !== "in" ? `<p class="small muted">Size class: ${S.esc((rep.valuation || {}).size || rep.size_class)}.</p>` : ""}</section>`;
  }

  function factsPanel(rep) {
    const kf = (rep.key_facts || []).filter(f => f.value != null || f.quote);
    if (!kf.length) return "";
    return `<details class="panel more"><summary>Key facts from the filing (${kf.length}), each with its source sentence</summary><div class="body"><div class="table-wrap"><table class="facts"><tbody>
      ${kf.map(f => `<tr><td>${S.esc(FACT[f.fact] || f.fact)}</td><td>${val(f)}${f.period ? ` <span class="muted small">${S.esc(f.period)}</span>` : ""}${f.status && f.status !== "ok" ? ` <span class="muted small">(${S.esc(f.status)})</span>` : ""}${f.quote ? `<span class="q">“${S.esc(f.quote)}”</span>` : ""}</td></tr>`).join("")}</tbody></table></div></div></details>`;
  }

  function sidePanels(rep, per, row) {
    const v = rep.valuation || {}, i = rep.identity, ab = rep.about || {};
    const ftd = i.first_trading_day ? S.date(i.first_trading_day) : (row && row.listing === "upcoming" ? "upcoming (not yet listed)" : "not confirmed");
    return `<section class="panel"><h2>Period</h2><div>${S.periodChip(per.p, per.label)}</div><p class="small">${S.esc(per.what)}</p></section>
      <section class="panel"><h2>Company</h2><dl class="kv">
        <dt>Ticker</dt><dd class="mono">${S.esc(i.ticker || "–")}</dd><dt>Parent</dt><dd>${S.esc(i.parent || "–")}${i.parent_ticker ? ` (${S.esc(i.parent_ticker)})` : ""}</dd>
        ${i.registrant_name ? `<dt>SEC name</dt><dd>${S.esc(i.registrant_name)}</dd>` : ""}
        <dt>Form 10 filed</dt><dd>${S.esc(S.date(i.filing_date || (row && row.filing_date)))}</dd><dt>First trading day</dt><dd>${S.esc(ftd)}</dd>
        ${v.market_value_day0_musd != null ? `<dt>Market value at first close</dt><dd class="num">$${Math.round(v.market_value_day0_musd).toLocaleString("en-US")}m</dd>` : ""}
        ${v.size_label ? `<dt>Size</dt><dd class="small">${S.esc(v.size_label)}</dd>` : ""}
        ${i.sector ? `<dt>Sector</dt><dd class="small">${S.esc(i.sector)}</dd>` : ""}</dl>
        ${i.first_trading_day_note ? `<p class="small muted">${S.esc(i.first_trading_day_note)}</p>` : ""}</section>
      ${(rep.judgment || []).length ? `<details class="panel more"><summary>AI reading of the anonymised filing (opinion, 1 to 5)</summary><div class="body">${rep.judgment.map(j => `<div><b>${S.esc(j.dimension)}</b>: <span class="num">${j.score ?? "–"}</span><div class="small muted ai-text">${S.esc(j.rationale || "")}</div></div>`).join("")}
        <p class="small muted">Only two factors use these ratings: the parent’s motivation for the spinoff and management incentives. Company and people names are replaced in the anonymised copy (for example “executive 1”). The ratings may carry the model’s memory of the stock; see the memory check below.</p></div></details>` : ""}
      <details class="panel more"><summary>About this report</summary><div class="body"><dl class="kv small">
        <dt>Data</dt><dd>${S.esc(ab.sources || "–")}</dd>
        <dt>Facts extracted</dt><dd>${S.esc(ab.extracted ? S.date(ab.extracted) : "–")}</dd><dt>Model</dt><dd>${S.esc(ab.model || "–")}</dd>
        ${ab.memory ? `<dt>Memory check</dt><dd>${S.esc(ab.memory[0].toUpperCase() + ab.memory.slice(1))}.</dd>` : ""}</dl>
        ${(ab.undecided || []).length ? `<p class="small" style="margin-top:8px"><b>Checks that could not be decided</b></p><ul class="small">${ab.undecided.map(u => `<li><b>${S.esc(u.label)}</b>: ${S.esc(u.why.join("; "))}</li>`).join("")}</ul>`
          : `<p class="small" style="margin-top:8px">Every red-flag check could be decided from the filing.</p>`}</div></details>`;
  }

  async function main() {
    const id = decodeURIComponent(location.hash.slice(1));
    const app = $("#rep");
    let db;
    try { db = await S.json("data/publication/database.json"); } catch (e) { app.innerHTML = `<div class="empty" style="margin-top:32px">The database could not be loaded (${S.esc(e.message)}).</div>`; return; }
    const row = db.rows.find(r => r.id === id) || db.rows.find(r => (r.ticker || "").toUpperCase() === id.toUpperCase());
    if (!row) { app.innerHTML = `<div class="empty" style="margin-top:32px"><b>No spinoff with the id “${S.esc(id)}”.</b><br><a href="database.html">Search the database</a></div>`; return; }
    let rep;
    try { rep = await S.json("data/" + row.report); } catch (e) { app.innerHTML = `<div class="empty" style="margin-top:32px">The report could not be loaded (${S.esc(e.message)}).</div>`; return; }
    const per = periodOf(rep, row), i = rep.identity;
    document.title = `${i.name || row.name} – Spinoff Report`;
    app.innerHTML = `<div class="crumbs"><a href="database.html">Database</a> / ${S.esc(i.ticker || row.id)}</div>
      <div class="rep-head"><div><div class="tk">${S.esc(i.ticker || row.id)}</div><h1>${S.esc(i.name || row.name)}</h1>
        <div class="sub">${S.periodChip(per.p, per.label)}<span>from ${S.esc(i.parent || "–")}</span><span>${i.first_trading_day ? "listed " + S.esc(S.date(i.first_trading_day))
          : row.listing === "upcoming" ? "<b>Upcoming</b> · Form 10 filed " + S.esc(S.date(i.filing_date || row.filing_date)) : "Form 10 filed " + S.esc(S.date(i.filing_date))}</span></div></div>
        <div>${S.pill(((rep.verdict_current || {}).tier) || (rep.screen || {}).tier)}</div></div>
      ${rep.recorded ? `<div class="flag-note" style="margin-top:14px">${S.esc(rep.recorded.text)}</div>` : ""}
      ${rep.provisional ? `<div class="flag-note" style="margin-top:14px">${S.esc(rep.provisional.banner || "Provisional score before listing.")}</div>` : ""}
      <div class="rep-grid"><div class="col">${verdictPanel(rep)}${flagsPanel(rep)}${outcomePanel(rep, row)}${rulesPanel(rep)}${factsPanel(rep)}</div><div class="col">${sidePanels(rep, per, row)}</div></div>`;
  }
  window.addEventListener("hashchange", main);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main); else main();
})();
