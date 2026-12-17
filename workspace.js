/* Data health, report previews and resumable browser-local workspaces. */
"use strict";
const WORK = { audit: null, outliers: {}, undo: null, pending: null, history: [], baseline: null, activeId: null, activeName: "", dirty: false, records: [], ready: false, opening: null, afterSave: null };
const HEALTH_NAMES = { missing: "缺失值", invalid: "數值格式錯誤", sentinel: "疑似缺失代碼", outlier: "IQR 極端值", duplicate: "重複資料列" };
const cloneWork = x => JSON.parse(JSON.stringify(x));
const healthPercent = x => `${Number(x || 0).toFixed(1)}%`;
function dataStamp() { return `${fingerprint()}|${JSON.stringify(S.vars)}|${JSON.stringify([...S.missCodes].sort())}`; }
function resetDataWorkspace() {
  WORK.undo = WORK.pending = null; WORK.history = []; WORK.activeId = null; WORK.activeName = ""; WORK.dirty = true;
  WORK.baseline = { rows: S.rows.length, missing: DataHealth.audit(S.rows, S.vars, S.missCodes).missing };
  if ($("#preview-filter")) $("#preview-filter").value = "all";
  if ($("#preview-column")) $("#preview-column").value = "";
  if ($("#health-scope")) $("#health-scope").value = "all";
}
function markWorkspaceDirty() { WORK.dirty = true; }
function beforeWorkspaceOp(op) {
  WORK.pending = null;
  if (!["health", "health-undo"].includes(op.t)) WORK.undo = null;
}
function healthColumns() {
  if ($("#health-issue").value === "duplicate") return S.vars.map(v => v.name);
  return $("#health-scope").value === "all" ? S.vars.map(v => v.name) : $$("#health-fields input:checked").map(i => i.value);
}
function currentHealthPlan() {
  return DataHealth.plan(WORK.audit, $("#health-issue").value, healthColumns(), $("#health-action").value === "mark" ? "mark" : "delete", $("#health-match").value);
}
function renderDataWorkspace(outliers = {}) {
  WORK.outliers = outliers; WORK.audit = DataHealth.audit(S.rows, S.vars, S.missCodes, outliers);
  WORK.invalidCells = new Set(WORK.audit.issues.invalid.cells.map(c => `${c.rowIndex}|${c.column}`));
  WORK.sentinelCells = new Set(WORK.audit.issues.sentinel.cells.map(c => `${c.rowIndex}|${c.column}`));
  const a = WORK.audit;
  const selected = new Set($$("#health-fields input:checked").map(i => i.value));
  const oldNames = $$("#health-fields input").map(i => i.value);
  $("#health-fields").innerHTML = S.vars.map((v, i) => `<label class="check"><input type="checkbox" value="${esc(v.name)}"${selected.has(v.name) || !oldNames.includes(v.name) ? " checked" : ""}>${esc(v.name)}</label>`).join("");
  const pc = $("#preview-column"), chosen = pc.value;
  pc.innerHTML = `<option value="">全部欄位</option>${S.vars.map(v => `<option value="${esc(v.name)}">${esc(v.name)}</option>`).join("")}`;
  if (S.vars.some(v => v.name === chosen)) pc.value = chosen;
  $("#health-metrics").innerHTML = [["缺失儲存格", a.missing.toLocaleString(), `共 ${a.totalCells.toLocaleString()} 格`], ["整體缺失比例", healthPercent(a.missingRate), "缺失格 ÷ 全部儲存格"], ["有缺失的資料列", a.issues.missing.rows.length.toLocaleString(), `目前 ${a.totalRows.toLocaleString()} 列`], ["可完整使用的資料列", a.completeRows.toLocaleString(), "所有欄位皆無缺失與格式錯誤"]].map(([label, n, note]) => `<div class="health-metric"><span>${label}</span><strong>${n}</strong><span class="hint">${note}</span></div>`).join("");
  $("#health-issues").innerHTML = Object.entries(HEALTH_NAMES).map(([k, label]) => `<button class="health-issue" type="button" data-health-view="${k}" aria-pressed="${$("#health-issue").value === k}"><span>${label}</span><strong>${k === "duplicate" ? a.issues[k].rows.length + " 列" : a.issues[k].cells.length + " 格"}</strong><span class="hint">查看位置</span></button>`).join("");
  $("#health-table").innerHTML = `<table class="apa"><thead><tr><th scope="col">欄位</th><th scope="col">缺失</th><th scope="col">比例</th><th scope="col">格式錯誤</th></tr></thead><tbody>${a.columns.map((v, i) => `<tr><th scope="row"><button type="button" class="health-column-link" data-health-column="${i}">${esc(v.name)}</button></th><td>${v.missing}</td><td>${a.totalRows ? healthPercent(v.missing * 100 / a.totalRows) : "—"}</td><td>${v.invalid}</td></tr>`).join("")}</tbody></table>`;
  $("#miss-codes").value = [...S.missCodes].join(", ");
  updateHealthControls(); renderHealthChart();
  if (WORK.ready) renderExplorerFields();
}
function updateHealthControls() {
  WORK.pending = null; $("#health-confirm").hidden = true;
  const issue = $("#health-issue").value, action = $("#health-action");
  action.querySelector('[value="mark"]').disabled = ["missing", "duplicate"].includes(issue);
  if (["missing", "duplicate"].includes(issue) && action.value === "mark") action.value = "delete";
  const duplicate = issue === "duplicate";
  $("#health-scope").disabled = duplicate;
  $("#health-fields-wrap").hidden = duplicate || $("#health-scope").value !== "selected";
  $("#health-match-wrap").hidden = duplicate || $("#health-scope").value !== "selected";
  const plan = currentHealthPlan(), n = plan.indices.length, keep = S.rows.length - n;
  $("#health-impact").textContent = !healthColumns().length && !duplicate ? "請至少勾選一個欄位。" : action.value === "flag" ? `將標示 ${n} 列的位置，資料不變更。` : action.value === "mark" ? `將 ${n} 列中的 ${plan.cells.length} 格設為缺失，保留全部 ${S.rows.length} 列。` : `將移除 ${n} 列，保留 ${keep} 列；刪除的是整筆資料列。`;
  $("#health-prepare").disabled = !n;
  $("#health-prepare").textContent = action.value === "flag" ? "標示並查看位置" : "預覽處理範圍";
  $("#health-undo").disabled = !WORK.undo;
  $$("[data-health-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.healthView === issue)));
}
function healthView(issue, column = "") {
  $("#preview-filter").value = issue; $("#preview-column").value = column; S.previewLimit = 100;
  refreshData(); $("#data-review").scrollIntoView({ behavior: RMOT() ? "auto" : "smooth", block: "start" });
}
function healthPreviewIndices() {
  const issue = $("#preview-filter").value, column = $("#preview-column").value;
  if (issue === "all") return S.rows.map((_, i) => i);
  const a = WORK.audit.issues[issue];
  return issue === "duplicate" ? a.rows : [...new Set(a.cells.filter(c => !column || c.column === column).map(c => c.rowIndex))];
}
function healthCellClass(rowIndex, column) {
  if (WORK.invalidCells.has(`${rowIndex}|${column}`)) return "cell-invalid";
  if (WORK.sentinelCells.has(`${rowIndex}|${column}`)) return "cell-suspect";
  return "";
}
function applyHealthOperation(op) {
  const plan = DataHealth.plan(WORK.audit, op.issue, op.columns, op.action, op.match);
  if (!plan.indices.length || op.stamp !== dataStamp()) return null;
  const before = { rows: S.rows.length, missing: WORK.audit.missing };
  WORK.undo = { rows: S.rows.map(r => ({ ...r })), label: HEALTH_NAMES[op.issue] };
  S.rows = DataHealth.apply(S.rows, plan);
  const after = DataHealth.audit(S.rows, S.vars, S.missCodes);
  const text = op.action === "mark" ? `將「${HEALTH_NAMES[op.issue]}」的 ${plan.cells.length} 格設為缺失（${plan.indices.length} 列）` : `刪除含「${HEALTH_NAMES[op.issue]}」的 ${plan.indices.length} 列，保留 ${S.rows.length} 列`;
  WORK.history.push({ at: new Date().toISOString(), text, before, after: { rows: S.rows.length, missing: after.missing }, columns: [...op.columns] });
  $("#health-last-action").textContent = text + "。可在下一次資料修改前復原。";
  return { text, R: "", Py: "" };
}
function undoHealthOperation() {
  if (!WORK.undo) return null;
  const old = WORK.undo; S.rows = old.rows; WORK.undo = null;
  const text = `復原上次「${old.label}」清理，恢復為 ${S.rows.length} 列`;
  WORK.history.push({ at: new Date().toISOString(), text });
  $("#health-last-action").textContent = text;
  return { text, R: "", Py: "" };
}
function healthSvg(type = $("#health-chart-type").value) {
  const a = WORK.audit, ink = "#2e2945", muted = "#665e7c", purple = "#7451b2", amber = "#c18326", red = "#bd4566", green = "#368978";
  let body = "", height = 300;
  const text = (x, y, value, extra = "") => `<text x="${x}" y="${y}" fill="${ink}" font-family="sans-serif" font-size="14" ${extra}>${esc(value)}</text>`;
  if (type === "bar") {
    const cols = [...a.columns].sort((x, y) => y.missing - x.missing).slice(0, 12); height = 64 + cols.length * 29;
    body = text(18, 24, "各欄缺失比例（%）");
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i], y = 48 + 29 * i, rate = a.totalRows ? c.missing * 100 / a.totalRows : 0;
      body += text(18, y + 13, c.name.length > 13 ? c.name.slice(0, 12) + "…" : c.name) + `<rect x="180" y="${y}" width="280" height="16" rx="4" fill="#eeeaf6"/><rect x="180" y="${y}" width="${2.8 * rate}" height="16" rx="4" fill="${purple}"><title>${esc(c.name)}：${c.missing} 格，${healthPercent(rate)}</title></rect>` + text(475, y + 13, healthPercent(rate));
    }
  } else if (type === "donut") {
    const invalidOnly = a.totalRows - a.completeRows - a.issues.missing.rows.length;
    const data = [[a.completeRows, green, "完整資料列"], [a.issues.missing.rows.length, amber, "有缺失的列"], [invalidOnly, red, "僅有格式錯誤"]];
    body = text(18, 26, "資料列完整度（列）"); let offset = 0;
    body += `<circle cx="160" cy="154" r="77" fill="none" stroke="#eeeaf6" stroke-width="24"/>`;
    data.forEach(([n, color, label], i) => { const part = a.totalRows ? n * 100 / a.totalRows : 0;
      body += `<circle cx="160" cy="154" r="77" pathLength="100" fill="none" stroke="${color}" stroke-width="24" stroke-dasharray="${part} ${100 - part}" stroke-dashoffset="${-offset}" transform="rotate(-90 160 154)"><title>${label}：${n} 列</title></circle><rect x="295" y="${100 + 48 * i}" width="12" height="12" rx="3" fill="${color}"/>` + text(320, 112 + 48 * i, `${label}：${n}`); offset += part;
    });
    body += text(160, 153, a.totalRows, 'text-anchor="middle" font-size="28"') + text(160, 179, "總資料列", 'text-anchor="middle"');
  } else {
    const vars = S.vars.slice(0, 12), rows = S.rows.slice(0, 30); height = 115 + rows.length * 11;
    body = text(18, 23, "問題位置（原始列號 × 欄位）");
    vars.forEach((v, i) => { body += text(68 + i * 36, 78, v.name.slice(0, 5), `transform="rotate(-38 ${68 + i * 36} 78)"`); });
    rows.forEach((r, j) => { if (j % 5 === 0) body += text(18, 100 + j * 11, j + 1); vars.forEach((v, i) => {
      const k = DataHealth.kind(r[v.name], v.type, S.missCodes), color = k === "missing" ? amber : k === "invalid" ? red : "#ddd5ef";
      body += `<rect x="${65 + i * 36}" y="${90 + j * 11}" width="31" height="8" rx="1" fill="${color}"><title>第 ${j + 1} 列 ${esc(v.name)}：${k === "missing" ? "缺失" : k === "invalid" ? "格式錯誤" : "有效值"}</title></rect>`;
    }); });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 ${height}" role="img" aria-label="${esc($("#health-chart-type").selectedOptions[0].textContent)}"><rect width="580" height="${height}" rx="12" fill="#fff"/>${body}</svg>`;
}
function renderHealthChart() {
  $("#health-chart").innerHTML = healthSvg();
  const type = $("#health-chart-type").value;
  $("#health-chart-note").textContent = type === "bar" ? "顯示缺失最多的前 12 欄；數量與比例可於右側表格完整查看。" : type === "donut" ? "有缺失且有格式錯誤的同一列，歸入「有缺失的列」，三類互不重複。" : "顯示前 30 列、前 12 欄。紫灰：有效值；橘色：缺失；粉紅：格式錯誤。完整位置請使用下方資料表篩選。";
}
function healthReportBody(withChart = true) {
  const a = WORK.audit, baseline = WORK.baseline || { rows: a.totalRows, missing: a.missing };
  return `<h1>BioNova 資料健檢報告</h1><p>資料來源：${esc(S.source)}｜產生時間：${esc(new Date().toLocaleString("zh-TW"))}</p><h2>資料概況</h2><p>初次載入 ${baseline.rows} 列；目前 ${a.totalRows} 列、${S.vars.length} 欄，共 ${a.totalCells} 格。目前缺失 ${a.missing} 格（${healthPercent(a.missingRate)}），數值格式錯誤 ${a.invalid} 格；有缺失 ${a.issues.missing.rows.length} 列，所有欄位皆有效 ${a.completeRows} 列。</p><p>預設缺失：空白、NA、N/A、NaN、NULL、句點。自訂缺失代碼：${esc([...S.missCodes].join("、") || "無")}。缺失比例以全部資料格計算；各欄比例以目前總列數計算。</p>${withChart ? `<h2>${esc($("#health-chart-type").selectedOptions[0].textContent)}</h2>${healthSvg()}<p>${esc($("#health-chart-note").textContent)}</p>` : ""}<h2>各欄位健檢</h2><table><thead><tr><th>變數</th><th>有效</th><th>缺失</th><th>缺失比例</th><th>格式錯誤</th></tr></thead><tbody>${a.columns.map(v => `<tr><td>${esc(v.name)}</td><td>${v.valid}</td><td>${v.missing}</td><td>${a.totalRows ? healthPercent(v.missing * 100 / a.totalRows) : "—"}</td><td>${v.invalid}</td></tr>`).join("")}</tbody></table><h2>待確認的問題</h2><p>疑似缺失代碼 ${a.issues.sentinel.cells.length} 格；IQR 極端值 ${a.issues.outlier.cells.length} 格；重複資料列 ${a.issues.duplicate.rows.length} 列（保留第一次出現的列）。這些標記不代表資料一定錯誤。</p><h2>清理紀錄</h2>${WORK.history.length ? `<ol>${WORK.history.map(h => `<li>${esc(new Date(h.at).toLocaleString("zh-TW"))}：${esc(h.text)}${h.before ? `（處理前 ${h.before.rows} 列 / ${h.before.missing} 格缺失，處理後 ${h.after.rows} 列 / ${h.after.missing} 格缺失）` : ""}${h.columns ? `；檢查欄位：${esc(h.columns.join("、"))}` : ""}</li>`).join("")}</ol>` : "<p>尚未套用批次清理。</p>"}<h2>資料操作歷程</h2><ol>${S.log.filter(l => l.kind === "資料").map(l => `<li>${esc(l.t)}：${esc(l.text)}</li>`).join("")}</ol><p>刪除以整筆資料列為單位，可能影響分析樣本與代表性。本報告描述資料品質，未推論缺失機制。</p>`;
}
const HEALTH_REPORT_CSS = "body{font-family:Arial,'Noto Sans TC',sans-serif;color:#29263e;background:white;max-width:900px;margin:32px auto;padding:0 24px;line-height:1.8}h1{font-size:26px}h2{font-size:20px;margin-top:28px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid #d5d0df;padding:8px;text-align:left}svg{max-width:620px;width:100%;height:auto}button{display:none}p,li{overflow-wrap:anywhere}@media print{body{margin:0}h2{break-after:avoid}tr,svg{break-inside:avoid}}";
function healthReportDocument() { return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>BioNova 資料健檢報告</title><style>${HEALTH_REPORT_CSS}</style></head><body>${healthReportBody()}</body></html>`; }
function openHealthReport() { $("#health-report-content").innerHTML = healthReportBody(); $("#health-report-dialog").showModal(); }

/* A selectable data chart uses the same statistical plotting functions as results. */
function renderExplorerFields() {
  for (const id of ["explore-x", "explore-y", "explore-group"]) {
    const el = $("#" + id), old = el.value;
    const type = $("#explore-type").value;
    const vars = id === "explore-group" || (id === "explore-x" && type === "bar") ? S.vars.filter(v => v.type === "cat").sort((a, b) => levels(a.name).length - levels(b.name).length) : S.vars.filter(v => v.type === "num");
    el.innerHTML = (id === "explore-group" ? '<option value="">不分組</option>' : "") + vars.map(v => `<option value="${esc(v.name)}">${esc(v.name)}</option>`).join("");
    if (vars.some(v => v.name === old)) el.value = old;
  }
  $("#explore-y-wrap").hidden = $("#explore-type").value !== "scatter";
  $("#explore-group-wrap").hidden = $("#explore-type").value !== "box";
  renderExplorerChart();
}
function explorerSettings() { return Object.fromEntries(["type", "x", "y", "group"].map(k => [k, $("#explore-" + k).value])); }
function renderExplorerChart() {
  const { type, x, y, group } = explorerSettings(); let svg = "", note = "";
  try {
    if (!x) throw new Error("目前沒有適用的欄位，請先在進階資料工具確認欄位型態。");
    if (type === "scatter") { if (!y) throw new Error("請選擇 Y 軸數值欄位。"); const rows = cases([x, y]); if (rows.length < 3) throw new Error("散佈圖需要至少 3 筆完整配對資料。"); svg = svgScatter(rows.map(r => +r[x]), rows.map(r => +r[y]), x, y, { fit: false }); note = `使用 ${rows.length} 筆 X/Y 配對有效資料；未顯示缺失與格式錯誤。`; }
    else if (type === "bar") { const rows = cases([x]), lv = levels(x, rows); if (!rows.length || lv.length > 30) throw new Error("次數長條圖需要有有效資料且類別不超過 30 個。"); svg = svgBars(lv, lv.map(l => rows.filter(r => r[x] === l).length), x); note = `有效資料 ${rows.length} 筆；長條表示各類別次數。`; }
    else { const a = cases([x]).map(r => +r[x]); if (a.length < 3) throw new Error("此圖表需要至少 3 筆有效數值。");
      if (type === "hist") svg = svgHist(a, x);
      if (type === "qq") svg = svgQQ(a, x);
      if (type === "box") { const rows = cases(group ? [x, group] : [x]), lv = group ? levels(group, rows) : [x]; if (lv.length > 15) throw new Error("箱形圖分組以 15 組為限，請選擇其他類別欄位。"); svg = svgGroups(lv.map(l => rows.filter(r => !group || r[group] === l).map(r => +r[x])), lv, x); }
      note = `以所選欄位的有效資料繪製；缺失與數值格式錯誤不納入。${type === "box" && group ? `依「${group}」分組。` : ""}`;
    }
    $("#explore-chart").innerHTML = fig(svg, esc(note));
  } catch (e) { $("#explore-chart").innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
}
function explorerReportFragment() {
  if (!$("#explore-chart svg")) return "";
  return `<h2>自選分析圖表</h2>${exportSVG($("#explore-chart svg"))}<p>${esc($("#explore-chart figcaption")?.textContent || "")}</p>`;
}

/* IndexedDB stores full workspaces, including historical numerical results. */
let workspaceDB;
function openWorkspaceDB() {
  if (!workspaceDB) workspaceDB = new Promise((resolve, reject) => {
    const req = indexedDB.open("bionova-workspaces", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("workspaces", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error || new Error("無法開啟本機儲存空間"));
    req.onblocked = () => reject(new Error("請關閉此網站的其他分頁，再重新整理。"));
  });
  return workspaceDB;
}
async function workspaceStore(mode, operation) {
  const db = await openWorkspaceDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspaces", mode), req = operation(tx.objectStore("workspaces"));
    tx.oncomplete = () => resolve(req.result); tx.onerror = () => reject(tx.error || req.error); tx.onabort = () => reject(tx.error || new Error("儲存未完成"));
  });
}
function workspaceError(error) {
  const e = $("#workspace-error"); e.hidden = false; e.textContent = `無法完成本機儲存：${error?.message || error}。可先匯出目前工作備份，避免遺失進度。`;
}
async function renderWorkspaceLibrary() {
  try {
    WORK.records = await workspaceStore("readonly", store => store.getAll()); $("#workspace-error").hidden = true;
    const q = $("#workspace-search").value.trim().toLocaleLowerCase();
    const records = WORK.records.filter(p => (p.name + " " + p.state.source).toLocaleLowerCase().includes(q)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    $("#workspace-status").textContent = `已保存 ${WORK.records.length} 個分析專案${WORK.activeId ? ` · 目前：${WORK.activeName}` : ""}`;
    $("#workspace-library").innerHTML = records.length ? records.map(p => `<article class="panel stack workspace-card"><div class="view-kicker">SAVED ANALYSIS</div><h2>${esc(p.name)}</h2><p class="hint">${esc(p.state.source)}</p><div class="workspace-card-meta"><span>${p.state.rows.length.toLocaleString()} 列資料</span><span>${p.state.results.length} 個分析</span><span>${p.state.report?.blocks?.length || 0} 個報告區塊</span></div><p class="hint">更新於 ${esc(new Date(p.updatedAt).toLocaleString("zh-TW"))}</p><div class="row"><button class="btn sm" data-workspace-open="${esc(p.id)}" type="button">繼續分析</button><button class="btn ghost sm" data-workspace-export="${esc(p.id)}" type="button">備份</button><button class="btn quiet sm" data-workspace-delete="${esc(p.id)}" type="button">刪除</button></div></article>`).join("") : `<div class="panel stack empty-state"><h2>${q ? "找不到符合的專案" : "為你的研究留一個位置"}</h2><p class="muted">${q ? "試試其他名稱或資料來源。" : "點選「儲存目前工作」，下次就能從同一份資料與報告繼續。"}</p></div>`;
  } catch (e) { workspaceError(e); }
}
function captureWorkspace(name, id = uid()) {
  formState.p = readForm();
  return cloneWork({ format: "bionova-workspace", version: 1, id, name, updatedAt: new Date().toISOString(), state: { source: S.source, rows: S.rows, vars: S.vars, missCodes: [...S.missCodes], log: S.log, results: S.results, seq: S.seq, teach: S.teach, formState, chart: CHART, baseline: WORK.baseline, history: WORK.history, explorer: explorerSettings(), healthChart: $("#health-chart-type").value, report: curProj() } });
}
function openWorkspaceSave() {
  $("#workspace-name").value = WORK.activeName || S.source || `分析專案_${today()}`;
  $("#workspace-as-copy").checked = false; $("#workspace-as-copy").disabled = !WORK.activeId;
  $("#workspace-save-error").hidden = true; $("#workspace-save-dialog").showModal(); $("#workspace-name").focus();
}
async function saveWorkspaceNamed(name, copy = false) {
  const snapshot = captureWorkspace(name, !copy && WORK.activeId ? WORK.activeId : uid());
  await workspaceStore("readwrite", store => store.put(snapshot));
  WORK.activeId = snapshot.id; WORK.activeName = name; WORK.dirty = false;
  await renderWorkspaceLibrary(); return snapshot;
}
function safeReportHTML(html) {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  const tags = new Set("b strong i em p br span div table thead tbody tfoot tr th td caption colgroup col ol ul li figure figcaption details summary code pre button svg g path line polyline polygon rect circle ellipse text tspan defs lineargradient radialgradient stop title clippath".split(" "));
  const attrs = new Set("class id colspan rowspan scope role aria-label viewbox xmlns width height x y x1 x2 y1 y2 cx cy r rx ry d points fill fill-opacity stroke stroke-width stroke-dasharray stroke-dashoffset stroke-opacity opacity transform text-anchor dominant-baseline font-family font-size font-weight font-style offset stop-color stop-opacity clip-path pathlength type data-figdl".split(" "));
  for (const node of [...doc.body.querySelectorAll("*")]) {
    if (!tags.has(node.localName.toLowerCase())) { node.remove(); continue; }
    node.removeAttribute("id");
    for (const attr of [...node.attributes]) if (!attrs.has(attr.name.toLowerCase()) || /(?:javascript:|data:|https?:|\/\/)/i.test(attr.value) && attr.name !== "xmlns" || /url\((?!#[\w-]+\))/.test(attr.value)) node.removeAttribute(attr.name);
  }
  return doc.body.innerHTML;
}
function validateWorkspace(input) {
  if (!input || input.format !== "bionova-workspace" || input.version !== 1 || typeof input.name !== "string" || !input.name.trim() || !input.state) throw new Error("這不是可繼續編輯的 BioNova 分析專案備份（version 1）。");
  const p = cloneWork(input), s = p.state;
  if (!Array.isArray(s.rows) || !Array.isArray(s.vars) || !s.vars.length || !Array.isArray(s.results) || !Array.isArray(s.missCodes) || !Array.isArray(s.log)) throw new Error("專案缺少資料或分析設定。");
  const names = s.vars.map(v => v.name);
  if (names.some(n => typeof n !== "string" || ["__id", "__proto__", "constructor", "prototype"].includes(n)) || new Set(names).size !== names.length || s.vars.some(v => !["num", "cat"].includes(v.type))) throw new Error("專案的欄位定義不正確。");
  const ids = new Set();
  s.rows = s.rows.map((r, i) => { if (!r || typeof r !== "object" || Array.isArray(r)) throw new Error("專案資料列格式不正確。"); const id = typeof r.__id === "string" && !ids.has(r.__id) ? r.__id : `restored-${i}`; ids.add(id); return Object.fromEntries([["__id", id], ...names.map(n => [n, r[n] == null ? "" : String(r[n])])]); });
  s.vars = s.vars.map(v => ({ name: v.name, type: v.type })); s.missCodes = s.missCodes.map(String); s.source = String(s.source || p.name);
  if (!s.formState || !Object.hasOwn(METHODS, s.formState.method) || !s.formState.p || typeof s.formState.p !== "object") throw new Error("專案的分析方法設定不正確。");
  s.results.forEach((r, i) => {
    if (!r || !Object.hasOwn(METHODS, r.method) || !r.params || !["charts", "tables", "checks", "vars"].every(k => Array.isArray(r[k])) || typeof r.n !== "number" || !r.code) throw new Error("專案的分析結果格式不正確。");
    r.id = i + 1; r.title = String(r.title || METHODS[r.method].name); r.time = String(r.time || "已儲存");
    for (const k of ["headline", "apa", "plan"]) if (r[k] != null) r[k] = safeReportHTML(r[k]);
    for (const k of ["charts", "tables"]) r[k] = r[k].map(safeReportHTML);
    r.checks = r.checks.map(c => ({ s: ["ok", "warn", "bad", "info"].includes(c.s) ? c.s : "info", name: safeReportHTML(c.name), text: safeReportHTML(c.text) }));
    r.fixes = []; r.code = Object.fromEntries(Object.entries(r.code).map(([k, v]) => [k, String(v)]));
  });
  s.log = s.log.map(l => ({ t: String(l.t || ""), kind: String(l.kind || "資料"), text: String(l.text || ""), R: String(l.R || ""), Py: String(l.Py || "") }));
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const counts = x => ({ rows: count(x?.rows), missing: count(x?.missing) });
  s.baseline = s.baseline ? counts(s.baseline) : { rows: s.rows.length, missing: DataHealth.audit(s.rows, s.vars, new Set(s.missCodes)).missing };
  s.history = Array.isArray(s.history) ? s.history.filter(h => h && typeof h.text === "string" && typeof h.at === "string").map(h => ({ at: h.at, text: h.text, ...(h.before ? { before: counts(h.before), after: counts(h.after) } : {}), ...(Array.isArray(h.columns) ? { columns: h.columns.map(String) } : {}) })) : [];
  if (s.report) {
    if (!Array.isArray(s.report.blocks)) throw new Error("報告草稿格式不正確。");
    s.report = { name: String(s.report.name || p.name), author: String(s.report.author || "研究者"), updated: new Date().toISOString().slice(0, 10), source: s.source, csv: String(s.report.csv || ""), blocks: s.report.blocks.map(b => ({ kind: b.kind === "result" ? "result" : "note", title: String(b.title || ""), note: String(b.note || ""), headline: String(b.headline || ""), apa: safeReportHTML(b.apa), tablesHtml: safeReportHTML(b.tablesHtml), svgs: Array.isArray(b.svgs) ? b.svgs.map(safeReportHTML) : [] })) };
  }
  p.name = p.name.slice(0, 100); p.id = String(p.id || uid()); p.updatedAt = new Date(p.updatedAt || Date.now()).toISOString();
  return p;
}
function restoreWorkspace(record) {
  const p = validateWorkspace(record), s = p.state;
  S.rows = s.rows; S.vars = s.vars; S.missCodes = new Set(s.missCodes); S.source = s.source; S.log = s.log; S.results = s.results; S.seq = Math.max(0, ...s.results.map(r => r.id)); S.teach = s.teach !== false; S.previewLimit = 100;
  formState = s.formState; WORK.activeId = p.id; WORK.activeName = p.name; WORK.dirty = false; WORK.undo = WORK.pending = null; WORK.history = s.history; WORK.baseline = s.baseline || { rows: S.rows.length, missing: 0 };
  $("#preview-filter").value = "all"; $("#preview-column").value = ""; $("#health-scope").value = "all"; $("#teach-mode").checked = S.teach;
  if (["bar", "donut", "matrix"].includes(s.healthChart)) $("#health-chart-type").value = s.healthChart;
  if (s.chart) { for (const k of ["style", "fontOv", "bg"]) if (typeof s.chart[k] === "string") CHART[k] = s.chart[k]; for (const k of ["size", "scale"]) if (Number.isFinite(s.chart[k]) && s.chart[k] > 0 && s.chart[k] <= 5) CHART[k] = s.chart[k]; if (Array.isArray(s.chart.custom)) CHART.custom = s.chart.custom.map(cleanStyle).filter(Boolean).slice(0, 30); applyChart(); }
  if (s.report) { s.report.id = "workspace-" + p.id; PROJS = PROJS.filter(r => r.id !== s.report.id); PROJS.unshift(s.report); CUR_PID = s.report.id; saveProjs(); } else { CUR_PID = null; saveProjs(); }
  refreshAll();
  if (s.explorer) { if (["hist", "box", "qq", "scatter", "bar"].includes(s.explorer.type)) $("#explore-type").value = s.explorer.type; renderExplorerFields(); for (const k of ["x", "y", "group"]) if ([...$("#explore-" + k).options].some(o => o.value === s.explorer[k])) $("#explore-" + k).value = s.explorer[k]; renderExplorerChart(); }
  $("#health-last-action").textContent = "已還原專案的資料、清理紀錄與結果。接著修改後，請再次儲存專案。";
  renderProjects(); location.hash = "analyze"; toast(`已開啟「${p.name}」，可繼續分析`);
}
function backupWorkspace(p) { saveFile(`${p.name.replace(/[\\/:*?"<>|]/g, "_")}.bionova.json`, JSON.stringify(p, null, 2), "application/json"); }

function initDataWorkspace() {
  WORK.ready = true; renderExplorerFields(); renderWorkspaceLibrary();
  for (const id of ["health-issue", "health-action", "health-scope", "health-match", "health-fields"]) $("#" + id).addEventListener("change", updateHealthControls);
  for (const id of ["preview-filter", "preview-column"]) $("#" + id).addEventListener("change", () => { S.previewLimit = 100; refreshData(); });
  $("#health-chart-type").addEventListener("change", () => { renderHealthChart(); markWorkspaceDirty(); });
  $("#health-chart-save").addEventListener("click", () => saveFile(`BioNova_健檢圖表_${today()}.svg`, healthSvg(), "image/svg+xml"));
  $("#health-prepare").addEventListener("click", () => {
    const issue = $("#health-issue").value, columns = healthColumns();
    if ($("#health-action").value === "flag") { healthView(issue, columns.length === 1 ? columns[0] : ""); return; }
    const plan = currentHealthPlan(); if (!plan.indices.length) return;
    // Render the matching original positions before creating a confirmation.
    $("#preview-filter").value = issue; $("#preview-column").value = columns.length === 1 ? columns[0] : "";
    S.previewLimit = 100; refreshData();
    WORK.pending = { t: "health", issue, columns, action: $("#health-action").value, match: $("#health-match").value, stamp: dataStamp() };
    $("#health-confirm-text").textContent = $("#health-impact").textContent + (plan.indices.length === S.rows.length && WORK.pending.action === "delete" ? " 本次會刪除全部資料列，留下欄位名稱。" : "") + " 套用後可復原。";
    $("#health-confirm").hidden = false;
    $("#health-confirm-apply").focus();
  });
  $("#health-confirm-apply").addEventListener("click", () => { const op = WORK.pending; if (!op) return; if (doOp(op)) toast("資料清理已套用，可復原上次清理"); $("#health-prepare").focus(); });
  $("#health-cancel").addEventListener("click", () => { WORK.pending = null; $("#health-confirm").hidden = true; $("#health-prepare").focus(); });
  $("#health-undo").addEventListener("click", () => { if (doOp({ t: "health-undo" })) toast("已復原上次清理"); });
  for (const id of ["health-report", "health-report-bottom"]) $("#" + id).addEventListener("click", openHealthReport);
  $("#health-report-close").addEventListener("click", () => $("#health-report-dialog").close());
  $("#health-report-html").addEventListener("click", () => saveFile(`BioNova_資料健檢_${today()}.html`, healthReportDocument(), "text/html;charset=utf-8"));
  $("#health-report-word").addEventListener("click", () => saveFile(`BioNova_資料健檢_${today()}.doc`, "\uFEFF" + healthReportDocument(), "application/msword;charset=utf-8"));
  $("#health-report-pdf").addEventListener("click", () => { const frame = document.createElement("iframe"); frame.title = "健檢報告列印"; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-10000px"; frame.srcdoc = healthReportDocument(); frame.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print(); }; document.body.appendChild(frame); setTimeout(() => frame.remove(), 60000); });
  $("#explore-type").addEventListener("change", () => { renderExplorerFields(); markWorkspaceDirty(); });
  for (const id of ["explore-x", "explore-y", "explore-group"]) $("#" + id).addEventListener("change", () => { renderExplorerChart(); markWorkspaceDirty(); });
  $("#workspace-search").addEventListener("input", renderWorkspaceLibrary);
  $("#workspace-backup").addEventListener("click", () => backupWorkspace(captureWorkspace(WORK.activeName || S.source || "分析專案")));
  $("#workspace-save-cancel").addEventListener("click", () => { $("#workspace-save-dialog").close(); WORK.afterSave = null; });
  $("#workspace-save-form").addEventListener("submit", async e => {
    e.preventDefault(); const name = $("#workspace-name").value.trim(); if (!name) return;
    const b = $("#workspace-save-submit"); b.disabled = true;
    try { await saveWorkspaceNamed(name, $("#workspace-as-copy").checked); $("#workspace-save-dialog").close(); toast("已儲存完整分析專案"); const next = WORK.afterSave; WORK.afterSave = null; if (next) { $("#workspace-open-dialog").close(); restoreWorkspace(next); } }
    catch (err) { $("#workspace-save-error").hidden = false; $("#workspace-save-error").textContent = `儲存失敗：${err.message}。可匯出工作備份保存進度。`; }
    finally { b.disabled = false; }
  });
  $("#workspace-save-dialog").addEventListener("cancel", () => { WORK.afterSave = null; });
  $("#workspace-open-cancel").addEventListener("click", () => { WORK.opening = null; $("#workspace-open-dialog").close(); });
  $("#workspace-open-go").addEventListener("click", () => { try { restoreWorkspace(WORK.opening); $("#workspace-open-dialog").close(); } catch (e) { workspaceError(e); $("#workspace-open-dialog").close(); } });
  $("#workspace-open-save").addEventListener("click", () => { WORK.afterSave = WORK.opening; openWorkspaceSave(); });
  $("#workspace-import").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { if (f.size > 50 * 1024 * 1024) throw new Error("專案檔超過 50 MB 匯入上限。"); const p = validateWorkspace(JSON.parse(await f.text())); p.id = uid(); p.updatedAt = new Date().toISOString(); await workspaceStore("readwrite", store => store.put(p)); await renderWorkspaceLibrary(); toast("備份已匯入，點選「繼續分析」開啟"); } catch (err) { workspaceError(err); }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-save-workspace")) openWorkspaceSave();
    if (b.dataset.healthView) { $("#health-scope").value = "all"; $("#health-issue").value = b.dataset.healthView; updateHealthControls(); healthView(b.dataset.healthView); }
    if (b.dataset.healthColumn != null) { const v = S.vars[+b.dataset.healthColumn]; $("#health-issue").value = "missing"; $("#health-scope").value = "selected"; $$("#health-fields input").forEach(i => i.checked = i.value === v.name); updateHealthControls(); healthView("missing", v.name); }
    if (b.dataset.workspaceOpen) { WORK.opening = WORK.records.find(p => p.id === b.dataset.workspaceOpen); $("#workspace-open-text").textContent = `即將開啟「${WORK.opening.name}」：${WORK.opening.state.rows.length} 列、${WORK.opening.state.results.length} 個分析。`; $("#workspace-open-dialog").showModal(); }
    if (b.dataset.workspaceExport) { const p = WORK.records.find(p => p.id === b.dataset.workspaceExport); if (p) backupWorkspace(p); }
    if (b.dataset.workspaceDelete) {
      if (b.dataset.armed !== "yes") { b.dataset.armed = "yes"; b.textContent = "確認刪除"; setTimeout(() => { if (b.isConnected) { b.dataset.armed = ""; b.textContent = "刪除"; } }, 4000); return; }
      try { await workspaceStore("readwrite", store => store.delete(b.dataset.workspaceDelete)); if (WORK.activeId === b.dataset.workspaceDelete) { WORK.activeId = null; WORK.activeName = ""; } await renderWorkspaceLibrary(); toast("已刪除儲存的專案，目前工作區仍保留"); } catch (err) { workspaceError(err); }
    }
    if (b.dataset.refreshAnalysis) { const r = S.results.find(r => r.id === +b.dataset.refreshAnalysis); if (r) try { runAnalysis(r.method, r.params); } catch (err) { toast(err.message); } }
  });
  addEventListener("hashchange", () => { if (location.hash === "#projects") renderWorkspaceLibrary(); });
}
addEventListener("DOMContentLoaded", initDataWorkspace);
