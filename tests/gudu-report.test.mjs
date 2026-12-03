import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {codes, newPilot, checkPilot, checkReview, revisedConsent, makeReview, reportMarkup, emptyCase} from '../dist/gudu-report-model.mjs';
import {publish} from '../scripts/publish-gudu-report.mjs';
import {importWeek, newWeek, exportWeek} from '../dist/gudu-week-model.mjs';

const start = '2026-01-12', second = '2026-01-13';
const full = {windowHours:8,gridHours:2,openHours:6,generatorNaira:100,basis:'receipt'};
const partial = {windowHours:null,gridHours:null,openHours:0,generatorNaira:null,basis:''};
function pilot() {
  const p = newPilot(start);
  for (const code of codes) p.cases[code].enrolled = true;
  p.cases.A.figures = true;
  p.cases.A.days[start] = {...full};
  p.cases.A.days[second] = {...partial};
  p.cases.B.days[start] = {...full,generatorNaira:20000};
  p.cases.B.words = true; p.cases.B.quote = '<The lights went out>';
  return p;
}
test('consenting totals distinguish observed zero, estimate, missing, partial and withheld case',()=>{
  const p = pilot(), review = makeReview(p);
  assert.equal(review.contributors,1); assert.equal(review.observed,2); assert.equal(review.complete,1);
  assert.deepEqual(review.open,{total:6,days:2});
  assert.deepEqual(review.receipt,{total:100,days:1});
  assert.deepEqual(review.estimate,{total:0,days:0});
  assert.deepEqual(review.accounts,['<The lights went out>']);
  const html = reportMarkup(review);
  assert.match(html,/5 have no recorded figures/);
  assert.match(html,/&lt;The lights went out&gt;/);
  assert.doesNotMatch(html,/20000|Case A|<The lights/);
  p.cases.A.days[second] = {...partial, generatorNaira:0, basis:'estimate'};
  assert.deepEqual(makeReview(p).estimate,{total:0,days:1});
});
test('workbook rejects unidentified fields, unenrolled records, invalid measurements, unsupported money and dates',()=>{
  for (const change of [
    p=>p.cases.B.name='name',p=>p.cases.A.enrolled=false,p=>p.cases.B.words=false,
    p=>p.cases.A.days[start].gridHours=8.5,p=>p.cases.A.days[start].openHours=-1,
    p=>p.cases.A.days[start].generatorNaira=1.001,p=>p.cases.A.days[start].basis='',
    p=>p.cases.A.days['2026-02-12']=full,p=>p.cases.B.quote='Contact a@b.ng',
    p=>p.cases.B.quote='Call 080 123 45678'
  ]) { const p=pilot(); change(p); assert.throws(()=>checkPilot(p)); }
  const p=pilot(); p.cases.E = emptyCase();
  assert.throws(()=>makeReview(p),/five/);
});
test('revised week figures and exact quotation need fresh, independent approval',()=>{
  const p=pilot(), old={...p.cases.A,words:true,quote:'Original.'};
  const input={figures:true,words:true,quote:'Original.',wordsReconfirmed:false,figuresReconfirmed:false};
  assert.equal(revisedConsent(old,start,full,input).figures,true);
  assert.equal(revisedConsent(old,start,{...full,gridHours:1},input).figures,false);
  assert.equal(revisedConsent(old,start,null,input).figures,false);
  assert.equal(revisedConsent(old,start,null,input).words,true);
  assert.equal(revisedConsent(old,start,{...full,gridHours:1},{...input,figuresReconfirmed:true}).figures,true);
  assert.throws(()=>revisedConsent(old,start,full,{...input,quote:'New.'}),/fresh permission/);
  assert.throws(()=>revisedConsent(old,start,full,{...input,words:false,quote:'New.'}),/fresh permission/);
  assert.deepEqual(revisedConsent(old,start,full,{...input,quote:'New.',wordsReconfirmed:true}),{quote:'New.',figures:true,words:true});
  assert.deepEqual(revisedConsent(old,start,full,{...input,words:false}),{quote:'',figures:true,words:false});
});
test('withdrawal erases rows and words; a fresh participant must restore the five-person intake',()=>{
  const p=pilot(); p.cases.B=emptyCase();
  assert.deepEqual(p.cases.B.days,{}); assert.equal(p.cases.B.quote,''); assert.throws(()=>makeReview(p));
  p.cases.B.enrolled=true; assert.deepEqual(makeReview(p).accounts,[]);
});
test('release validation rejects inconsistent coverage and totals, private inputs and hidden fields',()=>{
  const p=pilot(); delete p.cases.A.days[second];
  const packet=makeReview(p);
  for (const update of [r=>r.complete=0,r=>r.grid.total=24,r=>r.open.total=24,r=>r.receipt.days=0,
    r=>r.estimate={days:1,total:200},r=>r.contributors=6,r=>r.emails=[],r=>r.grid.name='x'])
    { const copy=structuredClone(packet); update(copy); assert.throws(()=>checkReview(copy)); }
  assert.throws(()=>checkReview(p)); assert.throws(()=>checkPilot(packet));
  const diary = exportWeek(newWeek(start)); assert.equal(importWeek(diary).start,start);
  assert.throws(()=>checkPilot(diary)); assert.throws(()=>importWeek(p));
});
test('only an approved, elapsed week replaces the public edition; markup remains escaped',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'gudu-test-'));
  try {
    const file=join(dir,'packet.json'), page=join(dir,'report.html');
    const source='opening<!-- GUDU_EDITION_START -->Awaiting fieldwork<!-- GUDU_EDITION_END -->ending';
    await writeFile(file,JSON.stringify(makeReview(pilot()))); await writeFile(page,source);
    await assert.rejects(publish(file,page,false,'2026-01-19'),/approve/);
    await assert.rejects(publish(file,page,true,'2026-01-18'),/ended/);
    assert.equal(await readFile(page,'utf8'),source);
    await publish(file,page,true,'2026-01-19');
    const saved=await readFile(page,'utf8');
    assert.match(saved,/opening<!-- GUDU_EDITION_START -->/); assert.match(saved,/GUDU_EDITION_END -->ending/);
    assert.match(saved,/Field report · reviewed for publication/); assert.doesNotMatch(saved,/Awaiting fieldwork/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
