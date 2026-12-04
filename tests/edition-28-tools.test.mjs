import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {assessDisconnection} from '../dist/disconnection-check-model.mjs';
import {diagnoseMeterTrouble, troubleScenarios} from '../dist/meter-trouble-model.mjs';
import {computeDisputeSchedule, disputeComplaintQuestion, disputeScheduleText, findFeeders} from '../dist/estimated-bill-model.mjs';
import {blankRecord, petitionRemedies, petitionText, takeReceiptDraft, draftKey, draftOrigin} from '../dist/complaint-record-model.mjs';
import {complianceTriggers, exampleDiary, newDiary, review, setTotal, triggerComplaintQuestion} from '../dist/supply-diary-model.mjs';
import {guideForPath, guideForPathAndLanguage, supportedLanguages} from '../dist/pidgin-guide.mjs';
import {clearVault, exportVault, inspectVault, parseVault, restoreVault, vaultFormat} from '../dist/local-vault-model.mjs';
import {buildFactCardSvg} from '../dist/fact-card.mjs';
import {compareTwoDiscos, lossGap, sortDiscoRows} from '../dist/disco-compare-model.mjs';
import {computeCapHistoryDiffs} from '../dist/feeder-finder-model.mjs';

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

test('Unlawful Disconnection checker detects notice, dispute, shared-transformer and 48-hour reconnection violations', () => {
  const bad = assessDisconnection({
    state: 'fct',
    supplier: 'abuja',
    dueDate: '2026-11-02',
    disconnectionDate: '2026-11-06',
    paymentDate: '2026-11-10',
    flags: {activeDispute: true, massDisconnection: true, cashFeeDemand: true},
  }, new Date('2026-11-15T12:00:00Z'));

  assert.equal(bad.status, 'reconnection-overdue');
  assert.ok(bad.violations.some(v => v.id === 'noticeWindowShort'));
  assert.ok(bad.violations.some(v => v.id === 'activeDispute'));
  assert.ok(bad.violations.some(v => v.id === 'massDisconnection'));
  assert.ok(bad.violations.some(v => v.id === 'reconnectionDelay'));
  assert.ok(bad.violations.some(v => v.id === 'cashFeeDemand'));
  assert.match(bad.question, /Abuja DisCo/);
  assert.ok(bad.whatsappUrl.startsWith('https://wa.me/?text='));

  const neutral = assessDisconnection({state: 'kano', supplier: 'kano', flags: {}});
  assert.equal(neutral.status, 'rights-summary');
  assert.equal(neutral.violations.length, 0);

  // Handoff into complaint record labels origin cleanly.
  const store = memoryStore();
  store.setItem(draftKey, JSON.stringify({state: 'fct', supplier: 'abuja', issue: 'supply', question: bad.question}));
  const draft = takeReceiptDraft(store);
  assert.equal(draft.issue, 'supply');
  assert.equal(draftOrigin(draft), 'disconnection check');
});

test('Prepaid Meter Trouble diagnostic covers all six scenarios without PII and tracks escalation wait days', () => {
  assert.equal(Object.keys(troubleScenarios).length, 6);
  const debt = diagnoseMeterTrouble({scenario: 'debt-migration', state: 'lagos', supplier: 'ikeja', daysWaiting: '32'});
  assert.equal(debt.issue, 'prepaid');
  assert.match(debt.waitNotice, /30 days/);
  assert.match(debt.stateNote, /Lagos State Electricity Regulatory Commission/);
  assert.match(debt.question, /Ikeja Electric/);
  assert.match(debt.whatsapp, /no meter number or token included/);

  const tamper = diagnoseMeterTrouble({scenario: 'tamper-lockout', state: 'fct', supplier: 'abuja', daysWaiting: '3'});
  assert.equal(tamper.issue, 'meter');
  assert.match(tamper.waitNotice, /48 hours/);
  assert.throws(() => diagnoseMeterTrouble({scenario: 'nonexistent'}), /Choose the prepaid meter problem/);
});

test('Multi-month estimated bill calculator computes total overcharge and Section 36 12-month average', () => {
  const tukuntawa = findFeeders('kano', {query: 'tukuntawa'}).rows[0];
  const schedule = computeDisputeSchedule({
    feeder: tukuntawa,
    rate: '65.29',
    months: [
      {label: 'Sep 2026', billedKwh: '275', capKwh: '175'},
      {label: 'Oct 2026', billedKwh: '225', capKwh: '175'},
      {label: 'Nov 2026', billedKwh: '160', capKwh: '175'},
    ],
    undisputedBills: ['8000', '9000', '8500', '10500'],
  });
  assert.equal(schedule.rows.length, 3);
  assert.equal(schedule.overMonths, 2);
  assert.equal(schedule.totalExcessKwh, 150);
  assert.equal(schedule.totalExcessNaira, 9793.5);
  assert.equal(schedule.interimMonthlyPayment, 9000);

  const summary = disputeScheduleText(schedule, tukuntawa, 'kano');
  assert.match(summary, /150 kWh/);
  assert.match(summary, /₦9,000\.00\/month/);
  const question = disputeComplaintQuestion(schedule, tukuntawa, 'kano');
  assert.match(question, /Section 36/);
  assert.match(question, /Section 42/);
});

test('Formal regulator petition addresses state SERC or NERC Forum Office with blank PII lines', () => {
  const enuguRecord = {
    ...blankRecord(),
    state: 'enugu',
    supplier: 'enugu',
    issue: 'billing',
    reference: 'EEDC-2026-991',
    amount: '24500.00',
    question: 'Estimated bill exceeded approved monthly cap.',
    entries: [{date: '2026-10-01', kind: 'contact', channel: 'Email', note: 'Submitted billing dispute.'}],
  };
  const pet = petitionText(enuguRecord, ['reconcile', 'meter'], '2026-11-15');
  assert.match(pet, /Enugu State Electricity Regulatory Commission/);
  assert.match(pet, /Main Power Electricity Distribution Limited/);
  assert.match(pet, /Account \/ Meter No\.: ___/);
  assert.match(pet, /EEDC-2026-991/);
  assert.match(pet, /2\. Immediate installation\/replacement/);
  assert.equal(Object.keys(petitionRemedies).length, 5);

  const fctPet = petitionText({...blankRecord(), state: 'fct', supplier: 'abuja', issue: 'band'}, [], '2026-12-04');
  assert.match(fctPet, /NERC Consumer Complaints Forum Office/);
});

test('Supply diary detects Band A 7-consecutive-day downgrade trigger and 90% monthly compliance', () => {
  const example = exampleDiary(); // 8 consecutive days below 20h in Band A
  const res = review(example);
  const triggers = complianceTriggers(res);
  assert.equal(triggers.bandADowngrade.triggered, true);
  assert.equal(triggers.bandADowngrade.longestDays, 8);
  assert.equal(triggers.monthlyCompliance[0].below90, true);
  assert.equal(triggers.anyTriggered, true);
  const q = triggerComplaintQuestion(example);
  assert.match(q, /7-consecutive-day Band A service rule/);
  assert.match(q, /NERC\/2023\/003/);

  // Band C meeting >= 90% threshold triggers no downgrade or compensation flag.
  let okDiary = {...newDiary(), band: 'C', state: 'fct', supplier: 'abuja'};
  for (let d = 1; d <= 8; d++) {
    okDiary = setTotal(okDiary, '2026-11-0' + d, 11.5, '2026-12-03T12:00');
  }
  const okTriggers = complianceTriggers(review(okDiary));
  assert.equal(okTriggers.bandADowngrade, null);
  assert.equal(okTriggers.monthlyCompliance[0].below90, false);
  assert.equal(okTriggers.anyTriggered, false);
});

test('Multilingual plain-language guides cover Pidgin, Hausa, Yoruba and Igbo across all 9 consumer tools', () => {
  assert.deepEqual(supportedLanguages.map(l => l.code), ['pcm', 'ha', 'yo', 'ig']);
  const paths = [
    '/receipt-check.html', '/estimated-bill.html', '/supply-diary.html', '/complaint-record.html',
    '/feeder-finder.html', '/get-a-meter.html', '/household-power.html',
    '/disconnection-check.html', '/meter-trouble.html',
  ];
  for (const path of paths) {
    assert.ok(guideForPath(path), 'missing Pidgin guide for ' + path);
    for (const lang of ['pcm', 'ha', 'yo', 'ig']) {
      const g = guideForPathAndLanguage(path, lang);
      assert.ok(g && g.title && g.intro && g.steps.length >= 3 && g.rights, `${lang} missing for ${path}`);
    }
  }
});

test('Unified Local Vault exports, validates, restores, ignores unknown keys and clears cleanly', () => {
  const src = memoryStore();
  src.setItem('powerlens-supply-diary-v1', JSON.stringify({format: 'powerlens-supply-diary-v1', band: 'A', entries: [{id: 'e1'}]}));
  src.setItem('powerlens-guide-language', 'yo');
  src.setItem('unrelated-third-party-key', 'should-not-export');

  const summary = inspectVault(src);
  assert.equal(summary.savedCount, 2);
  const exported = exportVault(src, '2026-12-04T08:00:00Z');
  const parsed = parseVault(exported);
  assert.equal(parsed.format, vaultFormat);
  assert.equal(parsed.keysCount, 2);
  assert.ok(!('unrelated-third-party-key' in parsed.records));

  // Inject an unknown key into a backup JSON and confirm restore ignores it.
  const tampered = JSON.parse(exported);
  tampered.records['evil-key'] = 'payload';
  const dest = memoryStore();
  dest.setItem('powerlens-guide-language', 'ha');
  const keepRes = restoreVault(dest, JSON.stringify(tampered), {overwrite: false});
  assert.equal(keepRes.restored, 1);
  assert.equal(keepRes.skipped, 1);
  assert.equal(dest.getItem('powerlens-guide-language'), 'ha');
  assert.equal(dest.getItem('evil-key'), null);

  const overwriteRes = restoreVault(dest, JSON.stringify(tampered), {overwrite: true});
  assert.equal(overwriteRes.restored, 2);
  assert.equal(dest.getItem('powerlens-guide-language'), 'yo');
  assert.equal(clearVault(dest), 2);
  assert.equal(inspectVault(dest).savedCount, 0);
});

test('Fact card generator escapes XML and renders 1200x630 SVG with CC BY 4.0 credit', () => {
  const svg = buildFactCardSvg({
    title: '11KV GARKI & WUSE <TEST>',
    subtitle: 'Abuja DisCo · FCT',
    metrics: [{label: 'Unmetered Cap', value: '250 kWh', note: 'NERC p.1'}],
    source: 'Source: NERC December 2026 Cap PDF',
  });
  assert.match(svg, /viewBox="0 0 1200 630"/);
  assert.match(svg, /11KV GARKI &amp; WUSE &lt;TEST&gt;/);
  assert.match(svg, /CC BY 4\.0/);
});

test('DisCo scorecard helpers compute loss gaps, sort deterministically and compare two DisCos', () => {
  assert.equal(lossGap(32.31, 16.97), 15.34);
  const rows = [
    {slug: 'abuja', company: 'Abuja DisCo', metering: 81.38, collection: 83.45, billed: 81.22, remittance: 99.17, loss: 32.31, target: 16.97, gap: 15.34},
    {slug: 'eko', company: 'Eko DisCo', metering: 88.70, collection: 89.39, billed: 83.55, remittance: 100.0, loss: 21.00, target: 14.19, gap: 6.81},
  ];
  assert.equal(sortDiscoRows(rows, 'metering', 'desc')[0].slug, 'eko');
  assert.equal(sortDiscoRows(rows, 'gap', 'asc')[0].slug, 'eko');
  const h2h = compareTwoDiscos(rows[0], rows[1]);
  assert.equal(h2h.rows.find(r => r.key === 'gap').leader, 'eko');
});

test('Feeder cap history diff flags >= 20% month-over-month spikes', () => {
  const diffs = computeCapHistoryDiffs([
    {month: '2026-11', consumed: '2026-10', caps: [200]},
    {month: '2026-12', consumed: '2026-11', caps: [260]},
  ]);
  assert.equal(diffs[0].deltaKwh, null);
  assert.equal(diffs[1].deltaKwh, 60);
  assert.equal(diffs[1].deltaPct, 30);
  assert.equal(diffs[1].spike, true);
});

test('Worker exposes public /api/v1/ JSON endpoints, CORS headers and read-only /api/v1/mcp server', async () => {
  const indexRes = await fetchWorker('/api/v1/');
  assert.equal(indexRes.status, 200);
  assert.equal(indexRes.headers.get('Access-Control-Allow-Origin'), '*');
  const indexJson = await indexRes.json();
  assert.equal(indexJson.version, 'v1');
  assert.ok(indexJson.mcpEndpoint.endsWith('/api/v1/mcp'));

  const feedersRes = await fetchWorker('/api/v1/feeders?q=tukuntawa&distributor=kano');
  const feeders = await feedersRes.json();
  assert.equal(feeders.total, 1);
  assert.equal(feeders.records[0].capKwh, 175);

  const statesRes = await fetchWorker('/api/v1/states?state=enugu');
  const states = await statesRes.json();
  assert.equal(states.total, 1);
  assert.equal(states.records[0].stateTariffOrder.orderNumber, 'EERC/ORDER/2025/004');

  const discosRes = await fetchWorker('/api/v1/discos?slug=abuja&quarter=2026-Q2');
  const discos = await discosRes.json();
  assert.equal(discos.records[0].atccLossGapPctPoints, 15.34);

  const marketsRes = await fetchWorker('/api/v1/state-markets');
  const markets = await marketsRes.json();
  assert.equal(markets.total, 37);

  // Public MCP discovery + tools/list + tools/call (no auth headers required).
  const mcpListRes = await fetchWorker('/api/v1/mcp', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/list'}),
  });
  const mcpList = await mcpListRes.json();
  assert.deepEqual(
    mcpList.result.tools.map(t => t.name),
    ['lookup_feeder_cap', 'get_state_regulator_and_tariffs', 'get_disco_scorecard', 'get_grid_disturbances', 'search_powerlens_evidence', 'get_money_flow_ledger']
  );

  const mcpCallRes = await fetchWorker('/api/v1/mcp', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      jsonrpc: '2.0', id: 2, method: 'tools/call',
      params: {name: 'search_powerlens_evidence', arguments: {q: 'disconnection', limit: 5}},
    }),
  });
  const mcpCall = await mcpCallRes.json();
  assert.equal(mcpCall.result.isError, false);
  const payload = JSON.parse(mcpCall.result.content[0].text);
  assert.ok(payload.records.some(r => r.path === '/disconnection-check.html'));

  // Edition 28 reader shortcuts resolve cleanly.
  for (const [alias, dest] of Object.entries({
    '/disconnection': '/disconnection-check.html',
    '/trouble': '/meter-trouble.html',
    '/records': '/my-records.html',
    '/markets': '/state-markets.html',
  })) {
    const moved = await fetchWorker(alias);
    assert.equal(moved.status, 308, alias);
    assert.equal(moved.headers.get('Location'), origin + dest);
    assert.equal((await fetchWorker(dest)).status, 200, dest);
  }
});
