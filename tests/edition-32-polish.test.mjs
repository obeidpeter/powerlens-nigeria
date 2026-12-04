import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');

test('Scroll hygiene, dark-aware scrollbars, rotating chevrons and frosted feature header are configured', () => {
  const styleCss = readDist('style.css');
  assert.ok(styleCss.includes(':is([id],:target){scroll-margin-top:5.5rem}'));
  assert.ok(styleCss.includes('scrollbar-width:thin;scrollbar-color:var(--line) transparent'));
  assert.ok(styleCss.includes(':where(details:not(.pl-mobile-nav):not(.atlas-more)) > summary::before'));
  assert.ok(styleCss.includes(':where(.atlas-service-questions, .atlas-pair-evidence, .fi-method) details > summary::before'));
  assert.ok(styleCss.includes('.pl-read-progress'));
  assert.ok(styleCss.includes('.pl-back-top'));
  assert.ok(styleCss.includes('.pl-kbd'));
  assert.ok(styleCss.includes('.pl-pill-danger'));
  assert.ok(styleCss.includes('.pl-code-copy'));

  const featureCss = readDist('feature-edition.css');
  assert.ok(featureCss.includes('backdrop-filter: blur(12px)'));
});

test('shell.js avoids theme-color race and adds "/" quick-search keyboard shortcut + desktop hint', () => {
  const shellJs = readDist('shell.js');
  assert.ok(!shellJs.includes("theme.content = '#07111f';\n"));
  assert.ok(shellJs.includes('pl-kbd'));
  assert.ok(shellJs.includes("event.key !== '/'"));
  assert.ok(shellJs.includes('#tools-search'));

  const displayJs = readDist('reader-display.js');
  assert.ok(displayJs.includes("theme === 'light' ? '#f4f7fb' : '#07111f'"));
  assert.ok(displayJs.includes('pl-code-copy'));
  assert.ok(displayJs.includes('pl-read-progress'));
  assert.ok(displayJs.includes('pl-back-top'));
  assert.ok(displayJs.includes('prefers-reduced-motion: reduce'));
});

test('Legacy dark CSS hexes are tokenized and tool visuals have clear semantic distinction', () => {
  const receiptCss = readDist('receipt-check.css');
  assert.ok(!receiptCss.includes('background:#0a1926'));
  assert.ok(!receiptCss.includes('background:#0f2131'));
  assert.ok(receiptCss.includes('scroll-margin-top:5.5rem'));

  const atlasCss = readDist('atlas.css');
  assert.ok(atlasCss.includes('#profile{scroll-margin-top:5.5rem}'));
  assert.ok(atlasCss.includes('.atlas-workspace { background: var(--paper); }'));
  assert.ok(atlasCss.includes('.atlas-profile { background: var(--surface); }'));
  assert.ok(atlasCss.includes('linear-gradient(160deg,var(--surface-raised),var(--surface) 75%)'));
  assert.ok(atlasCss.includes('var(--status-warn,#f59e0b)'));

  const diaryCss = readDist('supply-diary.css');
  assert.ok(diaryCss.includes('#diary-on.reader-primary'));
  assert.ok(diaryCss.includes('#diary-off.reader-primary'));
  assert.ok(diaryCss.includes(':root[data-theme=light] #diary-on.reader-primary'));
  assert.ok(!diaryCss.includes('#e06c3a'));

  const billCss = readDist('estimated-bill.css');
  assert.ok(billCss.includes('var(--status-danger,#f97316)'));

  const displayCss = readDist('reader-display.css');
  assert.ok(displayCss.includes('.reader-panel .diary-figures > div'));
  assert.ok(displayCss.includes('.reader-panel .vault-item'));
});

test('Editorial code blocks, pull quotes and ledger severity/status pills render cleanly', () => {
  const readingCss = readDist('reading.css');
  assert.ok(readingCss.includes('.pl-code-wrap pre'));
  assert.ok(readingCss.includes('.pl-page .pl-story blockquote'));
  assert.ok(readingCss.includes('scroll-margin-top: 5.5rem;'));

  const gridHtml = readDist('grid-disturbances.html');
  assert.ok(gridHtml.includes('class="pl-pill-danger">Total collapse</strong>'));
  assert.ok(gridHtml.includes('class="pl-pill-warn">Partial collapse</strong>'));

  const replyHtml = readDist('right-of-reply.html');
  assert.ok(replyHtml.includes('class="pl-pill-muted"') || replyHtml.includes('class="pl-pill-warn"') || replyHtml.includes('class="pl-pill-ok"'));
});
