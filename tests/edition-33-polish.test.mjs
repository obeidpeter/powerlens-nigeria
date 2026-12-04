import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');

test('Zero-flash /theme-init.js initializes Light Mode before first paint and is cached offline', () => {
  const initJs = readDist('theme-init.js');
  assert.ok(initJs.includes('powerlens-reading-theme'));
  assert.ok(initJs.includes("dataset.theme='light'"));
  assert.ok(initJs.includes('#f4f7fb'));

  for (const page of ['index.html', 'tools.html', 'money-flow.html', 'solar-quotes.html']) {
    const html = readDist(page);
    assert.ok(html.includes('<script src="/theme-init.js"></script>'), `${page} missing synchronous theme-init.js`);
  }

  const offlineManifest = readDist('data/reading/offline-tools.js');
  assert.ok(offlineManifest.includes('/theme-init.js'), 'offline tool manifest should cache /theme-init.js');
});

test('Multilingual guide bar and fact-card buttons fix white-on-cyan contrast and use pill controls', () => {
  const guideCss = readDist('pidgin-guide.css');
  assert.ok(!guideCss.includes('color:#fff'));
  assert.ok(guideCss.includes('color:var(--on-accent)'));
  assert.ok(guideCss.includes('border-radius:var(--radius-pill,999px)'));
  assert.ok(guideCss.includes('var(--wa-accent,#25d366)'));

  const factCss = readDist('fact-card.css');
  assert.ok(!factCss.includes('color:#fff'));
  assert.ok(factCss.includes('color:var(--on-accent)'));
});

test('Remaining tool and feature stylesheets tokenize Light/Dark surfaces and fix sticky offsets', () => {
  const solarCss = readDist('solar-quotes.css');
  assert.ok(!solarCss.includes('background:#102130'));
  assert.ok(!solarCss.includes('color-scheme:dark'));
  assert.ok(solarCss.includes('--q-ink:var(--ink)'));

  const windowCss = readDist('service-window.css');
  assert.ok(!windowCss.includes('background:#0e1e2e'));
  assert.ok(!windowCss.includes('background:#091623'));

  const intelCss = readDist('intelligence.css');
  assert.ok(intelCss.includes('.fi-table thead{background:var(--surface-raised);color:var(--ink)}'));
  assert.ok(intelCss.includes('scroll-margin-top:5.5rem'));

  const monitorCss = readDist('monitor.css');
  assert.ok(monitorCss.includes('linear-gradient(135deg, var(--surface-raised), var(--surface))'));

  const rentCss = readDist('before-you-rent.css');
  assert.ok(!rentCss.includes('#ffc49c'));
  assert.ok(rentCss.includes('var(--status-danger,#f97316)'));

  const splitCss = readDist('shared-meter.css');
  assert.ok(!splitCss.includes('color-scheme:dark'));

  const modelCss = readDist('model-pages.css');
  assert.ok(modelCss.includes('.plm-sticky{position:sticky;top:5.5rem}'));
  assert.ok(modelCss.includes('.sme-advanced {scroll-margin-top:5.5rem}'));
  assert.ok(!modelCss.includes('#37232b'));

  const placeCss = readDist('atlas-place.css');
  assert.ok(!placeCss.includes('scroll-margin-top:1rem'));
  assert.ok(placeCss.includes('scroll-margin-top:5.5rem'));

  const headCss = readDist('headlines.css');
  assert.ok(headCss.includes('scroll-margin-top:5.5rem'));

  const styleCss = readDist('style.css');
  assert.ok(!styleCss.includes('background: #edf1e8;'));
  assert.ok(styleCss.includes('.story-linkset a {color:var(--ink);'));
});

test('Homepage Light Mode, mobile drawer icon, nested-route wayfinding and two-tier footer are wired', () => {
  const discoveryCss = readDist('discovery.css');
  assert.ok(!discoveryCss.includes(':root[data-theme=light] .pl-timecov span {color:#d4e6f5}'));
  assert.ok(discoveryCss.includes(':root[data-theme=light] .pl-timecov span {color:#102a3d}'));
  assert.ok(discoveryCss.includes('background:linear-gradient(115deg,var(--surface-raised),var(--surface) 75%)'));

  const editionCss = readDist('reader-edition.css');
  assert.ok(editionCss.includes('content:"☰"'));
  assert.ok(editionCss.includes('content:"✕"'));
  assert.ok(editionCss.includes('@keyframes pl-drawer-in'));
  assert.ok(editionCss.includes('.pl-foot-edition'));

  const indexHtml = readDist('index.html');
  assert.ok(indexHtml.includes('class="pl-foot-meta"'));
  assert.ok(indexHtml.includes('class="pl-foot-edition"'));

  const blueprintHtml = readDist('blueprint.html');
  assert.ok(blueprintHtml.includes('href="/history.html" aria-current="location"'));

  const dictHtml = readDist('data-dictionary.html');
  assert.ok(dictHtml.includes('href="/intelligence.html" aria-current="location"'));

  const reportsHtml = readDist('reports/index.html');
  assert.ok(reportsHtml.includes('href="/intelligence.html" aria-current="location"'));
});
