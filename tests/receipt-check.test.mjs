import test from 'node:test';
import assert from 'node:assert/strict';
import {checkReceipt,example,julyNonMdRates,providerQuestion} from '../dist/receipt-check-model.mjs';

const check = changes => checkReceipt({...example,...changes});

test('worked receipt reconciles in kobo with the 2025 July non-MD Band A row',()=>{
  const r=check({});
  assert.equal(r.remainder,8380);assert.equal(r.charged,8380);assert.equal(r.expected,40);assert.equal(r.gap,0);
  assert.equal(r.status,'aligned');assert.match(providerQuestion(r),/July 2025 NERC order, Band A non-MD/);
  assert.deepEqual(julyNonMdRates,{A:209.50,B:63.35,C:51.79,D:33.95,E:33.95});
});
test('verified rate is limited to a valid date and an explicitly supported class',()=>{
  for (const date of ['2024-06-30','2026-01-01','2025-07-32','']) assert.throws(()=>check({date}),/date|July/i);
  for (const date of ['2024-07-01','2025-07-01','2025-07-31','2025-11-01','2025-12-31']) assert.equal(check({date,band:'B'}).rate,63.35);
  for (const band of ['','MD1','constructor']) assert.throws(()=>check({band}),/band/);
});
test('a VAT-inclusive manually confirmed price counts displayed VAT only once',()=>{
  const r=check({mode:'manual',tax:'included',rate:'225.2125',date:'2026-11-01'});
  assert.equal(r.remainder,9008.50);assert.equal(r.charged,9008.50);assert.equal(r.status,'aligned');
  const exclusive=check({mode:'manual',tax:'separate',rate:'209.5',date:''});
  assert.equal(exclusive.remainder,8380);
  assert.throws(()=>check({mode:'manual',tax:'',rate:'209.5'}),/VAT/);
});
test('incomplete or unknown information is never reported as a resolved difference',()=>{
  assert.equal(check({complete:'unknown'}).status,'partial');
  const r=check({mode:'unknown',units:'0',date:''});
  assert.equal(r.rate,null);assert.equal(r.gap,null);assert.equal(r.implied,null);
  assert.equal(check({mode:'unknown'}).implied,209.50);
  assert.match(providerQuestion(r),/0 kWh/);
});
test('rounding uses printed unit precision, reports both signs and accepts grouped amounts',()=>{
  assert.equal(check({paid:'10,000.00',units:'40.004'}).status,'difference');
  assert.ok(check({units:'39.00'}).gap>0);assert.ok(check({units:'41.00'}).gap<0);
  assert.equal(check({other:'0.87',units:'40.00'}).status,'aligned');
  assert.equal(check({other:'2.00',units:'40.00'}).status,'difference');
  assert.equal(check({other:'2.00',units:'40'}).status,'aligned');
});
test('reject missing or malformed values, excess deductions, impossible dates and unsafe totals',()=>{
  for (const paid of ['','0','-2','10,00','1e5','NaN','11.023',null]) assert.throws(()=>check({paid}));
  for(const units of ['','1.0000001','-1'])assert.throws(()=>check({units}));
  assert.throws(()=>check({other:'10000'}),/exceed/);
  assert.throws(()=>check({mode:'manual',date:'2025-02-29',rate:'10'}),/date/);
  assert.throws(()=>check({mode:'manual',rate:'0'}),/positive/);
  assert.throws(()=>check({mode:'manual',rate:'1000000000',units:'1000000000'}),/too large/);
});

test('unidentified deductions stay distinct from confirmed zeroes in the result and provider question', () => {
  const r=check({vat:'',recovery:'0',other:'',complete:'yes'});
  assert.equal(r.status,'partial');
  assert.equal(r.complete,false);
  assert.equal(r.vat,null);
  assert.equal(r.recovery,0);
  const question=providerQuestion(r);
  assert.match(question,/Amounts not identified: VAT, other deductions/);
  assert.match(question,/recovery ₦0.00/);
  assert.doesNotMatch(question,/VAT ₦0.00/);
});
