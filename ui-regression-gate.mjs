#!/usr/bin/env node
// Verdict for a UI atlas run (run.mjs): fails on any error
// finding, any failed case, and on a run that did not cover the required
// responsive matrix (so a skipped profile or screen cannot pass silently).
// Warnings are reported by the atlas but never fail the gate.
//
//   node ui-regression-gate.mjs <run-dir | summary.json>

import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Offline-capable engines only: webOS needs a Chromium 68 download.
export const REQUIRED_PROFILES = ["desktop", "phone", "googletv"];
export const REQUIRED_SCREENS = ["catalog", "title-detail", "settings", "services"];

export function evaluateRun(summary) {
  const cases = Array.isArray(summary?.cases) ? summary.cases : [];
  const problems = [];
  if (cases.length === 0) return { ok: false, problems: ["run recorded no cases"], cases: 0 };
  const seen = new Set(cases.map((c) => `${c.profile}/${c.screen}`));
  for (const profile of REQUIRED_PROFILES) {
    for (const screen of REQUIRED_SCREENS) {
      if (!seen.has(`${profile}/${screen}`)) problems.push(`missing case ${profile}/${screen}`);
    }
  }
  const recordsShots = cases.some((c) => c.screenshot);
  for (const c of cases) {
    const id = `${c.profile}/${c.scenario}/${c.screen}`;
    if (c.failed) problems.push(`${id}: case failed`);
    if (recordsShots && !c.screenshot && !c.failed) problems.push(`${id}: no screenshot`);
    for (const f of c.findings ?? []) {
      if (f.severity === "error") problems.push(`${id}: ${f.check}: ${f.message}${f.where ? ` (${f.where})` : ""}`);
    }
  }
  return { ok: problems.length === 0, problems, cases: cases.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const target = process.argv[2];
  if (!target) { console.error("usage: ui-regression-gate.mjs <run-dir|summary.json>"); process.exit(2); }
  const file = statSync(target).isDirectory() ? join(target, "summary.json") : target;
  const verdict = evaluateRun(JSON.parse(readFileSync(file, "utf8")));
  for (const p of verdict.problems) console.error(`✗ ${p}`);
  console.log(`UI regression gate: ${verdict.ok ? "pass" : "FAIL"} (${verdict.cases} cases, ${verdict.problems.length} problem(s))`);
  process.exit(verdict.ok ? 0 : 1);
}
