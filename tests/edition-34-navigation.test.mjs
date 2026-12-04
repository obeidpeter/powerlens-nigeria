import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {billingChoices, findRecords, prepareRecords, relatedPages} from '../dist/library.mjs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');
const catalogue = JSON.parse(readDist('data/catalogue.json'));
const records = prepareRecords(catalogue.records, catalogue.figures);

test('Tools directory adds the 6-item symptom triage bar above category jump pills', () => {
  const html = readDist('tools.html');
  assert.ok(html.includes('class="tools-triage"'));
  assert.ok(html.includes('Start from your situation'));
  for (const href of ['/disconnection-check.html', '/meter-trouble.html', '/estimated-bill.html', '/supply-diary.html', '/get-a-meter.html', '/feeder-finder.html']) {
    assert.ok(html.includes(`href="${href}"`), `triage missing ${href}`);
  }
  assert.ok(html.indexOf('class="tools-triage"') < html.indexOf('class="tools-jump-pills"'));
});

test('Search intent routing covers Edition 27–30 tools and /library.html includes starter query chips', () => {
  const intents = [
    ['unlawful disconnection', '/disconnection-check.html'],
    ['they cut my light', '/disconnection-check.html'],
    ['tamper lockout', '/meter-trouble.html'],
    ['previous tenant debt', '/meter-trouble.html'],
    ['get a meter', '/get-a-meter.html'],
    ['free MAF meter', '/get-a-meter.html'],
    ['find my feeder', '/feeder-finder.html'],
    ['Follow the Naira', '/money-flow.html'],
    ['national grid collapse', '/grid-disturbances.html'],
    ['Electricity Act 2023', '/state-markets.html'],
    ['backup my records', '/my-records.html'],
    ['generator vs solar', '/household-power.html'],
  ];
  for (const [q, expected] of intents) {
    assert.equal(findRecords(records, {q})[0]?.url, expected, `query "${q}" should rank ${expected} first`);
  }
  assert.equal(billingChoices('my token was rejected')[0]?.url, '/regulators.html');
  assert.equal(billingChoices('my token was rejected')[1]?.url, '/meter-trouble.html');
  assert.equal(relatedPages('tariff shortfall subsidy')[0]?.url, '/money-flow.html');

  const libHtml = readDist('library.html');
  assert.ok(libHtml.includes('class="library-quick-chips"'));
  assert.ok(!libHtml.includes('content="#173f34"'));
  assert.ok(libHtml.includes('content="#07111f"'));
});

test('Nested pages include semantic breadcrumbs and Atlas tools menu links State Markets', () => {
  for (const [page, parentHref] of [
    ['estimated-bill.html', '/tools.html'],
    ['states/lagos.html', '/states/'],
    ['distributors/ikeja.html', '/distributors/'],
    ['reports/blueprint-01-national-reform-blueprint.html', '/reports/'],
    ['grid-disturbances.html', '/intelligence.html'],
    ['right-of-reply.html', '/monitor-ledger.html'],
  ]) {
    const html = readDist(page);
    assert.ok(html.includes('aria-label="Breadcrumb"'), `${page} missing breadcrumb`);
    assert.ok(html.includes(`href="${parentHref}"`), `${page} breadcrumb missing parent ${parentHref}`);
    assert.ok(!html.includes('&amp;amp;'), `${page} has double-escaped entity in breadcrumb`);
  }

  for (const atlasPage of ['atlas.html', 'states/lagos.html', 'distributors/index.html', 'regulators.html']) {
    const html = readDist(atlasPage);
    assert.ok(html.includes('data-atlas-section="markets" href="/state-markets.html"'), `${atlasPage} missing State markets in Atlas nav`);
  }
});

test('Quick-Jump palette, pinned-feeder switcher, lesson pager, DisCo cards and filter badges are wired', () => {
  const shellJs = readDist('shell.js');
  assert.ok(shellJs.includes('pl-quickjump'));
  assert.ok(shellJs.includes("event.key.toLowerCase() === 'k'"));
  assert.ok(shellJs.includes('Abuja DisCo (AEDC)'));
  assert.ok(shellJs.includes("['Lagos','lagos']") && shellJs.includes(' electricity profile'));

  const displayJs = readDist('reader-display.js');
  assert.ok(displayJs.includes('pl-pinned-bar'));
  assert.ok(displayJs.includes('powerlens-home-feeder-v1'));
  assert.ok(displayJs.includes('/money-flow.html?entity='));

  const mfJs = readDist('money-flow.mjs');
  assert.ok(mfJs.includes('powerlens-home-feeder-v1'));

  const learnJs = readDist('learn-ui.mjs');
  assert.ok(learnJs.includes('plm-lesson-pager'));
  assert.ok(learnJs.includes('/money-flow.html'));
  assert.ok(learnJs.includes('/grid-disturbances.html'));

  const discoHtml = readDist('distributors/index.html');
  assert.ok(discoHtml.includes('id="disco-dir-filter"'));
  assert.ok(discoHtml.includes('class="disco-dir-grid"'));
  assert.equal((discoHtml.match(/class="disco-dir-card"/g) || []).length, 11);
  assert.ok(discoHtml.includes('/money-flow.html?entity=abuja'));
  assert.ok(discoHtml.includes('Federal Capital Territory (Abuja)'));

  const discoJs = readDist('disco-compare.mjs');
  assert.ok(discoJs.includes('disco-dir-filter'));

  for (const script of ['library.mjs', 'monitor.js', 'evidence-register.mjs']) {
    assert.ok(readDist(script).includes('pl-filter-badge'), `${script} missing active-filter count badge`);
  }
});
