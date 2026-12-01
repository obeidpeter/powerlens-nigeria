import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findRecords, prepareRecords } from '../dist/library.mjs';

const catalogue = JSON.parse(readFileSync(new URL('../dist/data/catalogue.json',import.meta.url),'utf8'));
const records = prepareRecords(catalogue.records);

test('common local names and task phrases lead to the correct document or tool', () => {
  const destinations = [
    ['Abuja','/atlas.html?state=fct'],['FCT','/atlas.html?state=fct'],['Federal Capital Territory','/atlas.html?state=fct'],
    ['grid collapse','/learn.html?lesson=grid'],['SME calculator','/models.html?model=sme'],['power costs','/models.html?model=sme']
  ];
  for (const [phrase,destination] of destinations) assert.equal(findRecords(records,{q:phrase})[0]?.url,destination,phrase);
});

test('the catalogue retains report scope, period and date without offering dates as location filters', () => {
  const nercreport=records.find(r=>r.url.includes('publishes-october-operational-performance-factsheet'));
  assert.deepEqual([nercreport.geography,nercreport.period,nercreport.date],['Nigeria, grid-connected plants','October 2026','2026-11-11']);
  assert.ok(records.every(r=>r.areas.every(area=>!/(?:19|20)\d{2}/.test(area))));
  assert.ok(findRecords(records,{area:'Federal Capital Territory'}).some(r=>r.url==='/atlas.html?state=fct'));
});

test('operating budgets remain discoverable in project materials and sector sources in the reader collection', () => {
  const budget='/reports/institution-sustainability-and-budget.html';
  assert.ok(findRecords(records,{q:'operating budget',collection:'Project materials'}).some(r=>r.url===budget));
  assert.ok(!findRecords(records).some(r=>r.url===budget));
  assert.equal(findRecords(records,{collection:''}).length,records.length);
});
