// Probe stable, synchronous arrow navigation without adding attributes to the page.
export async function dpadCheck(page, { maxNodes = 40 } = {}) {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 1) throw new RangeError('invalid maxNodes');
  const graph = await page.evaluateHandle(() => {
    const scope = document.querySelector(':modal, [aria-modal="true"]:not([hidden])') || document;
    const controls = scope.querySelectorAll('a[href],button,input,select,textarea,[tabindex],[role="button"]');
    const nodes = [...controls].filter(el => {
      const r = el.getBoundingClientRect();
      return !el.matches(':disabled') && !el.closest('[inert],[aria-disabled="true"]') &&
        el.checkVisibility({opacityProperty:true, visibilityProperty:true}) &&
        r.width && r.height && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
    });
    const active = () => nodes.indexOf(document.activeElement);
    const signature = el => [null, '::before', '::after'].map(pseudo => {
      const s = getComputedStyle(el, pseudo);
      return [s.outline, s.boxShadow, s.borderColor, s.backgroundColor, s.color,
        s.transform, s.filter, s.textDecorationLine, s.opacity].join('|');
    }).join('#');
    const start = active();
    if (start >= 0) nodes[start].blur();
    const idle = nodes.map(signature);
    const focus = i => nodes[i].focus({preventScroll:true});
    if (start >= 0) focus(start);
    return { active, focus, start, count: nodes.length, changed: i => signature(nodes[i]) !== idle[i] };
  });
  try {
    const {start, focusable} = await graph.evaluate(g => ({start:g.start, focusable:g.count}));
    const findings = [];
    const error = (check, message) => findings.push({check, severity:'error', message});
    if (start < 0) error('tv-focus', 'No visible control has initial focus');
    const queue = start < 0 ? [] : [start];
    const reached = new Set(queue);
    let explored = 0;
    while (queue.length && explored < maxNodes) {
      const id = queue.shift();
      explored++;
      if (!await graph.evaluate((g, i) => { g.focus(i); return g.changed(i); }, id)) {
        error('focus-visible', `No focus style change on control ${id + 1}`);
      }
      for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await graph.evaluate((g, i) => g.focus(i), id);
        await page.keyboard.press(key);
        const next = await graph.evaluate(g => g.active());
        if (next >= 0 && !reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }
    if (queue.length) findings.push({check:'dpad-limit', severity:'warning', message:'Incomplete D-pad walk'});
    else if (start >= 0 && reached.size < focusable) error('dpad-reach', `${focusable - reached.size} unreachable controls`);
    return { findings, reachable: reached.size, focusable, explored };
  } finally {
    await graph.evaluate(g => { if (g.start >= 0) g.focus(g.start); });
    await graph.dispose();
  }
}
