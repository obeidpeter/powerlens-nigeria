import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');

test('Breadcrumbs strip all "| PowerLens …" suffixes and CSS hides duplicate legacy crumbs', () => {
  for (const ch of ['history/obasanjo.html', 'history/jonathan.html', 'history/tinubu.html']) {
    const html = readDist(ch);
    const crumb = html.match(/<!--reader-breadcrumb-->([\s\S]*?)<!--\/reader-breadcrumb-->/)?.[1] || '';
    assert.ok(crumb.includes('aria-current="page"'), `${ch} missing breadcrumb`);
    assert.ok(!crumb.includes('| PowerLens'), `${ch} breadcrumb still contains "| PowerLens" suffix`);
  }
  const styleCss = readDist('style.css');
  assert.ok(styleCss.includes('.pl-breadcrumb + .hy-crumb'));
  assert.ok(styleCss.includes('.pl-breadcrumb + .reader-head > a[href="/tools.html"]'));
});

test('State and DisCo profiles include all Edition 27–28 consumer tools with pre-fill parameters', () => {
  const enugu = readDist('states/enugu.html');
  for (const href of [
    '/feeder-finder.html?state=enugu',
    '/disconnection-check.html?state=enugu',
    '/meter-trouble.html?state=enugu',
    '/get-a-meter.html?state=enugu',
    '/household-power.html?state=enugu',
    '/state-markets.html',
  ]) {
    assert.ok(enugu.includes(`href="${href}"`), `states/enugu.html missing ${href}`);
  }

  const ikeja = readDist('distributors/ikeja.html');
  for (const href of [
    '/feeder-finder.html?supplier=ikeja',
    '/disconnection-check.html?supplier=ikeja',
    '/meter-trouble.html?supplier=ikeja',
    '/get-a-meter.html?supplier=ikeja',
    '/household-power.html',
  ]) {
    assert.ok(ikeja.includes(`href="${href}"`), `distributors/ikeja.html missing ${href}`);
  }
});

test('Quick-Jump adds unified header Search trigger & recent pages; reader-display adds offline strip', () => {
  const shellJs = readDist('shell.js');
  assert.ok(shellJs.includes('quickjumpTrigger'));
  assert.ok(shellJs.includes('powerlens-recent-pages-v1'));
  assert.ok(shellJs.includes('Recently visited'));
  assert.ok(shellJs.includes('#reports-search'));

  const displayJs = readDist('reader-display.js');
  assert.ok(displayJs.includes('pl-offline-banner'));
  assert.ok(displayJs.includes('navigator.onLine === false'));
});

test('Regulators page adds status filter pills, flagship tools have Reset/Next-Step parity, and /reports/ is filterable', () => {
  const regHtml = readDist('regulators.html');
  assert.ok(regHtml.includes('id="reg-scope-pills"'));
  assert.ok(regHtml.includes('data-scope="state"'));
  assert.ok(regHtml.includes('data-scope="federal"'));
  assert.ok(regHtml.includes('data-scope="transition"'));

  const regJs = readDist('regulators.js');
  assert.ok(regJs.includes('reg-scope-pills'));
  assert.ok(regJs.includes('State oversight ('));

  assert.ok(readDist('disconnection-check.html').includes('id="dc-reset"'));
  assert.ok(readDist('disconnection-check.mjs').includes("el('reset')"));
  assert.ok(readDist('feeder-finder.html').includes('id="ff-reset"'));
  assert.ok(readDist('feeder-finder.mjs').includes("el('reset')"));
  assert.ok(readDist('household-power.html').includes('aria-label="Related electricity tools"'));
  assert.ok(readDist('household-power.mjs').includes("new URLSearchParams(location.search).get('state')"));

  const reportsHtml = readDist('reports/index.html');
  assert.ok(reportsHtml.includes('class="reports-jump-pills"'));
  assert.ok(reportsHtml.includes('id="reports-search"'));
  assert.ok(reportsHtml.includes('src="/reports-filter.js"'));
  assert.ok(readDist('reports-filter.js').includes('data-report-group'));
});
