import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const read = name => readFileSync(new URL('../dist/' + name, import.meta.url), 'utf8');
const ledger = JSON.parse(read('data/monitor-ledger.json'));
const records = new Map(ledger.records.map(record => [record.id, record]));
const sources = new Map(ledger.sources.map(source => [source.id, source]));
const ledgerPage = read('monitor-ledger.html');
const casePage = read('bayelsa-grant.html');

test('ledger preserves source references, unique anchors and export rows for every commitment', () => {
  const seen = new Set();
  let events = 0;
  for (const record of ledger.records) {
    assert.match(ledgerPage, new RegExp('id="' + record.id + '"'));
    if (record.parentId) assert.ok(records.has(record.parentId));
    for (const item of record.milestones) {
      assert.ok(!seen.has(item.id));
      seen.add(item.id);
      assert.match(sources.get(item.sourceId).url, /^https:\/\//);
      assert.ok(item.date.length > 0 && item.locator && item.detail);
      assert.match(ledgerPage, new RegExp('id="' + item.id + '"'));
      events++;
    }
  }
  const commitments = JSON.parse(read('data/global.json')).tracker;
  assert.ok(commitments.every(c => records.has(c.id)));
  assert.equal(read('data/monitor-ledger.csv').trim().split(/\r?\n/).length, events + 1);
});

test('award, payment and local result remain attributable to their own programme', () => {
  const award = records.get('darway-six-state-award');
  const state = records.get('bayelsa-dares-allocation');
  const site = records.get('akeddei');
  assert.equal(award.parentId, 'dares-distributed-renewable-access');
  assert.equal(state.parentId, award.id);
  assert.ok(state.milestones.every(m => m.value === undefined));
  assert.equal(site.parentId, 'akeddei-all-on-grant');
  assert.equal(records.get(site.parentId).parentId, 'all-on-niger-delta');
  assert.equal(records.get(site.parentId).milestones[0].value, 532828);
  assert.ok(!site.milestones.some(m => m.stage === 'Commissioned'));
  assert.ok(casePage.includes('id="local-records"') && casePage.includes('/states/bayelsa.html'));
});

test('DISREP original and revised closing dates both cite lender records', () => {
  const item = records.get('distribution-sector-recovery-program');
  assert.match(item.originalDeadline, /30 June 2026/);
  assert.match(item.revisedDeadline, /30 May 2028/);
  assert.equal(item.deadlineSourceId, 'disrep-isr');
});

test('funding stages distinguish an award from the lender disbursement', () => {
  const stages = id => records.get(id).milestones.map(m => m.financialStage).filter(Boolean);
  assert.deepEqual(stages('dares-distributed-renewable-access'), ['Credit approval', 'Lender disbursement']);
  assert.deepEqual(stages('akeddei-all-on-grant'), ['Grant award']);
  assert.deepEqual(stages('bayelsa-dares-allocation'), []);
  assert.ok(ledgerPage.includes('name="money"') && ledgerPage.includes('data-money="Grant award"'));
});

test('the tracker and investigation expose the same three evidence scopes with working source links', () => {
  for (const html of [read('tracker.html'), casePage]) {
    for (const stage of ['award', 'programme', 'site']) {
      assert.ok(html.includes('href="#evidence-' + stage + '"'));
      assert.ok(html.includes('id="evidence-' + stage + '"'));
    }
    assert.ok(html.includes('src="/monitor-trail.js"'));
    const programme = html.match(/id="evidence-programme"[^>]*>([\s\S]*?)<\/section>/)[1];
    const site = html.match(/id="evidence-site"[^>]*>([\s\S]*?)<\/section>/)[1];
    assert.ok(programme.includes('US$115.66 million') && programme.includes(sources.get('dares').url));
    assert.ok(site.includes('identify no payment to a named Bayelsa site'));
    assert.ok(site.includes(sources.get('dares-awards').url) && site.includes(sources.get('dares-pim').url));
    assert.ok(!site.includes('US$'));
  }
});

test('documented credit closure and bond listing retain their original meaning', () => {
  const dares=records.get('dares-distributed-renewable-access');
  assert.equal(dares.revisedDeadline,null);
  assert.match(dares.deadlineNote,/both closing-date columns/);
  const bond=records.get('federal-legacy-power-debt-settlement').milestones.find(m=>m.financialStage==='Bond issuance');
  assert.equal(bond.value,402000000000+326979000000);
  assert.match(bond.date,/29 October 2026 listing/);
  assert.equal(sources.get(bond.sourceId).publisher,'Nigerian Exchange Limited');
});

test('all sixteen records carry named response information in HTML and JSON', () => {
  assert.equal(records.size,16);
  for (const record of records.values()) {
    assert.ok(record.responses.length);
    for(const response of record.responses){
      assert.ok(response.organisation && response.status);
      if(response.status==='No invitation recorded') assert.equal(response.dateAsked,null);
    }
  }
  assert.equal((ledgerPage.match(/class="mon-replies"/g)||[]).length,records.size);
  assert.ok(casePage.includes('Organisation responses'));
});
