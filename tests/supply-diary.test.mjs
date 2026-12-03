import test from 'node:test';
import assert from 'node:assert/strict';
import {bandHours} from '../dist/service-bands.mjs';
import {supplyBands} from '../dist/trader-fuel.mjs';
import {newDiary, checkDiary, addChange, setTotal, removeEntry, currentState, daySummaries, review, verdict, hoursText,
  recordText, complaintQuestion, toCSV, exportDiary, importDiary, saveDiary, loadDiary, exampleDiary, lagosNow, storageKey, maxEntries} from '../dist/supply-diary-model.mjs';
import {takeReceiptDraft, draftKey, draftOrigin} from '../dist/complaint-record-model.mjs';

const now = '2026-12-03T12:00';
function diaryWith(pairs, base = newDiary()) {
  return pairs.reduce((diary,[kind,at]) => addChange(diary,kind,at,now),base);
}
function memoryStore() {
  const data = new Map();
  return {getItem:key=>data.get(key) ?? null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}

test('band minimums have one home and match the planners',()=>{
  assert.deepEqual({...bandHours},{A:20,B:16,C:12,D:8,E:4});
  for (const [band,hours] of Object.entries(bandHours)) assert.equal(supplyBands[band].duration,hours);
});

test('wall time is West Africa Time whatever the device zone',()=>{
  assert.equal(lagosNow(new Date('2026-12-03T23:30:00Z')),'2026-12-04T00:30');
});

test('a day counts only when the diary covers it from midnight to midnight',()=>{
  const diary = diaryWith([['off','2026-11-30T22:00'],['on','2026-12-01T06:00'],['off','2026-12-01T18:30'],['on','2026-12-02T07:15']]);
  const days = daySummaries(diary);
  assert.deepEqual(days.map(day=>[day.date,day.on,day.off,day.complete]),[
    ['2026-11-30',0,120,false],['2026-12-01',750,690,true],['2026-12-02',0,435,false]]);
  assert.equal(days[1].hours,12.5);
  assert.equal(days[0].unknown,1320);
  // Time after the latest entry is not counted until the reader confirms it.
  const confirmed = addChange(diary,'on','2026-12-03T00:00',now);
  assert.deepEqual(daySummaries(confirmed).map(day=>[day.date,day.on,day.complete]).slice(2),[['2026-12-02',1005,true],['2026-12-03',0,false]]);
});

test('a gap marked as not recorded keeps a day out of the average',()=>{
  const diary = diaryWith([['on','2026-11-30T20:00'],['unknown','2026-12-01T09:00'],['off','2026-12-01T15:00'],['off','2026-12-02T00:30']]);
  const [,day] = daySummaries(diary);
  assert.deepEqual([day.on,day.off,day.unknown,day.complete],[540,540,360,false]);
  assert.equal(review(diary).counted,0);
});

test('a day total replaces the timeline for that date and counts as a full day',()=>{
  let diary = diaryWith([['on','2026-12-01T10:00'],['off','2026-12-01T12:00']]);
  diary = setTotal(diary,'2026-12-01','14.5',now);
  diary = setTotal(diary,'2026-11-28',9,now);
  assert.deepEqual(daySummaries(diary).map(day=>[day.date,day.hours,day.basis,day.complete]),[
    ['2026-11-28',9,'total',true],['2026-12-01',14.5,'total',true]]);
  diary = setTotal(diary,'2026-12-01',16,now);
  assert.equal(diary.entries.filter(entry=>entry.kind==='total').length,2);
  assert.equal(daySummaries(diary)[1].hours,16);
  for (const bad of ['', 'abc', -1, 24.5]) assert.throws(()=>setTotal(diary,'2026-12-01',bad,now),/0 to 24/);
  assert.throws(()=>setTotal(diary,'2026-12-04',5,now),/not happened/);
});

test('entries are validated, replaced at the same minute and never dated in the future',()=>{
  let diary = diaryWith([['on','2026-12-01T10:00']]);
  diary = addChange(diary,'off','2026-12-01T10:00',now);
  assert.deepEqual(diary.entries.map(entry=>[entry.kind,entry.at]),[['off','2026-12-01T10:00']]);
  assert.throws(()=>addChange(diary,'on','2026-12-03T12:02',now),/future/);
  assert.throws(()=>addChange(diary,'on','2026-02-30T10:00',now),/valid date and time/);
  assert.throws(()=>addChange(diary,'maybe','2026-12-01T11:00',now),/on or off/);
  assert.deepEqual(removeEntry(diary,diary.entries[0].id).entries,[]);
  assert.equal(currentState(newDiary()),null);
  const state = currentState(diaryWith([['on','2026-12-01T10:00'],['on','2026-12-01T22:00'],['on','2026-12-02T07:00']]));
  assert.deepEqual(state,{kind:'on',since:'2026-12-01T10:00',confirmed:'2026-12-02T07:00'});
});

test('the review averages the latest seven fully recorded days against the band',()=>{
  const example = exampleDiary();
  const result = review(example);
  assert.equal(result.minimum,20);
  assert.equal(result.counted,8);
  assert.equal(result.week.counted,7);
  assert.deepEqual([result.week.from,result.week.until],['2026-11-03','2026-11-09']);
  const manual = result.days.filter(day=>day.complete).slice(-7).reduce((sum,day)=>sum+day.on,0)/7/60;
  assert.ok(Math.abs(result.week.average-manual)<1e-9);
  assert.equal(result.status,'short');
  assert.ok(Math.abs(result.week.shortfall-(20-manual))<1e-9);
  assert.equal(result.below,8);
  assert.deepEqual(result.run.longest,{length:8,from:'2026-11-02',until:'2026-11-09'});
  assert.equal(result.run.current.length,8);
  assert.deepEqual(result.months.map(month=>[month.month,month.counted]),[['2026-11',8]]);
  assert.match(verdict(result),/Band A commits at least 20 hours, so this record is \d+ h(?: \d+ min)? a day short\.$/);
  // The same record meets Band C.
  const bandC = review({...example,band:'C'});
  assert.equal(bandC.status,'meets');
  assert.equal(bandC.below,2);
  assert.deepEqual(bandC.run,{longest:{length:1,from:'2026-11-04',until:'2026-11-04'},current:{length:0}});
  assert.match(verdict(bandC),/meets the 12-hour minimum for Band C/);
  // Without a band the diary reports the average and asks for the band.
  const none = review({...example,band:''});
  assert.equal(none.minimum,null);
  assert.equal(none.run,null);
  assert.match(verdict(none),/Choose your band/);
});

test('fewer than three full days is reported as still collecting; a gap ends a run',()=>{
  let diary = {...newDiary(),band:'B'};
  diary = setTotal(diary,'2026-11-20',10,now);
  diary = setTotal(diary,'2026-11-21',11,now);
  assert.equal(review(diary).status,'collecting');
  assert.match(verdict(review(diary)),/Record at least three full days/);
  diary = setTotal(diary,'2026-11-23',9,now);
  diary = setTotal(diary,'2026-11-24',17,now);
  diary = setTotal(diary,'2026-11-25',8,now);
  const result = review(diary);
  assert.equal(result.status,'short');
  assert.deepEqual(result.run.longest,{length:2,from:'2026-11-20',until:'2026-11-21'});
  assert.deepEqual(result.run.current,{length:1,from:'2026-11-25',until:'2026-11-25'});
  assert.equal(result.below,4);
  assert.equal(verdict(review(newDiary())),'No entries yet. Record the next time the light comes on or goes off.');
  assert.match(verdict(review(diaryWith([['on','2026-12-01T10:00']]))),/Keep recording/);
});

test('hours are written as hours and minutes',()=>{
  assert.equal(hoursText(13.5),'13 h 30 min');
  assert.equal(hoursText(20),'20 h');
  assert.equal(hoursText(0.999),'1 h');
});

test('the shareable record and CSV carry figures and no account details',()=>{
  const example = exampleDiary();
  const text = recordText(example,'2026-12-03');
  assert.match(text,/^PowerLens Nigeria \| Supply-hours record\nPrepared 3 December 2026/);
  assert.ok(text.includes('Place: Federal Capital Territory (Abuja)'));
  assert.ok(text.includes('Supplier on bill: Abuja DisCo'));
  assert.ok(text.includes('Service band on bill: Band A (at least 20 hours a day)'));
  assert.ok(text.includes('Longest run below the minimum: 8 days, 2 November 2026 to 9 November 2026.'));
  assert.ok(text.includes('8 days of 8 fully recorded were below the minimum.'));
  assert.ok(text.includes('one customer’s record at one address'));
  const csv = toCSV(example).trim().split('\n');
  assert.equal(csv[0],'date,hours_with_light,hours_without_light,hours_not_recorded,basis');
  assert.equal(csv.length,11);
  assert.match(csv[2],/^2026-11-02,\d+\.\d\d,\d+\.\d\d,0\.00,timeline$/);
  const total = toCSV(setTotal(newDiary(),'2026-11-20',6,now)).trim().split('\n')[1];
  assert.equal(total,'2026-11-20,6.00,18.00,0.00,day total entered');
});

test('a shortfall becomes a complaint question; a record that meets the band does not',()=>{
  const example = exampleDiary();
  const question = complaintQuestion(example);
  assert.match(question,/^My bill places me on Band A with Abuja DisCo in Federal Capital Territory \(Abuja\)\./);
  assert.match(question,/against the 20 hours committed for Band A\./);
  assert.match(question,/8 days in a row, 2 November 2026 to 9 November 2026\./);
  assert.match(question,/Please confirm the feeder my account is on/);
  assert.equal(complaintQuestion({...example,band:'C'}),'');
  assert.equal(complaintQuestion(newDiary()),'');
  // The complaint record opens the question under the service-band issue.
  const store = memoryStore();
  store.setItem(draftKey,JSON.stringify({question,state:example.state,supplier:example.supplier,issue:'band',origin:'diary'}));
  const record = takeReceiptDraft(store);
  assert.equal(record.issue,'band');
  assert.equal(record.question,question);
  assert.equal(draftOrigin(record),'supply diary');
  assert.equal(store.getItem(draftKey),null);
});

test('backups round-trip, drop unknown fields and reject damaged files',()=>{
  const example = exampleDiary();
  const copy = importDiary(exportDiary(example));
  assert.deepEqual(copy,example);
  assert.deepEqual(Object.keys(checkDiary({...example,meter:'12345',entries:[{id:'a1',kind:'on',at:'2026-12-01T10:00',note:'x'}]}).entries[0]),['id','kind','at']);
  assert.ok(!('meter' in checkDiary({...example,meter:'12345'})));
  for (const bad of ['not json','{}','{"format":"powerlens-supply-diary-v1","entries":"x"}']) assert.throws(()=>importDiary(bad),/supply diary backup/);
  assert.throws(()=>checkDiary({...example,band:'F'}),/A to E/);
  assert.throws(()=>checkDiary({...example,state:'atlantis'}),/state in the directory/);
  assert.throws(()=>checkDiary({...example,state:'lagos',supplier:'abuja'}),/supplier on your bill/);
  assert.throws(()=>checkDiary({...newDiary(),entries:[{id:'a',kind:'on',at:'2026-12-01T10:00'},{id:'b',kind:'off',at:'2026-12-01T10:00'}]}),/same moment/);
  assert.throws(()=>checkDiary({...newDiary(),entries:Array.from({length:maxEntries+1},(_,i)=>({id:'e'+i,kind:'on',at:'2026-12-01T10:00'}))}),/too large/);
  const store = memoryStore();
  assert.deepEqual(loadDiary(store),newDiary());
  saveDiary(store,example);
  assert.deepEqual(loadDiary(store),example);
  assert.ok(store.getItem(storageKey).startsWith('{"format":"powerlens-supply-diary-v1"'));
});
