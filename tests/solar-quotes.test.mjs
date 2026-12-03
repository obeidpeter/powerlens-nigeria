import test from 'node:test';
import assert from 'node:assert/strict';
import {eveningTarget, compareQuote, illustrativeQuotes} from '../dist/solar-quotes-model.mjs';
import {readSolarShift, solarShiftLink, planWindow} from '../dist/service-window-model.mjs';

const target = eveningTarget({from:'18:00',until:'22:00',load:1.5});

test('evening load and cross-midnight window share the same battery-only calculation', () => {
  assert.equal(target.energy, 6);
  assert.deepEqual(eveningTarget({from:'23:45',until:'01:15',load:2}), {kw:2,duration:1.5,energy:3,label:'23:45 to 01:15 next day'});
  for (const x of [{from:'00:00',until:'00:00',load:1},{from:'25:00',until:'01:00',load:1},{from:'01:00',until:'02:00',load:0}]) assert.throws(()=>eveningTarget(x));
});
test('scheduled equipment uses peak watts for the inverter and the sum of hourly loads for the battery',()=>{
  const values={from:'23:00',until:'03:00',load:2,profile:[0.25,0.25,2,0]};
  const plan=eveningTarget(values);
  assert.equal(plan.energy,2.5);
  assert.equal(plan.duration,4);
  const quote=(inverter,capacity)=>compareQuote({inverter,capacity,basis:'ac'},plan);
  assert.equal(quote(2,2.5).coveredHours,4);
  assert.equal(quote(2,1.5).coveredHours,2.5);
  assert.equal(quote(1,10).coveredHours,2);
  assert.equal(quote(1,10).coverageLimit,'power');
  assert.equal(compareQuote({kva:1,capacity:10,basis:'ac'},plan).coveredHours,null);
  assert.equal(eveningTarget({...values,profile:null}).energy,8);
  for(const profile of [[0.25,2],[2,2,-1,0],[1,1,1,1]])assert.throws(()=>eveningTarget({...values,profile}),/schedule/);
});
test('nominal, usable DC, and delivered AC inputs apply each loss only once',()=>{
  const res=(basis,capacity,usable,efficiency)=>compareQuote({basis,capacity,usable,efficiency},target);
  assert.equal(res('nominal',10,80,90).delivered,7.2);
  assert.equal(res('dc',8,80,90).delivered,7.2);
  assert.equal(res('ac',7.2,80,90).delivered,7.2);
  assert.equal(res('nominal',10,'',90).delivered,null);
  assert.equal(res('dc',8,'','').delivered,null);
  assert.equal(res('unknown',8,80,90).delivered,null);
});
test('panel ratings never become night energy and kVA never substitutes for real continuous power',()=>{
  const quote=compareQuote({pv:12,kva:5,basis:'ac',capacity:6},target);
  assert.equal(quote.inverter,null);
  assert.equal(quote.powerPass,null);
  assert.equal(quote.energyPass,true);
  assert.match(quote.questions[0],/5 kVA/);
  assert.equal(compareQuote({pv:10,basis:'unknown'},target).delivered,null);
});
test('continuous backup kVA can exclude a load but cannot alone establish a pass',()=>{
  const tooSmall=compareQuote({kva:1.2,basis:'ac',capacity:8},target);
  assert.equal(tooSmall.inverter,null);assert.equal(tooSmall.excludedByKva,true);
  assert.equal(tooSmall.powerPass,false);assert.equal(tooSmall.energyPass,true);
  assert.match(tooSmall.questions[0],/1.2 kVA continuous backup rating cannot supply my 1.5 kW/);
  for (const kva of [1.5,2]) {
    const unknown=compareQuote({kva},target);
    assert.equal(unknown.powerPass,null);assert.equal(unknown.excludedByKva,false);
  }
});
test('zero differs from unspecified and exact limits pass independently',()=>{
  const zeros=compareQuote({basis:'ac',capacity:0,inverter:0,price:0},target);
  assert.equal(zeros.price,0);assert.equal(zeros.energyPass,false);assert.equal(zeros.powerPass,false);
  const exact=compareQuote({basis:'ac',capacity:6,inverter:1.5},target);
  assert.equal(exact.energyPass,true);assert.equal(exact.powerPass,true);
  const unknown=compareQuote({},target);assert.equal(unknown.price,null);assert.equal(unknown.powerPass,null);
});
test('illustrative quotes and installer questions remain independent and specific',()=>{
  const [a,b]=illustrativeQuotes.map(q=>compareQuote(q,target));
  assert.equal(a.powerPass,true);assert.equal(a.energyPass,false);assert.equal(b.powerPass,null);
  assert.ok(Math.abs(b.delivered-5.76)<0.00001);
  for(const q of [a,b]) {assert.equal(q.questions.length,3);assert.equal(new Set(q.questions).size,3);}
  assert.ok(a.questions.some(q=>q.includes('shortfall')));assert.ok(b.questions.some(q=>q.includes('3 kVA')));
});
test('contradictory or physically invalid entries are rejected',()=>{
  for(const q of [{inverter:5,kva:4},{capacity:-3},{basis:'nominal',usable:120},{basis:'dc',efficiency:150},{pv:'abc'},{price:Infinity},{basis:'bad'}]) assert.throws(()=>compareQuote(q,target));
});

test('the shift handoff preserves appliances, overnight shifts and an explicit full day', () => {
  for (const from of [0,11,23]) {
    for (const until of [0,6,11,23]) {
      const shift={from,until,equipment:['barber','tailor']};
      const loaded=readSolarShift(new URL(solarShiftLink(shift),'https://example.test').hash);
      const time=n=>String(n).padStart(2,'0') + ':00';
      const quote=eveningTarget({from:time(loaded.from),until:time(loaded.until),load:loaded.load,fullDay:loaded.fullDay});
      assert.equal(quote.energy,planWindow(shift).energy);
      assert.deepEqual(loaded.equipment.map(e=>e.key),shift.equipment);
    }
  }
  for(const bad of ['#content','#shift=1&from=&until=3&equipment=barber','#shift=1&from=23&until=24&equipment=barber',
    '#shift=1&from=4&from=5&until=7&equipment=barber','#shift=1&from=1&until=2&equipment=barber,barber',
    '#shift=1&from=0&until=2&equipment=unrecognised']) assert.equal(readSolarShift(bad),null,bad);
});
test('combined coverage caps to the shift and names missing inputs without treating kVA as kW', () => {
  assert.equal(compareQuote({inverter:1.5,capacity:200,basis:'ac'},target).coveredHours,4);
  assert.equal(compareQuote({inverter:1.5,capacity:4.5,basis:'ac'},target).coveredHours,3);
  assert.equal(compareQuote({kva:1.1,capacity:200,basis:'ac'},target).coveredHours,0);
  assert.equal(compareQuote({capacity:0,basis:'ac'},target).coveredHours,0);
  const missing=compareQuote({kva:2,basis:'nominal',capacity:8},target);
  assert.equal(missing.coveredHours,null);
  assert.deepEqual(missing.missing,['continuous backup output in kW','usable battery percentage above the reserve','one-way DC-to-AC efficiency']);
});
