import assert from 'node:assert/strict';
import test from 'node:test';
import * as playwright from 'playwright';
import { dpadCheck } from './dpad.mjs';

test('D-pad detects missing focus, unreachable buttons, invisible focus and partial walks', async t => {
  const browser = await playwright[process.env.BROWSER || 'chromium'].launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<style>button:focus{outline:none}</style>
    <button>A</button><button>B</button><button disabled>C</button>
    <script>document.onkeydown = e => {
      if (e.key === 'ArrowDown') document.querySelectorAll('button')[1].focus();
    }</script>`);
  assert.equal((await dpadCheck(page)).findings[0].check, 'tv-focus');
  await page.locator('button').first().focus();
  const partial = await dpadCheck(page, {maxNodes:1});
  assert.ok(partial.findings.some(f => f.check === 'dpad-limit'));
  const result = await dpadCheck(page);
  assert.equal(result.reachable, 2);
  assert.equal(result.focusable, 2);
  assert.ok(result.findings.some(f => f.check === 'focus-visible'));
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'A');
  await page.evaluate(() => document.onkeydown = null);
  assert.ok((await dpadCheck(page)).findings.some(f => f.check === 'dpad-reach'));
});
