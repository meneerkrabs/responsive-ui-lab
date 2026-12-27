# responsive-ui-lab

Check responsive layouts in Chromium, Firefox and WebKit with a screenshot and coverage gate.

```sh
npm ci
npx playwright install chromium firefox webkit
npm test
BROWSER=firefox node run.mjs
node ui-regression-gate.mjs reports/firefox
```

Without arguments the runner uses synthetic HTML. To inspect your own app, run `node run.mjs "http://localhost:3000/{screen}"` against a trusted local server. Screens: catalog, title-detail, settings, services. The three viewport profiles simulate dimensions, not hardware. Open `reports/<browser>/index.html` next to the screenshots and `summary.json`. The gate checks horizontal overflow, titles, matrix coverage and error findings.

## Reusable modules (ESM)

- `renderGallery({cases})` from `gallery.mjs` returns static HTML. Each case has `profile`, `scenario`, `screen`, `findings` and an optional relative `screenshot` PNG path. Use simple filenames with letters, digits, dots, underscores and hyphens. The table groups screens by scenario across profiles.
- `dpadCheck(page, {maxNodes: 40})` from `dpad.mjs` returns `{findings, reachable, focusable, explored}`. It probes the four arrow keys on visible controls and checks computed style changes, not actual contrast. Use stable DOMs with synchronous navigation. A capped walk warns rather than claiming unreachable controls. The synthetic TV cases run it automatically. Set `DPAD=1` for trusted custom pages only: the check moves focus and sends real key events.
- `decodePng(buffer)` and `diffRatio(before, after, {tolerance: 24})` from `png.mjs` handle trusted 8-bit, non-interlaced RGB/RGBA screenshots (128 MiB inflated limit, no CRC validation). The ratio counts pixels where any RGB channel changes by more than the tolerance, ignoring alpha. Different sizes return 1.

Pixel gating is opt-in. Compare against a separate directory captured with the same browser, fonts and OS:

```sh
node run.mjs
mkdir -p reports/reference
cp reports/chromium/*.png reports/reference/
BASELINE=reports/reference node run.mjs
```

Any changed pixel above tolerance, missing reference or unreadable comparison fails the gate. The gallery shows the percentage changed.

## License

MIT. See LICENSE.