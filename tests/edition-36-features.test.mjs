import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateHouseholdPower, householdSolarQuoteLink, presets} from '../dist/household-power-model.mjs';
import {compareQuote, eveningTarget, readHouseholdTarget} from '../dist/solar-quotes-model.mjs';
import {
  checkReceipt, loadReceiptLog, receiptLogComplaintQuestion, receiptLogCsv,
  receiptLogEntry, receiptLogKey, saveReceiptLog, summarizeReceiptLog,
} from '../dist/receipt-check-model.mjs';
import {
  example as sharedExample, loadSharedMeter, rolloverToNextMonth,
  saveSharedMeter, sharedMeterKey, splitBill,
} from '../dist/shared-meter-model.mjs';
import {inspectVault, vaultSlots} from '../dist/local-vault-model.mjs';
import {buildHearingEvidencePack, collectActiveDeadlines} from '../dist/my-records-dashboard-model.mjs';
import {blankRecord, saveCase} from '../dist/complaint-record-model.mjs';
import {saveMeterTracker} from '../dist/get-a-meter-model.mjs';
import {addChange, newDiary, saveDiary} from '../dist/supply-diary-model.mjs';
import {estimateBandCosts, feederDetails, searchFeeders} from '../dist/feeder-finder-model.mjs';
import {buildDualTrendSvg, meteringPaceRows} from '../dist/disco-compare-model.mjs';
import {guideForPathAndLanguage} from '../dist/pidgin-guide.mjs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');

function memoryStore() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: key => map.delete(key),
  };
}

test('Supply Diary → Household Power → Solar Quotes handoff preserves peak load, backup hours and energy', () => {
  const res = evaluateHouseholdPower(presets, {state: 'lagos', gridHoursPerDay: 8, inverterKva: 3.5});
  assert.equal(res.gridHoursPerDay, 8);
  const href = householdSolarQuoteLink(res);
  assert.ok(href.startsWith('/solar-quotes.html#household=1'));
  const target = readHouseholdTarget(new URL(href, 'https://powerlens.invalid').hash);
  assert.ok(target);
  assert.equal(target.hours, 16);
  assert.equal(target.peakLoad, Math.round((res.runningWatts / 1000) * 1000) / 1000);
  const clock = h => String(h).padStart(2, '0') + ':00';
  const ev = eveningTarget({from: clock(target.from), until: clock(target.until), load: target.load, fullDay: target.fullDay, profile: target.profile});
  assert.ok(Math.abs(ev.energy - res.backupDailyKwh) < 0.05);
  const qPass = compareQuote({inverter: 3, capacity: 20, basis: 'ac'}, ev);
  assert.equal(qPass.powerPass, true);
  assert.equal(qPass.energyPass, true);

  assert.equal(readHouseholdTarget('#household=1&load=-5&hours=10&energy=5'), null);
  assert.match(readDist('supply-diary.html'), /id="diary-household"/);
  assert.match(readDist('supply-diary.html'), /id="diary-card-bar"/);
  assert.match(readDist('household-power.html'), /id="hp-diary-bar"/);
  assert.match(readDist('household-power.html'), /id="hp-solar-quotes"/);
});

test('Prepaid Receipt Log persists locally, detects >5% tariff jumps and new recovery deductions, and exports CSV', () => {
  const store = memoryStore();
  const r1 = checkReceipt({state: 'fct', supplier: 'abuja', paid: '10000', units: '140', mode: 'manual', rate: '63.35', tax: 'separate', vat: '697.67', recovery: '0', other: '0', complete: 'yes', date: '2026-10-05'});
  const r2 = checkReceipt({state: 'fct', supplier: 'abuja', paid: '10000', units: '40', mode: 'manual', rate: '209.5', tax: 'separate', vat: '628.5', recovery: '991.5', other: '0', complete: 'yes', date: '2026-11-05'});
  const e1 = receiptLogEntry(r1);
  const e2 = receiptLogEntry(r2);
  saveReceiptLog(store, [e2, e1]);
  const loaded = loadReceiptLog(store);
  assert.equal(loaded.length, 2);

  const sum = summarizeReceiptLog(loaded);
  assert.equal(sum.count, 2);
  assert.equal(sum.totalPaid, 20000);
  assert.equal(sum.totalUnits, 180);
  assert.equal(sum.totalRecovery, 991.5);
  assert.ok(sum.alerts.some(a => a.kind === 'rate-jump'), 'Should flag >5% rate jump');
  assert.ok(sum.alerts.some(a => a.kind === 'new-recovery'), 'Should flag new recovery deduction');

  const csv = receiptLogCsv(loaded);
  assert.ok(csv.startsWith('Date,State,Supplier,Band,Paid (NGN)'));
  assert.ok(csv.includes('2026-11-05'));
  const q = receiptLogComplaintQuestion(loaded, sum);
  assert.match(q, /2 prepaid electricity purchases/);
  assert.match(q, /recovery deductions/);
  assert.ok(vaultSlots.some(s => s.key === receiptLogKey));
});

test('Shared-Meter supports custom flat labels, device persistence and next-month closing-to-opening rollover', () => {
  const named = {
    ...sharedExample,
    households: [
      {name: 'Flat 1 (Upstairs)', opening: '120', closing: '180'},
      {name: 'BQ Studio', opening: '270', closing: '320'},
    ],
  };
  const split = splitBill(named);
  assert.equal(split.households[0].label, 'Flat 1 (Upstairs)');
  assert.equal(split.households[1].label, 'BQ Studio');

  const store = memoryStore();
  saveSharedMeter(store, named);
  const loaded = loadSharedMeter(store);
  assert.equal(loaded.households[0].name, 'Flat 1 (Upstairs)');
  assert.ok(vaultSlots.some(s => s.key === sharedMeterKey));

  const next = rolloverToNextMonth(loaded);
  assert.equal(next.from, '2026-11-30');
  assert.equal(next.until, '');
  assert.equal(next.paid, '');
  assert.equal(next.households[0].name, 'Flat 1 (Upstairs)');
  assert.equal(next.households[0].opening, '180');
  assert.equal(next.households[0].closing, '');
  assert.equal(next.households[1].opening, '320');
  assert.equal(next.households[1].closing, '');
});

test('My Records surfaces active regulatory deadlines (.ics) and compiles a unified zero-PII Hearing Evidence Pack', () => {
  const store = memoryStore();
  // Complaint case past 15-day CCU window.
  const rec = {
    ...blankRecord(),
    state: 'fct',
    supplier: 'abuja',
    issue: 'billing',
    reference: 'AEDC-REF-99',
    question: 'Disputed estimated bill above feeder cap.',
    entries: [{date: '2026-11-01', kind: 'contact', channel: 'Email', note: 'Submitted initial complaint'}],
  };
  saveCase(store, rec);
  // MAP payment past 10 working days.
  saveMeterTracker(store, {state: 'fct', supplier: 'abuja', band: 'A', channel: 'map', paymentDate: '2026-11-02'});
  // Supply diary with 1 logged change.
  const diary = addChange({...newDiary(), state: 'fct', supplier: 'abuja', band: 'A'}, 'on', '2026-12-01T08:00');
  saveDiary(store, diary);

  const radar = collectActiveDeadlines(store, '2026-12-04', {origin: 'https://powerlens.invalid'});
  assert.ok(radar.alerts.some(a => a.tool === 'Complaint Record'));
  assert.ok(radar.alerts.some(a => a.tool === 'Get a Meter (MAP)' && a.severity === 'urgent'));
  assert.ok(radar.calendarEvents.length >= 2);

  const pack = buildHearingEvidencePack(store, '2026-12-04');
  assert.ok(pack.sectionsCount >= 3);
  assert.match(pack.text, /COMBINED ELECTRICITY HEARING EVIDENCE PACK/);
  assert.match(pack.text, /AEDC-REF-99/);
  assert.match(pack.text, /MAP/i);
  assert.match(pack.text, /SUPPLY-HOURS DIARY/);

  assert.equal(inspectVault(store).savedCount, 4); // complaint v1 + v2, MAP tracker, supply diary
  assert.match(readDist('my-records.html'), /id="vault-radar-section"/);
  assert.match(readDist('my-records.html'), /id="vault-pack-download"/);
});

test('Feeder Finder what-if estimator computes VAT, Band B->A bill shock and state-vs-federal differences', () => {
  const fctSample = searchFeeders({state: 'fct', query: 'garki'}).rows[0];
  const fctDetail = feederDetails(fctSample);
  const kwhEst = estimateBandCosts(fctDetail.bands, {mode: 'kwh', amount: 200, includeVat: true});
  assert.ok(kwhEst && kwhEst.rows.length === 5);
  const bandA = kwhEst.rows.find(r => r.band === 'A');
  const bandB = kwhEst.rows.find(r => r.band === 'B');
  assert.ok(bandA.totalCost > bandB.totalCost * 2);
  assert.ok(kwhEst.shock && kwhEst.shock.diffNaira > 0 && kwhEst.shock.pct > 100);

  // Verify state-vs-federal Band A difference for Enugu (EERC).
  const enuguDetail = feederDetails({
    id: 'enugu:0:0', feederId: '0:0', supplier: 'enugu', supplierLabel: 'Enugu DisCo',
    state: 'enugu', stateLabel: 'Enugu', unit: 'Enugu', feeder: 'GRA', page: 1, caps: [175],
  });
  const enuguEst = estimateBandCosts(enuguDetail.bands, {mode: 'kwh', amount: 200, includeVat: true});
  const enuguA = enuguEst.rows.find(r => r.band === 'A');
  assert.ok(enuguA.stateTotalCost !== null && enuguA.stateTotalCost < enuguA.totalCost, 'Enugu EERC Band A total should be below NERC benchmark');

  const budgetEst = estimateBandCosts(fctDetail.bands, {mode: 'naira', amount: 20000, includeVat: true});
  const aUnits = budgetEst.rows.find(r => r.band === 'A').units;
  const bUnits = budgetEst.rows.find(r => r.band === 'B').units;
  assert.ok(aUnits < bUnits);
  assert.ok(budgetEst.shock && budgetEst.shock.diffUnits < 0);
});

test('Distributors directory embeds verified 6-quarter trends, metering-gap pace, complaints and dual-line SVGs', () => {
  const html = readDist('distributors/index.html');
  const m = html.match(/<script type="application\/json" id="disco-trends-data">([\s\S]*?)<\/script>/);
  assert.ok(m, 'distributors/index.html should embed #disco-trends-data JSON');
  const trends = JSON.parse(m[1].replaceAll('<\\/', '</'));
  assert.equal(trends.quarters.length, 6);
  assert.equal(Object.keys(trends.discos).length, 11);

  const pace = meteringPaceRows(trends);
  assert.equal(pace.length, 11);
  const abuja = pace.find(r => r.slug === 'abuja');
  assert.ok(abuja && abuja.unmetered > 0 && abuja.annualPace > 0 && abuja.yearsToFull > 0);
  assert.ok(abuja.latestComplaints > 0 && abuja.latestAppealsReceived > 0);

  const svg = buildDualTrendSvg(trends.quarters, trends.discos.abuja.series.metering, trends.discos.kaduna.series.metering, {
    labelA: 'Abuja DisCo', labelB: 'Kaduna DisCo', metricLabel: 'Metering rate', unit: '%',
  });
  assert.match(svg, /^<svg class="disco-trend-svg"/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test('All 5 newly covered offline tools include Pidgin, Hausa, Yorùbá and Igbo guides and HTML includes', () => {
  const added = [
    '/shared-meter.html',
    '/before-you-rent.html',
    '/service-window.html',
    '/cost-per-sale.html',
    '/solar-quotes.html',
  ];
  for (const path of added) {
    for (const lang of ['pcm', 'ha', 'yo', 'ig']) {
      const g = guideForPathAndLanguage(path, lang);
      assert.ok(g && g.title && g.steps.length >= 4 && g.rights.length > 20, path + ' ' + lang);
    }
    const html = readDist(path.slice(1));
    assert.ok(html.includes('/pidgin-guide.css') && html.includes('/pidgin-guide.mjs'), path + ' should load pidgin-guide assets');
  }
  const toolsHtml = readDist('tools.html');
  assert.ok((toolsHtml.match(/Pidgin · HA · YO · IG/g) || []).length >= 15, 'tools.html should badge all 15 multilingual tools');
});
