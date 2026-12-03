import test from 'node:test';
import assert from 'node:assert/strict';
import {fuelShift,supplyBands,dateWarning,tariffSource,referenceMonth} from '../dist/trader-fuel.mjs';
import {planWindow} from '../dist/service-window-model.mjs';
import {tariffReference,verifiedCoverageEnd} from '../dist/receipt-check-model.mjs';
import {compare,defaults} from '../dist/market-options-model.mjs';
import {plannerLink,readPlanner} from '../dist/cost-per-sale-model.mjs';

const fixture = (from,until,equipment=['barber'])=>({from,until,equipment});
const spend = {mode:'spend',spend:'4800',run:'6'};
const volume = {mode:'volume',price:'1200',litres:'0.75'};
for (const [label, input, target, expected] of [
  ['daily spend over a four-hour shift',spend,fixture(16,20),3200],
  ['daily spend over a five-hour overnight shift',spend,fixture(22,3),4000],
  ['measured fuel in four hours',volume,fixture(16,20),3600],
  ['measured fuel during a full day',volume,fixture(6,6),21600],
  ['fractional recorded runtime',{...spend,spend:3000,run:2.5},fixture(21,1),4800]
]) test(label,()=>{
  const rows=planWindow(target).results.grid.rows;
  const r=fuelShift(input,rows);
  assert.equal(Math.round(r.dailyCost),expected);
  assert.equal(r.full,null);
});
test('capacity and cost per haircut handoff use the same overnight schedule',()=>{
  const target=fixture(22,2);
  const rows=planWindow(target).results.grid.rows;
  const tooSmall=fuelShift({...spend,kw:.25},rows);
  assert.equal(tooSmall.full,0);
  const rated=fuelShift({...spend,kw:.55},rows);
  assert.equal(rated.full,4);
  const handoff=readPlanner(new URL(plannerLink('petrol',rated,target),'https://example.org').hash);
  assert.equal(handoff.cost,3200);
  assert.equal(handoff.trade,'barber');
  assert.match(handoff.note,/petrol.*next day/);
});
test('daily market schedule uses hours with demand, rejects invalid rates and runtime',()=>{
  assert.equal(fuelShift(volume,compare().grid.hours).dailyCost,21600);
  const rows=[{demand:1},{demand:0},{demand:2}];
  assert.equal(fuelShift(volume,rows).dailyCost,1800);
  for(const input of [{...spend,run:0},{...spend,run:25},{...volume,price:''},{...volume,litres:-1},{...spend,kw:'NaN'}]) {
    assert.throws(()=>fuelShift(input,rows),RangeError);
  }
});
test('prices and service commitment are paired; missing equipment quotes cannot become zero-cost power',()=>{
  assert.deepEqual(supplyBands.A,{tariff:209.5,duration:20});
  assert.deepEqual(supplyBands.B,{tariff:63.35,duration:16});
  const signed = tariffReference(verifiedCoverageEnd);
  assert.equal(tariffSource,signed.source);
  assert.equal(referenceMonth,verifiedCoverageEnd.slice(0,7));
  assert.deepEqual(supplyBands.E,{tariff:signed.rates.E,duration:4});
  assert.equal(dateWarning('2025-12',Date.UTC(2026,11,3)),true);
  assert.equal(dateWarning('2026-09',Date.UTC(2026,11,3)),true);
  assert.equal(dateWarning('2026-09',Date.UTC(2026,9,1)),false);
  assert.equal(defaults.duration,supplyBands.A.duration);
  assert.equal(compare().solar.market,null);
  assert.equal(compare().diesel.market,null);
  assert.equal(compare({fuel:1200,genPrice:0}).diesel.market>0,true);
});
test('recorded petrol cost per haircut remains usable with an unknown output rating',()=>{
  const target=fixture(22,2);
  const r=fuelShift(spend,planWindow(target).results.grid.rows);
  const transfer=readPlanner(new URL(plannerLink('petrol',r,target),'https://example.org').hash);
  assert.equal(transfer.cost,3200);
  assert.match(transfer.note,/coverage unverified/);
});
test('fuel controls switch modes and clear stale share and handoff links after an invalid edit',async()=>{
  const {mountPetrol}=await import('../dist/trader-fuel-ui.mjs');
  const elements=new Map();
  const select=key => {
    if(!elements.has(key)) elements.set(key,Object.assign(new EventTarget(),{value:'',hidden:false}));
    return elements.get(key);
  };
  const f=name=>select('[data-fuel="'+name+'"]');
  const panel={hidden:true,querySelector:select};
  const saved=globalThis.location;
  globalThis.location={origin:'https://example.org',pathname:'/service-window.html'};
  try {
    const target=fixture(22,2);
    f('mode').value='spend';f('spend').value='4800';f('run').value='6';
    const app=mountPetrol(panel);
    app.update(planWindow(target).results.grid.rows,target);
    assert.equal(panel.hidden,false);
    assert.equal(f('share').hidden,false);
    assert.equal(f('sale').hidden,false);
    assert.match(f('result').textContent,/₦3,200/);
    assert.equal(select('[data-mode="volume"]').disabled,true);
    f('mode').value='volume';
    select('form').dispatchEvent(new Event('change'));
    assert.equal(f('share').hidden,true);
    assert.equal(f('sale').hidden,true);
    f('price').value='1200';f('litres').value='.75';
    select('form').dispatchEvent(new Event('input'));
    assert.match(f('result').textContent,/₦3,600/);
    assert.equal(select('[data-mode="spend"]').disabled,true);
    assert.match(decodeURIComponent(f('share').href),/example\.org\/service-window\.html/);
    app.clear();
    assert.equal(f('share').hidden,true);
  } finally {
    if(saved===undefined) delete globalThis.location;else globalThis.location=saved;
  }
});
