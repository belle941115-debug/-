/* ==========================================================================
   BioNova Publication Chart Engine & Seaborn-Ready Style Studio
   19 built-in styles (incl. BioNova Starry, Python seaborn darkgrid/whitegrid,
   Nature, Lancet, APA, SPSS, ggplot2, Stata, SAS) + Custom Style Editor
   + Per-Chart Axis Min/Max/Step + SVG & High-DPI PNG Export
   ========================================================================== */
"use strict";

var AXIS_OV = null;
var DL_OFF = false;

function nice(lo, hi, c = 5) {
  if (!(hi > lo)) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / c;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= raw);
  const a = Math.floor(lo / st) * st;
  const b = Math.ceil(hi / st) * st;
  const t = [];
  for (let v = a; v <= b + st * 1e-6; v += st) t.push(+v.toPrecision(12));
  return { lo: a, hi: b, ticks: t };
}

function axisOverride(n, o, c) {
  const lo = Number.isFinite(o.min) ? o.min : n.lo;
  const hi = Number.isFinite(o.max) ? o.max : n.hi;
  if (!(hi > lo)) return n;
  let ticks;
  if (o.step > 0 && (hi - lo) / o.step <= 60) {
    ticks = [];
    const st = o.step;
    const a = Math.ceil(lo / st - 1e-9) * st;
    for (let v = a; v <= hi + st * 1e-6; v += st) ticks.push(+v.toPrecision(12));
  } else {
    ticks = nice(lo, hi, c).ticks.filter(v => v >= lo - 1e-9 && v <= hi + 1e-9);
  }
  return { lo, hi, ticks };
}

function lin(lo, hi, r0, r1, c) {
  let n = nice(lo, hi, c);
  const ov = AXIS_OV && (r0 > r1 ? AXIS_OV.y : AXIS_OV.x);
  if (ov) n = axisOverride(n, ov, c);
  const f = v => r0 + ((v - n.lo) / (n.hi - n.lo)) * (r1 - r0);
  f.ticks = n.ticks;
  f.lo = n.lo;
  f.hi = n.hi;
  return f;
}

const svgOpen = (W, H, label) => `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">`;

function yAxis(f, m, W) {
  const top = f(f.hi), bot = f(f.lo);
  return `<rect class="panel" x="${m.l}" y="${top.toFixed(1)}" width="${W - m.r - m.l}" height="${(bot - top).toFixed(1)}"/><line class="yaxis" x1="${m.l}" x2="${m.l}" y1="${top.toFixed(1)}" y2="${bot.toFixed(1)}"/>` +
    f.ticks.map(v => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${f(v).toFixed(1)}" y2="${f(v).toFixed(1)}"/><text class="tk" x="${m.l - 6}" y="${(f(v) + 4).toFixed(1)}" text-anchor="end">${ft(v)}</text>`).join("");
}

function xAxis(f, m, H) {
  return `<line class="axis" x1="${f(f.lo)}" x2="${f(f.hi)}" y1="${H - m.b}" y2="${H - m.b}"/>` +
    f.ticks.map(v => `<text class="tk" x="${f(v).toFixed(1)}" y="${H - m.b + 15}" text-anchor="middle">${ft(v)}</text>`).join("");
}

const col = i => `var(--c${(i % 6) + 1})`;

function svgHist(a, name, opt = {}) {
  const W = 560, H = 235, m = { l: 46, r: 16, t: 14, b: 42 }, n = a.length;
  const lo = Math.min(...a, opt.ref != null && isFinite(opt.ref) ? opt.ref : Infinity);
  const hi = Math.max(...a, opt.ref != null && isFinite(opt.ref) ? opt.ref : -Infinity);
  const k = Math.max(5, Math.min(18, Math.ceil(Math.log2(n) + 1)));
  const w = (hi - lo) / k || 1;
  const cnt = new Array(k).fill(0);
  a.forEach(v => { let i = Math.floor((v - lo) / w); if (i >= k) i = k - 1; if (i < 0) i = 0; cnt[i]++; });
  const mu = mean(a), s = sd(a) || 1;
  const pdf = x => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)) * n * w;
  const xs = lin(lo, hi, m.l, W - m.r), ys = lin(0, Math.max(...cnt, pdf(mu)), H - m.b, m.t, 4);
  let o = svgOpen(W, H, `${name} 直方圖`) + yAxis(ys, m, W) + xAxis(xs, m, H);
  cnt.forEach((c, i) => {
    const x0 = xs(lo + i * w), x1 = xs(lo + (i + 1) * w);
    o += `<rect x="${(x0 + 0.6).toFixed(1)}" y="${ys(c).toFixed(1)}" width="${Math.max(0.5, x1 - x0 - 1.2).toFixed(1)}" height="${Math.max(0, ys(0) - ys(c)).toFixed(1)}" fill="var(--c1)" fill-opacity=".34" stroke="var(--c1)" stroke-opacity=".75" rx="1.5"/>`;
  });
  let d = "";
  for (let i = 0; i <= 80; i++) {
    const x = lo + (hi - lo) * i / 80;
    d += (i ? "L" : "M") + xs(x).toFixed(1) + " " + ys(pdf(x)).toFixed(1);
  }
  o += `<path d="${d}" fill="none" stroke="var(--c2)" stroke-width="2.2"/>`;
  if (opt.ref != null && isFinite(opt.ref)) {
    const rx = xs(opt.ref);
    o += `<line x1="${rx.toFixed(1)}" x2="${rx.toFixed(1)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--c3)" stroke-width="2" stroke-dasharray="4 3"/>`;
    o += `<text class="tk" x="${(rx + 5).toFixed(1)}" y="${m.t + 12}" style="fill:var(--c3)">μ₀ = ${fx(opt.ref)}</text>`;
  }
  o += `<text class="ttl" x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle">${esc(name)}（曲線為對應常態密度曲線）</text></svg>`;
  return o;
}

function svgQQ(a, name) {
  const W = 320, H = 265, m = { l: 42, r: 14, t: 14, b: 42 }, n = a.length;
  const s = sorted(a), mu = mean(a), sdv = sd(a) || 1;
  const pts = s.map((v, i) => [qnorm((i + 1 - 0.375) / (n + 0.25)), (v - mu) / sdv]);
  const r = Math.max(2.5, ...pts.map(p => Math.max(Math.abs(p[0]), Math.abs(p[1]))));
  const xs = lin(-r, r, m.l, W - m.r, 4), ys = lin(-r, r, H - m.b, m.t, 4);
  let o = svgOpen(W, H, `${name} 常態 Q-Q 圖`) + yAxis(ys, m, W) + xAxis(xs, m, H);
  o += `<line x1="${xs(xs.lo)}" y1="${ys(xs.lo)}" x2="${xs(xs.hi)}" y2="${ys(xs.hi)}" stroke="var(--c2)" stroke-width="1.6" stroke-dasharray="4 2"/>`;
  pts.forEach(p => { o += `<circle cx="${xs(p[0]).toFixed(1)}" cy="${ys(p[1]).toFixed(1)}" r="3.2" fill="var(--c1)" fill-opacity=".72"/>`; });
  o += `<text class="ttl" x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle">理論常態分位數（越貼線越接近常態）</text></svg>`;
  return o;
}

function svgGroups(groups, labels, yname) {
  const W = 560, H = 285, m = { l: 50, r: 16, t: 16, b: 48 }, all = groups.flat();
  const ys = lin(Math.min(...all), Math.max(...all), H - m.b, m.t), bw = (W - m.l - m.r) / groups.length;
  let o = svgOpen(W, H, `${yname} 各組分布`) + yAxis(ys, m, W);
  groups.forEach((g, i) => {
    const cx = m.l + bw * (i + 0.5);
    const q1 = quant(g, 0.25), q3 = quant(g, 0.75), md = quant(g, 0.5), iq = q3 - q1;
    const inside = g.filter(v => v >= q1 - 1.5 * iq && v <= q3 + 1.5 * iq);
    const lo = Math.min(...(inside.length ? inside : g)), hi = Math.max(...(inside.length ? inside : g));
    const bwid = Math.min(48, bw * 0.34), bx = cx - bwid / 2 - 12, c = col(i);
    o += `<line x1="${bx + bwid / 2}" x2="${bx + bwid / 2}" y1="${ys(lo)}" y2="${ys(hi)}" stroke="${c}" stroke-width="1.3"/>`;
    o += `<rect x="${bx}" y="${ys(q3)}" width="${bwid}" height="${Math.max(1, ys(q1) - ys(q3))}" fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="1.5" rx="3"/>`;
    o += `<line x1="${bx}" x2="${bx + bwid}" y1="${ys(md)}" y2="${ys(md)}" stroke="${c}" stroke-width="2.5"/>`;
    g.forEach((v, j) => {
      const jx = bx + bwid / 2 + (((j * 0.618034) % 1) - 0.5) * bwid * 0.8;
      const out = v < q1 - 1.5 * iq || v > q3 + 1.5 * iq;
      o += `<circle cx="${jx.toFixed(1)}" cy="${ys(v).toFixed(1)}" r="${out ? 3.8 : 2.7}" fill="${out ? "var(--bad)" : c}" fill-opacity="${out ? 1 : 0.52}"><title>${esc(labels[i])}：${fx(v)}${out ? "（極端值）" : ""}</title></circle>`;
    });
    if (g.length > 1) {
      const [l, h] = meanCI(g), mx = bx + bwid + 16, my = ys(mean(g));
      o += `<line x1="${mx}" x2="${mx}" y1="${ys(h)}" y2="${ys(l)}" stroke="var(--ink)" stroke-width="1.7"/>`;
      o += `<line x1="${mx - 4.5}" x2="${mx + 4.5}" y1="${ys(h)}" y2="${ys(h)}" stroke="var(--ink)" stroke-width="1.5"/>`;
      o += `<line x1="${mx - 4.5}" x2="${mx + 4.5}" y1="${ys(l)}" y2="${ys(l)}" stroke="var(--ink)" stroke-width="1.5"/>`;
      o += `<rect x="${mx - 4}" y="${my - 4}" width="8" height="8" transform="rotate(45 ${mx} ${my})" fill="var(--ink)"/>`;
    }
    o += `<text class="lbl" x="${cx}" y="${H - m.b + 19}" text-anchor="middle">${esc(labels[i])}</text><text class="tk" x="${cx}" y="${H - m.b + 35}" text-anchor="middle">n = ${g.length}</text>`;
  });
  return o + "</svg>";
}

function svgScatter(x, y, xn, yn, opt = {}) {
  const W = 560, H = 295, m = { l: 52, r: 16, t: 16, b: 46 };
  const xs = lin(Math.min(...x), Math.max(...x), m.l, W - m.r);
  const ys = lin(Math.min(...y, opt.zero ? 0 : Infinity), Math.max(...y, opt.zero ? 0 : -Infinity), H - m.b, m.t);
  let o = svgOpen(W, H, `${xn} 與 ${yn} 散佈圖`) + yAxis(ys, m, W) + xAxis(xs, m, H);
  if (opt.zero) o += `<line x1="${m.l}" x2="${W - m.r}" y1="${ys(0)}" y2="${ys(0)}" stroke="var(--c2)" stroke-width="1.6" stroke-dasharray="4 3"/>`;
  if (opt.fit) {
    const r = ols(x.map(v => [1, v]), y);
    if (r) {
      const a = xs.lo, b = xs.hi;
      const ya = Math.max(ys.lo, Math.min(ys.hi, r.b[0] + r.b[1] * a));
      const yb = Math.max(ys.lo, Math.min(ys.hi, r.b[0] + r.b[1] * b));
      const xa = Math.abs(r.b[1]) > 1e-12 ? (ya - r.b[0]) / r.b[1] : a;
      const xb = Math.abs(r.b[1]) > 1e-12 ? (yb - r.b[0]) / r.b[1] : b;
      o += `<line x1="${xs(xa).toFixed(1)}" y1="${ys(ya).toFixed(1)}" x2="${xs(xb).toFixed(1)}" y2="${ys(yb).toFixed(1)}" stroke="var(--c2)" stroke-width="2.2"/>`;
    }
  }
  x.forEach((v, i) => {
    o += `<circle cx="${xs(v).toFixed(1)}" cy="${ys(y[i]).toFixed(1)}" r="3.8" fill="var(--c1)" fill-opacity=".62"><title>${esc(xn)} ${fx(v)}，${esc(yn)} ${fx(y[i])}</title></circle>`;
  });
  o += `<text class="ttl" x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle">${esc(xn)}</text><text class="ttl" transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(yn)}</text></svg>`;
  return o;
}

function svgBars(labels, counts, name) {
  const W = 560, rowH = 28, m = { l: 112, r: 68, t: 8, b: 8 }, H = m.t + m.b + labels.length * rowH;
  const mx = Math.max(...counts, 1), tot = sum(counts) || 1;
  let o = svgOpen(W, H, `${name} 次數分配`);
  labels.forEach((l, i) => {
    const y = m.t + i * rowH, w = (W - m.l - m.r) * counts[i] / mx;
    o += `<text class="lbl" x="${m.l - 8}" y="${y + 18}" text-anchor="end">${esc(String(l).slice(0, 10))}</text>`;
    o += `<rect x="${m.l}" y="${y + 5}" width="${Math.max(1, w).toFixed(1)}" height="${rowH - 10}" fill="var(--c1)" fill-opacity=".8" rx="3"/>`;
    o += `<text class="tk" x="${(m.l + w + 7).toFixed(1)}" y="${y + 18}">${counts[i]}（${fx(100 * counts[i] / tot, 0)}%）</text>`;
  });
  return o + "</svg>";
}

function svgStack(O, la, lb, an, bn) {
  const W = 560, rowH = 32, m = { l: 98, r: 16, t: 36, b: 10 }, H = m.t + m.b + la.length * rowH;
  let o = svgOpen(W, H, `${an} × ${bn} 百分比堆疊圖`), lx = m.l;
  lb.forEach((b, j) => {
    o += `<rect x="${lx}" y="9" width="11" height="11" fill="${col(j)}" rx="2.5"/><text class="lbl" x="${lx + 15}" y="19">${esc(String(b).slice(0, 8))}</text>`;
    lx += 26 + Math.min(8, String(b).length) * 13;
  });
  la.forEach((a, i) => {
    const y = m.t + i * rowH, tot = sum(O[i]); let x = m.l;
    o += `<text class="lbl" x="${m.l - 8}" y="${y + 20}" text-anchor="end">${esc(String(a).slice(0, 8))}</text>`;
    O[i].forEach((c, j) => {
      const w = tot ? (W - m.l - m.r) * c / tot : 0;
      o += `<rect x="${x.toFixed(1)}" y="${y + 5}" width="${Math.max(0, w - 1.2).toFixed(1)}" height="${rowH - 10}" fill="${col(j)}" fill-opacity=".85" rx="2"/>`;
      if (w > 34) o += `<text x="${(x + w / 2).toFixed(1)}" y="${y + 20}" text-anchor="middle" style="fill:#041016;font-weight:700;font-size:11px">${fx(100 * c / tot, 0)}%</text>`;
      x += w;
    });
  });
  return o + "</svg>";
}

function svgForest(items, xlabel) {
  const W = 560, rowH = 30, m = { l: 155, r: 20, t: 12, b: 42 }, H = m.t + m.b + items.length * rowH;
  const vals = items.flatMap(it => [it.lo, it.hi]).filter(v => isFinite(v) && v > 0).map(Math.log);
  let lo = Math.min(...vals, 0), hi = Math.max(...vals, 0);
  if (hi - lo < 0.5) { lo -= 0.25; hi += 0.25; }
  const xs = v => m.l + ((Math.log(v) - lo) / (hi - lo)) * (W - m.l - m.r);
  const tks = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].filter(v => Math.log(v) >= lo - 1e-9 && Math.log(v) <= hi + 1e-9);
  let o = svgOpen(W, H, "勝算比森林圖");
  tks.forEach(v => { o += `<line class="grid" x1="${xs(v)}" x2="${xs(v)}" y1="${m.t}" y2="${H - m.b}"/><text class="tk" x="${xs(v)}" y="${H - m.b + 16}" text-anchor="middle">${v}</text>`; });
  o += `<line x1="${xs(1)}" x2="${xs(1)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--muted)" stroke-dasharray="3 3"/>`;
  items.forEach((it, i) => {
    const y = m.t + i * rowH + rowH / 2, sig = it.lo > 1 || it.hi < 1, c = sig ? "var(--c1)" : "var(--muted)";
    o += `<text class="lbl" x="${m.l - 8}" y="${y + 4}" text-anchor="end">${esc(it.name.slice(0, 14))}</text>`;
    o += `<line x1="${xs(Math.max(it.lo, Math.exp(lo))).toFixed(1)}" x2="${xs(Math.min(it.hi, Math.exp(hi))).toFixed(1)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="2.2"/>`;
    o += `<circle cx="${xs(Math.max(Math.exp(lo), Math.min(Math.exp(hi), it.est))).toFixed(1)}" cy="${y}" r="5.2" fill="${c}"><title>${esc(it.name)}：OR = ${fx(it.est)} [${fx(it.lo)}, ${fx(it.hi)}]</title></circle>`;
  });
  return o + `<text class="ttl" x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle">${xlabel}</text></svg>`;
}

function svgMeans(labels, est, lo, hi, raw, yname) {
  const W = 560, H = 275, m = { l: 50, r: 16, t: 32, b: 42 };
  const ys = lin(Math.min(...lo, ...raw), Math.max(...hi, ...raw), H - m.b, m.t), bw = (W - m.l - m.r) / labels.length;
  let o = svgOpen(W, H, `${yname} 調整後平均數`) + yAxis(ys, m, W);
  o += `<circle cx="${m.l + 6}" cy="13" r="5" fill="var(--c1)"/><text class="lbl" x="${m.l + 16}" y="17">調整後平均數與 95% CI</text><circle cx="${m.l + 196}" cy="13" r="4.5" fill="none" stroke="var(--c2)" stroke-width="1.8"/><text class="lbl" x="${m.l + 206}" y="17">原始平均數</text>`;
  labels.forEach((l, i) => {
    const cx = m.l + bw * (i + 0.5);
    o += `<line x1="${cx}" x2="${cx}" y1="${ys(hi[i])}" y2="${ys(lo[i])}" stroke="var(--c1)" stroke-width="2.2"/>`;
    o += `<line x1="${cx - 6}" x2="${cx + 6}" y1="${ys(hi[i])}" y2="${ys(hi[i])}" stroke="var(--c1)" stroke-width="2"/>`;
    o += `<line x1="${cx - 6}" x2="${cx + 6}" y1="${ys(lo[i])}" y2="${ys(lo[i])}" stroke="var(--c1)" stroke-width="2"/>`;
    o += `<circle cx="${cx}" cy="${ys(est[i])}" r="5.6" fill="var(--c1)"><title>${esc(l)} 調整後 ${fx(est[i])} [${fx(lo[i])}, ${fx(hi[i])}]</title></circle>`;
    o += `<circle cx="${cx + 20}" cy="${ys(raw[i])}" r="4.6" fill="none" stroke="var(--c2)" stroke-width="1.8"><title>${esc(l)} 原始 ${fx(raw[i])}</title></circle>`;
    o += `<text class="lbl" x="${cx}" y="${H - m.b + 19}" text-anchor="middle">${esc(l)}</text>`;
  });
  return o + "</svg>";
}

function svgLines(tl, series, yname) {
  const W = 560, H = 295, m = { l: 50, r: 16, t: series.length > 1 ? 36 : 16, b: 42 };
  const all = series.flatMap(s => [...s.lo, ...s.hi]).filter(isFinite);
  const ys = lin(Math.min(...all), Math.max(...all), H - m.b, m.t), bw = (W - m.l - m.r) / tl.length;
  const off = i => (i - (series.length - 1) / 2) * 9;
  let o = svgOpen(W, H, `${yname} 隨時間變化`) + yAxis(ys, m, W), lx = m.l;
  if (series.length > 1) {
    series.forEach((s, i) => {
      o += `<rect x="${lx}" y="9" width="11" height="11" fill="${col(i)}" rx="2.5"/><text class="lbl" x="${lx + 15}" y="19">${esc(String(s.name).slice(0, 8))}</text>`;
      lx += 34 + Math.min(8, String(s.name).length) * 13;
    });
  }
  series.forEach((s, i) => {
    const c = col(i), pts = s.m.map((v, t) => [m.l + bw * (t + 0.5) + off(i), ys(v)]);
    o += `<path d="${pts.map((p, t) => (t ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("")}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
    s.m.forEach((v, t) => {
      const x = pts[t][0].toFixed(1);
      o += `<line x1="${x}" x2="${x}" y1="${ys(s.hi[t]).toFixed(1)}" y2="${ys(s.lo[t]).toFixed(1)}" stroke="${c}" stroke-width="1.5"/>`;
      o += `<circle cx="${x}" cy="${ys(v).toFixed(1)}" r="4.8" fill="${c}"><title>${esc(s.name)}・${esc(tl[t])}：${fx(v)} [${fx(s.lo[t])}, ${fx(s.hi[t])}]</title></circle>`;
    });
  });
  tl.forEach((l, t) => { o += `<text class="lbl" x="${m.l + bw * (t + 0.5)}" y="${H - m.b + 19}" text-anchor="middle">${esc(l)}</text>`; });
  return o + "</svg>";
}

function svgItemR(labels, vals, ref = 0.3, label = "校正後項目總分相關") {
  const W = 560, rowH = 28, m = { l: 105, r: 52, t: 8, b: 32 }, H = m.t + m.b + labels.length * rowH;
  const lo = Math.min(0, ...vals), xs = v => m.l + ((v - lo) / (1 - lo)) * (W - m.l - m.r);
  let o = svgOpen(W, H, label);
  [lo, 0, ref, 1].filter((v, i, a) => a.indexOf(v) === i).forEach(v => {
    o += `<line class="${v === 0 || v === ref ? "refline" : "grid"}" x1="${xs(v)}" x2="${xs(v)}" y1="${m.t}" y2="${H - m.b}"${v === ref ? ' stroke-dasharray="3 3"' : ""}/><text class="tk" x="${xs(v)}" y="${H - m.b + 16}" text-anchor="middle">${fr(v)}</text>`;
  });
  labels.forEach((l, i) => {
    const y = m.t + i * rowH, v = vals[i], x0 = xs(Math.min(0, v)), w = Math.abs(xs(v) - xs(0));
    const c = v < 0 ? "var(--bad)" : v < ref ? "var(--warn)" : "var(--c1)";
    o += `<text class="lbl" x="${m.l - 8}" y="${y + 18}" text-anchor="end">${esc(String(l).slice(0, 9))}</text>`;
    o += `<rect x="${x0.toFixed(1)}" y="${y + 6}" width="${Math.max(1, w).toFixed(1)}" height="${rowH - 12}" fill="${c}" rx="3"/>`;
    o += `<text class="tk" x="${(v < 0 ? x0 - 5 : xs(v) + 6).toFixed(1)}" y="${y + 18}" text-anchor="${v < 0 ? "end" : "start"}">${fr(v)}</text>`;
  });
  return o + "</svg>";
}

function svgKM(curves, tname) {
  const W = 560, H = 300, m = { l: 50, r: 18, t: curves.length > 1 ? 36 : 16, b: 44 };
  const maxT = Math.max(...curves.flatMap(c => c.pts.map(p => p.t)), 1);
  const xs = lin(0, maxT, m.l, W - m.r, 5);
  const ys = lin(0, 1, H - m.b, m.t, 5);
  let o = svgOpen(W, H, `Kaplan-Meier 存活曲線`) + yAxis(ys, m, W) + xAxis(xs, m, H);
  o += `<line x1="${m.l}" x2="${W - m.r}" y1="${ys(0.5).toFixed(1)}" y2="${ys(0.5).toFixed(1)}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-opacity=".55"/>`;
  let lx = m.l;
  if (curves.length > 1) {
    curves.forEach((c, i) => {
      o += `<rect x="${lx}" y="9" width="11" height="11" fill="${col(i)}" rx="2.5"/><text class="lbl" x="${lx + 15}" y="19">${esc(String(c.name).slice(0, 8))}</text>`;
      lx += 34 + Math.min(8, String(c.name).length) * 13;
    });
  }
  curves.forEach((c, i) => {
    const color = col(i);
    let d = "";
    c.pts.forEach((p, idx) => {
      const px = xs(p.t).toFixed(1), py = ys(p.s).toFixed(1);
      if (idx === 0) d += `M${px} ${py}`;
      else d += `H${px}V${py}`;
    });
    o += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.4"/>`;
    c.cens.forEach(p => {
      const px = xs(p.t), py = ys(p.s);
      o += `<line x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${(py - 4).toFixed(1)}" y2="${(py + 4).toFixed(1)}" stroke="${color}" stroke-width="1.5"><title>${esc(c.name)} 設限時間 ${fx(p.t)}，存活率 ${fx(100 * p.s, 1)}%</title></line>`;
    });
  });
  o += `<text class="ttl" x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle">${esc(tname)}（短豎線為右設限個案）</text>`;
  o += `<text class="ttl" transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">存活機率 S(t)</text></svg>`;
  return o;
}

function svgROC(pts, auc, best, scoreName) {
  const W = 440, H = 320, m = { l: 52, r: 22, t: 18, b: 46 };
  const xs = lin(0, 1, m.l, W - m.r, 5);
  const ys = lin(0, 1, H - m.b, m.t, 5);
  let o = svgOpen(W, H, `${scoreName} ROC 曲線`) + yAxis(ys, m, W) + xAxis(xs, m, H);
  o += `<line x1="${xs(0)}" y1="${ys(0)}" x2="${xs(1)}" y2="${ys(1)}" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 3"/>`;
  const pathPts = pts.map(p => `${xs(p.fpr).toFixed(1)} ${ys(p.tpr).toFixed(1)}`);
  const areaD = `M${xs(0).toFixed(1)} ${ys(0).toFixed(1)} ` + pathPts.map(s => "L" + s).join(" ") + ` L${xs(1).toFixed(1)} ${ys(0).toFixed(1)} Z`;
  const lineD = pathPts.map((s, i) => (i ? "L" : "M") + s).join(" ");
  o += `<path d="${areaD}" fill="var(--c1)" fill-opacity=".15"/>`;
  o += `<path d="${lineD}" fill="none" stroke="var(--c1)" stroke-width="2.5"/>`;
  if (best) {
    const bx = xs(best.fpr), by = ys(best.tpr);
    o += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="6" fill="var(--c3)" stroke="var(--surface)" stroke-width="1.6"><title>Youden 最佳切點 = ${fx(best.cut)}（敏感度 ${fx(100 * best.tpr, 1)}%，特異度 ${fx(100 * (1 - best.fpr), 1)}%）</title></circle>`;
    o += `<text class="lbl" x="${Math.min(W - m.r - 95, bx + 10).toFixed(1)}" y="${Math.max(m.t + 16, by + 4).toFixed(1)}" style="fill:var(--c3)">切點 ${fx(best.cut)}</text>`;
  }
  o += `<text class="lbl" x="${W - m.r - 8}" y="${H - m.b - 12}" text-anchor="end" style="font-weight:700">AUC = ${fr(auc)}</text>`;
  o += `<text class="ttl" x="${(m.l + W - m.r) / 2}" y="${H - 7}" text-anchor="middle">1 − 特異度（偽陽性率 FPR）</text>`;
  o += `<text class="ttl" transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">敏感度（真陽性率 TPR）</text></svg>`;
  return o;
}

const fig = (svg, cap) => `<figure style="margin:0">${svg}<div class="fig-foot">${cap ? `<figcaption class="figcap">${cap}</figcaption>` : "<span></span>"}<span class="row"><button class="btn quiet sm" type="button" data-figdl="png" style="color:var(--accent)">PNG</button><button class="btn quiet sm" type="button" data-figdl="svg" style="color:var(--accent)">SVG</button><button class="btn quiet sm" type="button" data-figdl="jpg" style="color:var(--muted)">JPG</button><button class="btn quiet sm" type="button" data-figdl="webp" style="color:var(--muted)">WebP</button></span></div></figure>`;

/* ==========================================================================
   19 Chart Style Presets (incl. BioNova Starry + Seaborn darkgrid/whitegrid)
   ========================================================================== */
const FONTS = {
  mono: { num: "'IBM Plex Mono',Menlo,Consolas,monospace", lbl: "'Plus Jakarta Sans','Noto Sans TC','PingFang TC',sans-serif", name: "預設（等寬數字）" },
  sans: { num: "Arial,'Helvetica Neue','Noto Sans TC','PingFang TC',sans-serif", lbl: "Arial,'Helvetica Neue','Noto Sans TC','PingFang TC',sans-serif", name: "無襯線（Arial）" },
  office: { num: "Calibri,Carlito,Arial,'Microsoft JhengHei','Noto Sans TC',sans-serif", lbl: "Calibri,Carlito,Arial,'Microsoft JhengHei','Noto Sans TC',sans-serif", name: "Office（Calibri）" },
  serif: { num: "'Source Serif 4','Times New Roman',Times,'Noto Serif TC',serif", lbl: "'Source Serif 4','Times New Roman',Times,'Noto Serif TC',serif", name: "學術襯線（Times New Roman）" }
};
const W_ = "#FFFFFF", K_ = "#000000";

const PRESETS = [
  { id: "bionova", group: "BioNova 星圖", name: "BioNova 星際預設", desc: "跟隨頁面深淺色質感；下載 PNG/SVG 時自動轉換為高對比出版白底。", follow: true, bg: W_, panel: "none", pstroke: "none", grid: "#D6DCE4", dash: "none", axis: "#475569", yaxis: "none", text: "#0F172A", sub: "#475569", font: "mono", pal: ["#0D9488", "#7C3AED", "#D97706", "#0284C7", "#E11D48", "#64748B"] },
  { id: "bionova-dark", group: "BioNova 星圖", name: "BioNova 深空簡報", desc: "深海黑曜石底色配生物螢光青與星雲紫，適合深色簡報與海報。", bg: "#090F1E", panel: "#0E172A", pstroke: "#1E2D4A", grid: "#1E2D4A", dash: "none", axis: "#64748B", yaxis: "none", text: "#EDF4FF", sub: "#94A3B8", font: "mono", pal: ["#2DD4BF", "#A78BFA", "#FBBF24", "#38BDF8", "#FB7185", "#94A3B8"] },
  { id: "seaborn", group: "Python Seaborn / 統計軟體", name: "Python seaborn (darkgrid)", desc: "seaborn 經典 darkgrid：淺藍灰繪圖區、白色格線、deep 色盤。", bg: W_, panel: "#EAEAF2", pstroke: "none", grid: W_, gridW: 1.25, dash: "none", axis: "none", yaxis: "none", text: "#262626", sub: "#262626", font: "sans", pal: ["#4C72B0", "#DD8452", "#55A868", "#C44E52", "#8172B3", "#937860"] },
  { id: "seaborn-white", group: "Python Seaborn / 統計軟體", name: "Python seaborn (whitegrid)", desc: "seaborn whitegrid：純白投稿背景、柔和淺灰格線、muted 科學色盤。", bg: W_, panel: W_, pstroke: "#CCCCCC", grid: "#E5E5E5", gridW: 1, dash: "none", axis: "#262626", yaxis: "#262626", text: "#262626", sub: "#444444", font: "sans", pal: ["#4878D0", "#EE854A", "#6ACC64", "#D65F5F", "#956CB4", "#8C613C"] },
  { id: "mpl", group: "Python Seaborn / 統計軟體", name: "Python matplotlib", desc: "matplotlib 預設：黑色外框、tab10 配色。", bg: W_, panel: "none", pstroke: K_, grid: "none", dash: "none", axis: K_, yaxis: K_, text: K_, sub: K_, font: "sans", pal: ["#1F77B4", "#FF7F0E", "#2CA02C", "#D62728", "#9467BD", "#8C564B"] },
  { id: "spss", group: "Python Seaborn / 統計軟體", name: "SPSS 風格", desc: "白底、外框、無格線，SPSS 傳統預設色。", bg: W_, panel: W_, pstroke: "#4D4D4D", grid: "none", dash: "none", axis: "#4D4D4D", yaxis: "#4D4D4D", text: K_, sub: "#333333", font: "sans", pal: ["#3E58AC", "#2EB848", "#D3CE97", "#7C287D", "#FBF873", "#EF3338"] },
  { id: "ggplot", group: "Python Seaborn / 統計軟體", name: "R ggplot2 預設", desc: "灰色繪圖區、白色格線、ggplot2 色相環配色。", bg: W_, panel: "#EBEBEB", pstroke: "none", grid: W_, gridW: 1.2, dash: "none", axis: "none", yaxis: "none", text: K_, sub: "#4D4D4D", font: "sans", pal: ["#F8766D", "#00BA38", "#619CFF", "#B79F00", "#F564E3", "#00BFC4"] },
  { id: "ggclassic", group: "Python Seaborn / 統計軟體", name: "R ggplot2 classic", desc: "theme_classic：只有座標軸、無格線。", bg: W_, panel: "none", pstroke: "none", grid: "none", dash: "none", axis: K_, yaxis: K_, text: K_, sub: "#4D4D4D", font: "sans", pal: ["#F8766D", "#00BA38", "#619CFF", "#B79F00", "#F564E3", "#00BFC4"] },
  { id: "baser", group: "Python Seaborn / 統計軟體", name: "R 基本繪圖", desc: "base R：黑色外框、R 4 預設色盤。", bg: W_, panel: "none", pstroke: K_, grid: "none", dash: "none", axis: K_, yaxis: K_, text: K_, sub: K_, font: "sans", pal: ["#000000", "#DF536B", "#61D04F", "#2297E6", "#28E2E5", "#CD0BBC"] },
  { id: "stata", group: "Python Seaborn / 統計軟體", name: "Stata s2color", desc: "Stata 經典配色：淡藍灰外框、白色繪圖區。", bg: "#EAF2F3", panel: W_, pstroke: "none", grid: "#EAF2F3", dash: "none", axis: K_, yaxis: K_, text: K_, sub: K_, font: "sans", pal: ["#1A476F", "#90353B", "#55752F", "#E37E00", "#6E8E84", "#C10534"] },
  { id: "sas", group: "Python Seaborn / 統計軟體", name: "SAS HTMLBlue", desc: "SAS ODS 預設樣式配色與淺灰格線。", bg: W_, panel: W_, pstroke: "#B0B7BB", grid: "#E5E5E5", dash: "none", axis: "#6F7A80", yaxis: "#6F7A80", text: K_, sub: "#333333", font: "sans", pal: ["#445694", "#A23A2E", "#01665E", "#543005", "#9D3CDB", "#7F8E1F"] },
  { id: "excel", group: "Python Seaborn / 統計軟體", name: "Excel 風格", desc: "Office 預設佈景主題色與淺灰格線。", bg: W_, panel: "none", pstroke: "none", grid: "#D9D9D9", dash: "none", axis: "#BFBFBF", yaxis: "none", text: "#595959", sub: "#595959", font: "office", pal: ["#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47"] },
  { id: "apa", group: "期刊與出版", name: "APA 期刊（黑白）", desc: "灰階、Times New Roman、簡潔座標軸，符合論文投稿。", bg: W_, panel: "none", pstroke: "none", grid: "none", dash: "none", axis: K_, yaxis: K_, text: K_, sub: K_, font: "serif", gray: true, pal: ["#000000", "#6E6E6E", "#A6A6A6", "#3B3B3B", "#8C8C8C", "#C8C8C8"] },
  { id: "npg", group: "期刊與出版", name: "Nature 期刊配色 (NPG)", desc: "ggsci Nature Publishing Group 配色、無格線。", bg: W_, panel: "none", pstroke: "none", grid: "none", dash: "none", axis: K_, yaxis: K_, text: K_, sub: K_, font: "sans", pal: ["#E64B35", "#4DBBD5", "#00A087", "#3C5488", "#F39B7F", "#8491B4"] },
  { id: "lancet", group: "期刊與出版", name: "Lancet 期刊配色", desc: "ggsci Lancet 醫學期刊配色、淺灰虛線格線。", bg: W_, panel: "none", pstroke: "none", grid: "#DDDDDD", dash: "3 3", axis: K_, yaxis: K_, text: K_, sub: "#333333", font: "sans", pal: ["#00468B", "#ED0000", "#42B540", "#0099B4", "#925E9F", "#AD002A"] },
  { id: "okabe", group: "無障礙", name: "色盲友善（Okabe-Ito）", desc: "紅綠色盲也能清晰分辨的科學色盤。", bg: W_, panel: "none", pstroke: "none", grid: "#E5E5E5", dash: "none", axis: "#555555", yaxis: "none", text: K_, sub: "#444444", font: "sans", pal: ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9"] },
  { id: "viridis", group: "無障礙", name: "Viridis 感知均勻色盤", desc: "感知均勻、黑白影印亦可分辨。", bg: W_, panel: "none", pstroke: "none", grid: "#E5E5E5", dash: "none", axis: "#555555", yaxis: "none", text: K_, sub: "#444444", font: "sans", pal: ["#440154", "#3B528B", "#21908C", "#5DC863", "#B8A400", "#2C728E"] },
  { id: "dark", group: "簡報", name: "深色簡報", desc: "炭灰深色背景，適合投影簡報。", bg: "#1E222A", panel: "none", pstroke: "none", grid: "#3A404C", dash: "none", axis: "#8A94A6", yaxis: "none", text: "#F2F4F7", sub: "#AEB6C2", font: "sans", pal: ["#5DA9F6", "#F6A35D", "#6DD3A0", "#C79BF2", "#F27BA8", "#E8D35D"] },
  { id: "pastel", group: "簡報", name: "柔和簡報", desc: "低飽和暖米底色、溫潤乾淨。", bg: "#FBFAF7", panel: "none", pstroke: "none", grid: "#ECE8E1", dash: "none", axis: "#B8B1A6", yaxis: "none", text: "#3D3A36", sub: "#7A746B", font: "sans", pal: ["#7FA7D9", "#E8A27C", "#8CC5A2", "#C3A4D8", "#E59AB5", "#D9C27A"] }
];

const CHART = { style: "bionova", fontOv: "preset", size: 1, bg: "white", scale: 3, custom: [] };
const HEX = /^#[0-9a-fA-F]{6}$/;
const colOk = v => HEX.test(v) || v === "none";

function cleanStyle(st) {
  if (!st || typeof st !== "object") return null;
  const c = {
    id: String(st.id || "u" + Date.now().toString(36)).replace(/[^\w-]/g, "").slice(0, 40),
    group: "我的自訂風格",
    name: String(st.name || "我的風格").slice(0, 30),
    desc: "自訂配色與樣式",
    custom: true
  };
  for (const k of ["bg", "panel", "pstroke", "grid", "axis", "yaxis", "text", "sub"]) {
    c[k] = colOk(st[k]) ? st[k] : (k === "bg" ? W_ : k === "text" ? K_ : "none");
  }
  if (!HEX.test(c.text)) c.text = K_;
  if (!HEX.test(c.sub)) c.sub = "#444444";
  if (!HEX.test(c.bg)) c.bg = W_;
  c.dash = st.dash === "3 3" ? "3 3" : "none";
  c.gridW = 1;
  c.font = FONTS[st.font] ? st.font : "sans";
  c.pal = Array.from({ length: 6 }, (_, i) => (Array.isArray(st.pal) && HEX.test(st.pal[i]) ? st.pal[i] : PRESETS[0].pal[i]));
  return c;
}

try {
  const saved = JSON.parse(localStorage.getItem("bionova-chart") || "{}");
  if (saved && typeof saved === "object") {
    ["style", "bg", "fontOv"].forEach(k => { if (typeof saved[k] === "string") CHART[k] = saved[k]; });
    if (+saved.size) CHART.size = +saved.size;
    if (+saved.scale) CHART.scale = +saved.scale;
    if (Array.isArray(saved.custom)) CHART.custom = saved.custom.map(cleanStyle).filter(Boolean).slice(0, 30);
  }
} catch (e) {}

const allStyles = () => [...PRESETS, ...CHART.custom];
const curStyle = () => allStyles().find(x => x.id === CHART.style) || PRESETS[0];
const effectiveFont = st => FONTS[CHART.fontOv !== "preset" && FONTS[CHART.fontOv] ? CHART.fontOv : st.font] || FONTS.mono;
const saveChart = () => { try { localStorage.setItem("bionova-chart", JSON.stringify(CHART)); } catch (e) {} };

function styleCSS(st) {
  const f = effectiveFont(st);
  if (st.follow) return `svg.chart{--cf-num:${f.num};--cf-lbl:${f.lbl}}`;
  const pal = st.pal.map((c, i) => `--c${i + 1}:${c}`).join(";");
  return `svg.chart{${pal};--ink:${st.text};--muted:${st.sub};--line:${st.grid === "none" ? "#E5E5E5" : st.grid};--surface:${st.bg};${st.gray ? "--bad:#000000;--warn:#555555;" : "--bad:#E11D48;--warn:#D97706;"}--ch-bg:${st.bg};--ch-panel:${st.panel};--ch-panel-stroke:${st.pstroke};--ch-grid:${st.grid};--ch-grid-w:${st.gridW || 1};--ch-grid-dash:${st.dash};--ch-axis:${st.axis};--ch-yaxis:${st.yaxis};--cf-num:${f.num};--cf-lbl:${f.lbl};color-scheme:light}`;
}

function applyChart() {
  let el = document.getElementById("chart-style-css");
  if (!el) { el = document.createElement("style"); el.id = "chart-style-css"; document.head.appendChild(el); }
  const st = curStyle();
  el.textContent = styleCSS(st);
  document.body.style.setProperty("--cfs", CHART.size);

  const sel = document.getElementById("cs-style");
  if (sel) {
    const groups = [...new Set(allStyles().map(x => x.group))];
    sel.innerHTML = groups.map(g => `<optgroup label="${esc(g)}">${allStyles().filter(x => x.group === g).map(x => `<option value="${esc(x.id)}"${x.id === st.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`).join("");
  }
  [["cs-size", "size"], ["cs-bg", "bg"], ["cs-scale", "scale"], ["cs-font-ov", "fontOv"]].forEach(([id, k]) => {
    const e = document.getElementById(id);
    if (e) e.value = String(CHART[k]);
  });
  const desc = document.getElementById("cs-desc");
  if (desc) desc.textContent = st.desc || "";
  const ed = document.getElementById("cs-edit"), dl = document.getElementById("cs-del");
  if (ed && dl) ed.hidden = dl.hidden = !st.custom;

  const prev = document.getElementById("cs-preview");
  if (prev) {
    prev.innerHTML = svgLines(
      ["基準期", "第 8 週", "第 16 週"],
      [
        { name: "合併療法", m: [7.8, 6.7, 6.3], lo: [7.5, 6.4, 6.0], hi: [8.1, 7.0, 6.6] },
        { name: "新藥 A", m: [7.9, 7.2, 6.9], lo: [7.6, 6.9, 6.6], hi: [8.2, 7.5, 7.2] },
        { name: "對照組", m: [7.8, 7.7, 7.6], lo: [7.5, 7.4, 7.3], hi: [8.1, 8.0, 7.9] }
      ],
      "HbA1c"
    ) + `<div class="cs-sw" aria-label="色盤">${st.pal.map(c => `<span style="background:${c}"></span>`).join("")}</div>`;
  }
}

function editorHTML(st, isNew) {
  const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${l}</option>`).join("")}</select>`;
  const colr = (id, label, v) => `<label for="${id}">${label}<input type="color" id="${id}" value="${HEX.test(v) ? v : "#FFFFFF"}"></label>`;
  return `<div class="cs-grid">
    <label for="ce-name" style="grid-column:1/-1">風格名稱<input type="text" id="ce-name" value="${esc(isNew ? st.name + "（自訂）" : st.name)}" maxlength="30"></label>
    ${colr("ce-bg", "背景色", st.bg)}
    <label for="ce-panel-on">繪圖區底色${sel("ce-panel-on", [["none", "無"], ["on", "有"]], st.panel === "none" ? "none" : "on")}</label>
    ${colr("ce-panel", "繪圖區顏色", st.panel === "none" ? "#EAEAF2" : st.panel)}
    <label for="ce-grid-on">格線樣式${sel("ce-grid-on", [["solid", "實線"], ["dash", "虛線"], ["none", "無"]], st.grid === "none" ? "none" : st.dash !== "none" ? "dash" : "solid")}</label>
    ${colr("ce-grid", "格線顏色", st.grid === "none" ? "#DDDDDD" : st.grid)}
    <label for="ce-axis-on">座標軸線${sel("ce-axis-on", [["both", "X 與 Y"], ["x", "僅 X 軸"], ["none", "無"]], st.axis === "none" ? "none" : st.yaxis === "none" ? "x" : "both")}</label>
    ${colr("ce-axis", "座標軸顏色", st.axis === "none" ? "#000000" : st.axis)}
    <label for="ce-box">外框${sel("ce-box", [["none", "無"], ["on", "有"]], st.pstroke === "none" ? "none" : "on")}</label>
    ${colr("ce-text", "標籤文字", st.text)}
    ${colr("ce-sub", "刻度文字", st.sub)}
    <label for="ce-font" style="grid-column:1/-1">字型${sel("ce-font", Object.entries(FONTS).map(([k, f]) => [k, f.name]), st.font)}</label>
    ${st.pal.map((c, i) => colr("ce-c" + i, `資料色 ${i + 1}`, c)).join("")}
  </div>
  <div class="row"><button class="btn sm" type="button" id="ce-save">${isNew ? "儲存新風格" : "儲存變更"}</button><button class="btn quiet sm" type="button" id="ce-cancel">取消</button></div>`;
}

function readEditor(id) {
  const v = k => document.getElementById(k).value;
  const axis = v("ce-axis-on"), grid = v("ce-grid-on");
  return cleanStyle({
    id,
    name: v("ce-name").trim() || "我的風格",
    bg: v("ce-bg"),
    panel: v("ce-panel-on") === "on" ? v("ce-panel") : "none",
    pstroke: v("ce-box") === "on" ? v("ce-axis") : "none",
    grid: grid === "none" ? "none" : v("ce-grid"),
    dash: grid === "dash" ? "3 3" : "none",
    axis: axis === "none" ? "none" : v("ce-axis"),
    yaxis: axis === "both" ? v("ce-axis") : "none",
    text: v("ce-text"),
    sub: v("ce-sub"),
    font: v("ce-font"),
    pal: [0, 1, 2, 3, 4, 5].map(i => v("ce-c" + i))
  });
}

function exportSVG(svgEl) {
  const st = curStyle(), f = effectiveFont(st), s = CHART.size;
  const v = {
    ink: st.text, muted: st.sub, line: st.grid === "none" ? "#E5E5E5" : st.grid, surface: st.bg,
    bad: st.gray ? K_ : "#E11D48", warn: st.gray ? "#555555" : "#D97706", ok: "#059669", accent: st.pal[0]
  };
  st.pal.forEach((c, i) => { v["c" + (i + 1)] = c; });
  const vb = svgEl.getAttribute("viewBox").split(/\s+/).map(Number);
  const inner = svgEl.innerHTML.replace(/var\(--([a-z0-9-]+)\)/g, (m, k) => v[k] || K_);
  const style = `<style>.panel{fill:${st.panel};stroke:${st.pstroke}}.grid{stroke:${st.grid};stroke-width:${st.gridW || 1};stroke-dasharray:${st.dash}}.axis{stroke:${st.axis}}.yaxis{stroke:${st.yaxis}}.refline{stroke:${st.sub};stroke-width:1}.tk{fill:${st.sub};font-size:${(11 * s).toFixed(1)}px;font-family:${f.num}}.lbl{fill:${st.text};font-size:${(12 * s).toFixed(1)}px;font-family:${f.lbl}}.ttl{fill:${st.sub};font-size:${(12 * s).toFixed(1)}px;font-family:${f.lbl}}text{font-family:${f.lbl}}</style>`;
  const bg = CHART.bg === "white" ? `<rect x="0" y="0" width="${vb[2]}" height="${vb[3]}" fill="${st.bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}" width="${vb[2]}" height="${vb[3]}">${style}${bg}${inner}</svg>`;
}

function svgToRaster(svgStr, w, h, scale, mime = "image/png", fillBg = false) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }));
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        const ctx = c.getContext("2d");
        if (fillBg) { ctx.fillStyle = curStyle().bg || "#FFFFFF"; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(b => (b ? res(b) : rej(new Error("raster"))), mime, 0.95);
      } catch (e) { URL.revokeObjectURL(url); rej(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); };
    img.src = url;
  });
}
function svgToPng(svgStr, w, h, scale) { return svgToRaster(svgStr, w, h, scale, "image/png", false); }
