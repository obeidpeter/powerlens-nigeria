import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {headlineCases, verdicts} from '../dist/headline-cases.mjs';

const dist = new URL('../dist/', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path,dist),'utf8'));

test('the headline edition exposes every case, clue and verdict in the static reading view',async()=>{
  const html=await readFile(new URL('headlines.html',dist),'utf8');
  const ids=new Set(headlineCases.map(item=>item.id));
  assert.equal(ids.size,headlineCases.length);
  assert.deepEqual(new Set(headlineCases.map(item=>item.verdict)),new Set(Object.keys(verdicts)));
  for(const item of headlineCases){
    assert.equal(item.claims.length,2);
    assert.equal(item.origins.length,2);
    assert.deepEqual(item.clues.map(x=>x[0]),['Dates','Place','Units and denominator']);
    assert.ok(item.sources.length>=2);
    for(const [,a,b] of item.clues) assert.ok(a.length&&b.length);
    assert.ok(html.includes('href="#'+item.id+'"'));
    assert.ok(html.includes('id="'+item.id+'"'));
    for(const text of [item.finding,item.reason,...item.claims]) assert.ok(html.includes(text));
    for(const [label] of item.sources) assert.ok(html.includes(label));
  }
  assert.equal(html.match(/<details class="headline-answer">/g).length,headlineCases.length);
});

test('official comparisons match the pinned chart edition and the example is clearly labelled',async()=>{
  const bundle=await json('data/chart-editions/9608639bc9abbc2ef6d5.json');
  const series=id=>bundle.series.find(s=>s.id===id);
  const meters=headlineCases.find(item=>item.id==='meters');
  for(const p of series('metering').points.filter(p=>['2026-09','2026-10'].includes(p.period))) {
    assert.ok(meters.clues[2][1].includes(p.value+'%'));
  }
  assert.ok(meters.reason.includes((162455-144694).toLocaleString('en-US')));
  const generation=headlineCases.find(item=>item.id==='generation');
  const actual=series('generation-month').points.find(p=>p.period==='2026-10');
  assert.ok(generation.reason.includes(actual.value.toLocaleString('en-US')+' MW'));
  assert.equal(generation.verdict,'conflict');
  assert.equal(headlineCases.find(item=>item.id==='bayelsa').verdict,'missing');
  assert.match(headlineCases.find(item=>item.id==='market-week').basis,/fictional/i);
});
