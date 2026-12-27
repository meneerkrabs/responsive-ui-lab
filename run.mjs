import { chromium, firefox, webkit } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { evaluateRun, REQUIRED_SCREENS } from './ui-regression-gate.mjs';

import { join, resolve } from 'node:path';
import { diffRatio } from './png.mjs';
import { dpadCheck } from './dpad.mjs';
import { renderGallery } from './gallery.mjs';

const engine = process.env.BROWSER || 'chromium';

const cases = [];
const out = `reports/${engine}`;
const baseline = process.env.BASELINE;
if (baseline && resolve(baseline) === resolve(out)) throw new Error('Use a separate baseline directory');
await mkdir(out, {recursive:true});
const browser = await ({ chromium, firefox, webkit })[engine].launch();
try {
  for (const [profile,width,height] of [['phone',390,844],['desktop',1440,900],['googletv',960,540]]) {
    const page = await browser.newPage({viewport:{width,height}});
    for (const screen of REQUIRED_SCREENS) {
      const screenshot = `${profile}-${screen}.png`;
      const findings = [];
      const url = process.argv[2];
      if (url) await page.goto(url.replace('{screen}',screen));
      else {
        const labels = {catalog:['Lagoon','Summit','Solstice','Evening at the lake'],
          'title-detail':['Play','Details','More like this'], settings:['Language','Subtitles','Appearance'],services:['Local library','Radio']}[screen];
        await page.setContent(`<html lang="en"><title>${screen}</title><style>
          body{background:#101929;color:white;margin:6vw;font:20px system-ui}
          main{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:16px}
          button{background:#28426b;border:0;border-radius:12px;color:white;padding:2em .5em;font:inherit}
          button:focus{outline:3px solid #55edcc}</style><h1>${screen}</h1><main>${labels.map(x=>`<button>${x}</button>`).join('')}</main></html>`);
        if (profile === 'googletv') await page.evaluate(() => {
          document.onkeydown = event => {
            const step = {ArrowLeft:-1, ArrowRight:1}[event.key];
            if (!step) return;
            event.preventDefault();
            const controls = [...document.querySelectorAll('button')];
            controls[controls.indexOf(document.activeElement) + step]?.focus();
          };
        });
        await page.locator('button').first().focus();
      }
      if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth))
        findings.push({severity:'error',check:'layout',message:'horizontal overflow'});
      if (!await page.title()) findings.push({severity:'error',check:'accessibility',message:'missing title'});
      const entry = {profile,screen,scenario:url?'custom':'example',screenshot,findings};
      const image = await page.screenshot({fullPage:true});
      if (baseline) {
        try {
          entry.diffRatio = diffRatio(await readFile(join(baseline, screenshot)), image);
          if (entry.diffRatio > 0) findings.push({severity:'error',check:'pixels',message:'Screenshot changed'});
        } catch (err) {
          findings.push({severity:'error',check:'pixels',message:err.code === 'ENOENT' ? 'Missing baseline' : 'Cannot compare PNGs'});
        }
      }
      await writeFile(join(out, screenshot), image);
      if (profile === 'googletv' && (!url || process.env.DPAD === '1')) {
        const { findings: issues, ...stats } = await dpadCheck(page);
        entry.dpad = stats;
        findings.push(...issues);
      }
      cases.push(entry);
    }
    await page.close();
  }
} finally { await browser.close(); }
await writeFile(`${out}/summary.json`,JSON.stringify({cases},null,2));
await writeFile(`${out}/index.html`, renderGallery({cases}));
const verdict = evaluateRun({cases});
console.log(engine,verdict);
if (!verdict.ok) process.exitCode=1;