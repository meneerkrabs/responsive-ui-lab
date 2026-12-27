# responsive-ui-lab

Check responsive layouts in Chromium, Firefox and WebKit with a screenshot and coverage gate.

```sh
npm ci
npx playwright install chromium firefox webkit
npm test
BROWSER=firefox node run.mjs
node ui-regression-gate.mjs reports/firefox
```

Without arguments the runner uses synthetic HTML. To inspect your own app, run `node run.mjs "http://localhost:3000/{screen}"` against a trusted local server. Screens: catalog, title-detail, settings, services. The three viewport profiles simulate dimensions, not hardware. Review PNGs manually; the gate checks overflow, titles and coverage, not pixel equality.

## License

MIT. See LICENSE.
