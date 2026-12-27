const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderGallery(summary) {
  const profiles = [...new Set(summary.cases.map((c) => c.profile))];
  const rows = new Map();
  for (const c of summary.cases) {
    const key = `${c.screen}\u0000${c.scenario}`;
    if (!rows.has(key)) rows.set(key, { screen: c.screen, screenLabel: c.screenLabel, scenario: c.scenario, cells: new Map() });
    rows.get(key).cells.set(c.profile, c);
  }
  const totals = summary.cases.reduce((acc, c) => {
    for (const f of c.findings) acc[f.severity] = (acc[f.severity] ?? 0) + 1;
    return acc;
  }, Object.create(null));
  const cell = (c) => {
    if (!c) return "<td class=empty>—</td>";
    const errors = c.findings.filter((f) => f.severity === "error").length;
    const warnings = c.findings.length - errors;
    const badge = c.failed ? `<span class="b err">run failed</span>`
      : errors ? `<span class="b err">${errors} error${errors > 1 ? "s" : ""}</span>` : "<span class='b ok'>ok</span>";
    const warn = warnings ? ` <span class="b warn">${warnings} warning${warnings > 1 ? "s" : ""}</span>` : "";
    const list = c.findings.map((f) => `<li class="${esc(f.severity)}"><b>${esc(f.check)}</b> ${esc(f.message)}${f.where ? `<br><code>${esc(f.where)}</code>` : ""}</li>`).join("");
    const shot = /^(?:[\w-]+\/)*[\w.-]+\.png$/i.test(c.screenshot) ? `<a href="${esc(c.screenshot)}" target=_blank rel=noopener><img loading=lazy src="${esc(c.screenshot)}" alt="${esc(c.screen)}"></a>` : "";
    const diff = c.diffRatio == null ? '' : ` · ${(100 * c.diffRatio).toFixed(3)}% changed`;
    const remote = c.dpad ? ` · D-pad ${esc(c.dpad.reachable)}/${esc(c.dpad.focusable)}` : '';
    return `<td>${shot}${diff}${remote}<div>${badge}${warn}</div>${list ? `<details><summary>findings</summary><ul>${list}</ul></details>` : ""}</td>`;
  };
  return `<!doctype html><meta charset=utf-8><title>UI gallery</title>
<style>
body{font:14px system-ui,sans-serif;margin:16px;background:#111;color:#ddd}
h1{font-size:18px} table{border-collapse:collapse} th,td{border:1px solid #333;padding:6px;vertical-align:top}
th{background:#1b1b1b;position:sticky;top:0} td img{width:320px;display:block;border:1px solid #444}
.b{display:inline-block;padding:1px 6px;border-radius:8px;font-size:12px;margin-top:4px}
.ok{background:#1f5f2b}.err{background:#7a1d1d}.warn{background:#6b5310}
li.error,li.high{color:#ff9a9a} li.warning,li.medium{color:#ffd27a} li.low{color:#b8c7d9} code{color:#9ab}
details{max-width:320px} a{color:#8cb4ff}
</style>
<h1>UI gallery</h1>
<p>${summary.cases.length} cases · ${totals.error ?? 0} errors · ${totals.warning ?? 0} warnings</p>
<table><tr><th>screen</th><th>scenario</th>${profiles.map((p) => `<th>${esc(summary.profiles?.[p] ?? p)}</th>`).join("")}</tr>
${[...rows.values()].map((r) => `<tr><th>${esc(r.screenLabel ?? r.screen)}</th><td>${esc(r.scenario)}</td>${profiles.map((p) => cell(r.cells.get(p))).join("")}</tr>`).join("\n")}
</table>`;
}