import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');

test('Six-area primary navigation and Footer Quick Access are consistent across sections', () => {
  const expectedLinks = [
    '<a href="/atlas.html">Atlas</a>',
    '<a href="/history.html">History</a>',
    '<a href="/intelligence.html">Intelligence</a>',
    '<a href="/tools.html">Solutions Lab</a>',
    '<a href="/monitor-ledger.html">Monitor</a>',
    '<a href="/media.html">Media</a>',
  ];
  const indexHtml = readDist('index.html');
  for (const link of expectedLinks) {
    assert.ok(indexHtml.includes(link), `index.html missing primary nav link ${link}`);
  }
  assert.ok(indexHtml.includes('class="pl-foot-explore"'), 'missing Footer Quick Access bar');
  for (const href of ['/learn.html', '/check.html', '/data.html', '/evidence-register.html', '/regulators.html', '/my-records.html', '/library.html']) {
    assert.ok(indexHtml.includes(`href="${href}"`), `footer Quick Access missing ${href}`);
  }
  assert.ok(readDist('learn.html').includes('href="/history.html" aria-current="location"'));
  assert.ok(readDist('check.html').includes('href="/intelligence.html" aria-current="location"'));
  assert.ok(readDist('tracker.html').includes('href="/monitor-ledger.html" aria-current="location"'));
});

test('Homepage collapses to 4 focused bands and surfaces every displaced menu item cleanly', () => {
  const home = readDist('index.html');
  assert.ok(home.includes('class="home-areas-grid"'), 'homepage missing Six areas grid');
  assert.ok(home.includes('8 plain-language lessons'), 'homepage hero missing /learn.html CTA');
  assert.ok(home.includes('href="/check.html"'), 'homepage missing /check.html link');
  assert.ok(home.includes('href="/tools.html"'), 'homepage missing /tools.html link');
  assert.ok(home.includes('href="/monitor-ledger.html"'), 'homepage missing /monitor-ledger.html link');
  assert.ok(!home.includes('class="grid-shortcuts"'), 'redundant grid-shortcuts bar should be removed');
  assert.ok(!home.includes('id="flagship-heading"'), 'redundant flagship section should be removed');
});

test('Global chrome declutters Search/Quick-Jump, Pinned Feeder bar and Language Guide toggle', () => {
  const shellJs = readDist('shell.js');
  assert.ok(!shellJs.includes('pl-jump-btn'), 'separate Jump button should be merged into unified Search trigger');
  assert.ok(shellJs.includes('quickjumpTrigger'));
  assert.ok(shellJs.includes('Solutions Lab — all 24+ electricity tools'));
  assert.ok(shellJs.includes('Learn: 8 plain-language electricity lessons'));

  const displayJs = readDist('reader-display.js');
  assert.ok(displayJs.includes('pl-pinned-menu'), 'pinned feeder bar should fold links into Switch tool menu');
  assert.ok(displayJs.includes('pl-pinned-unpin'));

  const guideJs = readDist('pidgin-guide.mjs');
  assert.ok(guideJs.includes('pickerWrap.hidden = !open'));
  assert.ok(guideJs.includes('badge.hidden = !open'));
  assert.ok(guideJs.includes("bar.dataset.open = open ? 'true' : 'false'"));
});

test('Redesigned section hubs expose Learn, Numbers, Ledgers and Accountability cleanly', () => {
  const historyHtml = readDist('history.html');
  assert.ok(historyHtml.includes('class="hy-learn-bar"'));
  assert.ok(historyHtml.includes('href="/learn.html"'));
  assert.ok(historyHtml.includes('href="/investigation.html"'));

  const intelHtml = readDist('intelligence.html');
  assert.ok(intelHtml.includes('class="fi-pulse-bar"'));
  for (const href of ['/check.html', '/money-flow.html', '/data.html', '/grid-disturbances.html', '/state-markets.html', '/reports/']) {
    assert.ok(intelHtml.includes(`href="${href}"`), `intelligence.html missing ${href}`);
  }

  const monitorHtml = readDist('monitor-ledger.html');
  assert.ok(monitorHtml.includes('class="mon-spotlight"'));
  for (const href of ['/bayelsa-grant.html', '/tracker.html', '/after-the-ribbon.html', '/right-of-reply.html']) {
    assert.ok(monitorHtml.includes(`href="${href}"`), `monitor-ledger.html missing ${href}`);
  }

  const toolsHtml = readDist('tools.html');
  assert.ok(toolsHtml.includes('reader-phone-compact'));
  assert.ok(toolsHtml.includes('class="tools-sim-drawer"'));
  assert.ok(readDist('tools-install.mjs').includes("sec.tagName === 'DETAILS'"));

  const checkHtml = readDist('check.html');
  assert.ok(!checkHtml.includes('National Compact on Universal Electricity Access'), 'duplicate promise tracker should be removed from /check.html');
  assert.ok(checkHtml.includes('href="/monitor-ledger.html"'));
  assert.ok(checkHtml.includes('href="/intelligence.html"'));
});

test('Learn page, Distributors scorecard tabs, and State/DisCo tool drawers are simplified', () => {
  const learnJs = readDist('learn-ui.mjs');
  assert.ok(learnJs.includes("document.getElementById('lesson-reading')"));
  assert.ok(learnJs.includes("link.setAttribute('href', '?lesson=' + lessonId)"));
  const learnHtml = readDist('learn.html');
  assert.ok(learnHtml.includes('plm-glossary-drawer'));

  const discoJs = readDist('disco-compare.mjs');
  assert.ok(discoJs.includes('disco-tabs'));
  assert.ok(discoJs.includes('disco-tab-all'));
  assert.ok(discoJs.includes('disco-tab-h2h'));
  assert.ok(discoJs.includes('disco-tab-pace'));
  const discoCss = readDist('disco-compare.css');
  assert.ok(discoCss.includes(':root[data-theme=light] .disco-tab[aria-selected="true"]'));

  const lagosHtml = readDist('states/lagos.html');
  assert.ok(lagosHtml.includes('class="atlas-tools-primary"'));
  assert.ok(lagosHtml.includes('class="atlas-more-tools"'));
  const ikejaHtml = readDist('distributors/ikeja.html');
  assert.ok(ikejaHtml.includes('class="atlas-tools-primary"'));
  assert.ok(ikejaHtml.includes('class="atlas-more-tools"'));
});

test('Progressive disclosure streamlines Receipt Check, Household Power, Supply Diary, Feeder Finder and Complaint Record', () => {
  const receiptHtml = readDist('receipt-check.html');
  assert.ok(receiptHtml.indexOf('id="receipt-checker"') < receiptHtml.indexOf('id="receipt-demo-wrap"'), 'Receipt Check calculator should come above collapsed worked example');
  assert.ok(receiptHtml.includes('<details id="receipt-demo-wrap"'));
  assert.ok(receiptHtml.includes('class="reader-advanced receipt-method-wrap"'));
  assert.ok(receiptHtml.includes('class="reader-export-more"'));

  const hpHtml = readDist('household-power.html');
  assert.ok(hpHtml.includes('<details id="hp-advanced"'));
  assert.ok(hpHtml.includes('id="hp-advanced-summary"'));
  assert.ok(readDist('household-power.mjs').includes("el('advanced-summary')"));

  const diaryHtml = readDist('supply-diary.html');
  assert.ok(diaryHtml.includes('id="diary-use-section"'));
  assert.ok(diaryHtml.includes('id="diary-export-more"'));
  assert.ok(diaryHtml.includes('id="diary-keep-drawer"'));
  assert.ok(readDist('supply-diary.mjs').includes("id('use-section')"));

  const ffJs = readDist('feeder-finder.mjs');
  assert.ok(ffJs.includes('reader-advanced ff-drawer'));
  assert.ok(ffJs.includes('What-if monthly bill & Band-migration estimator'));
  assert.ok(ffJs.includes('Share feeder fact card & more tools for this feeder'));

  const crHtml = readDist('complaint-record.html');
  assert.ok(crHtml.includes('<details id="complaint-petition-drawer"'));
  assert.ok(crHtml.includes('class="reader-export-more"'));
  assert.ok(readDist('complaint-record.mjs').includes("id('complaint-petition-drawer')"));
});

test('Each of the six area cards links to its current hub with its original artwork', () => {
  const expected = [
    ['Atlas', '/atlas.html#national-map', 'atlas-card.svg'],
    ['History', '/history.html', 'hydro.webp'],
    ['Intelligence', '/intelligence.html', 'meter.webp'],
    ['Solutions Lab', '/tools.html', 'solar.webp'],
    ['Monitor', '/monitor-ledger.html', 'substation.webp'],
    ['Media', '/media.html', 'media.webp'],
  ];
  const cards = [...readDist('index.html').matchAll(/<a class="home-area-card" href="([^"]+)">([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, expected.length);
  for (const [i, [name, destination, image]] of expected.entries()) {
    const [, link, body] = cards[i];
    assert.equal(link, destination);
    assert.ok(body.includes(`<strong>${name}</strong>`));
    assert.ok(body.includes(`src="/assets/grid-dark/${image}"`));
    assert.ok(body.includes('loading="lazy"'));
    if (image.endsWith('.webp')) {
      assert.ok(body.includes(`${image.slice(0, -5)}-card-480.avif 480w`));
      assert.ok(body.includes(`${image.slice(0, -5)}-card-800.avif 800w`));
    }
  }
});
