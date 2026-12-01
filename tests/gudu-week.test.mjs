import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {readFieldReport,dates,newWeek,importWeek,exportWeek,mergeEntries,openSales,lagosTime,daySummary,exampleWeek} from '../dist/gudu-week-model.mjs';

const start='2026-12-01';
const event=(id,kind,at,extras={})=>({id,at:start+'T'+at,case:'A',kind,...extras});
test('Gudu diary validates local dates, week boundaries and observed outcomes',()=>{
  assert.equal(lagosTime(new Date('2026-12-01T23:30:00Z')),'2026-12-02T00:30');
  assert.equal(dates('2026-12-29')[6],'2027-01-04');
  assert.throws(()=>dates('2026-02-29'));
  const w=newWeek(start);
  assert.throws(()=>mergeEntries(w,[event('off','grid_off','24:05')]));
  assert.throws(()=>mergeEntries(w,[{...event('off','grid_off','16:15'),at:'2026-12-08T10:40'}]));
  assert.throws(()=>mergeEntries(w,[event('fuel','spending','17:00',{amount:-2,basis:'estimate'})]));
  assert.throws(()=>mergeEntries(w,[event('sale','sale_completed','17:00')]));
});
test('a delayed sale can be resolved once within its own anonymous case',()=>{
  const delayed=event('a1','sale_delayed','10:50'),later=event('a2','sale_completed','17:00',{ref:'a1'});
  let week=mergeEntries(newWeek(start),[delayed]);
  assert.equal(openSales(week.entries,'A',start+'T13:00')[0].id,'a1');
  assert.equal(openSales(week.entries,'A',start+'T09:00').length,0);
  assert.throws(()=>mergeEntries(week,[{...later,case:'B'}]));
  week=mergeEntries(week,[later]);
  assert.equal(openSales(week.entries,'A',start+'T18:00').length,0);
  assert.throws(()=>mergeEntries(week,[event('a3','sale_abandoned','18:30',{ref:'a1'})]));
});
test('dated observations count only closed outage intervals and separate spending from sales',()=>{
  const rows=[event('1','grid_off','09:15'),event('2','backup_on','09:20'),event('3','grid_on','10:10'),
    event('4','spending','14:00',{amount:1200,basis:'receipt'}),event('5','grid_off','17:15')];
  assert.deepEqual(daySummary(rows),{outageMinutes:55,spans:1,incomplete:true,completed:0,abandoned:0,spending:1200});
  assert.equal(daySummary([event('grid','grid_on','08:00')]).spans,0);
});
test('sample data, transcripts and recordings stay outside the private export',()=>{
  const sample=exampleWeek(),empty=newWeek(start);
  assert.equal(importWeek(exportWeek(sample)).entries.length,sample.entries.length);
  assert.equal(empty.entries.length,0);
  let week=mergeEntries(empty,[event('aa','grid_on','11:00')]);
  week.voices.A={file:new Blob(['private bytes']),text:'private transcript'};
  const data=exportWeek(week), restored=importWeek(data);
  assert.deepEqual(Object.keys(data),['format','start','entries']);assert.deepEqual(restored.voices,{});
  assert.equal(mergeEntries(week,restored.entries).entries.length,1);
  assert.throws(()=>mergeEntries(week,[{...restored.entries[0],kind:'grid_off'}]));
  assert.throws(()=>importWeek({...data,voices:{A:'private'}}));
  assert.throws(()=>importWeek({...data,entries:[{...data.entries[0],shopName:'Real Name'}]}));
});
test('offline diary serves its shell on connection failure but keeps responses from the sign-in gate',async()=>{
  const script=await readFile(new URL('../dist/gudu-week-sw.js',import.meta.url),'utf8');
  const origin='https://preview.invalid',listeners={},cached=new Map([['/gudu-week.html',new Response('diary shell')]]);
  let live,putCount=0;
  const context={URL,Request,Response,self:{location:{origin},addEventListener:(name,cb)=>listeners[name]=cb},
    caches:{open:async()=>({match:k=>cached.get(k),put:async()=>{putCount++;}})},
    fetch:async()=>{if(!live)throw TypeError('offline');return live;}};
  vm.runInNewContext(script,context);
  function read(path,method='GET'){
    let answer; listeners.fetch({request:new Request(origin+path,{method}),respondWith:p=>{answer=p;}}); return answer;
  }
  assert.equal(await (await read('/gudu-week.html?visit=1')).text(),'diary shell');
  assert.equal(read('/corrections/review'),undefined);
  assert.equal(read('/gudu-week.html','POST'),undefined);
  live=new Response('sign in',{status:403});
  assert.equal((await read('/gudu-week.html')).status,403);
  assert.equal(putCount,0);
});

test('reported replay accepts reviewed consented cases and requires separate permission for audio',async()=>{
  const empty=JSON.parse(await readFile(new URL('../dist/data/gudu-field-week.json',import.meta.url),'utf8'));
  assert.equal(readFieldReport(empty),null);
  const item={code:'B',consentToPublishEntries:true,entries:[{...event('b1','grid_off','08:15'),case:'B'}]};
  const report={format:'powerlens-gudu-fieldweek-v1',status:'published',reviewed:true,start,cases:[item]};
  assert.deepEqual(readFieldReport(report).approvedCases,['B']);
  const record={src:'/media/gudu/case-b.mp3',text:'Fixture transcript.',consentToPublishAudio:true};
  assert.equal(readFieldReport({...report,cases:[{...item,audio:record}]}).voices.B.src,record.src);
  assert.throws(()=>readFieldReport({...report,reviewed:false}));
  assert.throws(()=>readFieldReport({...report,cases:[{...item,consentToPublishEntries:false}]}));
  assert.throws(()=>readFieldReport({...report,cases:[{...item,audio:{...record,consentToPublishAudio:false}}]}));
  assert.throws(()=>readFieldReport({...report,cases:[{...item,audio:{...record,src:'https://external.invalid/clip'}}]}));
  assert.throws(()=>readFieldReport(exportWeek(exampleWeek())));
});
