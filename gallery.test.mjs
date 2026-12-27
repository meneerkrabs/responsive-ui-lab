import assert from 'node:assert/strict';
import test from 'node:test';
import { renderGallery } from './gallery.mjs';

test('gallery escapes labels and findings and only links local PNG paths', () => {
  const item = { profile: 'tv', scenario: 'demo', screen: '<Grid>', screenshot: 'tv/demo.png',
    findings: [{ check: 'layout', severity: 'error', message: '<script>', where: 'p > a' }] };
  const html = renderGallery({cases: [item, {...item, screen: 'Two', screenshot: '../outside.png'},
    {...item, profile: 'phone', screenshot: 'javascript:bad.png', failed:true}]});
  assert.match(html, /&lt;Grid&gt;/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /1 error/);
  assert.match(html, /run failed/);
  assert.match(html, /src="tv\/demo.png"/);
  assert.doesNotMatch(html, /<script>|outside|javascript:/);
  assert.match(html, /—/);
});
