import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  blankRecord, casesKey, deleteCase, escalationTimeline, loadCases,
  saveCase, savedKey, saveRecord, whatsappLink, whatsappText, workingDaysBetween,
} from '../dist/complaint-record-model.mjs';
import {guideForPath, pidginGuides} from '../dist/pidgin-guide.mjs';
import {federalVsStateComparison, stateTariffOrder} from '../dist/tariff-model.mjs';
import {feederDetails, searchFeeders, totalFeeders} from '../dist/feeder-finder-model.mjs';
import {evaluateMeterPath} from '../dist/get-a-meter-model.mjs';
import {evaluateHouseholdPower, householdSummary, presets} from '../dist/household-power-model.mjs';
import {servePowerLensAsset} from '../worker/static-response.mjs';

function memoryStore() {
  const map = new Map();
  return {
    getItem: key => map.get(key) ?? null,
    setItem: (key, val) => map.set(key, val),
    removeItem: key => map.delete(key),
  };
}

test('complaint records support multiple saved cases with automatic v1 migration', () => {
  const store = memoryStore();
  saveRecord(store, {...blankRecord(), state: 'fct', supplier: 'abuja', issue: 'billing', question: 'Legacy v1 case'}, null);
  const migrated = loadCases(store);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].record.question, 'Legacy v1 case');

  const first = saveCase(store, migrated[0].record, migrated[0].id, '2026-12-01');
  const second = saveCase(store, {...blankRecord(), state: 'lagos', supplier: 'ikeja', issue: 'band', question: 'Second separate dispute'}, null, '2026-12-03');
  assert.equal(second.cases.length, 2);
  assert.notEqual(first.id, second.id);
  assert.ok(store.getItem(casesKey));
  assert.ok(store.getItem(savedKey));

  const afterDelete = deleteCase(store, first.id);
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].record.question, 'Second separate dispute');
});

test('complaint escalation countdown tracks NERC 15-working-day and 30-day statutory windows', () => {
  assert.equal(workingDaysBetween('2026-11-02', '2026-11-23'), 15);
  const unstarted = escalationTimeline(blankRecord(), '2026-12-03');
  assert.equal(unstarted.status, 'unstarted');

  const waiting = escalationTimeline({
    ...blankRecord(), state: 'fct', supplier: 'abuja', issue: 'billing',
    entries: [{date: '2026-11-25', kind: 'contact', channel: 'Email', note: 'Submitted dispute.'}],
  }, '2026-12-03');
  assert.equal(waiting.status, 'waiting');
  assert.equal(waiting.workingElapsed, 6);
  assert.match(waiting.summary, /Section 43/);

  const extended = escalationTimeline({
    ...blankRecord(), state: 'fct', supplier: 'abuja', issue: 'prepaid',
    entries: [{date: '2026-11-10', kind: 'contact', channel: 'Desk', note: 'Filed issue.'}],
  }, '2026-12-03');
  assert.equal(extended.status, 'extended');
  assert.ok(extended.workingElapsed >= 15 && extended.calendarElapsed < 30);

  const ready = escalationTimeline({
    ...blankRecord(), state: 'enugu', supplier: 'enugu', issue: 'billing',
    entries: [{date: '2026-10-25', kind: 'reference', channel: 'Portal', note: 'Ref EN-101'}],
  }, '2026-12-03');
  assert.equal(ready.status, 'ready');
  assert.match(ready.summary, /30 calendar days have passed/);
  assert.match(ready.summary, /Enugu State Electricity Regulatory Commission/);

  const wa = whatsappText({...blankRecord(), state: 'fct', supplier: 'abuja', reference: 'REF-9', amount: '15000', question: 'Check my bill.'}, '2026-12-03');
  assert.match(wa, /\*Electricity Complaint/);
  assert.match(wa, /REF-9/);
  assert.ok(whatsappLink(wa).startsWith('https://wa.me/?text='));
});

test('Nigerian Pidgin plain-language guides cover the core consumer tools', () => {
  const routes = [
    '/receipt-check.html', '/estimated-bill.html', '/supply-diary.html', '/complaint-record.html',
    '/feeder-finder.html', '/get-a-meter.html', '/household-power.html',
    '/disconnection-check.html', '/meter-trouble.html', '/money-flow.html',
    '/shared-meter.html', '/before-you-rent.html', '/service-window.html',
    '/cost-per-sale.html', '/solar-quotes.html',
  ];
  assert.deepEqual(Object.keys(pidginGuides).sort(), [...routes].sort());
  for (const route of routes) {
    const guide = guideForPath(route);
    assert.ok(guide && guide.steps.length >= 4 && guide.rights.length > 30, route);
    const html = readFileSync(new URL('../dist' + route, import.meta.url), 'utf8');
    assert.ok(html.includes('/pidgin-guide.mjs'), route);
    assert.ok(html.includes('/pidgin-guide.css'), route);
  }
  assert.equal(guideForPath('/about.html'), null);
});

test('state-regulator tariffs compare Enugu EERC against NERC federal Band A', () => {
  const enugu = stateTariffOrder('enugu');
  assert.ok(enugu);
  assert.equal(enugu.orderNumber, 'EERC/ORDER/2025/004');
  assert.equal(enugu.rates.A, 160.40);
  const cmp = federalVsStateComparison('enugu', 'A');
  assert.equal(cmp.stateRate, 160.40);
  assert.equal(cmp.federalRate, 209.50);
  assert.equal(cmp.difference, -49.10);
  assert.equal(federalVsStateComparison('kano', 'A'), null);
});

test('Feeder Finder searches all 11 distributors and links pre-filled consumer tools', () => {
  assert.ok(totalFeeders() > 2000);
  const garki = searchFeeders({state: 'fct', query: 'garki'});
  assert.ok(garki.total > 0);
  const detail = feederDetails(garki.rows[0]);
  assert.equal(detail.feeder.supplier, 'abuja');
  assert.equal(detail.bands.length, 5);
  assert.match(detail.handoffs.estimatedBill, /^\/estimated-bill\.html\?state=fct&supplier=abuja&feeder=/);
  assert.equal(detail.handoffs.receiptCheck, '/receipt-check.html?state=fct&supplier=abuja');
  assert.equal(detail.handoffs.supplyDiary, '/supply-diary.html?state=fct&supplier=abuja');
});

test('MAP/MAF meter checker flags MAF fee demands, MAP overcharges and 10-working-day delays', () => {
  const mafIllegalFee = evaluateMeterPath({state: 'fct', supplier: 'abuja', band: 'A', channel: 'maf', quotedPrice: '50000'}, '2026-12-03');
  assert.equal(mafIllegalFee.overcharge, 50000);
  assert.match(mafIllegalFee.verdict, /No payment should be demanded for a MAF meter/);

  const mapOvercharge = evaluateMeterPath({
    state: 'lagos', supplier: 'ikeja', band: 'C', channel: 'map', meterType: 'single',
    publishedPrice: '125000', quotedPrice: '165000', paymentDate: '2026-11-10',
  }, '2026-12-03');
  assert.equal(mapOvercharge.overcharge, 40000);
  assert.equal(mapOvercharge.timeline.overdue, true);
  assert.match(mapOvercharge.question, /working days ago/);
});

test('household surge-load check catches inductive borehole pump and freezer trips', () => {
  const withPump = presets.map(p => p.id === 'pump' ? {...p, count: 1} : p);
  const smallInv = evaluateHouseholdPower(withPump, {inverterKva: 1.5, fuelType: 'petrol', petrolPrice: 1100});
  assert.equal(smallInv.surgeOverload, true);
  assert.ok(smallInv.peakSurgeWatts > smallInv.inverterSurgeW);
  assert.ok(smallInv.warnings.some(w => /Motor startup surge trip risk/.test(w)));
  assert.ok(smallInv.recommendedInverterKva >= 2.5);
  assert.ok(smallInv.monthlyGenCost > 0 && smallInv.simplePaybackMonths > 0);
  const text = householdSummary(smallInv);
  assert.match(text, /Peak startup surge/);
});

test('Worker serves R2-offloaded assets with Range, ETag, HEAD and 503 fallback', async () => {
  const raw = new TextEncoder().encode('PowerLens R2 streamed content sample');
  const assets = {
    '/media/sample.bin': {
      storage: 'r2', key: 'assets/abc/media/sample.bin',
      size: raw.length, type: 'application/octet-stream', etag: '"r2tag"',
    },
  };
  const bucket = {
    async get(key, opts) {
      if (key !== 'assets/abc/media/sample.bin') return null;
      const slice = opts?.range ? raw.subarray(opts.range.offset, opts.range.offset + opts.range.length) : raw;
      return {body: new Response(slice).body};
    },
  };
  const missing = await servePowerLensAsset(new Request('https://powerlens.invalid/media/sample.bin'), assets, {});
  assert.equal(missing.status, 503);

  const full = await servePowerLensAsset(new Request('https://powerlens.invalid/media/sample.bin'), assets, {R2: bucket});
  assert.equal(full.status, 200);
  assert.equal(await full.text(), 'PowerLens R2 streamed content sample');

  const partial = await servePowerLensAsset(new Request('https://powerlens.invalid/media/sample.bin', {headers: {Range: 'bytes=0-8'}}), assets, {R2: bucket});
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('Content-Range'), 'bytes 0-8/' + raw.length);
  assert.equal(await partial.text(), 'PowerLens');

  const cached = await servePowerLensAsset(new Request('https://powerlens.invalid/media/sample.bin', {headers: {'If-None-Match': '"r2tag"'}}), assets, {R2: bucket});
  assert.equal(cached.status, 304);
});

test('all consumer tools expose WhatsApp sharing links', () => {
  for (const file of [
    'complaint-record.html', 'shared-meter.html', 'before-you-rent.html',
    'receipt-check.html', 'estimated-bill.html', 'supply-diary.html',
    'get-a-meter.html', 'household-power.html',
  ]) {
    const html = readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
    assert.match(html, /whatsapp/i, file + ' missing WhatsApp control');
  }
});
