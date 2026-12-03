import test from 'node:test';
import assert from 'node:assert/strict';
import {checkReceipt,example,julyNonMdRates,providerQuestion,receiptVerdict,shareReceiptVerdict} from '../dist/receipt-check-model.mjs';

const check = changes => checkReceipt({...example,...changes});

test('worked receipt reconciles in kobo with the 2025 July non-MD Band A row',()=>{
  const r=check({});
  assert.equal(r.remainder,8380);assert.equal(r.charged,8380);assert.equal(r.expected,40);assert.equal(r.gap,0);
  assert.equal(r.status,'aligned');assert.match(providerQuestion(r),/July 2025 NERC order, Band A non-MD/);
  assert.deepEqual(julyNonMdRates,{A:209.50,B:63.35,C:51.79,D:33.95,E:33.95});
});
test('verified rate is limited to a valid date and an explicitly supported class',()=>{
  for (const date of ['2025-07-32','']) assert.throws(()=>check({date}),/date/i);
  for (const date of ['2024-06-30','2026-10-01','2026-12-03']) {
    const r=check({date,band:'A'});
    assert.equal(r.status,'unknown');
    assert.equal(r.rate,null);
  }
  for (const date of ['2024-07-01','2025-07-01','2025-07-31','2025-11-01','2025-12-31']) assert.equal(check({date,band:'B'}).rate,63.35);
  for (const band of ['','MD1','constructor']) assert.throws(()=>check({band}),/band/);
});

test('dated NERC orders support A–D through September but Band E depends on the dated evidence',()=>{
  for (const date of ['2026-01-01','2026-03-15','2026-05-31','2026-08-20','2026-09-30']) {
    for (const [band,rate] of Object.entries({A:209.50,B:63.35,C:51.79,D:33.95})) {
      const result=check({date,band});
      assert.equal(result.rate,rate,date+' Band '+band);
      assert.match(result.reference.source,/^https:\/\/nerc\.gov\.ng\/.+\.pdf#page=/i);
      assert.equal(result.reference.verified,'2026-12-03');
    }
  }
  for (const [date,rate] of [['2026-01-31',33.95],['2026-05-01',33.95],['2026-09-01',32.88]]) {
    assert.equal(check({date,band:'E'}).rate,rate);
  }
  const august=check({date:'2026-08-20',band:'E'});
  assert.equal(august.status,'unknown');
  assert.equal(august.rate,null);
});

test('a later receipt can be checked at its entered price without claiming an approved tariff',()=>{
  const result=check({mode:'manual',date:'2026-12-03',rate:'209.50',tax:'separate'});
  assert.equal(result.status,'aligned');
  assert.match(receiptVerdict(result),/entered/);
  assert.doesNotMatch(receiptVerdict(result),/approved/);
  const short=check({units:'39.00'});
  assert.match(receiptVerdict(short),/short by 1 kWh/);
  const text=shareReceiptVerdict(short,'https://powerlens.example','Illustrative receipt.');
  assert.match(text,/Illustrative receipt/);
  assert.doesNotMatch(text,/10,?000|2025-07-15|recovery|VAT|991\.50/);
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
