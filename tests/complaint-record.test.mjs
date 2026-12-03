import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import directory from '../dist/data/complaint-routes.mjs';
import {blankRecord, validatedEntry, checkRecord, takeReceiptDraft, saveRecord, chronological, complaintRoute, nextStep, recordText, savedKey, draftKey} from '../dist/complaint-record-model.mjs';

const entry = (date,kind,note) => ({date, kind, channel:'Customer desk',note});
function memoryStore() {
  const data = new Map();
  return {getItem:key=>data.get(key) ?? null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}

test('reviewed route data has the exact operators for every Atlas jurisdiction',()=>{
  const atlas = JSON.parse(readFileSync(new URL('../dist/data/atlas-states.json',import.meta.url)));
  assert.equal(Object.keys(directory.states).length,37);
  for (const state of atlas.states) {
    const place = directory.states[state.id];
    assert.deepEqual(place.suppliers.map(key=>directory.suppliers[key].label),state.distributors);
    assert.ok(place.source.startsWith('https://'));
  }
  assert.deepEqual(directory.states.lagos.suppliers,['eko','ikeja']);
  assert.ok(directory.states.abia.suppliers.includes('aba-power'));
  assert.equal(directory.states.fct.scope,'federal');
});

test('only a selected operator gets a contact link, including within shared service territories',()=>{
  const record = {...blankRecord(),state:'lagos'};
  assert.ok(!complaintRoute(record).links.some(([name])=>name.includes('customer care')));
  const selected = complaintRoute({...record,supplier:'eko'});
  assert.deepEqual(selected.links[0],['Eko DisCo customer care',directory.suppliers.eko.contact]);
  assert.ok(!selected.links.some(([name])=>name.includes('Ikeja')));
  assert.throws(()=>checkRecord({...record,supplier:'abuja'}));
  const other = complaintRoute({...record,supplier:'other'});
  assert.ok(other.first.includes('printed on your bill'));
  assert.ok(!other.links.some(([name])=>name.includes('customer care')));
});

test('uncertain handovers and missing regulator channels retain the source and fallback',()=>{
  const record = blankRecord();
  const akwa = complaintRoute({...record,state:'akwa-ibom'});
  assert.equal(directory.states['akwa-ibom'].scope,'transition');
  assert.match(akwa.next,/still in progress.*until it is complete/);
  assert.ok(akwa.contacts.includes('Transfer order in effect; completion due by 17 February 2027'));
  assert.ok(akwa.links.some(([name,url])=>name==='Find a NERC forum office' && url===directory.states.fct.contact));
  assert.ok(!akwa.links.some(([name])=>name==='Regulator contact'));
  assert.ok(!/8\(f\)|February 2026|unresolved completion|reglerservices/.test(JSON.stringify(akwa)));
  const edo = complaintRoute({...record,state:'edo'});
  assert.ok(edo.links.some(([name])=>name==='NERC state regulator directory'));
  assert.ok(edo.contacts.some(note=>note.includes('no public contact')));
  assert.ok(complaintRoute({...record,state:'fct'}).next.includes('NERC forum'));
});

test('state-licensed companies and supplier cautions sit with the first step, on screen and in print',()=>{
  const record = blankRecord();
  const licensed = Object.values(directory.states).filter(place=>place.licensees.length);
  assert.equal(licensed.length,15);
  assert.ok(Object.values(directory.states).every(place=>Array.isArray(place.licensees)));
  const lagos = complaintRoute({...record,state:'lagos'});
  assert.deepEqual(lagos.notes,['NERC lists Excel Electricity Distribution Limited and IE Energy Lagos Limited as the state-licensed distributors in Lagos. If your bill carries one of these names and gives another contact, use the contact on your bill.']);
  assert.ok(lagos.links.some(([name,url])=>name==='Source for state-licensed companies' && url===directory.licensees_source));
  assert.match(complaintRoute({...record,state:'enugu'}).notes[0],/^NERC lists Main Power Electricity Distribution Limited as the state-licensed distributor in Enugu\. If your bill carries this name /);
  const kano = complaintRoute({...record,state:'kano',supplier:'kano'});
  assert.deepEqual(kano.notes,[]);
  assert.ok(!kano.links.some(([name])=>name.includes('state-licensed')));
  assert.deepEqual(complaintRoute(record).notes,[]);

  const caution = directory.suppliers['port-harcourt'].contact_note;
  assert.match(caution,/0700 2255 7433/);
  assert.deepEqual(complaintRoute({...record,state:'rivers',supplier:'port-harcourt'}).notes,[caution]);
  assert.deepEqual(complaintRoute({...record,state:'rivers'}).notes,[]);
  const bayelsa = complaintRoute({...record,state:'bayelsa',supplier:'port-harcourt'});
  assert.equal(bayelsa.notes.length,2);
  assert.equal(bayelsa.notes[1],caution);
  assert.deepEqual(bayelsa.links[0],['Port Harcourt DisCo customer care','https://phed.com.ng/contact/']);
  for (const supplier of Object.values(directory.suppliers)) assert.ok(!/career|faq/i.test(supplier.contact),supplier.label);

  const print = recordText({...record,state:'bayelsa',supplier:'port-harcourt'},'2026-12-03');
  const lines = print.split('\n');
  assert.deepEqual(lines.slice(lines.indexOf(bayelsa.first),lines.indexOf(bayelsa.first)+4),[bayelsa.first,...bayelsa.notes,bayelsa.next]);
  assert.ok(print.includes('Source for state-licensed companies — ' + directory.licensees_source));
});

test('temporary receipt draft is consumed once, including when it is malformed; local save is untouched',()=>{
  const store = memoryStore();
  const saved = saveRecord(store,{...blankRecord(),question:'A previous complaint'},null);
  store.setItem(draftKey,JSON.stringify({state:'fct',supplier:'abuja',question:'  Explain the credited units.  ',token:'excluded'}));
  const draft = takeReceiptDraft(store);
  assert.equal(draft.question,'Explain the credited units.');
  assert.equal(draft.issue,'prepaid');
  assert.ok(!Object.hasOwn(draft,'token'));
  assert.equal(takeReceiptDraft(store),null);
  assert.equal(store.getItem(savedKey),saved);
  for (const [state,supplier] of [['nasarawa','abuja'],['lagos','eko'],['ogun',''],['bayelsa','other']]) {
    store.setItem(draftKey,JSON.stringify({state,supplier,question:'Please check these units.'}));
    const received=takeReceiptDraft(store);
    assert.equal(received.state,state);
    assert.equal(received.supplier,supplier);
  }
  for (const raw of ['{',JSON.stringify({question:'wrong supplier for location',state:'lagos',supplier:'abuja'})]) {
    store.setItem(draftKey,raw);
    assert.equal(takeReceiptDraft(store),null);
    assert.equal(store.getItem(draftKey),null);
  }
});

test('saved data and exports preserve a zero amount, multiline question, references and dated replies',()=>{
  const record = {...blankRecord(),state:'abia',supplier:'aba-power',reference:'CR-42',amount:'0.00',
    question:'Which charge applies?\nPlease explain the reading.',entries:[
      entry('2026-12-03','reply','Reply received.'),entry('2026-12-01','contact','Visited.'),entry('2026-12-03','resolved','Credit applied.')]};
  assert.deepEqual(chronological(record.entries).map(row=>row.index),[1,0,2]);
  const copy = recordText(checkRecord(record),'2026-12-04');
  for (const value of ['Prepared 2026-12-04','₦0.00','CR-42','Credit applied.',directory.suppliers['aba-power'].contact]) assert.ok(copy.includes(value));
  assert.ok(copy.indexOf('Visited.') < copy.indexOf('Reply received.'));
  assert.ok(nextStep(record).includes('resolved'));
});

test('rejects invalid amounts, malformed dates, and concurrent writes without replacing the device copy',()=>{
  for (const amount of ['-21','1,2','200.999']) assert.throws(()=>checkRecord({...blankRecord(),amount}));
  assert.doesNotThrow(()=>checkRecord({...blankRecord(),amount:'1,500.01'}));
  assert.throws(()=>validatedEntry(entry('2026-02-30','reply','Reply')));
  assert.throws(()=>validatedEntry(entry('2026-12-03','bad','Reply')));
  assert.throws(()=>validatedEntry(entry('2026-12-03','reply',' ')));
  const storage = memoryStore();
  const first = saveRecord(storage,blankRecord(),null);
  const second = saveRecord(storage,{...blankRecord(),question:'Changed in tab two'},first);
  assert.throws(()=>saveRecord(storage,{...blankRecord(),question:'Conflicting edit'},first),/another tab/);
  assert.equal(storage.getItem(savedKey),second);
});

test('directory, distributor profiles and all state profiles link to the printable record',()=>{
  for (const file of ['regulators.html','distributors/abuja.html',...Object.keys(directory.states).map(s=>'states/'+s+'.html')]) {
    const html = readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
    assert.ok(html.includes('href="/complaint-record.html"'),file);
  }
});

test('Ogun printed complaint records give the state order and the later federal statement',()=>{
  const record = {...blankRecord(),state:'ogun',supplier:'ibadan'};
  const print = recordText(record,'2026-12-03');
  assert.match(print,/Report the issue to Ibadan DisCo customer care/);
  assert.match(print,/2 November 2026/);
  assert.match(print,/1 December 2026/);
  for (const {text,url} of directory.states.ogun.complaint_evidence) {
    assert.ok(print.includes(text));
    assert.ok(print.includes(url));
  }
});
