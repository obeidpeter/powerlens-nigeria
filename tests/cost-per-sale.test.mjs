import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate, examples, plannerLink, readPlanner, resultLines} from '../dist/cost-per-sale-model.mjs';
import {planWindow} from '../dist/service-window-model.mjs';

test('completed haircuts determine cost; missed turnover stays outside the numerator and denominator', () => {
  const r = calculate({trade:'barber',basis:'example',...examples.barber});
  assert.equal(r.perSellable,250);
  assert.equal(r.perSold,250);
  assert.equal(r.missedRevenue,4000);
  const labels = resultLines(r).map(x => x.label);
  assert.ok(labels.includes('Power cost per completed haircut') && labels.includes('Estimated missed turnover'));
});

test('lost bags reduce sellable output; unsold stock remains sellable; reported sales are a separate denominator', () => {
  const r = calculate({trade:'ice',basis:'recorded',...examples.ice});
  assert.equal(r.sellable,80);
  assert.equal(r.perSellable,75);
  assert.equal(r.unsold,15);
  assert.equal(r.perSold,6000/65);
  assert.equal(r.missedRevenue,1250);
  const unknown = calculate({trade:'ice',basis:'estimated',...examples.ice,sold:'',missed:'',price:''});
  assert.equal(unknown.sold,null); assert.equal(unknown.unsold,null);
  assert.equal(unknown.missedRevenue,null);
});

test('zero sellable output and zero sold remain usable without division by zero', () => {
  const zero = calculate({trade:'ice',basis:'recorded',cost:0,output:0,lost:0,sold:0,missed:0,price:500});
  assert.equal(zero.perSellable,null); assert.equal(zero.perSold,null); assert.equal(zero.missedRevenue,0);
  const spoiled = calculate({trade:'custom',basis:'estimated',cost:900,output:2,lost:2,sold:0});
  assert.equal(spoiled.perSellable,null);
  assert.ok(resultLines(spoiled).some(line => line.value.includes('no sellable output')));
  const noCost = calculate({trade:'barber',basis:'recorded',cost:0,output:4});
  assert.equal(noCost.perSellable,0);
});

test('rejects missing costs, invalid counts, unsupported categories and contradictory output', () => {
  const base = {trade:'ice',basis:'recorded',...examples.ice};
  for (const patch of [{cost:''},{cost:-2},{cost:Infinity},{cost:null},{cost:'abc'},{output:2.5},{lost:101},{lost:''},{sold:81},{missed:-1},{price:60,missed:null},{trade:'toString'},{basis:'invoice'},{missed:1e9,price:1e15}]) {
    assert.throws(() => calculate({...base,...patch}),RangeError);
  }
});

test('live planner handoff preserves option, modelled cost, overnight coverage and business choice', () => {
  const target = {from:23,until:2,equipment:['ice']};
  const plan = planWindow(target,{start:0,duration:1,upgrade:0,genPrice:0,fuel:1200});
  const uri = plannerLink('grid',plan.results.grid,target);
  assert.match(uri,/^\/cost-per-sale\.html#/);
  const handoff = readPlanner(new URL(uri,'https://example.com').hash);
  assert.equal(handoff.trade,'ice');
  assert.equal(handoff.cost,Number(plan.results.grid.dailyCost.toFixed(2)));
  assert.match(handoff.note,/23:00 to 02:00 next day · 1 of 3 hours fully supplied/);
  const result = calculate({trade:handoff.trade,basis:'planner',...examples.ice,cost:handoff.cost});
  const rows = resultLines(result,handoff.note);
  assert.equal(rows[0].label,'Modelled shift cost');
  assert.equal(rows[1].value,handoff.note);
  const mixed = plannerLink('diesel',plan.results.diesel,{...target,equipment:['ice','barber']});
  assert.equal(readPlanner(new URL(mixed,'https://example.com').hash).trade,'custom');
  for (const invalid of ['','#cost=10','#supply=x&cost=0&from=0&until=0&full=0&trade=barber',
    '#supply=grid&cost=-1&from=0&until=0&full=0&trade=barber',
    '#supply=grid&cost=0&from=23&until=1&full=3&trade=ice',
    '#supply=solar&cost=0&from=&until=1&full=1&trade=ice']) assert.equal(readPlanner(invalid),null);
});

test('page links both ways and the published worked example matches the calculator', () => {
  const read = path => readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
  assert.match(read('service-window.html'),/href="\/cost-per-sale\.html"/);
  assert.match(read('service-window-ui.mjs'),/unitLink.href = plannerLink\(id, result, target\)/);
  const page = read('cost-per-sale.html');
  assert.match(page,/href="\/service-window\.html"/);
  const printed = resultLines(calculate({trade:'ice',basis:'example',...examples.ice})).find(x => x.label === 'Power cost per sellable bag').value;
  assert.ok(page.match(/<noscript>.*?<\/noscript>/s)[0].includes(printed));
});
