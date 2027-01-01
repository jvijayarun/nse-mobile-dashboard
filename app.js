const state = {
  data: null,
  horizon: "10m",
  btSub: "monthly",
  opt2Sub: "open",
  foStrategy: "ALL",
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
  const soldSum = opt2.last_week_sold_summary || { count: 0, total_alloc_rs: 0, total_pnl_rs: 0, total_pnl_pct: 0, rebalance_date: opt2.rec_date };
  const soldCls = signCls(soldSum.total_pnl_rs);
  const allOpenPicks = opt2.picks || [];
  const allCarryCnt = allOpenPicks.filter((p) => p.origin === "CARRY").length;
  const allNewCnt = allOpenPicks.filter((p) => p.origin === "NEW").length;
  document.getElementById("opt2Hero").innerHTML = `
    <div>
      <div class="hero-stat-label">Open Holdings MTM (${allOpenPicks.length} Stocks)</div>
      <div class="hero-stat-val num ${mtmCls}">${fmtRs(opt2.total_mtm_rs, true)} <span style="font-size:0.86rem;">(${fmtPct(opt2.total_mtm_pct)})</span></div>
      <div class="hero-stat-sub">Original entry basis · ${allCarryCnt} Carry · ${allNewCnt} New</div>
    </div>
    <div id="heroSoldBox" role="button" tabindex="0" style="cursor:pointer;" title="Click to open Sold History">
      <div class="hero-stat-label">Last Week Sold P&amp;L (${soldSum.count} SELL Exits) <span style="color:var(--accent);font-weight:700;">View &darr;</span></div>
      <div class="hero-stat-val num ${soldCls}">${fmtRs(soldSum.total_pnl_rs, true)} <span style="font-size:0.86rem;">(${fmtPct(soldSum.total_pnl_pct)})</span></div>
      <div class="hero-stat-sub">Realized ${esc(fmtDate(soldSum.rebalance_date))} · Tap for prices &amp; history</div>
    </div>
    <div>
      <div class="hero-stat-label">Latest Rebalance / Next</div>
      <div class="hero-stat-val mono" style="font-size:0.98rem;">${esc(fmtDate(opt2.rec_date))} &rarr; ${esc(fmtDate(opt2.next_rebalance_date))}</div>
      <div class="hero-stat-sub">Rebalances Fri 3:00 PM IST</div>
    </div>
    <div>
      <div class="hero-stat-label">Active Capital Deployed</div>
      <div class="hero-stat-val num">${fmtRs(opt2.total_alloc_rs)}</div>
      <div class="hero-stat-sub">${allOpenPicks.length} positions (${esc(opt2.allocation_pct_each || 6.67)}% each)</div>
    </div>
  `;

  const latestPriceStamp = eq.market_time_ist || fmtDate(reg.as_of_date);
  const fetchedStamp = eq.fetched_at_ist || eq.generated_at_ist || "";
  document.getElementById("opt2Meta").textContent =
    `Carry-overs priced from original initiation @ 3 PM · Rebalance ${fmtDate(opt2.rec_date)} · Latest price: ${latestPriceStamp}${fetchedStamp ? ` · Fetched: ${fetchedStamp}` : ""}`;

  const q = state.search.trim().toUpperCase();
  const picks = (opt2.picks || []).filter((p) => !q || p.symbol.toUpperCase().includes(q));
  const soldAll = opt2.sold_stocks || [];
  const soldFiltered = soldAll.filter((s) => !q || s.symbol.toUpperCase().includes(q));
  const sellCnt = picks.filter((p) => p.action === "SELL").length;
  const carryCnt = picks.filter((p) => p.origin === "CARRY").length;
  const newCnt = picks.filter((p) => p.origin === "NEW").length;

  document.getElementById("opt2OpenTabBtn").textContent = `Open Holdings (${allOpenPicks.length})`;
  document.getElementById("opt2SoldTabBtn").textContent = `Sold History (${soldAll.length})`;
  document.querySelectorAll("#opt2SubTabs .sub-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.opt2sub === state.opt2Sub);
  });
  document.getElementById("opt2OpenPane").style.display = state.opt2Sub === "open" ? "block" : "none";
  document.getElementById("opt2SoldPane").style.display = state.opt2Sub === "sold" ? "block" : "none";

  const heroSoldBox = document.getElementById("heroSoldBox");
  if (heroSoldBox) {
    const openSold = () => {
      state.opt2Sub = "sold";
      renderEquityTab();
      document.getElementById("opt2Card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    heroSoldBox.onclick = openSold;
    heroSoldBox.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openSold();
      }
    };
  }

  const originBadgeHtml = (p) => {
    const badges = [];
    if (p.origin === "NEW") badges.push(`<span class="badge badge-blue">NEW</span>`);
    else if (p.origin === "CARRY") badges.push(`<span class="badge badge-amber">CARRY-OVER</span>`);
    else if (p.origin === "HEDGE") badges.push(`<span class="badge badge-amber">HEDGE</span>`);
    if (p.action === "SELL") {
      badges.push(`<span class="badge badge-red" title="${esc(p.action_reason || "Exited Top-15")}">SELL</span>`);
    }
    return badges.join("");
  };

  // Mobile cards list (Open Holdings)
  const mobEl = document.getElementById("opt2MobileList");
  if (!picks.length) {
    mobEl.innerHTML = `<div class="muted" style="padding:10px 0;">No matching Option 2 positions.</div>`;
  } else {
    mobEl.innerHTML =
      picks.map((p) => {
        const sellNote = p.action === "SELL" && p.action_reason ? `<span class="neg" style="font-size:0.7rem;">· SELL (${esc(p.action_reason)})</span>` : "";
        return `
        <div class="pick-row-card" onclick="this.classList.toggle('open')">
          <div class="pick-row-top">
            <div>
              <div class="pick-sym-wrap">
                <span class="pick-rank mono">#${p.rank}</span>
                <span class="pick-sym">${esc(p.symbol)}</span>
                ${originBadgeHtml(p)}
                <span class="badge badge-blue">${fmtPct(p.score_pct)}</span>
              </div>
              <div class="pick-prices num">
                Init ₹${esc(p.rec_price)} (${esc(fmtDate(p.rec_date))}) &rarr; ₹${esc(p.close)}${p.price_time_ist ? ` <span style="opacity:0.75;">(${esc(p.price_time_ist)} IST)</span>` : ""}${sellNote ? ` ${sellNote}` : ""}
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
        <span>Total Open P&amp;L (${carryCnt} Carry · ${newCnt} New${sellCnt ? ` · ${sellCnt} Sell` : ""})</span>
        <span class="${mtmCls}">${fmtRs(opt2.total_mtm_rs, true)} (${fmtPct(opt2.total_mtm_pct)})</span>
      </div>`;
  }

  // Desktop table (Open Holdings)
  document.getElementById("opt2TableBody").innerHTML = picks.map((p) => `
    <tr>
      <td class="mono muted">${p.rank}</td>
      <td>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong>${esc(p.symbol)}</strong>
          ${originBadgeHtml(p)}
        </div>
      </td>
      <td class="num">₹${esc(p.fri_close ?? p.rec_price)} <span class="muted" style="font-size:0.72rem;">(${esc(fmtDate(p.rec_date))})</span></td>
      <td class="num">₹${esc(p.rec_price)} <span class="muted" style="font-size:0.72rem;">(${esc(fmtDate(p.rec_date))} 3 PM)</span></td>
      <td class="num">₹${esc(p.close)}${p.price_time_ist ? ` <span class="muted" style="font-size:0.71rem;">(${esc(p.price_time_ist)})</span>` : ""}</td>
      <td class="num ${signCls(p.mtm_rs)}"><strong>${fmtRs(p.mtm_rs, true)}</strong> <span style="font-size:0.74rem;">(${fmtPct(p.mtm_pct)})</span></td>
      <td class="num pos">${fmtPct(p.score_pct)}</td>
      <td class="num muted">${fmtPct(p.r20_pct)} / ${fmtPct(p.r60_pct)} / ${fmtPct(p.r120_pct)}</td>
    </tr>
  `).join("");

  document.getElementById("opt2TableFoot").innerHTML = `
    <tr>
      <td colspan="2">Total Open Portfolio P&amp;L (${fmtRs(opt2.total_alloc_rs)})</td>
      <td class="num" colspan="3">${carryCnt} Carry (Orig Init) · ${newCnt} New (${esc(fmtDate(opt2.rec_date))})${sellCnt ? ` · ${sellCnt} Sell` : ""}</td>
      <td class="num ${mtmCls}">${fmtRs(opt2.total_mtm_rs, true)} (${fmtPct(opt2.total_mtm_pct)})</td>
      <td colspan="2"></td>
    </tr>
  `;

  // Sold History Tab (Realized P&L across all recommended SELL exits since 04-Dec-2026)
  const cumSoldAlloc = soldAll.reduce((a, s) => a + Number(s.alloc_rs || 0), 0);
  const cumSoldPnl = soldAll.reduce((a, s) => a + Number(s.pnl_rs || 0), 0);
  const cumSoldPct = cumSoldAlloc > 0 ? (cumSoldPnl / cumSoldAlloc) * 100.0 : 0.0;
  const cumSoldCls = signCls(cumSoldPnl);
  document.getElementById("opt2SoldMeta").textContent =
    `All closed SELL exits since 04-Dec-2026 · Last week (${fmtDate(soldSum.rebalance_date)}): ${soldSum.count} exits, ${fmtRs(soldSum.total_pnl_rs, true)} (${fmtPct(soldSum.total_pnl_pct)}) · Cumulative: ${fmtRs(cumSoldPnl, true)} (${fmtPct(cumSoldPct)})`;
  const soldMobEl = document.getElementById("opt2SoldMobileList");
  if (!soldFiltered.length) {
    soldMobEl.innerHTML = `<div class="muted" style="padding:10px 0;">No sold exits recorded yet.</div>`;
    document.getElementById("opt2SoldTableBody").innerHTML = `<tr><td colspan="7" class="muted">No sold exits recorded yet.</td></tr>`;
    document.getElementById("opt2SoldTableFoot").innerHTML = "";
  } else {
    soldMobEl.innerHTML =
      soldFiltered.map((s, i) => `
        <div class="pick-row-card">
          <div class="pick-row-top">
            <div>
              <div class="pick-sym-wrap">
                <span class="pick-rank mono">#${i + 1}</span>
                <span class="pick-sym">${esc(s.symbol)}</span>
                <span class="badge badge-red">SOLD</span>
              </div>
              <div class="pick-prices num">
                Rec ₹${esc(s.entry_fri_close ?? s.entry_price)} · Init ₹${esc(s.entry_price)} (${esc(fmtDate(s.entry_date))}) &rarr; Sold ₹${esc(s.exit_price)} (${esc(fmtDate(s.exit_date))})
              </div>
            </div>
            <div class="pick-mtm-col num">
              <div class="pick-mtm-rs ${signCls(s.pnl_rs)}">${fmtRs(s.pnl_rs, true)}</div>
              <div class="pick-mtm-pct ${signCls(s.pnl_pct)}">${fmtPct(s.pnl_pct)}</div>
            </div>
          </div>
        </div>
      `).join("") +
      `
      <div class="mobile-total-bar num">
        <span>Last Week Realized (${soldSum.count} Sold) · Cumul. (${soldAll.length})</span>
        <span class="${soldCls}">${fmtRs(soldSum.total_pnl_rs, true)} (${fmtPct(soldSum.total_pnl_pct)})</span>
      </div>`;

    document.getElementById("opt2SoldTableBody").innerHTML = soldFiltered.map((s, i) => `
      <tr>
        <td class="mono muted">${i + 1}</td>
        <td><div style="display:flex;align-items:center;gap:6px;"><strong>${esc(s.symbol)}</strong><span class="badge badge-red">SOLD</span></div></td>
        <td class="num">₹${esc(s.entry_fri_close ?? s.entry_price)} <span class="muted" style="font-size:0.72rem;">(${esc(fmtDate(s.entry_date))})</span></td>
        <td class="num">₹${esc(s.entry_price)} <span class="muted" style="font-size:0.72rem;">(${esc(fmtDate(s.entry_date))} 3 PM)</span></td>
        <td class="num">₹${esc(s.exit_price)} <span class="muted" style="font-size:0.72rem;">(${esc(fmtDate(s.exit_date))} 3 PM)</span></td>
        <td class="num">${fmtRs(s.alloc_rs)}</td>
        <td class="num ${signCls(s.pnl_rs)}"><strong>${fmtRs(s.pnl_rs, true)}</strong> <span style="font-size:0.74rem;">(${fmtPct(s.pnl_pct)})</span></td>
      </tr>
    `).join("");

    document.getElementById("opt2SoldTableFoot").innerHTML = `
      <tr>
        <td colspan="5">Last Week Realized P&amp;L (${soldSum.count} SELL Stocks on ${esc(fmtDate(soldSum.rebalance_date))})</td>
        <td class="num">${fmtRs(soldSum.total_alloc_rs)}</td>
        <td class="num ${soldCls}">${fmtRs(soldSum.total_pnl_rs, true)} (${fmtPct(soldSum.total_pnl_pct)})</td>
      </tr>
      ${soldAll.length > soldSum.count ? `
      <tr>
        <td colspan="5">Cumulative All-Time Realized P&amp;L (${soldAll.length} Sold Exits since 04-Dec-2026)</td>
        <td class="num">${fmtRs(cumSoldAlloc)}</td>
        <td class="num ${cumSoldCls}">${fmtRs(cumSoldPnl, true)} (${fmtPct(cumSoldPct)})</td>
      </tr>` : ""}
    `;
  }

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

function renderChargesLine(cb) {
  if (!cb || typeof cb !== "object") return "";
  return `Brok ₹${esc(cb.brokerage)} · STT ₹${esc(cb.stt)} · Exch ₹${esc(cb.exch_ipft)} · GST ₹${esc(cb.gst)} · Stamp ₹${esc(cb.stamp)} · SEBI ₹${esc(cb.sebi)}`;
}

function renderDte31LegsTable(legs) {
  if (!legs || !legs.length) return `<div class="muted" style="font-size:0.78rem;">No legs recorded yet.</div>`;
  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Side</th><th>Strike</th><th>Type</th><th class="num">Entry ₹</th><th class="num">LTP/Exit ₹</th><th class="num">Leg P&amp;L ₹</th>
          </tr>
        </thead>
        <tbody>
          ${legs.map((l) => `
            <tr>
              <td><span class="badge ${l.side === "BUY" ? "badge-green" : "badge-red"}">${esc(l.side)}</span></td>
              <td class="mono"><strong>${esc(l.strike)}</strong></td>
              <td>${esc(l.type)}</td>
              <td class="num">₹${esc(l.entry_price)}</td>
              <td class="num">${l.last_ltp !== null && l.last_ltp !== undefined ? `₹${esc(l.last_ltp)}` : "—"}</td>
              <td class="num ${signCls(l.pnl)}"><strong>${l.pnl !== null && l.pnl !== undefined ? fmtRsExact(l.pnl, true) : "—"}</strong></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function isTradeOpen(s) {
  if (!s) return false;
  if (s.is_active) return true;
  const st = String(s.status || "").toUpperCase();
  return st === "OPEN" || st === "ACTIVE";
}

function legEntryPx(l) {
  return Number(l.entry_price ?? l.entry ?? 0);
}

function legQtyVal(l, defaultQty) {
  return Number(l.qty || defaultQty || 65);
}

function isLegClosed(l) {
  const st = String(l.status || "").toUpperCase();
  return (st === "STOPPED" || st === "CLOSED") && l.exit_price !== null && l.exit_price !== undefined;
}

function computePayoffAtSpot(spot, legs, defaultQty, baseRealized) {
  let total = Number(baseRealized || 0);
  for (const l of legs || []) {
    const entry = legEntryPx(l);
    const qty = legQtyVal(l, defaultQty);
    const sideSign = String(l.side || "").toUpperCase() === "SELL" ? -1 : 1;
    if (isLegClosed(l)) {
      total += sideSign * (Number(l.exit_price) - entry) * qty;
    } else {
      const k = Number(l.strike || 0);
      const isCall = String(l.type || "").toUpperCase() === "CE";
      const intrinsic = isCall ? Math.max(0, spot - k) : Math.max(0, k - spot);
      total += sideSign * (intrinsic - entry) * qty;
    }
  }
  return total;
}

function computePayoffModel(opts) {
  const legs = (opts.legs || []).filter((l) => l && Number(l.strike) > 0);
  if (!legs.length) return null;
  const defaultQty = Number(opts.qty || 65);
  const baseRealized = Number(opts.realizedPnl || 0);
  const currentSpot = Number(opts.currentSpot || opts.entrySpot || 0);
  const entrySpot = Number(opts.entrySpot || 0);
  const guardLow = opts.guardLow !== null && opts.guardLow !== undefined ? Number(opts.guardLow) : null;
  const guardHigh = opts.guardHigh !== null && opts.guardHigh !== undefined ? Number(opts.guardHigh) : null;
  const liveMtm = opts.liveMtm !== null && opts.liveMtm !== undefined && Number.isFinite(Number(opts.liveMtm)) ? Number(opts.liveMtm) : null;

  const openLegs = legs.filter((l) => !isLegClosed(l));
  const strikes = legs.map((l) => Number(l.strike)).filter((k) => k > 0);
  let minK = Math.min(...strikes);
  let maxK = Math.max(...strikes);
  if (currentSpot > 0) {
    minK = Math.min(minK, currentSpot);
    maxK = Math.max(maxK, currentSpot);
  }
  if (entrySpot > 0) {
    minK = Math.min(minK, entrySpot);
    maxK = Math.max(maxK, entrySpot);
  }
  const span = Math.max(maxK - minK, 400);
  const pad = Math.max(200, Math.round((span * 0.22) / 50) * 50);
  const minX = Math.floor((minK - pad) / 50) * 50;
  const maxX = Math.ceil((maxK + pad) / 50) * 50;

  // Determine exact upside unboundedness (open net short/long CE)
  let rightCeSlope = 0;
  for (const l of openLegs) {
    if (String(l.type || "").toUpperCase() === "CE") {
      const sideSign = String(l.side || "").toUpperCase() === "SELL" ? -1 : 1;
      rightCeSlope += sideSign * legQtyVal(l, defaultQty);
    }
  }
  const maxLossUnlimited = rightCeSlope < 0;
  const maxProfitUnlimited = rightCeSlope > 0;

  // Sharp piecewise-linear sample grid including every exact strike
  const xSet = new Set();
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    xSet.add(minX + ((maxX - minX) * i) / steps);
  }
  strikes.forEach((k) => xSet.add(k));
  if (currentSpot >= minX && currentSpot <= maxX) xSet.add(currentSpot);
  if (entrySpot >= minX && entrySpot <= maxX) xSet.add(entrySpot);
  const xs = Array.from(xSet).sort((a, b) => a - b);
  const pts = xs.map((x) => ({ x, y: computePayoffAtSpot(x, legs, defaultQty, baseRealized) }));

  // Compute breakevens by linear interpolation at zero crossings
  const breakevens = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (Math.abs(a.y) < 1e-6) {
      if (!breakevens.length || Math.abs(a.x - breakevens[breakevens.length - 1]) > 1) breakevens.push(a.x);
    } else if ((a.y < 0 && b.y > 0) || (a.y > 0 && b.y < 0)) {
      const be = a.x + ((0 - a.y) / (b.y - a.y)) * (b.x - a.x);
      if (!breakevens.length || Math.abs(be - breakevens[breakevens.length - 1]) > 1) breakevens.push(be);
    }
  }

  // Exact stats across the plotted range (which includes every strike vertex)
  const maxProfitVal = Math.max(...pts.map((p) => p.y));
  const minLossVal = Math.min(...pts.map((p) => p.y));
  const expAtSpot = currentSpot > 0 ? computePayoffAtSpot(currentSpot, legs, defaultQty, baseRealized) : null;

  return {
    pts,
    minX,
    maxX,
    legs,
    defaultQty,
    baseRealized,
    currentSpot: currentSpot > 0 ? currentSpot : null,
    entrySpot: entrySpot > 0 ? entrySpot : null,
    guardLow: guardLow && guardLow >= minX && guardLow <= maxX ? guardLow : null,
    guardHigh: guardHigh && guardHigh >= minX && guardHigh <= maxX ? guardHigh : null,
    liveMtm,
    breakevens,
    maxProfitVal,
    minLossVal,
    maxProfitUnlimited,
    maxLossUnlimited,
    expAtSpot,
    title: opts.title || "Expiry Payoff Graph",
    subtitle: opts.subtitle || "Pre-charges · Hover or drag to inspect",
  };
}

function renderPayoffShell(id, model) {
  if (!model) return "";
  const beStr = model.breakevens.length
    ? model.breakevens.map((b) => Math.round(b).toLocaleString("en-IN")).join(" – ")
    : "—";
  const maxProfStr = model.maxProfitUnlimited ? "Unlimited" : fmtRs(model.maxProfitVal, true);
  const maxLossStr = model.maxLossUnlimited ? "Unlimited" : fmtRs(model.minLossVal, true);
  const atSpotStr = model.expAtSpot !== null ? fmtRs(model.expAtSpot, true) : "—";
  return `
    <div class="payoff-card" id="payoff-card-${esc(id)}">
      <div class="payoff-head">
        <span class="payoff-title">${esc(model.title)}</span>
        <span class="payoff-sub">${esc(model.subtitle)}</span>
      </div>
      <div class="payoff-stats num">
        <div class="payoff-stat">
          <div class="payoff-stat-label">Max Profit</div>
          <div class="payoff-stat-val pos">${esc(maxProfStr)}</div>
        </div>
        <div class="payoff-stat">
          <div class="payoff-stat-label">Max Loss</div>
          <div class="payoff-stat-val neg">${esc(maxLossStr)}</div>
        </div>
        <div class="payoff-stat">
          <div class="payoff-stat-label">Breakeven${model.breakevens.length > 1 ? "s" : ""}</div>
          <div class="payoff-stat-val">${esc(beStr)}</div>
        </div>
        <div class="payoff-stat">
          <div class="payoff-stat-label">Expiry @ Spot</div>
          <div class="payoff-stat-val ${signCls(model.expAtSpot)}">${esc(atSpotStr)}</div>
        </div>
      </div>
      <div class="payoff-svg-wrap" id="payoff-wrap-${esc(id)}">
        <div class="payoff-tooltip num" id="payoff-tip-${esc(id)}"></div>
      </div>
      <div class="payoff-legend">
        <span><i class="legend-dot" style="background:#10b981"></i>Profit zone</span>
        <span><i class="legend-dot" style="background:#ef4444"></i>Loss zone</span>
        ${model.currentSpot ? `<span><i class="legend-dot" style="background:#38bdf8"></i>Spot ${esc(Math.round(model.currentSpot).toLocaleString("en-IN"))}</span>` : ""}
        ${model.liveMtm !== null ? `<span><i class="legend-dot" style="background:#f59e0b"></i>Live MTM ${fmtRsExact(model.liveMtm, true)}</span>` : ""}
        ${model.guardLow || model.guardHigh ? `<span><i class="legend-dot" style="background:#94a3b8"></i>Spot Guard</span>` : ""}
      </div>
    </div>
  `;
}

function bindPayoffChart(id, model) {
  if (!model) return;
  const wrap = document.getElementById(`payoff-wrap-${id}`);
  const tip = document.getElementById(`payoff-tip-${id}`);
  if (!wrap || !tip) return;

  const w = 640;
  const h = 230;
  const padL = 58;
  const padR = 16;
  const padT = 26;
  const padB = 30;

  const yVals = model.pts.map((p) => p.y).concat([0]);
  if (model.liveMtm !== null) yVals.push(model.liveMtm);
  let minY = Math.min(...yVals);
  let maxY = Math.max(...yVals);
  if (Math.abs(maxY - minY) < 100) {
    minY -= 500;
    maxY += 500;
  }
  const padY = (maxY - minY) * 0.12;
  minY -= padY;
  maxY += padY;

  const xPos = (x) => padL + ((x - model.minX) / Math.max(model.maxX - model.minX, 1)) * (w - padL - padR);
  const yPos = (y) => padT + ((maxY - y) / (maxY - minY)) * (h - padT - padB);
  const zeroY = yPos(0);

  const lineD = model.pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xPos(p.x).toFixed(1)},${yPos(p.y).toFixed(1)}`)
    .join(" ");
  const areaD = `${lineD} L${xPos(model.pts[model.pts.length - 1].x).toFixed(1)},${zeroY.toFixed(1)} L${xPos(model.pts[0].x).toFixed(1)},${zeroY.toFixed(1)} Z`;

  let gridSvg = "";
  for (let i = 0; i <= 4; i++) {
    const val = minY + ((maxY - minY) * i) / 4;
    const y = yPos(val).toFixed(1);
    gridSvg += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#1f2d45" stroke-dasharray="3 3" />`;
    gridSvg += `<text x="${padL - 6}" y="${Number(y) + 3}" fill="#8b9bb4" font-size="10" text-anchor="end">${fmtRs(val, val !== 0)}</text>`;
  }

  // X-axis labels (5 evenly spaced strikes rounded to 50)
  let xTicksSvg = "";
  for (let i = 0; i <= 4; i++) {
    const xv = Math.round((model.minX + ((model.maxX - model.minX) * i) / 4) / 50) * 50;
    const xp = xPos(xv).toFixed(1);
    const anchor = i === 0 ? "start" : (i === 4 ? "end" : "middle");
    xTicksSvg += `<text x="${xp}" y="${h - 9}" fill="#8b9bb4" font-size="10" text-anchor="${anchor}">${xv.toLocaleString("en-IN")}</text>`;
  }

  const guardsSvg = [
    model.guardLow ? `<line x1="${xPos(model.guardLow).toFixed(1)}" y1="${padT}" x2="${xPos(model.guardLow).toFixed(1)}" y2="${h - padB}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 4" opacity="0.55" />` : "",
    model.guardHigh ? `<line x1="${xPos(model.guardHigh).toFixed(1)}" y1="${padT}" x2="${xPos(model.guardHigh).toFixed(1)}" y2="${h - padB}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 4" opacity="0.55" />` : "",
  ].join("");

  const entrySvg = model.entrySpot && (!model.currentSpot || Math.abs(model.entrySpot - model.currentSpot) >= 25)
    ? `<line x1="${xPos(model.entrySpot).toFixed(1)}" y1="${padT}" x2="${xPos(model.entrySpot).toFixed(1)}" y2="${h - padB}" stroke="#94a3b8" stroke-width="1.1" stroke-dasharray="2 3" opacity="0.7" />`
    : "";

  const spotSvg = model.currentSpot
    ? (() => {
        const sx = xPos(model.currentSpot);
        const pillX = Math.max(padL + 38, Math.min(w - padR - 38, sx));
        return `
          <line x1="${sx.toFixed(1)}" y1="${padT - 2}" x2="${sx.toFixed(1)}" y2="${h - padB}" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 3" />
          <rect x="${(pillX - 42).toFixed(1)}" y="4" width="84" height="17" rx="4" fill="#0f2942" stroke="#38bdf8" stroke-width="0.9" />
          <text x="${pillX.toFixed(1)}" y="15.5" fill="#e0f2fe" font-size="9.5" font-weight="700" text-anchor="middle">Spot ${Math.round(model.currentSpot).toLocaleString("en-IN")}</text>
        `;
      })()
    : "";

  const beSvg = model.breakevens.map((be) => {
    const bx = xPos(be);
    return `<circle cx="${bx.toFixed(1)}" cy="${zeroY.toFixed(1)}" r="3.4" fill="#0a0f1c" stroke="#e2e8f0" stroke-width="1.6" />`;
  }).join("");

  const liveDotSvg = model.currentSpot && model.liveMtm !== null
    ? (() => {
        const lx = xPos(model.currentSpot);
        const ly = yPos(model.liveMtm);
        return `
          <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="7" fill="#f59e0b" opacity="0.22" />
          <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4" fill="#f59e0b" stroke="#080d18" stroke-width="1.4" />
        `;
      })()
    : "";

  const svgHtml = `
    <svg viewBox="0 0 ${w} ${h}" id="payoff-svg-${esc(id)}">
      <defs>
        <clipPath id="po-pos-${esc(id)}"><rect x="${padL}" y="${padT - 4}" width="${w - padL - padR}" height="${Math.max(0, zeroY - (padT - 4)).toFixed(1)}" /></clipPath>
        <clipPath id="po-neg-${esc(id)}"><rect x="${padL}" y="${zeroY.toFixed(1)}" width="${w - padL - padR}" height="${Math.max(0, h - padB - zeroY + 4).toFixed(1)}" /></clipPath>
      </defs>
      ${gridSvg}
      ${guardsSvg}
      ${entrySvg}
      <path d="${areaD}" fill="rgba(16,185,129,0.22)" clip-path="url(#po-pos-${esc(id)})" />
      <path d="${areaD}" fill="rgba(239,68,68,0.22)" clip-path="url(#po-neg-${esc(id)})" />
      <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${w - padR}" y2="${zeroY.toFixed(1)}" stroke="#64748b" stroke-width="1.2" />
      <path d="${lineD}" fill="none" stroke="#10b981" stroke-width="2.3" stroke-linejoin="round" clip-path="url(#po-pos-${esc(id)})" />
      <path d="${lineD}" fill="none" stroke="#ef4444" stroke-width="2.3" stroke-linejoin="round" clip-path="url(#po-neg-${esc(id)})" />
      ${spotSvg}
      ${beSvg}
      ${liveDotSvg}
      <line id="po-cx-${esc(id)}" x1="0" y1="${padT}" x2="0" y2="${h - padB}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="2 2" visibility="hidden" />
      <circle id="po-cd-${esc(id)}" cx="0" cy="0" r="4" fill="#38bdf8" stroke="#080d18" stroke-width="1.4" visibility="hidden" />
      ${xTicksSvg}
      <rect id="po-hit-${esc(id)}" x="${padL}" y="${padT}" width="${w - padL - padR}" height="${h - padT - padB}" fill="transparent" style="cursor:crosshair;" />
    </svg>
  `;
  wrap.insertAdjacentHTML("beforeend", svgHtml);

  const svgEl = document.getElementById(`payoff-svg-${id}`);
  const hit = document.getElementById(`po-hit-${id}`);
  const cx = document.getElementById(`po-cx-${id}`);
  const cd = document.getElementById(`po-cd-${id}`);
  if (!svgEl || !hit || !cx || !cd) return;

  const updatePointer = (clientX) => {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((clientX - rect.left) / rect.width) * w;
    const clampedX = Math.max(padL, Math.min(w - padR, svgX));
    const spot = model.minX + ((clampedX - padL) / (w - padL - padR)) * (model.maxX - model.minX);
    const pnl = computePayoffAtSpot(spot, model.legs, model.defaultQty, model.baseRealized);
    const py = yPos(pnl);
    cx.setAttribute("x1", clampedX.toFixed(1));
    cx.setAttribute("x2", clampedX.toFixed(1));
    cx.setAttribute("visibility", "visible");
    cd.setAttribute("cx", clampedX.toFixed(1));
    cd.setAttribute("cy", py.toFixed(1));
    cd.setAttribute("fill", pnl >= 0 ? "#10b981" : "#ef4444");
    cd.setAttribute("visibility", "visible");
    const pctDiff = model.currentSpot ? ` (${fmtPct(((spot - model.currentSpot) / model.currentSpot) * 100)})` : "";
    tip.innerHTML = `NIFTY <strong>${Math.round(spot).toLocaleString("en-IN")}</strong>${esc(pctDiff)} &middot; Exp P&amp;L: <strong class="${signCls(pnl)}">${fmtRsExact(pnl, true)}</strong>`;
    tip.classList.add("show");
  };

  const clearPointer = () => {
    cx.setAttribute("visibility", "hidden");
    cd.setAttribute("visibility", "hidden");
    tip.classList.remove("show");
  };

  hit.addEventListener("pointermove", (e) => updatePointer(e.clientX));
  hit.addEventListener("pointerdown", (e) => updatePointer(e.clientX));
  hit.addEventListener("pointerleave", clearPointer);
  hit.addEventListener("pointercancel", clearPointer);
}

function renderDte31Section(dte) {
  const cardEl = document.getElementById("dte31LatestCard");
  const histEl = document.getElementById("dte31HistoryList");
  const metaEl = document.getElementById("dte31Meta");
  if (!cardEl || !histEl) return;

  const sum = (dte && dte.summary) || {};
  if (metaEl && dte && dte.schedule) {
    metaEl.textContent = `${dte.schedule} · ${sum.wins || 0}/${sum.total_trades || 0} wins · Net after Dec 2026 charges`;
  }

  const s = dte && dte.latest;
  if (!s) {
    cardEl.innerHTML = `<div class="muted" style="font-size:0.84rem;">No DTE 3&rarr;1 paper trade snapshot synced yet.</div>`;
  } else {
    const isOpen = isTradeOpen(s);
    const statusBadge = isOpen ? "badge-green" : "badge-blue";
    const dateRange = `${fmtDate(s.entry_date)}${s.exit_date ? " → " + fmtDate(s.exit_date) : ""}`;
    const spotLine = s.entry_spot !== null ? `Spot ${s.entry_spot.toLocaleString("en-IN")}${s.exit_spot !== null ? " → " + s.exit_spot.toLocaleString("en-IN") : (s.last_spot !== null ? " → " + s.last_spot.toLocaleString("en-IN") : "")}` : "";
    const vixLine = s.entry_vix !== null ? `VIX ${s.entry_vix}${s.exit_vix !== null ? " → " + s.exit_vix : (s.last_vix !== null ? " → " + s.last_vix : "")}` : "";
    const chgLine = renderChargesLine(s.charges_breakdown);
    const payoffModel = isOpen ? computePayoffModel({
      legs: s.legs,
      qty: s.qty,
      currentSpot: s.last_spot ?? s.entry_spot,
      entrySpot: s.entry_spot,
      guardLow: s.spot_guard_low,
      guardHigh: s.spot_guard_high,
      liveMtm: s.gross_pnl,
      title: `Expiry Payoff Graph · Exp ${fmtDate(s.expiry)}`,
      subtitle: "Pre-charges · Hover or drag to inspect",
    }) : null;
    cardEl.innerHTML = `
      <div class="ddc-session-card">
        <div class="ddc-top-bar">
          <div>
            <div class="ddc-title">Iron Fly ±${esc(s.wing_distance)} <span class="badge ${statusBadge}">${esc(s.status)}</span></div>
            <div class="ddc-meta-line">${esc(dateRange)} &bull; Exp ${esc(fmtDate(s.expiry))} &bull; ATM ${esc(s.atm_strike)} &bull; ${esc(s.lots)} Lot (${esc(s.qty)} qty)</div>
            <div class="ddc-meta-line">${esc([spotLine, vixLine].filter(Boolean).join(" • "))}${s.last_updated_ist ? ` &bull; ${esc(s.last_updated_ist)}` : ""}</div>
          </div>
          <div class="ddc-pnl-hero num">
            <div class="ddc-net-val ${signCls(s.net_pnl)}">${fmtRsExact(s.net_pnl, true)}</div>
            <div class="ddc-meta-line">Net P&amp;L (after chg)</div>
          </div>
        </div>

        <div class="ddc-stats-row num">
          <div><div class="muted">Gross</div><strong class="${signCls(s.gross_pnl)}">${fmtRsExact(s.gross_pnl, true)}</strong></div>
          <div><div class="muted">Charges</div><strong>${fmtRsExact(s.charges)}</strong></div>
          <div><div class="muted">Credit</div><strong>${s.entry_credit_rs ? fmtRsExact(s.entry_credit_rs) : "—"}</strong></div>
        </div>

        <div class="ddc-stats-row num">
          <div><div class="muted">Breakevens</div><strong>${s.breakeven_low ? esc(Math.round(s.breakeven_low)) : "—"}–${s.breakeven_high ? esc(Math.round(s.breakeven_high)) : "—"}</strong></div>
          <div><div class="muted">Peak MTM</div><strong class="${signCls(s.peak_mtm)}">${s.peak_mtm !== null ? fmtRsExact(s.peak_mtm, true) : "—"}</strong></div>
          <div><div class="muted">Trough</div><strong class="${signCls(s.trough_mtm)}">${s.trough_mtm !== null ? fmtRsExact(s.trough_mtm, true) : "—"}</strong></div>
        </div>

        ${payoffModel ? renderPayoffShell("dte31", payoffModel) : ""}
        ${renderDte31LegsTable(s.legs)}

        ${(s.exit_reason || chgLine || s.seeded_note) ? `
          <div class="email-box">
            <div class="email-box-title">${s.exit_reason ? esc(s.exit_reason) : "Trade Notes &amp; Charges"}</div>
            ${chgLine ? `<div>${chgLine}</div>` : ""}
            ${s.seeded_note ? `<div class="muted" style="margin-top:4px;">${esc(s.seeded_note)}</div>` : ""}
          </div>
        ` : ""}
      </div>
    `;
    if (payoffModel) bindPayoffChart("dte31", payoffModel);
  }

  const trades = (dte && dte.trades) || [];
  histEl.innerHTML = trades.length
    ? trades.map((t, idx) => `
        <div class="history-item ${idx === 0 ? "open" : ""}" onclick="this.classList.toggle('open')">
          <div class="history-head">
            <div>
              <strong class="mono">${esc(fmtDate(t.entry_date))} &rarr; ${esc(fmtDate(t.exit_date))}</strong>
              <span class="badge badge-blue">CLOSED</span>
              <div class="ddc-meta-line">Exp ${esc(fmtDate(t.expiry))} &bull; Gross ${fmtRsExact(t.gross_pnl, true)} &bull; Chg ${fmtRsExact(t.charges)}</div>
            </div>
            <div class="num" style="text-align:right;">
              <strong class="${signCls(t.net_pnl)}">${fmtRsExact(t.net_pnl, true)}</strong>
              <div class="ddc-meta-line">Cum: ${fmtRs(t.cum_pnl, true)}</div>
            </div>
          </div>
          <div class="history-body">
            ${renderDte31LegsTable(t.legs)}
            <div class="email-box">
              <div class="email-box-title">${esc(t.exit_reason || "Closed Trade Details")}</div>
              ${renderChargesLine(t.charges_breakdown) || `Total Charges: ${fmtRsExact(t.charges)}`}
            </div>
          </div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.82rem;padding:8px 0;">No closed DTE 3&rarr;1 paper trades yet.</div>`;
}

function renderSl30LegsTable(legs) {
  if (!legs || !legs.length) return `<div class="muted" style="font-size:0.78rem;">No legs recorded yet.</div>`;
  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Side</th><th>Strike</th><th>Type</th><th class="num">Entry ₹</th><th class="num">SL ₹</th><th class="num">Exit/LTP ₹</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${legs.map((l) => {
            const stBadge = l.status === "STOPPED" ? "badge-red" : (l.status === "ACTIVE" ? "badge-green" : "badge-blue");
            const px = l.exit_price !== null && l.exit_price !== undefined ? l.exit_price : l.last_ltp;
            const stLbl = l.exit_reason ? `${l.status} (${l.exit_reason})` : (l.status || "—");
            return `
              <tr>
                <td><span class="badge ${l.side === "BUY" ? "badge-green" : "badge-red"}">${esc(l.side)}</span></td>
                <td class="mono"><strong>${esc(l.strike)}</strong></td>
                <td>${esc(l.type)}</td>
                <td class="num">₹${esc(l.entry_price)}</td>
                <td class="num">${l.active_sl !== null && l.active_sl !== undefined ? `₹${esc(l.active_sl)}` : "—"}</td>
                <td class="num">${px !== null && px !== undefined ? `₹${esc(px)}` : "—"}</td>
                <td><span class="badge ${stBadge}">${esc(stLbl)}</span></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderSl30EventsBox(events, title) {
  if (!events || !events.length) return "";
  return `
    <div class="email-box">
      <div class="email-box-title">${esc(title || "SL / CTC Trigger Log")}</div>
      <div class="event-list">
        ${events.map((ev) => `<div class="event-item">${esc(ev)}</div>`).join("")}
      </div>
    </div>
  `;
}

function renderSl30Section(sl30) {
  const cardEl = document.getElementById("sl30LatestCard");
  const histEl = document.getElementById("sl30HistoryList");
  const metaEl = document.getElementById("sl30Meta");
  if (!cardEl || !histEl) return;

  const sIf = (sl30 && sl30.summary_if600) || {};
  const sNk = (sl30 && sl30.summary_naked) || {};
  if (metaEl && sl30 && sl30.schedule) {
    metaEl.textContent = `${sl30.schedule} · IF w600: ${sIf.wins || 0}/${sIf.total_trades || 0} · Naked: ${sNk.wins || 0}/${sNk.total_trades || 0}`;
  }

  const s = sl30 && sl30.latest;
  if (!s) {
    cardEl.innerHTML = `<div class="muted" style="font-size:0.84rem;">No 0-DTE SL30%+CTC paper trade snapshot synced yet.</div>`;
  } else {
    const isOpen = isTradeOpen(s);
    const statusBadge = isOpen ? "badge-green" : "badge-blue";
    const ctcBadge = s.ctc_armed ? `<span class="badge badge-amber">CTC ARMED</span>` : "";
    const if600 = s.if600 || {};
    const naked = s.naked || {};
    const spotLine = s.entry_spot !== null ? `Spot ${s.entry_spot.toLocaleString("en-IN")}${s.exit_spot !== null ? " → " + s.exit_spot.toLocaleString("en-IN") : (s.last_spot !== null ? " → " + s.last_spot.toLocaleString("en-IN") : "")}` : "";
    const payoffModel = isOpen ? computePayoffModel({
      legs: s.legs,
      qty: s.qty,
      currentSpot: s.last_spot ?? s.entry_spot,
      entrySpot: s.entry_spot,
      liveMtm: if600.gross_pnl,
      title: `Expiry Payoff Graph · IF w${s.wing_distance}`,
      subtitle: "Incl. stopped leg P&L · Pre-charges",
    }) : null;
    cardEl.innerHTML = `
      <div class="ddc-session-card">
        <div class="ddc-top-bar">
          <div>
            <div class="ddc-title">0-DTE SL${Math.round((s.sl_pct || 0.3) * 100)}%+CTC <span class="badge ${statusBadge}">${esc(s.status)}</span> ${ctcBadge}</div>
            <div class="ddc-meta-line">${esc(fmtDate(s.date))} &bull; ATM ${esc(s.atm_strike)} &bull; Wings ±${esc(s.wing_distance)} &bull; ${esc(s.lots)} Lot (${esc(s.qty)} qty)</div>
            <div class="ddc-meta-line">${esc(spotLine)}${s.entry_vix !== null ? ` &bull; VIX ${esc(s.entry_vix)}` : ""}${s.exit_time_ist ? ` &bull; Exit ${esc(s.exit_time_ist)}` : (s.last_updated_ist ? ` &bull; ${esc(s.last_updated_ist)}` : "")}</div>
          </div>
          <div class="ddc-pnl-hero num">
            <div class="ddc-net-val ${signCls(if600.net_pnl)}">${fmtRsExact(if600.net_pnl, true)}</div>
            <div class="ddc-meta-line">IF w600 Net</div>
          </div>
        </div>

        <div class="sl30-compare-grid">
          <div class="variant-box primary">
            <div class="variant-head">
              <span>IF w${esc(s.wing_distance)} <span class="badge badge-blue">PRIMARY</span></span>
              <span class="muted num">${esc(if600.orders || 0)} orders</span>
            </div>
            <div class="variant-metrics num">
              <div><div class="muted">Gross</div><strong class="${signCls(if600.gross_pnl)}">${fmtRsExact(if600.gross_pnl, true)}</strong></div>
              <div><div class="muted">Charges</div><strong>${fmtRsExact(if600.charges)}</strong></div>
              <div><div class="muted">Net</div><strong class="${signCls(if600.net_pnl)}">${fmtRsExact(if600.net_pnl, true)}</strong></div>
            </div>
          </div>
          <div class="variant-box">
            <div class="variant-head">
              <span>Naked Straddle <span class="badge badge-amber">SHADOW</span></span>
              <span class="muted num">${esc(naked.orders || 0)} orders</span>
            </div>
            <div class="variant-metrics num">
              <div><div class="muted">Gross</div><strong class="${signCls(naked.gross_pnl)}">${fmtRsExact(naked.gross_pnl, true)}</strong></div>
              <div><div class="muted">Charges</div><strong>${fmtRsExact(naked.charges)}</strong></div>
              <div><div class="muted">Net</div><strong class="${signCls(naked.net_pnl)}">${fmtRsExact(naked.net_pnl, true)}</strong></div>
            </div>
          </div>
        </div>

        ${payoffModel ? renderPayoffShell("sl30", payoffModel) : ""}
        ${renderSl30LegsTable(s.legs)}
        ${renderSl30EventsBox(s.events, s.exit_reason ? `SL / CTC Trigger Log · ${s.exit_reason}` : "SL / CTC Trigger Log")}
      </div>
    `;
    if (payoffModel) bindPayoffChart("sl30", payoffModel);
  }

  const trades = (sl30 && sl30.trades) || [];
  histEl.innerHTML = trades.length
    ? trades.map((t, idx) => `
        <div class="history-item ${idx === 0 ? "open" : ""}" onclick="this.classList.toggle('open')">
          <div class="history-head">
            <div>
              <strong class="mono">${esc(fmtDate(t.date))}</strong>
              <span class="badge badge-blue">CLOSED</span>
              <div class="ddc-meta-line">ATM ${esc(t.atm_strike)} &bull; ${esc(t.exit_reason || "")}</div>
            </div>
            <div class="num" style="text-align:right;">
              <strong class="${signCls((t.if600 || {}).net_pnl)}">IF ${fmtRsExact((t.if600 || {}).net_pnl, true)}</strong>
              <div class="ddc-meta-line">Naked: ${fmtRsExact((t.naked || {}).net_pnl, true)}</div>
            </div>
          </div>
          <div class="history-body">
            ${renderSl30LegsTable(t.legs)}
            ${renderSl30EventsBox(t.events, "SL / CTC Trigger Log")}
            <div class="email-box">
              <div class="email-box-title">Charges Breakdown</div>
              <div><strong>IF w${esc(t.wing_distance)}:</strong> ${renderChargesLine((t.if600 || {}).charges_breakdown) || fmtRsExact((t.if600 || {}).charges)}</div>
              <div style="margin-top:4px;"><strong>Naked:</strong> ${renderChargesLine((t.naked || {}).charges_breakdown) || fmtRsExact((t.naked || {}).charges)}</div>
            </div>
          </div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.82rem;padding:8px 0;">No closed 0-DTE SL30%+CTC paper trades yet.</div>`;
}

function renderDdcFlyTab() {
  const ddc = state.data.ddc_fly || {};
  const paper = state.data.paper_strategies || {};
  const dte = paper.dte3_1 || {};
  const sl30 = paper.sl30_0dte || {};
  const comb = paper.combined_summary || {};

  // Strictly filter NIFTY-only client-side as well (safe fallback if cached JSON is older)
  const sessions = (ddc.sessions || []).filter((s) => String(s.index || "").toUpperCase() === "NIFTY");
  const niftyCurve = (ddc.equity_curve || []).filter((c) => String(c.index || "").toUpperCase() === "NIFTY");
  const ddcSumNifty = sessions.length
    ? sessions.reduce((acc, s) => acc + Number(s.net_pnl || 0), 0)
    : Number((ddc.summary || {}).nifty_pnl || 0);
  const ddcWins = sessions.filter((s) => Number(s.net_pnl || 0) > 0).length;

  const dteNet = Number(((dte.summary || {}).net_pnl) || 0);
  const dteWins = Number(((dte.summary || {}).wins) || 0);
  const dteTot = Number(((dte.summary || {}).total_trades) || 0);

  const slIfNet = Number(((sl30.summary_if600 || {}).net_pnl) || 0);
  const slNkNet = Number(((sl30.summary_naked || {}).net_pnl) || 0);
  const slWins = Number(((sl30.summary_if600 || {}).wins) || 0);
  const slTot = Number(((sl30.summary_if600 || {}).total_trades) || 0);

  const combinedPnl = comb.combined_pnl !== undefined ? Number(comb.combined_pnl) : (ddcSumNifty + dteNet + slIfNet);
  const totalTrades = comb.total_trades !== undefined ? Number(comb.total_trades) : (sessions.length + dteTot + slTot);
  const totalWins = comb.wins !== undefined ? Number(comb.wins) : (ddcWins + dteWins + slWins);
  const winRate = totalTrades > 0 ? ((100 * totalWins) / totalTrades).toFixed(1) : "0.0";

  document.getElementById("ddcSummaryKpis").innerHTML = `
    <div class="kpi-box">
      <div class="kpi-label">Combined Paper P&amp;L (3)</div>
      <div class="kpi-val num ${signCls(combinedPnl)}">${fmtRsExact(combinedPnl, true)}</div>
      <div class="ddc-meta-line">${totalWins}/${totalTrades} wins (${winRate}%)</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">DDC-Fly NIFTY (Pre-Chg)</div>
      <div class="kpi-val num ${signCls(ddcSumNifty)}">${fmtRsExact(ddcSumNifty, true)}</div>
      <div class="ddc-meta-line">${ddcWins}/${sessions.length} wins</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">DTE 3&rarr;1 IF w500 (Net)</div>
      <div class="kpi-val num ${signCls(dteNet)}">${fmtRsExact(dteNet, true)}</div>
      <div class="ddc-meta-line">${dteWins}/${dteTot} wins</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">0-DTE SL30% IF w600</div>
      <div class="kpi-val num ${signCls(slIfNet)}">${fmtRsExact(slIfNet, true)}</div>
      <div class="ddc-meta-line">Naked: ${fmtRsExact(slNkNet, true)} (${slWins}/${slTot})</div>
    </div>
  `;

  const noteEl = document.getElementById("foPaperNote");
  if (noteEl && comb.note) {
    noteEl.textContent = `${comb.note} SENSEX is paused & removed.`;
  }

  // Toggle strategy sections based on active filter pill
  const showDte = state.foStrategy === "ALL" || state.foStrategy === "DTE31";
  const showSl = state.foStrategy === "ALL" || state.foStrategy === "SL30";
  const showDdc = state.foStrategy === "ALL" || state.foStrategy === "DDC";
  const secDte = document.getElementById("foSecDte31");
  const secSl = document.getElementById("foSecSl30");
  const secDdc = document.getElementById("foSecDdc");
  if (secDte) secDte.style.display = showDte ? "block" : "none";
  if (secSl) secSl.style.display = showSl ? "block" : "none";
  if (secDdc) secDdc.style.display = showDdc ? "block" : "none";

  renderDte31Section(dte);
  renderSl30Section(sl30);

  // NIFTY DDC-Fly latest card
  const latestMap = ddc.latest_by_index || {};
  const niftyLatest = latestMap.NIFTY || sessions[0] || null;
  let ddcPayoffModel = null;
  document.getElementById("ddcLatestCards").innerHTML = niftyLatest
    ? (() => {
        const s = niftyLatest;
        const isOpen = isTradeOpen(s);
        const statusBadge = isOpen ? "badge-green" : "badge-blue";
        const lockBadge = s.trail_locked ? `<span class="badge badge-amber">PROFIT LOCKED</span>` : "";
        const windowMeta = s.entry_time_ist ? ` &bull; ${esc(s.entry_time_ist)}${s.exit_time_ist ? " &rarr; " + esc(s.exit_time_ist) : ""}` : "";
        ddcPayoffModel = isOpen ? computePayoffModel({
          legs: s.legs,
          qty: s.qty,
          realizedPnl: s.realized_pnl,
          currentSpot: s.spot ?? s.initial_atm,
          entrySpot: s.initial_atm,
          liveMtm: s.net_pnl,
          title: `Expiry Payoff Graph · NIFTY ${s.dte_mode}`,
          subtitle: "Incl. realized roll P&L · Pre-charges",
        }) : null;
        return `
          <div class="ddc-session-card">
            <div class="ddc-top-bar">
              <div>
                <div class="ddc-title">NIFTY ${esc(s.dte_mode)} <span class="badge ${statusBadge}">${esc(s.status)}</span> ${lockBadge}</div>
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

            ${ddcPayoffModel ? renderPayoffShell("ddc", ddcPayoffModel) : ""}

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
      })()
    : `<div class="muted" style="font-size:0.84rem;">No NIFTY DDC-Fly sessions recorded from 07-Dec-2026 onward yet.</div>`;
  if (ddcPayoffModel) bindPayoffChart("ddc", ddcPayoffModel);

  // Recompute NIFTY-only cumulative curve cleanly
  let runningNifty = 0;
  const niftyCurvePts = niftyCurve.map((c) => {
    runningNifty += Number(c.net_pnl || 0);
    return { x: c.date, y: Math.round(runningNifty * 100) / 100 };
  });
  const curveEl = document.getElementById("ddcChartBox");
  if (niftyCurvePts.length <= 1) {
    const onlyPt = niftyCurvePts[0];
    curveEl.innerHTML = onlyPt
      ? `<div style="font-size:0.82rem;display:flex;justify-content:space-between;align-items:center;"><span>Started <strong>${esc(fmtDate(onlyPt.x))}</strong> (NIFTY) &bull; Multi-day curve plots from Day 2 onward</span><strong class="num ${signCls(onlyPt.y)}">${fmtRsExact(onlyPt.y, true)}</strong></div>`
      : `<div class="muted" style="font-size:0.8rem;">No curve data yet.</div>`;
  } else {
    renderLineChart(
      curveEl,
      [{ label: `NIFTY DDC-Fly Cumulative (${fmtRsExact(ddcSumNifty, true)})`, color: "#38bdf8", width: 2.5, points: niftyCurvePts }],
      165
    );
  }

  let runHistCum = 0;
  const cumByDate = {};
  [...sessions].reverse().forEach((s) => {
    runHistCum += Number(s.net_pnl || 0);
    cumByDate[s.date] = Math.round(runHistCum * 100) / 100;
  });

  document.getElementById("ddcHistoryList").innerHTML = sessions.length
    ? sessions.map((s, idx) => `
        <div class="history-item ${idx === 0 ? "open" : ""}" onclick="this.classList.toggle('open')">
          <div class="history-head">
            <div>
              <strong class="mono">${esc(fmtDate(s.date))}</strong> &bull;
              <strong>NIFTY</strong> <span class="muted">${esc(s.dte_mode)}</span>
              <span class="badge ${s.status === "ACTIVE" ? "badge-green" : "badge-blue"}">${esc(s.status)}</span>
              <div class="ddc-meta-line">ATM ${esc(s.initial_atm)} &bull; ${esc(s.lots)} Lot &bull; Rolls ${s.rolls_done}/${s.max_rolls}</div>
            </div>
            <div class="num" style="text-align:right;">
              <strong class="${signCls(s.net_pnl)}">${fmtRsExact(s.net_pnl, true)}</strong>
              <div class="ddc-meta-line">Cum: ${fmtRs(cumByDate[s.date] ?? s.cum_pnl, true)}</div>
            </div>
          </div>
          <div class="history-body">
            ${renderRollDetailsHtml(s)}
            <div class="email-box">${esc(buildSynthesizedLedger(s))}</div>
          </div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.82rem;padding:8px 0;">No NIFTY DDC-Fly sessions recorded from 07-Dec-2026 onward yet.</div>`;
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

document.querySelectorAll("#opt2SubTabs .sub-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#opt2SubTabs .sub-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.opt2Sub = btn.dataset.opt2sub;
    if (state.data) renderEquityTab();
  });
});

document.querySelectorAll("#foStrategyGroup .pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#foStrategyGroup .pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.foStrategy = btn.dataset.strategy;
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
