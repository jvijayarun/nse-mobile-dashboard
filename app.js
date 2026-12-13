const state = {
  data: null,
  horizon: "10m",
  btSub: "monthly",
  ddcFilter: "ALL",
  search: "",
};

function fmtRs(val, showSign = false) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  const num = Number(val);
  const absStr = Math.round(Math.abs(num)).toLocaleString("en-IN");
  if (num < 0) return `-₹${absStr}`;
  if (showSign && num > 0) return `+₹${absStr}`;
  return `₹${absStr}`;
}

function fmtRsExact(val, showSign = false) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  const num = Number(val);
  const absStr = Math.abs(num).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (num < 0) return `-₹${absStr}`;
  if (showSign && num > 0) return `+₹${absStr}`;
  return `₹${absStr}`;
}

function fmtPct(val, showSign = true) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  const num = Number(val);
  const s = Math.abs(num).toFixed(2);
  if (num < 0) return `-${s}%`;
  if (showSign && num > 0) return `+${s}%`;
  return `${s}%`;
}

function fmtDate(iso) {
  if (!iso) return "—";
  const parts = String(iso).split("-");
  if (parts.length !== 3) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const m = months[Number(parts[1]) - 1] || parts[1];
  return `${parts[2]}-${m}-${parts[0]}`;
}

function signCls(val) {
  const n = Number(val || 0);
  if (n > 0) return "pos";
  if (n < 0) return "neg";
  return "";
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderLineChart(container, seriesList, height = 175) {
  if (!seriesList.length || !seriesList[0].points.length) {
    container.innerHTML = `<div class="muted" style="font-size:0.8rem;padding:12px 0;">Not enough data points yet.</div>`;
    return;
  }
  const w = 640;
  const h = height;
  const padL = 52;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const allVals = seriesList.flatMap((s) => s.points.map((p) => p.y));
  let minY = Math.min(...allVals);
  let maxY = Math.max(...allVals);
  if (Math.abs(maxY - minY) < 1e-6) {
    minY -= 1;
    maxY += 1;
  }
  const padY = (maxY - minY) * 0.08;
  minY -= padY;
  maxY += padY;

  const nPts = seriesList[0].points.length;
  const xPos = (idx) => padL + (nPts <= 1 ? 0 : (idx / (nPts - 1)) * (w - padL - padR));
  const yPos = (val) => padT + ((maxY - val) / (maxY - minY)) * (h - padT - padB);

  let gridSvg = "";
  for (let i = 0; i <= 3; i++) {
    const val = minY + ((maxY - minY) * i) / 3;
    const y = yPos(val).toFixed(1);
    gridSvg += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#233048" stroke-dasharray="3 3" />`;
    gridSvg += `<text x="${padL - 6}" y="${Number(y) + 3}" fill="#8b9bb4" font-size="10" text-anchor="end">${fmtRs(val, val < 0)}</text>`;
  }

  const zeroY = minY < 0 && maxY > 0 ? `<line x1="${padL}" y1="${yPos(0).toFixed(1)}" x2="${w - padR}" y2="${yPos(0).toFixed(1)}" stroke="#475569" stroke-width="1" />` : "";

  const pathsSvg = seriesList.map((s) => {
    const d = s.points
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${xPos(idx).toFixed(1)},${yPos(p.y).toFixed(1)}`)
      .join(" ");
    return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" stroke-linejoin="round" />`;
  }).join("");

  const firstLabel = fmtDate(seriesList[0].points[0].x);
  const lastLabel = fmtDate(seriesList[0].points[nPts - 1].x);
  const legendHtml = seriesList.map((s) => `<span><i class="legend-dot" style="background:${s.color}"></i>${esc(s.label)}</span>`).join("");

  container.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      ${gridSvg}
      ${zeroY}
      ${pathsSvg}
      <text x="${padL}" y="${h - 6}" fill="#8b9bb4" font-size="10">${esc(firstLabel)}</text>
      <text x="${w - padR}" y="${h - 6}" fill="#8b9bb4" font-size="10" text-anchor="end">${esc(lastLabel)}</text>
    </svg>
    <div class="chart-legend">${legendHtml}</div>
  `;
}

function renderEquityTab() {
  const eq = state.data.equity || {};
  const reg = eq.regime || {};
  const opt2 = eq.option2 || {};
  const opt3 = eq.option3 || {};

  // Regime strip
  const mktTimeShort = eq.market_time_ist ? eq.market_time_ist.replace(/^\d{2}-[A-Za-z]{3}-\d{4}\s+/, "") : "";
  document.getElementById("regimeStrip").innerHTML = `
    <div class="chip"><span class="muted">As Of:</span> <strong class="mono">${esc(fmtDate(reg.as_of_date))}${mktTimeShort ? ` @ ${esc(mktTimeShort)}` : ""}</strong></div>
    ${eq.fetched_at_ist ? `<div class="chip"><span class="muted">Fetched:</span> <strong class="mono">${esc(eq.fetched_at_ist)}</strong></div>` : ""}
    <div class="chip">
      <span>NIFTY ${esc((reg.nifty_close || 0).toLocaleString("en-IN"))}</span>
      <span class="badge ${reg.nifty_above_50dma ? "badge-green" : "badge-red"}">${reg.nifty_above_50dma ? "> 50-DMA" : "< 50-DMA"}</span>
    </div>
    <div class="chip">
      <span>GOLD ${esc(reg.gold_close)}</span>
      <span class="badge ${reg.gold_above_100dma ? "badge-green" : "badge-amber"}">${reg.gold_above_100dma ? "> 100-DMA" : "< 100-DMA"}</span>
    </div>
    <div class="chip">
      <span>Opt 2:</span>
      <span class="badge ${opt2.regime === "STOCKS" ? "badge-green" : "badge-amber"}">${esc(opt2.regime || "—")}</span>
    </div>
  `;

  // Hero portfolio MTM card
  const mtmCls = signCls(opt2.total_mtm_rs);
  document.getElementById("opt2Hero").innerHTML = `
    <div>
      <div class="hero-stat-label">Option 2 MTM (₹1L Model)</div>
      <div class="hero-stat-val num ${mtmCls}">${fmtRs(opt2.total_mtm_rs, true)} <span style="font-size:0.86rem;">(${fmtPct(opt2.total_mtm_pct)})</span></div>
      <div class="hero-stat-sub">Allocated: ${fmtRs(opt2.total_alloc_rs)}</div>
    </div>
    <div>
      <div class="hero-stat-label">Recommended Entry</div>
      <div class="hero-stat-val mono" style="font-size:0.98rem;">${esc(fmtDate(opt2.rec_date))}</div>
      <div class="hero-stat-sub">3:00 PM IST Fri Close-Window</div>
    </div>
    <div>
      <div class="hero-stat-label">Scheduled Exit / Rebalance</div>
      <div class="hero-stat-val mono" style="font-size:0.98rem;">${esc(fmtDate(opt2.next_rebalance_date))}</div>
      <div class="hero-stat-sub">Hold 7D till Fri 3:00 PM</div>
    </div>
    <div>
      <div class="hero-stat-label">Holdings Active</div>
      <div class="hero-stat-val num">${(opt2.picks || []).length} Positions</div>
      <div class="hero-stat-sub">${esc(opt2.allocation_pct_each || 6.67)}% equal-weight</div>
    </div>
  `;

  const latestPriceStamp = eq.market_time_ist || fmtDate(reg.as_of_date);
  const fetchedStamp = eq.fetched_at_ist || eq.generated_at_ist || "";
  const droppedPrev = opt2.dropped_prev_week && (opt2.dropped_prev_week.symbols || []).length
    ? ` · Exits vs ${fmtDate(opt2.dropped_prev_week.from_date)} (SELL): ${opt2.dropped_prev_week.symbols.join(", ")}`
    : "";
  document.getElementById("opt2Meta").textContent =
    `Initiated ${fmtDate(opt2.rec_date)} @ 3:00 PM IST · Latest price: ${latestPriceStamp}${fetchedStamp ? ` · Fetched: ${fetchedStamp}` : ""}${droppedPrev}`;

  const q = state.search.trim().toUpperCase();
  const picks = (opt2.picks || []).filter((p) => !q || p.symbol.toUpperCase().includes(q));
  const keepCnt = picks.filter((p) => (p.action || "KEEP") === "KEEP").length;
  const sellCnt = picks.filter((p) => p.action === "SELL").length;
  const carryCnt = picks.filter((p) => p.origin === "CARRY").length;
  const newCnt = picks.filter((p) => p.origin === "NEW").length;

  const originBadgeHtml = (p) => {
    if (p.origin === "NEW") return `<span class="badge badge-blue">NEW</span>`;
    if (p.origin === "CARRY") return `<span class="badge badge-amber">CARRY-OVER</span>`;
    if (p.origin === "HEDGE") return `<span class="badge badge-amber">HEDGE</span>`;
    return "";
  };

  // Mobile cards list
  const mobEl = document.getElementById("opt2MobileList");
  if (!picks.length) {
    mobEl.innerHTML = `<div class="muted" style="padding:10px 0;">No matching Option 2 positions.</div>`;
  } else {
    mobEl.innerHTML =
      picks.map((p) => {
        const act = p.action || "KEEP";
        const actCls = act === "SELL" ? "badge-red" : "badge-green";
        const actReason = p.action_reason ? `<span class="muted" style="font-size:0.7rem;">${esc(p.action_reason)}</span>` : "";
        return `
        <div class="pick-row-card" onclick="this.classList.toggle('open')">
          <div class="pick-row-top">
            <div>
              <div class="pick-sym-wrap">
                <span class="pick-rank mono">#${p.rank}</span>
                <span class="pick-sym">${esc(p.symbol)}</span>
                ${originBadgeHtml(p)}
                <span class="badge ${actCls}">${esc(act)}</span>
                <span class="badge badge-blue">${fmtPct(p.score_pct)}</span>
              </div>
              <div class="pick-prices num">
                Rec ₹${esc(p.rec_price)} (${esc(fmtDate(p.rec_date))}) &rarr; ₹${esc(p.close)}${p.price_time_ist ? ` <span style="opacity:0.75;">(${esc(p.price_time_ist)} IST)</span>` : ""}${actReason ? ` · ${actReason}` : ""}
              </div>
            </div>
            <div class="pick-mtm-col num">
              <div class="pick-mtm-rs ${signCls(p.mtm_rs)}">${fmtRs(p.mtm_rs, true)}</div>
              <div class="pick-mtm-pct ${signCls(p.mtm_pct)}">${fmtPct(p.mtm_pct)}</div>
            </div>
          </div>
          <div class="pick-extra num">
            <span>20D: ${fmtPct(p.r20_pct)}</span>
            <span>60D: ${fmtPct(p.r60_pct)}</span>
            <span>120D: ${fmtPct(p.r120_pct)}</span>
            <span>Alloc: ${fmtRs(p.alloc_rs)}</span>
          </div>
        </div>
      `;
      }).join("") +
      `
      <div class="mobile-total-bar num">
        <span>Total Option 2 P&amp;L (${keepCnt} Keep · ${sellCnt} Sell · ${carryCnt} Carry · ${newCnt} New)</span>
        <span class="${mtmCls}">${fmtRs(opt2.total_mtm_rs, true)} (${fmtPct(opt2.total_mtm_pct)})</span>
      </div>`;
  }

  // Desktop table
  document.getElementById("opt2TableBody").innerHTML = picks.map((p) => {
    const act = p.action || "KEEP";
    const actCls = act === "SELL" ? "badge-red" : "badge-green";
    return `
    <tr>
      <td class="mono muted">${p.rank}</td>
      <td>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong>${esc(p.symbol)}</strong>
          ${originBadgeHtml(p)}
        </div>
      </td>
      <td class="num">₹${esc(p.fri_close ?? p.rec_price)} <span class="muted" style="font-size:0.72rem;">(${esc(fmtDate(p.rec_date))})</span></td>
      <td class="num">₹${esc(p.rec_price)} <span class="muted" style="font-size:0.72rem;">(3 PM)</span></td>
      <td class="num">₹${esc(p.close)}${p.price_time_ist ? ` <span class="muted" style="font-size:0.71rem;">(${esc(p.price_time_ist)})</span>` : ""}</td>
      <td class="num ${signCls(p.mtm_rs)}"><strong>${fmtRs(p.mtm_rs, true)}</strong> <span style="font-size:0.74rem;">(${fmtPct(p.mtm_pct)})</span></td>
      <td>
        <span class="badge ${actCls}">${esc(act)}</span>
        ${p.action_reason ? `<div class="muted" style="font-size:0.69rem;margin-top:2px;">${esc(p.action_reason)}</div>` : ""}
      </td>
      <td class="num pos">${fmtPct(p.score_pct)}</td>
      <td class="num muted">${fmtPct(p.r20_pct)} / ${fmtPct(p.r60_pct)} / ${fmtPct(p.r120_pct)}</td>
    </tr>
  `;
  }).join("");

  document.getElementById("opt2TableFoot").innerHTML = `
    <tr>
      <td colspan="2">Total Portfolio P&amp;L (${fmtRs(opt2.total_alloc_rs)})</td>
      <td class="num" colspan="3">Initiated: ${esc(fmtDate(opt2.rec_date))} @ 3:00 PM · ${carryCnt} Carry · ${newCnt} New</td>
      <td class="num ${mtmCls}">${fmtRs(opt2.total_mtm_rs, true)} (${fmtPct(opt2.total_mtm_pct)})</td>
      <td style="font-size:0.74rem;">${keepCnt} Keep · ${sellCnt} Sell</td>
      <td colspan="2"></td>
    </tr>
  `;

  // ₹50,000 Buffer Mid-Week Momentum Alerts
  const buf = eq.buffer_alerts || { buffer_capital_rs: 50000, slot_rs: 10000, new_entries: [], exit_watches: [] };
  const bufBuys = buf.new_entries || [];
  const bufSells = buf.exit_watches || [];
  document.getElementById("bufferMeta").textContent =
    `${fmtRs(buf.buffer_capital_rs)} buffer (${fmtRs(buf.slot_rs)}/slot) · vs ${fmtDate(buf.baseline_date || opt2.rec_date)} Friday baseline · 3 PM alerts`;

  const bufBuyHtml = bufBuys.length
    ? bufBuys.map((b) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #233048;font-size:0.79rem;gap:8px;">
          <div>
            <span class="badge badge-green">BUY</span> <strong>${esc(b.symbol)}</strong>
            <div class="muted" style="font-size:0.72rem;">Rank ${b.fri_rank ? `#${b.fri_rank}` : "Out"} &rarr; <strong>#${b.live_rank}</strong> · Score ${fmtPct(b.score_pct)}</div>
          </div>
          <div class="num" style="text-align:right;">
            <strong>₹${esc(b.close)}</strong>
            <div class="muted" style="font-size:0.72rem;">${esc(b.qty)} qty (${fmtRs(b.alloc_rs)})</div>
          </div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.8rem;">No new mid-week Top-15 breakouts today.</div>`;

  const bufSellHtml = bufSells.length
    ? bufSells.map((s) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #233048;font-size:0.79rem;gap:8px;">
          <div>
            <span class="badge badge-red">SELL / WATCH</span> <strong>${esc(s.symbol)}</strong>
            <div class="muted" style="font-size:0.72rem;">Rank #${s.fri_rank} &rarr; ${s.live_rank ? `#${s.live_rank}` : "Out"} · Init ₹${esc(s.initiated_price)}</div>
          </div>
          <div class="num" style="text-align:right;">
            <strong>₹${esc(s.close)}</strong>
            <div class="${signCls(s.mtm_pct)}" style="font-size:0.72rem;">${fmtRs(s.mtm_rs, true)} (${fmtPct(s.mtm_pct)})</div>
          </div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.8rem;">All Friday Top-15 holdings still remain inside Top-15.</div>`;

  document.getElementById("bufferContent").innerHTML = `
    <div class="opt3-grid">
      <div class="mini-card">
        <h3>Mid-Week BUY (Deploy Buffer) <span class="badge badge-green">${bufBuys.length} Signal${bufBuys.length === 1 ? "" : "s"}</span></h3>
        ${bufBuyHtml}
      </div>
      <div class="mini-card">
        <h3>Faded Out of Top-15 (Sell / Rotate) <span class="badge badge-red">${bufSells.length} Watch</span></h3>
        ${bufSellHtml}
      </div>
    </div>
  `;

  // Option 3 summary
  const m3 = (opt3.momentum_half || {});
  const d3 = (opt3.dip_buy_half || {});
  const m3Html = (m3.picks || []).length
    ? m3.picks.slice(0, 6).map((p, i) => `
        <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #233048;font-size:0.79rem;">
          <span><span class="muted">#${i + 1}</span> <strong>${esc(p.symbol)}</strong></span>
          <span class="num">₹${esc(p.close)} · <strong class="pos">${fmtPct(p.r60_pct)}</strong></span>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.8rem;">Regime: ${esc(m3.regime || "CASH")}</div>`;

  const d3Html = (d3.candidates || []).length
    ? d3.candidates.map((c, i) => `
        <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #233048;font-size:0.79rem;">
          <span><span class="muted">#${i + 1}</span> <strong>${esc(c.symbol)}</strong> <span class="muted">(200D ₹${esc(c.sma200)})</span></span>
          <span class="num">₹${esc(c.close)} · <strong class="neg">${fmtPct(c.ret_2d_pct)}</strong></span>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.8rem;">No Top-150 uptrend stocks hit &le; -4% 2-day dip today.</div>`;

  document.getElementById("opt3Content").innerHTML = `
    <div class="opt3-grid">
      <div class="mini-card">
        <h3>Half 1 · Mom60 Top Picks <span class="badge ${m3.regime === "STOCKS" ? "badge-green" : "badge-amber"}">${esc(m3.regime || "—")}</span></h3>
        ${m3Html}
      </div>
      <div class="mini-card">
        <h3>Half 2 · 2-Day Dip-Buy <span class="badge badge-blue">${(d3.candidates || []).length} Signals</span></h3>
        ${d3Html}
      </div>
    </div>
  `;

  renderBacktestSection();
}

function renderBacktestSection() {
  const bts = (state.data.equity || {}).backtests || {};
  const bt = bts[state.horizon];
  const kpiEl = document.getElementById("btKpis");
  const chartEl = document.getElementById("btChartBox");
  const tblEl = document.getElementById("btTableContainer");

  if (!bt) {
    kpiEl.innerHTML = "";
    chartEl.innerHTML = `<div class="muted" style="font-size:0.8rem;">Backtest snapshot unavailable.</div>`;
    tblEl.innerHTML = "";
    return;
  }

  const k = bt.kpis || {};
  const metaEl = document.getElementById("btMeta");
  if (metaEl && k.start_date && k.end_date) {
    metaEl.textContent = `${fmtDate(k.start_date)} → ${fmtDate(k.end_date)} · Cumulative backtest (Fri-close, net 0.25% weekly slippage)`;
  }
  kpiEl.innerHTML = `
    <div class="kpi-box"><div class="kpi-label">${esc(state.horizon.toUpperCase())} Cumul. Return</div><div class="kpi-val num ${signCls(k.total_return_pct)}">${fmtPct(k.total_return_pct)}</div></div>
    <div class="kpi-box"><div class="kpi-label">CAGR</div><div class="kpi-val num ${signCls(k.cagr_pct)}">${fmtPct(k.cagr_pct)}</div></div>
    <div class="kpi-box"><div class="kpi-label">Max Drawdown</div><div class="kpi-val num neg">${fmtPct(k.max_dd_pct, false)}</div></div>
    <div class="kpi-box"><div class="kpi-label">Win Weeks</div><div class="kpi-val num">${esc(k.win_weeks_pct)}%</div></div>
  `;

  const curve = bt.equity_curve || [];
  renderLineChart(chartEl, [
    { label: `Option 2 (${fmtRs(k.final_capital_rs)})`, color: "#10b981", width: 2.4, points: curve.map((c) => ({ x: c.date, y: c.strategy })) },
    { label: `NIFTY 50 (${fmtPct(k.nifty_return_pct)})`, color: "#64748b", width: 1.6, points: curve.map((c) => ({ x: c.date, y: c.nifty })) },
  ]);

  if (state.btSub === "monthly") {
    const rows = bt.monthly || [];
    tblEl.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Month</th><th class="num">Strategy</th><th class="num">NIFTY</th><th class="num">Alpha</th><th>Regime</th></tr></thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td class="mono">${esc(r.month)}</td>
              <td class="num ${signCls(r.ret_pct)}"><strong>${fmtPct(r.ret_pct)}</strong></td>
              <td class="num ${signCls(r.nifty_pct)}">${fmtPct(r.nifty_pct)}</td>
              <td class="num ${signCls(r.alpha_pct)}">${fmtPct(r.alpha_pct)}</td>
              <td><span class="badge ${r.main_regime === "STOCKS" ? "badge-green" : "badge-amber"}">${esc(r.main_regime)}</span></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } else {
    const rows = bt.weekly || [];
    tblEl.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Entry &rarr; Exit</th><th>Regime</th><th>Top Symbols</th><th class="num">Return</th><th class="num">Equity</th></tr></thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td class="mono" style="font-size:0.73rem;">${esc(fmtDate(r.entry_date))} &rarr; ${esc(fmtDate(r.exit_date))}</td>
              <td><span class="badge ${r.regime === "STOCKS" ? "badge-green" : "badge-amber"}">${esc(r.regime)}</span></td>
              <td class="muted" style="font-size:0.74rem;">${esc((r.top_symbols || []).join(", "))}</td>
              <td class="num ${signCls(r.ret_pct)}"><strong>${fmtPct(r.ret_pct)}</strong></td>
              <td class="num">${fmtRs(r.equity_rs)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }
}

function buildSynthesizedLedger(s) {
  if (s.ai_summary || s.raw_summary) {
    return `${s.ai_summary ? s.ai_summary + "\n\n" : ""}${s.raw_summary || ""}`.trim();
  }
  const legsTxt = (s.legs || [])
    .map((l) => `  • ${l.side} ${l.strike} ${l.type} | Qty ${l.qty} | Entry ₹${l.entry}`)
    .join("\n");
  return [
    `Strategy: DDC-Fly (${s.index} ${s.dte_mode} | ${s.lots || 1} Lot)`,
    `Date: ${fmtDate(s.date)} | Initial ATM: ${s.initial_atm} | Status: ${s.status}`,
    `Rolls Done: ${s.rolls_done}/${s.max_rolls} (CE: ${s.ce_rolls}, PE: ${s.pe_rolls})${s.trail_locked ? " [PROFIT LOCKED]" : ""}`,
    `Net P&L: ${fmtRsExact(s.net_pnl, true)} | Peak MTM: ${s.peak_mtm !== null ? fmtRsExact(s.peak_mtm, true) : "—"}`,
    legsTxt ? `Legs:\n${legsTxt}` : "",
  ].filter(Boolean).join("\n");
}

function renderRollDetailsHtml(s) {
  const rolls = s.roll_history || [];
  if (!rolls.length) {
    if ((s.rolls_done || 0) === 0) return "";
    return `<div class="roll-section"><div class="roll-section-title">Roll Details (${s.rolls_done}/${s.max_rolls})</div><div class="muted" style="font-size:0.75rem;">${s.rolls_done} paired roll(s) executed (CE:${s.ce_rolls}, PE:${s.pe_rolls}).</div></div>`;
  }
  return `
    <div class="roll-section">
      <div class="roll-section-title">Roll Timeline (${rolls.length}/${s.max_rolls || rolls.length} Shifts)</div>
      ${rolls.map((r) => {
        const legsText = (r.legs_moved || []).map((m) => {
          const exitPart = m.exit_ltp !== undefined ? ` exit ₹${m.exit_ltp}` : "";
          const pnlPart = m.booked_pnl !== undefined ? ` (${fmtRsExact(m.booked_pnl, true)})` : "";
          return `${m.type}: ${m.from}&rarr;${m.to} @ ₹${m.new_entry}${exitPart}${pnlPart}`;
        }).join(" · ");
        const dirBadge = String(r.action || "").includes("UP") ? "badge-green" : (String(r.action || "").includes("DOWN") ? "badge-amber" : "badge-blue");
        return `
          <div class="roll-item">
            <div class="roll-item-head">
              <div>
                <span class="badge ${dirBadge}">#${esc(r.roll_no)} ${esc(r.action || "ROLL")}</span>
                <span class="mono muted" style="font-size:0.72rem;">${esc(r.time_ist || "")}</span>
              </div>
              <div class="num" style="white-space:nowrap;">
                <strong class="${signCls(r.net_booked_pnl)}">${fmtRsExact(r.net_booked_pnl, true)}</strong>
              </div>
            </div>
            <div><strong>${esc(r.details || "")}</strong>${r.spot ? ` <span class="muted">(Spot ${esc(r.spot.toLocaleString("en-IN"))})</span>` : ""}</div>
            ${legsText ? `<div class="roll-legs-row num">${legsText} &bull; Realized: ${fmtRsExact(r.realized_after, true)}</div>` : ""}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderDdcFlyTab() {
  const ddc = state.data.ddc_fly || {};
  const sum = ddc.summary || {};

  document.getElementById("ddcSummaryKpis").innerHTML = `
    <div class="kpi-box"><div class="kpi-label">Net P&amp;L (From 07-Dec)</div><div class="kpi-val num ${signCls(sum.total_net_pnl)}">${fmtRsExact(sum.total_net_pnl, true)}</div></div>
    <div class="kpi-box"><div class="kpi-label">Latest (${esc(fmtDate(sum.latest_date))})</div><div class="kpi-val num ${signCls(sum.latest_net_pnl)}">${fmtRsExact(sum.latest_net_pnl, true)}</div></div>
    <div class="kpi-box"><div class="kpi-label">Win Rate (${sum.win_sessions || 0}/${sum.total_sessions || 0})</div><div class="kpi-val num">${esc(sum.win_rate_pct || 0)}%</div></div>
    <div class="kpi-box"><div class="kpi-label">NIFTY / SENSEX</div><div class="kpi-val num" style="font-size:0.84rem;"><span class="${signCls(sum.nifty_pnl)}">${fmtRs(sum.nifty_pnl, true)}</span> / <span class="${signCls(sum.sensex_pnl)}">${sum.sensex_pnl ? fmtRs(sum.sensex_pnl, true) : "—"}</span></div></div>
  `;

  const latestMap = ddc.latest_by_index || {};
  const cards = ["NIFTY", "SENSEX"].map((idxName) => latestMap[idxName]).filter(Boolean);
  document.getElementById("ddcLatestCards").innerHTML = cards.length
    ? cards.map((s) => {
        const statusBadge = s.status === "ACTIVE" ? "badge-green" : "badge-blue";
        const lockBadge = s.trail_locked ? `<span class="badge badge-amber">PROFIT LOCKED</span>` : "";
        const windowMeta = s.entry_time_ist ? ` &bull; ${esc(s.entry_time_ist)}${s.exit_time_ist ? " &rarr; " + esc(s.exit_time_ist) : ""}` : "";
        return `
          <div class="ddc-session-card">
            <div class="ddc-top-bar">
              <div>
                <div class="ddc-title">${esc(s.index)} ${esc(s.dte_mode)} <span class="badge ${statusBadge}">${esc(s.status)}</span> ${lockBadge}</div>
                <div class="ddc-meta-line">${esc(fmtDate(s.date))} &bull; ATM ${esc(s.initial_atm)} &bull; ${esc(s.lots)} Lot (${esc(s.qty)} qty)${windowMeta}</div>
                ${s.spot ? `<div class="ddc-meta-line">Spot: <strong>${esc(s.spot.toLocaleString("en-IN"))}</strong> (${esc(s.feed_time || "Latest")})</div>` : ""}
              </div>
              <div class="ddc-pnl-hero num">
                <div class="ddc-net-val ${signCls(s.net_pnl)}">${fmtRsExact(s.net_pnl, true)}</div>
                <div class="ddc-meta-line">Peak: ${s.peak_mtm !== null ? fmtRsExact(s.peak_mtm, true) : "—"}</div>
              </div>
            </div>

            <div class="ddc-stats-row num">
              <div><div class="muted">Realized</div><strong>${fmtRsExact(s.realized_pnl, true)}</strong></div>
              <div><div class="muted">Unrealized</div><strong>${fmtRsExact(s.unrealized_pnl, true)}</strong></div>
              <div><div class="muted">Shifts</div><strong>${s.rolls_done}/${s.max_rolls} (C:${s.ce_rolls} P:${s.pe_rolls})</strong></div>
            </div>

            <div class="table-wrap">
              ${(() => {
                const hasLiveLtp = (s.legs || []).some((l) => l.ltp !== null && l.ltp !== undefined);
                return `
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Side</th><th>Strike</th><th>Type</th><th class="num">Qty</th><th class="num">Entry ₹</th>
                        ${hasLiveLtp ? '<th class="num">LTP ₹</th><th class="num">Leg MTM ₹</th>' : ""}
                      </tr>
                    </thead>
                    <tbody>
                      ${(s.legs || []).map((l) => `
                        <tr>
                          <td><span class="badge ${l.side === "BUY" ? "badge-green" : "badge-red"}">${esc(l.side)}</span></td>
                          <td class="mono"><strong>${esc(l.strike)}</strong></td>
                          <td>${esc(l.type)}</td>
                          <td class="num">${esc(l.qty)}</td>
                          <td class="num">₹${esc(l.entry)}</td>
                          ${hasLiveLtp ? `
                            <td class="num">${l.ltp !== null && l.ltp !== undefined ? `₹${esc(l.ltp)}` : "—"}</td>
                            <td class="num ${signCls(l.mtm)}"><strong>${l.mtm !== null && l.mtm !== undefined ? fmtRsExact(l.mtm, true) : "—"}</strong></td>
                          ` : ""}
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                `;
              })()}
            </div>

            ${renderRollDetailsHtml(s)}

            <div class="email-box">
              <div class="email-box-title">${s.email_subject ? esc(s.email_subject) : "Daily DDC-Fly Email Ledger"}</div>
              ${esc(buildSynthesizedLedger(s))}
            </div>
          </div>
        `;
      }).join("")
    : `<div class="muted" style="font-size:0.84rem;">No DDC-Fly sessions recorded from 07-Dec-2026 onward yet.</div>`;

  const curve = ddc.equity_curve || [];
  const curveEl = document.getElementById("ddcChartBox");
  if (curve.length <= 1) {
    const onlyPt = curve[0];
    curveEl.innerHTML = onlyPt
      ? `<div style="font-size:0.82rem;display:flex;justify-content:space-between;align-items:center;"><span>Started <strong>${esc(fmtDate(onlyPt.date))}</strong> (${esc(onlyPt.index)}) &bull; Multi-day curve plots from Day 2 onward</span><strong class="num ${signCls(onlyPt.cum_pnl)}">${fmtRsExact(onlyPt.cum_pnl, true)}</strong></div>`
      : `<div class="muted" style="font-size:0.8rem;">No curve data yet.</div>`;
  } else {
    renderLineChart(
      curveEl,
      [{ label: `Cumulative DDC-Fly P&L (${fmtRsExact(sum.total_net_pnl, true)})`, color: "#38bdf8", width: 2.5, points: curve.map((c) => ({ x: c.date, y: c.cum_pnl })) }],
      165
    );
  }

  const sessions = (ddc.sessions || []).filter((s) => state.ddcFilter === "ALL" || s.index === state.ddcFilter);
  document.getElementById("ddcHistoryList").innerHTML = sessions.length
    ? sessions.map((s, idx) => `
        <div class="history-item ${idx === 0 ? "open" : ""}" onclick="this.classList.toggle('open')">
          <div class="history-head">
            <div>
              <strong class="mono">${esc(fmtDate(s.date))}</strong> &bull;
              <strong>${esc(s.index)}</strong> <span class="muted">${esc(s.dte_mode)}</span>
              <span class="badge ${s.status === "ACTIVE" ? "badge-green" : "badge-blue"}">${esc(s.status)}</span>
              <div class="ddc-meta-line">ATM ${esc(s.initial_atm)} &bull; ${esc(s.lots)} Lot &bull; Rolls ${s.rolls_done}/${s.max_rolls}</div>
            </div>
            <div class="num" style="text-align:right;">
              <strong class="${signCls(s.net_pnl)}">${fmtRsExact(s.net_pnl, true)}</strong>
              <div class="ddc-meta-line">Cum: ${fmtRs(s.cum_pnl, true)}</div>
            </div>
          </div>
          <div class="history-body">
            ${renderRollDetailsHtml(s)}
            <div class="email-box">${esc(buildSynthesizedLedger(s))}</div>
          </div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.82rem;padding:8px 0;">No ${esc(state.ddcFilter)} DDC-Fly sessions recorded from 07-Dec-2026 onward yet.</div>`;
}

const RAW_SNAPSHOT_URL = "https://raw.githubusercontent.com/jvijayarun/nse-mobile-dashboard/main/data/dashboard.json";

async function fetchUncachedSnapshot() {
  const bust = `t=${Date.now()}`;
  const urls = [`data/dashboard.json?${bust}`, `${RAW_SNAPSHOT_URL}?${bust}`];
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    })
  );
  const candidates = results
    .filter((r) => r.status === "fulfilled" && r.value && typeof r.value === "object")
    .map((r) => r.value);
  if (!candidates.length) {
    const firstErr = results.find((r) => r.status === "rejected");
    throw (firstErr && firstErr.reason) || new Error("Unable to fetch snapshot");
  }
  candidates.sort((a, b) => String(b.generated_at_ist || "").localeCompare(String(a.generated_at_ist || "")));
  return candidates[0];
}

function renderIndexTicker() {
  const track = document.getElementById("indexTickerTrack");
  if (!track) return;
  const indices = state.data.indices || [];
  if (!indices.length) {
    track.innerHTML = `<span class="ticker-item muted" style="padding:0 14px;">Market indices unavailable</span>`;
    return;
  }
  const renderOnce = () => indices.map((idx, i) => {
    const chg = Number(idx.change || 0);
    const pct = Number(idx.change_pct || 0);
    const cls = chg > 0 ? "pos" : (chg < 0 ? "neg" : "muted");
    const arrow = chg > 0 ? "▲" : (chg < 0 ? "▼" : "•");
    const prefix = idx.prefix || "";
    const unit = idx.unit || "";
    const isBullion = Boolean(unit);
    const chgDigits = isBullion && Number.isInteger(chg) ? 0 : 2;
    const pxDigits = isBullion && Number.isInteger(Number(idx.price || 0)) ? 0 : 2;
    const ptsStr = `${chg >= 0 ? "+" : "-"}${prefix}${Math.abs(chg).toLocaleString("en-IN", { minimumFractionDigits: chgDigits, maximumFractionDigits: chgDigits })}`;
    const pctStr = `${pct >= 0 ? "+" : "-"}${Math.abs(pct).toFixed(2)}%`;
    const priceStr = `${prefix}${Number(idx.price || 0).toLocaleString("en-IN", { minimumFractionDigits: pxDigits, maximumFractionDigits: pxDigits })}${unit}`;
    return `
      <span class="ticker-item num">
        <span class="ticker-name">${esc(idx.name)}</span>
        <span class="ticker-price">${esc(priceStr)}</span>
        <span class="ticker-delta ${cls}">${arrow} (${esc(ptsStr)} / ${esc(pctStr)})</span>
      </span>
      ${i < indices.length - 1 ? '<span class="ticker-sep">|</span>' : '<span class="ticker-sep">&bull;</span>'}
    `;
  }).join("");
  const html = renderOnce();
  track.innerHTML = `<div class="ticker-group">${html}</div><div class="ticker-group" aria-hidden="true">${html}</div>`;
}

async function loadDashboard() {
  const btn = document.getElementById("refreshBtn");
  btn.textContent = "Syncing...";
  try {
    state.data = await fetchUncachedSnapshot();
    const syncStamp = state.data.generated_at_ist || (state.data.equity || {}).generated_at_ist || "Just now";
    const checkedIst = new Date().toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    document.getElementById("lastUpdatedText").textContent = `Synced: ${syncStamp} · Checked ${checkedIst} IST`;
    renderIndexTicker();
    renderEquityTab();
    renderDdcFlyTab();
  } catch (err) {
    document.getElementById("lastUpdatedText").textContent = `Failed to load snapshot: ${err.message}`;
  } finally {
    btn.textContent = "↻ Sync";
  }
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-selected", "false");
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

document.getElementById("eqSearch").addEventListener("input", (e) => {
  state.search = e.target.value;
  if (state.data) renderEquityTab();
});

document.querySelectorAll("#btHorizonGroup .pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#btHorizonGroup .pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.horizon = btn.dataset.horizon;
    if (state.data) renderBacktestSection();
  });
});

document.querySelectorAll("#btSubTabs .sub-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#btSubTabs .sub-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.btSub = btn.dataset.sub;
    if (state.data) renderBacktestSection();
  });
});

document.querySelectorAll("#ddcFilterGroup .pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#ddcFilterGroup .pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.ddcFilter = btn.dataset.idx;
    if (state.data) renderDdcFlyTab();
  });
});

document.getElementById("refreshBtn").addEventListener("click", loadDashboard);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadDashboard();
});
setInterval(() => {
  if (!document.hidden) loadDashboard();
}, 60000);
loadDashboard();
