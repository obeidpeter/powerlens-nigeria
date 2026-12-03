import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compare,defaults,fromQuery,toQuery} from '../dist/market-options-model.mjs';

const near = (a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
test('identical loads, dated worked example and precise cost sharing',()=>{
  const r=compare();
  near(r.grid.demand,44.55);
  for (const [key,full,partial,off] of [['grid',20,0,4],['diesel',22,2,0],['solar',11,3,10]]){
    const o=r[key];
    assert.deepEqual([o.full,o.partial,o.off],[full,partial,off]);
    if (o.market === null) assert.equal(o.annual,null); else near(o.market+o.other,o.annual);
    near(o.energy+o.missing,o.demand);
    assert.deepEqual(o.hours.map(h=>h.tasks),r.grid.hours.map(h=>h.tasks));
  }
  near(r.grid.annual-r.grid.market,r.grid.capital*.6);
  const page=readFileSync(new URL('../dist/market-power-options.html',import.meta.url),'utf8');
  for (const s of ['₦8,705','Enter diesel and generator prices','Enter solar and battery quotes','NERC’s signed AEDC order, Table 3']) assert.ok(page.includes(s));
});
test('wrapped, empty and uninterrupted grid windows',()=>{
  const {grid}=compare({start:22,duration:4});
  assert.deepEqual(grid.hours.filter(h=>h.condition==='full').map(h=>h.hour),[0,1,22,23]);
  assert.equal(compare({duration:0}).grid.off,24);
  assert.equal(compare({duration:24}).grid.full,24);
  near(compare({share:0,tariff:0}).grid.market,0);
  near(compare({share:100}).grid.other,0);
});
test('generator capacity, prices and financing affect the appropriate outcomes',()=>{
  assert.equal(compare({generator:0}).diesel.off,24);
  assert.equal(compare({generator:25}).diesel.full,24);
  const low=compare({fuel:600,rate:0,genPrice:240000}), high=compare({fuel:1800,rate:24,genPrice:240000});
  assert.ok(high.diesel.market>low.diesel.market);
  near(low.diesel.capital,defaults.generator*240000/8);
  assert.equal(high.diesel.energy,low.diesel.energy);
  assert.ok(compare({life:12,pvPrice:400000,cellPrice:230000}).solar.market<compare({life:5,pvPrice:400000,cellPrice:230000}).solar.market);
});
test('battery bounds, hourly continuity, energy accounting and periodicity',()=>{
  for(const storage of [0,0.2,8,100,200]) for(const power of [0,.3,3,10]) for(const panels of [0,2.7,6,15]){
    const o=compare({storage,power,panels}).solar;
    near(o.hours[0].opening,o.hours[23].charge);
    o.hours.forEach((row,i)=>{
      assert.ok(row.charge>=0&&row.charge<=storage);
      assert.ok(row.supplied<=row.demand+1e-9);
      near(row.supplied,row.direct+row.discharge);
      near(row.charge,row.opening+row.recharge*.95-row.discharge/.95);
      if(i) near(row.opening,o.hours[i-1].charge);
    });
  }
  assert.equal(compare({sun:0,storage:200}).solar.energy,0);
  near(compare({storage:0}).solar.energy,compare({power:0}).solar.energy);
});
test('hourly sensitivity and shares retain assumptions including zero values',()=>{
  const custom={...defaults,load:1.35,rate:0,storage:0,sun:82.75,ice:'midday'};
  assert.deepEqual(fromQuery(toQuery(custom)),custom);
  assert.deepEqual(compare(fromQuery(toQuery(custom))),compare(custom));
  const malformed=fromQuery(new URLSearchParams('load=Infinity&fuel=&duration=2.5&start=66&ice=bogus'));
  assert.deepEqual(malformed,{...defaults,ice:'evening'});
  assert.throws(()=>compare({fuel:-10}),RangeError);
  near(compare({ice:'midday'}).grid.demand,compare({ice:'evening'}).grid.demand);
  assert.ok(compare({load:2}).diesel.missing>compare({load:1}).diesel.missing);
});
test('upstream discovery and table include access without a canvas',()=>{
  for (const path of ['market','solutions','models']) {
    assert.match(readFileSync(new URL('../dist/'+path+'.html',import.meta.url),'utf8'),/href="\/market-power-options.html"/);
  }
});
