// Contract for the UI regression gate (ui-regression-gate.mjs) and the reusable
// matrix. Offline: no browser, no network.

import assert from "node:assert/strict";

import test from "node:test";
import { evaluateRun, REQUIRED_PROFILES, REQUIRED_SCREENS } from "./ui-regression-gate.mjs";



const caseOf = (profile, screen, findings = [], extra = {}) => ({ profile, scenario: "connected", screen, findings, ...extra });
const fullRun = (mutate = () => {}) => {
  const cases = REQUIRED_PROFILES.flatMap((p) => REQUIRED_SCREENS.map((s) => caseOf(p, s)));
  mutate(cases);
  return { cases };
};

test("a complete run without error findings passes", () => {
  const verdict = evaluateRun(fullRun());
  assert.equal(verdict.ok, true);
  assert.deepEqual(verdict.problems, []);
});

test("warnings never fail the gate, errors do", () => {
  const warn = evaluateRun(fullRun((c) => c[0].findings.push({ check: "console", severity: "warning", message: "x" })));
  assert.equal(warn.ok, true);
  const err = evaluateRun(fullRun((c) => c[1].findings.push({ check: "overflow", severity: "error", message: "horizontal overflow", where: ".card" })));
  assert.equal(err.ok, false);
  assert.match(err.problems[0], /phone|desktop|googletv/);
  assert.match(err.problems[0], /overflow/);
});

test("a failed case or missing screenshot is a problem even without findings", () => {
  assert.equal(evaluateRun(fullRun((c) => { c[0].failed = true; })).ok, false);
  const shots = fullRun((c) => c.forEach((x) => { x.screenshot = `${x.profile}/${x.screen}.png`; }));
  assert.equal(evaluateRun(shots).ok, true);
  shots.cases[2].screenshot = undefined;
  assert.equal(evaluateRun(shots).ok, false, "once a run records screenshots, every case needs one");
});

test("a run that skipped a required profile or screen cannot pass silently", () => {
  const missing = evaluateRun({ cases: fullRun().cases.filter((c) => c.profile !== "phone") });
  assert.equal(missing.ok, false);
  assert.match(missing.problems.join("\n"), /phone/);
  const noScreen = evaluateRun({ cases: fullRun().cases.filter((c) => c.screen !== "catalog") });
  assert.equal(noScreen.ok, false);
  assert.equal(evaluateRun({ cases: [] }).ok, false);
  assert.equal(evaluateRun(null).ok, false);
});

test("the responsive matrix covers phone, desktop and the TV viewport", () => {
  for (const id of ["desktop", "phone", "googletv"]) assert.ok(REQUIRED_PROFILES.includes(id));
  assert.ok(!REQUIRED_PROFILES.includes("webos"), "Chromium 68 is downloaded from the internet; not part of the offline gate");
});
