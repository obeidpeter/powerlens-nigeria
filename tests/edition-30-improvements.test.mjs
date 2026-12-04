import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import worker from '../dist/server/index.js';
import moneyFlowDataset from '../dist/data/money-flow.mjs';
import {
  buildActualGraph, buildQuarterTrend, presetsForEntity, recordBasisText, recordSourceUrl,
  renderMobileWaterfallHtml, renderSankeySvg, renderTrendSparklineSvg, resolveCitation, simulatePolicy,
} from '../dist/money-flow-model.mjs';
import {
  evaluateHouseholdPower, householdSummary, loadHouseholdPlan, presets,
  saveHouseholdPlan, solarYieldForState, storageKey as hpStorageKey,
} from '../dist/household-power-model.mjs';
import {
  evaluateMapReimbursement, evaluateMeterPath, loadMeterTracker,
  saveMeterTracker, storageKey as meterStorageKey, suggestedTariffRate,
} from '../dist/get-a-meter-model.mjs';
import {
  clearHomeFeeder, feederDetails, findFeederById, homeFeederKey,
  loadHomeFeeder, saveHomeFeeder, searchFeeders,
} from '../dist/feeder-finder-model.mjs';
import {buildCalendarIcs} from '../dist/calendar-ics.mjs';
import {
  addWorkingDays, blankRecord, complaintDeadlineEvents, escalationTimeline, workingDaysBetween,
} from '../dist/complaint-record-model.mjs';
import {guideForPathAndLanguage, guideWhatsappText} from '../dist/pidgin-guide.mjs';
import {exportVault, inspectVault, restoreVault, vaultSlots} from '../dist/local-vault-model.mjs';

const origin = 'https://powerlens.invalid';
const fetchWorker = (path, init = {}) => worker.fetch(new Request(origin + path, init), {}, {});

function memoryStore() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: key => map.delete(key),
  };
}

test('Follow the Naira compacts citations, renders 6-quarter sparklines, mobile waterfall, and per-DisCo sandbox', () => {
  assert.ok(moneyFlowDataset.citationTable && Object.keys(moneyFlowDataset.citationTable).length >= 30);
  assert.ok(moneyFlowDataset.quarterSources && Object.keys(moneyFlowDataset.quarterSources).length === 6);
  const jsonBytes = statSync(new URL('../dist/data/money-flow.json', import.meta.url)).size;
  assert.ok(jsonBytes < 130000, 'Expected compacted money-flow.json < 130 KB, got ' + jsonBytes);

  const q2All = moneyFlowDataset.records.find(r => r.quarter === '2026-Q2' && r.entity_slug === 'all');
  assert.ok(recordSourceUrl(moneyFlowDataset, q2All).startsWith('https://'));
  assert.match(recordBasisText(moneyFlowDataset, q2All), /Table 5/);
  assert.ok(resolveCitation(moneyFlowDataset, q2All.citations.billings)?.url.includes('#page='));

  const trend = buildQuarterTrend(moneyFlowDataset, 'kaduna');
  assert.equal(trend.length, 6);
  const spark = renderTrendSparklineSvg(trend, {metric: 'atccLossPct', activeQuarter: '2026-Q2', targetValue: 20, tone: 'loss', label: 'ATC&C loss', unit: '%'});
  assert.match(spark, /^<svg class="mf-spark/);
  assert.ok(spark.includes('data-quarter="2026-Q2"'));
  assert.ok(spark.includes('mf-spark-target'));

  // Per-DisCo sandbox for Kaduna: zero fabricated federal subsidy, real DisCo cash impact.
  const kdPresets = presetsForEntity(moneyFlowDataset, 'kaduna');
  assert.ok(kdPresets.baseline && kdPresets['nerc-targets'] && kdPresets['match-eko']);
  const kdBase = simulatePolicy(moneyFlowDataset, kdPresets.baseline.levers, 'kaduna');
  assert.equal(kdBase.isNational, false);
  assert.equal(kdBase.metrics.deltaCashCollectedBn, 0);
  assert.equal(kdBase.metrics.adjustedSubsidyObligationBn, null);
  assert.ok(!kdBase.nodes.some(n => n.id === 'fed_subsidy'));

  const kdEko = simulatePolicy(moneyFlowDataset, kdPresets['match-eko'].levers, 'kaduna');
  assert.ok(kdEko.metrics.atccLossPct < kdBase.metrics.atccLossPct);
  assert.ok(kdEko.metrics.deltaCashCollectedBn > 5, 'Matching Eko should unlock >₦5bn/qtr for Kaduna');

  // Mobile waterfall and collision-free Sankey SVG.
  const graph = buildActualGraph(moneyFlowDataset, {quarter: '2026-Q2', entity: 'kaduna', lens: 'naira'});
  const svg = renderSankeySvg(graph);
  assert.match(svg, /^<svg class="mf-svg"/);
  assert.doesNotMatch(svg, /NaN|undefined/);
  const wf = renderMobileWaterfallHtml(graph, {selectedId: 'collected'});
  assert.ok(wf.includes('Stage 1:') && wf.includes('data-node-id="collected"') && wf.includes('aria-pressed="true"'));
});

test('Household Power supports staggered loads, custom appliances, state solar PVOUT yields, 5-year TCO and Vault persistence', () => {
  // Staggered heavy loads (pump + iron) reduce simultaneous running watts vs. all-on while preserving daily kWh.
  const bothOn = presets.map(p => (p.id === 'pump' || p.id === 'iron') ? {...p, count: 1, staggered: false} : p);
  const staggered = presets.map(p => (p.id === 'pump' || p.id === 'iron') ? {...p, count: 1, staggered: true} : p);
  const resAll = evaluateHouseholdPower(bothOn, {inverterKva: 3.5});
  const resStag = evaluateHouseholdPower(staggered, {inverterKva: 3.5});
  assert.equal(resAll.dailyKwh, resStag.dailyKwh);
  assert.ok(resStag.runningWatts < resAll.runningWatts, 'Staggering should lower simultaneous watts');
  assert.equal(resStag.staggeredSavingsWatts, 750);

  // Custom appliances work cleanly.
  const withCustom = [...presets, {id: 'custom-1', label: 'POS & Router', count: 2, watts: 40, surge: 1.0, hours: 10, staggered: false}];
  const customRes = evaluateHouseholdPower(withCustom);
  assert.ok(customRes.activeAppliances.some(a => a.label === 'POS & Router'));

  // State-verified solar yields: Sokoto needs a significantly smaller array than coastal Bayelsa for identical loads.
  const sokoto = solarYieldForState('sokoto');
  const bayelsa = solarYieldForState('bayelsa');
  assert.ok(sokoto && bayelsa && sokoto.pvoutYear > bayelsa.pvoutYear + 350);
  const resSokoto = evaluateHouseholdPower(presets, {state: 'sokoto'});
  const resBayelsa = evaluateHouseholdPower(presets, {state: 'bayelsa'});
  assert.ok(resSokoto.recommendedSolarKw < resBayelsa.recommendedSolarKw);

  // 5-year TCO captures tubular lead-acid replacement cycle vs. LiFePO4.
  const lifepo4 = evaluateHouseholdPower(presets, {batteryType: 'lifepo4', solarQuote: 3200000});
  const tubular = evaluateHouseholdPower(presets, {batteryType: 'tubular', solarQuote: 2600000});
  assert.equal(lifepo4.batteryReplacementsIn5Years, 0);
  assert.ok(tubular.batteryReplacementsIn5Years >= 1);
  assert.ok(tubular.fiveYearSolarTco > tubular.solarQuote);
  assert.match(householdSummary(tubular), /5-year TCO:/);

  // Local storage persistence round-trip.
  const store = memoryStore();
  saveHouseholdPlan(store, {appliances: withCustom, assumptions: {state: 'lagos', inverterKva: 5, batteryType: 'lifepo4', solarQuote: 4500000}});
  const loaded = loadHouseholdPlan(store);
  assert.equal(loaded.assumptions.state, 'lagos');
  assert.ok(store.getItem(hpStorageKey));
});

test('Get a Meter tracks MAP energy-credit reimbursement, holiday offsets and local persistence', () => {
  const rate = suggestedTariffRate('abuja', 'A');
  assert.ok(rate && rate > 150);

  const stalled = evaluateMapReimbursement({paidAmount: '135000', tariffRate: '209.5', creditedNaira: '0', monthsSinceInstall: '4', supplier: 'abuja'});
  assert.equal(stalled.stalled, true);
  assert.equal(stalled.remainingNaira, 135000);
  assert.ok(stalled.expectedTotalUnits > 600);
  assert.match(stalled.followUpQuestion, /amortisation schedule/);

  const partial = evaluateMapReimbursement({paidAmount: '140000', tariffRate: '200', creditedUnits: '175', monthsSinceInstall: '3'});
  assert.equal(partial.recoveredNaira, 35000);
  assert.equal(partial.percentRecovered, 25);
  assert.equal(partial.remainingNaira, 105000);
  assert.equal(partial.stalled, false);

  // Holiday offset adjusts the 10-working-day MAP deadline.
  const noHol = evaluateMeterPath({state: 'fct', supplier: 'abuja', channel: 'map', paymentDate: '2026-11-16', holidayDays: 0}, '2026-12-01');
  const twoHol = evaluateMeterPath({state: 'fct', supplier: 'abuja', channel: 'map', paymentDate: '2026-11-16', holidayDays: 2}, '2026-12-01');
  assert.ok(twoHol.timeline.dueDate > noHol.timeline.dueDate);
  assert.equal(noHol.timeline.workingElapsed - twoHol.timeline.workingElapsed, 2);

  const store = memoryStore();
  saveMeterTracker(store, {state: 'fct', supplier: 'abuja', band: 'A', paymentDate: '2026-11-16', reimburse: {paidAmount: '135000'}});
  assert.equal(loadMeterTracker(store).paymentDate, '2026-11-16');
  assert.ok(store.getItem(meterStorageKey));
});

test('Feeder Finder supports deep-link IDs, Home Feeder pinning and complete Edition 28 tool handoffs', () => {
  const sample = searchFeeders({state: 'fct', query: 'garki'}).rows[0];
  const byId = findFeederById(sample.id);
  assert.deepEqual(byId, sample);
  assert.equal(findFeederById('bad-id'), null);

  const detail = feederDetails(sample);
  assert.equal(detail.handoffs.disconnectionCheck, '/disconnection-check.html?state=fct&supplier=abuja');
  assert.equal(detail.handoffs.meterTrouble, '/meter-trouble.html?state=fct&supplier=abuja');
  assert.equal(detail.handoffs.getAMeter, '/get-a-meter.html?state=fct&supplier=abuja');

  const store = memoryStore();
  saveHomeFeeder(store, sample);
  assert.ok(store.getItem(homeFeederKey));
  assert.equal(loadHomeFeeder(store).id, sample.id);
  clearHomeFeeder(store);
  assert.equal(loadHomeFeeder(store), null);
});

test('Calendar .ics reminders, holiday-aware complaint deadlines, multilingual lang/WhatsApp and expanded Local Vault work cleanly', () => {
  assert.equal(workingDaysBetween('2026-11-02', '2026-11-23', 2), 13);
  assert.ok(addWorkingDays('2026-11-02', 15, 2) > addWorkingDays('2026-11-02', 15, 0));

  const rec = {
    ...blankRecord(),
    state: 'fct',
    supplier: 'abuja',
    issue: 'billing',
    reference: 'AEDC-88',
    entries: [{date: '2026-11-20', kind: 'contact', channel: 'Email', note: 'Disputed estimated bill'}],
  };
  const tl = escalationTimeline(rec, '2026-12-01');
  assert.match(tl.summary, /public holidays/i);

  const calEvents = complaintDeadlineEvents(rec, '2026-12-01', {origin});
  assert.equal(calEvents.length, 2);
  const ics = buildCalendarIcs(calEvents);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.ok(ics.includes('BEGIN:VEVENT') && ics.includes('BEGIN:VALARM') && ics.includes('DTSTART;VALUE=DATE:'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));

  // Multilingual /money-flow.html across all 4 languages + WhatsApp share + panel.lang accessibility.
  for (const lang of ['pcm', 'ha', 'yo', 'ig']) {
    const guide = guideForPathAndLanguage('/money-flow.html', lang);
    assert.ok(guide && guide.steps.length >= 4 && guide.rights.length > 30, lang);
    const wa = guideWhatsappText('/money-flow.html', lang, 'https://powerlens.invalid/money-flow.html');
    assert.ok(wa.includes(guide.title) && wa.includes('Open tool:'));
  }
  const guideSource = readFileSync(new URL('../dist/pidgin-guide.mjs', import.meta.url), 'utf8');
  assert.ok(guideSource.includes('panel.lang = activeInfo.code'));
  assert.ok(guideSource.includes('pidgin-guide-whatsapp'));

  // Expanded Local Vault covers Home Feeder, MAP Tracker and Household Power.
  const slotKeys = vaultSlots.map(s => s.key);
  assert.ok(slotKeys.includes(homeFeederKey));
  assert.ok(slotKeys.includes(meterStorageKey));
  assert.ok(slotKeys.includes(hpStorageKey));
  const store = memoryStore();
  store.setItem(homeFeederKey, JSON.stringify({id: 'abuja:0:0', feeder: 'GARKI', supplierLabel: 'Abuja DisCo'}));
  store.setItem(meterStorageKey, JSON.stringify({version: 1, paymentDate: '2026-11-20', band: 'A'}));
  store.setItem(hpStorageKey, JSON.stringify({version: 1, appliances: [{count: 2}], assumptions: {state: 'lagos'}}));
  assert.equal(inspectVault(store).savedCount, 3);
  const backup = exportVault(store);
  const dest = memoryStore();
  assert.equal(restoreVault(dest, backup).restored, 3);
});

test('Open API exposes OpenAPI 3.1.0 spec, ETag/304 conditional caching and hydrated money-flow records', async () => {
  const specRes = await fetchWorker('/api/v1/openapi.json');
  assert.equal(specRes.status, 200);
  const etag = specRes.headers.get('ETag');
  assert.match(etag, /^"pl-[0-9a-f]{16}"$/);
  const spec = await specRes.json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/api/v1/feeders'] && spec.paths['/api/v1/money-flow'] && spec.paths['/api/v1/mcp']);

  // Conditional GET returns 304 Not Modified when If-None-Match matches ETag.
  const cachedRes = await fetchWorker('/api/v1/openapi.json', {headers: {'If-None-Match': etag}});
  assert.equal(cachedRes.status, 304);
  assert.equal(cachedRes.headers.get('ETag'), etag);

  // /api/v1/money-flow hydrates quarterSources & basisTable transparently.
  const mfRes = await fetchWorker('/api/v1/money-flow?quarter=2026-Q2&entity=all');
  assert.equal(mfRes.status, 200);
  const mfEtag = mfRes.headers.get('ETag');
  assert.ok(mfEtag);
  const mf = await mfRes.json();
  assert.equal(mf.total, 1);
  assert.ok(mf.records[0].source_url.startsWith('https://'));
  assert.match(mf.records[0].regulatory_value_basis, /Table 5/);
  assert.ok(mf.citationTable && Object.keys(mf.citationTable).length >= 30);

  const mf304 = await fetchWorker('/api/v1/money-flow?quarter=2026-Q2&entity=all', {headers: {'If-None-Match': mfEtag}});
  assert.equal(mf304.status, 304);
});
