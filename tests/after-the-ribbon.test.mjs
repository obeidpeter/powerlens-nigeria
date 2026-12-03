import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fieldSheet} from '../dist/ribbon-field-model.mjs';

test('worksheet keeps distinct visit and historical evidence dates, and starts blank', () => {
  const result=fieldSheet({role:'document',reviewDate:'2026-12-02',from:'2020-12-01',until:'2020-12-02',notes:'Public register, row 9.'});
  assert.match(result,/Visit\/review date: 2026-12-02/);
  assert.match(result,/Evidence period: 2020-12-01 to 2020-12-02/);
  assert.match(fieldSheet(),/Observations and redacted evidence references:\n_+/);
  for (const record of [{reviewDate:'2020-02-30'},{from:'2020-12-03',until:'2020-12-01'}]) assert.throws(()=>fieldSheet(record),/date|period/);
});

test('private notes and use of exact words require their own permissions', () => {
  const record={role:'user',notes:'One dated observation.',words:'Public wording.'};
  assert.throws(()=>fieldSheet(record),/private notes/);
  assert.throws(()=>fieldSheet({...record,permission:'declined',wordsAgreed:true}),/private notes/);
  assert.throws(()=>fieldSheet({...record,permission:'agreed'}),/exact anonymous words/);
  assert.match(fieldSheet({...record,permission:'agreed',wordsAgreed:true}), /publication:\nPublic wording/);
  assert.throws(()=>fieldSheet({...record,role:'document',wordsAgreed:true}), /quotation blank/);
});

test('the public dossier dates both commissioning sources, shares scoped evidence and offers a plain-text field kit', async () => {
  const [html,kit]=await Promise.all(['../dist/after-the-ribbon.html','../dist/data/oloibiri-field-sheet.txt'].map(file=>readFile(new URL(file,import.meta.url),'utf8')));
  for(const fragment of ['2020-06-02','2020-12-02','13 April 2020','13 October','364 households','Oloibiri','Rural','2026-04-20']) assert.ok(html.includes(fragment),fragment);
  assert.ok(kit.includes(fieldSheet({role:'operator'})));
  assert.ok(kit.includes(fieldSheet({role:'user'})));
  assert.ok(html.includes('href="/about/oloibiri-worksheet.html"'));
  assert.ok(!html.includes('id="ribbon-form"'));
  const worksheet=await readFile(new URL('../dist/about/oloibiri-worksheet.html',import.meta.url),'utf8');
  assert.match(worksheet,/<details id="ribbon-private" hidden>/);
  assert.ok(worksheet.includes('src="/after-the-ribbon.mjs"'));
});
