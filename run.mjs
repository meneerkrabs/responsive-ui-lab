import { chromium, firefox, webkit } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { evaluateRun, REQUIRED_SCREENS } from './ui-regression-gate.mjs';

const engine = process.env.BROWSER || 'chromium';
const browser = await ({ chromium, firefox, webkit })[engine].launch();
const cases = [];
const out = `reports/${engine}`;
await mkdir(out, {recursive:true});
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
        await page.locator('button').first().focus();
      }
      if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth))
        findings.push({severity:'error',check:'layout',message:'horizontal overflow'});
      if (!await page.title()) findings.push({severity:'error',check:'accessibility',message:'missing title'});
      await page.screenshot({path:`${out}/${screenshot}`,fullPage:true});
      cases.push({profile,screen,scenario:url?'custom':'example',screenshot,findings});
    }
    await page.close();
  }
} finally { await browser.close(); }
await writeFile(`${out}/summary.json`,JSON.stringify({cases},null,2));
const verdict = evaluateRun({cases});
console.log(engine,verdict);
if (!verdict.ok) process.exitCode=1;
