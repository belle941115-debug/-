/* Pure data-health calculations. No data leaves the browser. */
"use strict";
const DataHealth = (() => {
  const defaults = /^(|na|n\/a|nan|null|\.)$/i;
  const sentinels = new Set(["-99", "-999", "999", "9999"]);
  function kind(value, type, codes = new Set()) {
    const text = String(value ?? "").trim();
    if (value == null || defaults.test(text) || codes.has(text)) return "missing";
    return type === "num" && !Number.isFinite(Number(value)) ? "invalid" : "valid";
  }
  function audit(rows, vars, codes = new Set(), outliers = {}) {
    const issues = Object.fromEntries(["missing", "invalid", "sentinel", "outlier", "duplicate"].map(k => [k, { cells: [], rows: [] }]));
    const columns = vars.map(v => ({ ...v, missing: 0, invalid: 0, valid: 0 }));
    const seen = new Set();
    rows.forEach((row, rowIndex) => {
      columns.forEach(v => {
        const k = kind(row[v.name], v.type, codes); v[k]++;
        if (k !== "valid") issues[k].cells.push({ rowIndex, column: v.name });
        else if (sentinels.has(String(row[v.name]).trim())) issues.sentinel.cells.push({ rowIndex, column: v.name });
      });
      const key = JSON.stringify(vars.map(v => row[v.name] ?? ""));
      if (seen.has(key)) issues.duplicate.rows.push(rowIndex); else seen.add(key);
    });
    for (const [column, indices] of Object.entries(outliers)) {
      for (const rowIndex of indices) if (rows[rowIndex] && vars.some(v => v.name === column)) issues.outlier.cells.push({ rowIndex, column });
    }
    for (const [name, issue] of Object.entries(issues)) if (name !== "duplicate") issue.rows = [...new Set(issue.cells.map(c => c.rowIndex))];
    const totalCells = rows.length * vars.length;
    const missing = issues.missing.cells.length, invalid = issues.invalid.cells.length;
    return { columns, issues, totalRows: rows.length, totalCells, missing, invalid,
      missingRate: totalCells ? 100 * missing / totalCells : 0,
      completeRows: rows.length - new Set([...issues.missing.rows, ...issues.invalid.rows]).size };
  }
  function plan(audit, issueName, columns, action = "delete", match = "any") {
    const issue = audit.issues[issueName];
    const selected = new Set(columns);
    if (!issue || !selected.size || !["delete", "mark"].includes(action)) return { cells: [], indices: [], action, issue: issueName };
    if (issueName === "duplicate") return { cells: [], indices: action === "delete" ? [...issue.rows] : [], action, issue: issueName };
    let cells = issue.cells.filter(c => selected.has(c.column));
    const byRow = new Map();
    cells.forEach(c => { if (!byRow.has(c.rowIndex)) byRow.set(c.rowIndex, new Set()); byRow.get(c.rowIndex).add(c.column); });
    const indices = [...byRow].filter(([, names]) => match !== "all" || names.size === selected.size).map(([i]) => i);
    const affected = new Set(indices); cells = cells.filter(c => affected.has(c.rowIndex));
    // Marking values that are already missing has no effect.
    if (action === "mark" && issueName === "missing") return { cells: [], indices: [], action, issue: issueName };
    return { cells, indices, action, issue: issueName };
  }
  function apply(rows, plan) {
    const affected = new Set(plan.indices);
    if (plan.action === "delete") return rows.filter((_, i) => !affected.has(i));
    const cells = new Map();
    plan.cells.forEach(c => { if (!cells.has(c.rowIndex)) cells.set(c.rowIndex, []); cells.get(c.rowIndex).push(c.column); });
    return rows.map((r, i) => cells.has(i) ? { ...r, ...Object.fromEntries(cells.get(i).map(n => [n, ""])) } : r);
  }
  return { kind, audit, plan, apply };
})();
if (typeof module !== "undefined" && module.exports) module.exports = DataHealth;
