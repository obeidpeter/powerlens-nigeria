import test from 'node:test';
import assert from 'node:assert/strict';
import {checkReceipt,example,julyNonMdRates,providerQuestion,receiptGuidance,receiptVerdict,shareReceiptVerdict} from '../dist/receipt-check-model.mjs';

const check = changes => checkReceipt({...example,...changes});

test('worked receipt reconciles in kobo with the 2025 July non-MD Band A row',()=>{
  const r=check({});
  assert.equal(r.remainder,8380);assert.equal(r.charged,8380);assert.equal(r.expected,40);assert.equal(r.gap,0);
  assert.equal(r.status,'aligned');assert.match(providerQuestion(r),/July 2025 NERC order, Band A non-MD/);
  assert.deepEqual(julyNonMdRates,{A:209.50,B:63.35,C:51.79,D:33.95,E:33.95});
});
test('verified rate is limited to a valid date and an explicitly supported class',()=>{
  for (const date of ['2025-07-32','']) assert.throws(()=>check({date}),/date/i);
  for (const date of ['2024-03-31','2027-01-01']) {
    const r=check({date,band:'A'});
    assert.equal(r.status,'unknown');
    assert.equal(r.rate,null);
    assert.equal(r.reference,null);
  }
  // Months outside the orders read one by one come from the nationwide tariff tables.
  for (const [date,rate] of [['2024-04-30',225],['2024-06-30',206.80],['2026-10-01',209.50],['2026-12-03',209.50]]) {
    const r=check({date,band:'A'});
    assert.equal(r.rate,rate,date);
    assert.match(r.reference.label,/^December 2026 NERC order NERC\/2026\/122, (historical )?Table 3$/);
    assert.match(r.reference.source,/AEDC_HOLDCO_YSS_December_2026_122\.pdf#page=7$/);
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

test('approved tariffs are restricted to the selected supplier, meter location and purchase date',()=>{
  for (const state of ['fct','nasarawa']) {
    for (const date of ['2025-07-15','2025-12-31','2026-01-10','2026-05-01','2026-09-30']) {
      const r=check({state,date});
      assert.equal(r.status,'aligned');
      assert.equal(r.state,state);
      assert.ok(r.reference.source);
      assert.ok(providerQuestion(r).includes(r.place));
    }
  }
  for (const [state,supplier] of [['kogi','abuja'],['niger','abuja'],['nasarawa','other'],['fct',''],['lagos','eko']]) {
    const r=check({state,supplier});
    assert.equal(r.rate,null);
    assert.equal(r.reference,null);
    assert.equal(r.status,'unknown');
    if (state==='lagos') assert.doesNotMatch(providerQuestion(r),/AEDC|Abuja/);
  }
  const manual=check({state:'lagos',supplier:'ikeja',mode:'manual',rate:'209.50',tax:'separate'});
  assert.equal(manual.status,'aligned');
  assert.match(providerQuestion(manual),/Ikeja Electric in Lagos/);
  assert.match(shareReceiptVerdict(manual,'https://powerlens.example'),/Lagos/);
  assert.doesNotMatch(shareReceiptVerdict(manual,'https://powerlens.example'),/Abuja|approved/);
  assert.throws(()=>check({state:''}),/meter is installed/);
  assert.throws(()=>check({state:'constructor'}),/meter is installed/);
  assert.throws(()=>check({state:'lagos',supplier:'abuja'}),/supplier/);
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

test('receipt guidance identifies the specific missing line while respecting confirmed zero and inclusive VAT',()=>{
  assert.deepEqual(receiptGuidance(check({})),[]);
  const items=receiptGuidance(check({vat:'',recovery:'0',other:'',complete:'yes'}));
  assert.ok(items.some(text=>text.startsWith('Look for VAT')));
  assert.ok(items.some(text=>text.startsWith('Ask for each other amount')));
  assert.ok(!items.some(text=>text.includes('previous debt')));
  assert.ok(items.some(text=>text.includes('₦0')));
  const inclusive=check({mode:'manual',tax:'included',rate:'225.2125',vat:'',complete:'yes'});
  assert.deepEqual(receiptGuidance(inclusive),[]);
  assert.doesNotMatch(providerQuestion(inclusive),/Amounts not identified: VAT/);
  assert.ok(receiptGuidance(check({complete:'unknown'}))[0].includes('statement accounts for all amounts'));
});

test('unverified period, conflicting historical Band E and zero units give different next steps',()=>{
  const late=check({date:'2027-01-23',band:'B'}),conflict=check({date:'2026-08-10',band:'E'});
  assert.ok(receiptGuidance(late).some(text=>text.includes('no verified Band B table for 2027-01-23')));
  assert.ok(receiptGuidance(conflict).some(text=>text.includes('conflicting Band E rates')));
  assert.match(receiptVerdict(conflict),/The published tables disagree for Band E in this month\. Use the price printed on your receipt or ask AEDC to confirm it\./);
  assert.match(providerQuestion(late),/Band B.*2027-01-23/);
  assert.match(providerQuestion(check({units:'39.00'})),/short by 1 kWh/);
  assert.ok(receiptGuidance(check({units:'0',mode:'unknown'})).some(text=>text.includes('zero credited units')));
  const exhausted=check({units:'0.00',recovery:'10000.00',vat:'0',other:'0'});
  assert.deepEqual(receiptGuidance(exhausted),[]);
});

test('fictional receipt annotations agree with the example and both complaint handoffs use a plain reader URL',async()=>{
  const {readFile}=await import('node:fs/promises');
  const html=await readFile(new URL('../dist/receipt-check.html',import.meta.url),'utf8');
  const receipt=html.match(/<figure class="receipt-paper"[\s\S]+?<\/figure>/)?.[0];
  assert.ok(receipt);
  for(const token of ['Fictional prepaid receipt','₦10,000.00','₦628.50','₦991.50','₦0.00','₦8,380.00','₦209.50/kWh','40.00 kWh'])assert.ok(receipt.includes(token), token);
  assert.match(html,/<a id="receipt-complaint" href="\/complaint-record\.html">/);
  assert.match(html,/<noscript>[\s\S]*?<a href="\/complaint-record\.html">/);
});

test('receipt lines expose their notes with ordinary links, select one at a time, and lead into the actual form',async t=>{
  const {readFile}=await import('node:fs/promises');
  const html=await readFile(new URL('../dist/receipt-check.html',import.meta.url),'utf8');
  const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>[match[1],new EventTarget()]));
  const lines=[...html.matchAll(/<a href="(#receipt-note-[a-z]+)" data-receipt-line="([a-z]+)"([^>]*)>/g)].map(match=>{
    const link=new EventTarget();
    link.hash=match[1];
    const attrs=new Map();
    if (match[3].includes('data-receipt-default')) attrs.set('data-receipt-default','');
    Object.assign(link,{
      setAttribute:(name,value)=>attrs.set(name,value), removeAttribute:name=>attrs.delete(name),
      hasAttribute:name=>attrs.has(name), getAttribute:name=>attrs.get(name)
    });
    assert.ok(ids.has(link.hash.slice(1)),'a real note exists when scripting is off');
    return link;
  });
  assert.deepEqual(lines.map(link=>link.hash),['#receipt-note-paid','#receipt-note-vat','#receipt-note-recovery','#receipt-note-energy','#receipt-note-units']);
  assert.match(html,/<a id="receipt-start"[^>]+href="#receipt-checker"/);
  let focused=false,scrolled=false;
  ids.get('receipt-demo').querySelectorAll=()=>lines;
  const form=ids.get('receipt-form');
  form.reset=()=>{};
  form.elements={mode:{value:'unknown'},band:{value:''},rate:{value:''},tax:{value:''},date:{value:''},
    state:{value:'',add(){},focus(){focused=true}},supplier:{value:'',replaceChildren(){},add(){}}};
  const oldOption=globalThis.Option;
  globalThis.Option=class {constructor(label,value){this.text=label;this.value=value;}};
  t.after(()=>{if(oldOption===undefined)delete globalThis.Option;else globalThis.Option=oldOption;});
  ids.get('receipt-checker').scrollIntoView=()=>{scrolled=true};
  const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  const originalLocation=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:id=>ids.get(id)}});
  Object.defineProperty(globalThis,'location',{configurable:true,value:{hash:''}});
  t.after(()=>{
    if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument);else delete globalThis.document;
    if(originalLocation)Object.defineProperty(globalThis,'location',originalLocation);else delete globalThis.location;
  });
  await import('../dist/receipt-check.mjs');
  function assertSelection(selected) {
    assert.deepEqual(lines.filter(link=>link.getAttribute('aria-current')==='true'),[selected]);
    for(const link of lines) assert.equal(ids.get(link.hash.slice(1)).hidden,link!==selected);
  }
  assertSelection(lines[3]);
  for(const link of lines) {
    link.dispatchEvent(new Event('click',{cancelable:true}));
    assertSelection(link);
  }
  ids.get('receipt-start').dispatchEvent(new Event('click',{cancelable:true}));
  assert.equal(scrolled,true);
  assert.equal(focused,true);
});
