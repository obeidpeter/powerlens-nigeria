import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { citationText } from '../dist/figure-search.mjs';
import { billingChoices, findRecords, prepareRecords } from '../dist/library.mjs';

const catalogue = JSON.parse(readFileSync(new URL('../dist/data/catalogue.json',import.meta.url),'utf8'));
const records = prepareRecords(catalogue.records,catalogue.figures);

test('common local names and task phrases lead to the correct document or tool', () => {
  const destinations = [
    ['Abuja','/states/fct.html'],['FCT','/states/fct.html'],['Federal Capital Territory','/states/fct.html'],
    ['grid collapse','/learn.html?lesson=grid'],['SME calculator','/models.html?model=sme'],['power costs','/models.html?model=sme']
  ];
  for (const [phrase,destination] of destinations) assert.equal(findRecords(records,{q:phrase})[0]?.url,destination,phrase);
});

test('the catalogue retains report scope, period and date without offering dates as location filters', () => {
  const nercreport=records.find(r=>r.url.includes('publishes-october-operational-performance-factsheet'));
  assert.deepEqual([nercreport.geography,nercreport.period,nercreport.date],['Nigeria, grid-connected plants','October 2026','2026-11-11']);
  assert.ok(records.every(r=>r.areas.every(area=>!/(?:19|20)\d{2}/.test(area))));
  assert.ok(findRecords(records,{area:'Federal Capital Territory'}).some(r=>r.url==='/states/fct.html'));
});

test('operating budgets remain discoverable in project materials and sector sources in the reader collection', () => {
  const budget='/reports/institution-sustainability-and-budget.html';
  assert.ok(findRecords(records,{q:'operating budget',collection:'Project materials'}).some(r=>r.url===budget));
  assert.ok(!findRecords(records).some(r=>r.url===budget));
  assert.equal(findRecords(records,{collection:''}).length,records.length);
});

test('everyday questions return the relevant lesson or current sourced figure', () => {
  const bill = findRecords(records,{q:'Why is my electricity bill so high?'})[0];
  assert.equal(bill.url, '/learn.html?lesson=meter');
  assert.match(bill.description, /units used/);
  assert.match(bill.reference[1], /^https:\/\/nerc\.gov\.ng/);
  const access = findRecords(records,{q:'How many Nigerians have electricity?'})[0];
  assert.match(access.title, /62\.5%/);
  assert.equal(access.period, '2024');
  assert.match(access.description, /population/);
});

test('exact dated figures keep their unit, denominator and source, and skip missing observations', () => {
  const hits = findRecords(records,{q:'64.69%',type:'Figure'});
  assert.equal(hits.length,1);
  const metering=hits[0];
  assert.match(metering.description,/8,352,714 metered out of 12,912,114 active/);
  assert.equal(metering.period,'October 2026');
  assert.match(metering.url,/series=metering.*edition=/);
  assert.match(citationText(metering,'https://edition.test'),/Metering Factsheet.*64\.69%.*October 2026.*https:\/\/nerc\.gov\.ng/);
  assert.equal(findRecords(records,{q:'64.69 MW',type:'Figure'}).length,0);
  assert.equal(findRecords(records,{q:'63.99%',type:'Figure'})[0].period,'September 2026');
  assert.equal(findRecords(records,{q:'63.10 per cent',type:'Figure'})[0].period,'August 2026');
  assert.equal(findRecords(records,{q:'4,047MW',type:'Figure'})[0].period,'October 2026');
  const receipts=findRecords(records,{q:'₦222.86bn',type:'Figure'});
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].period,'September 2026');
  assert.deepEqual(findRecords(records,{q:'64.69%', collection:'Project materials'}),[]);
  assert.equal(records.filter(r=>r.url.includes('series=generation-month') && r.period==='July 2026').length,0);
});

test('same distributed CSV is listed once while distinct lesson and report with a shared title remain', () => {
  assert.equal(findRecords(records,{q:'Disco performance 2026 Q2',type:'Dataset'}).length,1);
  const titles = findRecords(records,{q:'where does the money go?'}).filter(item=>item.title==='Where does the money go?');
  assert.equal(titles.length,2);
});

test('billing language gives the two intended paths while evidence searches and filters retain their scope', () => {
  const prepaid='/receipt-check.html', bill='/learn.html?lesson=meter';
  for (const q of ['NEPA bill', 'PHCN bill', 'my light bill', 'estimated billing']) {
    assert.deepEqual(findRecords(records,{q}).slice(0,2).map(r=>r.url),[bill,prepaid],q);
  }
  for (const q of ['prepaid token','Why did I get fewer units?', 'how many units did my ₦5000 buy?', 'my meter is eating units']) {
    assert.deepEqual(findRecords(records,{q}).slice(0,2).map(r=>r.url),[prepaid,bill],q);
  }
  for (const q of ['meter installations', 'NEPA privatisation history', 'billing efficiency report', '64.69%', 'split NEPA bill']) assert.deepEqual(billingChoices(q),[],q);
  assert.equal(findRecords(records,{q:'split NEPA bill'})[0].url,'/shared-meter.html');
  assert.equal(findRecords(records,{q:'NEPA took light'})[0].url,'/learn.html?lesson=grid');
  const calculators=findRecords(records,{q:'NEPA bill',type:'Calculator'});
  assert.equal(calculators[0].url,prepaid);
  assert.ok(calculators.every(r=>r.type==='Calculator' && r.url!==bill));
  assert.deepEqual(findRecords(records,{q:'NEPA bill',collection:'Project materials'}),[]);
});
