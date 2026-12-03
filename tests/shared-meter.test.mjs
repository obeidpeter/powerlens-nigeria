import test from 'node:test';
import assert from 'node:assert/strict';
import {splitBill, example, summaryText, householdDetail} from '../dist/shared-meter-model.mjs';

function checkBalance(result) {
  assert.equal(result.assigned + result.unassigned, result.paid);
  assert.equal(result.pending.reduce((sum,x)=>sum+x.amount,0),result.unassigned);
  assert.equal(result.households.reduce((sum,x)=>sum+x.assigned,0),result.assigned);
  assert.ok(result.households.every(x=>Number.isSafeInteger(x.assigned)));
}
test('submeter and shared allocations reconcile to the paid amount and preserve the two kinds of remainder', () => {
  const r = splitBill(example);
  assert.deepEqual(r.households.map(h=>h.assigned),[1500000,1300000]);
  assert.deepEqual(r.pending.map(p=>p.amount),[200000,200000]);
  assert.equal(r.unmatched,10000); assert.equal(r.rate,200);
  checkBalance(r);
  assert.match(summaryText(r,'Example.'),/Example\.[\s\S]*Household 2 · ₦13,000.00 assigned/);
});
test('unknown private use and measured zero stay distinguishable and unagreed shared use stays unassigned', () => {
  const r=splitBill({...example,households:[{},{opening:4,closing:4}],rule:'none'});
  assert.equal(r.households[0].use,null);assert.equal(r.households[1].use,0);
  assert.match(householdDetail(r,r.households[0]),/unrecorded/);
  assert.match(householdDetail(r,r.households[1]),/0 kWh/);
  assert.ok(r.pending.some(p=>/awaiting an agreed split/.test(p.label) && p.amount===600000));
  checkBalance(r);
});
test('unknown electricity amount leaves money on hold and preserves recorded kWh', () => {
  const r=splitBill({...example,energy:'',sharedKwh:''});
  assert.equal(r.energy,null); assert.equal(r.shared,null);
  assert.equal(r.households[0].use,60000); assert.equal(r.households[0].privateCost,null);
  assert.equal(r.assigned,0);assert.equal(r.unassigned,3200000);checkBalance(r);
});
test('a genuine zero on the main meter never turns a payment into a price per kWh', () => {
  const data={...example,mainKwh:'0',sharedKwh:'0',households:[{opening:5,closing:5},{}]};
  const result=splitBill(data);
  assert.equal(result.rate,null);assert.equal(result.assigned,0);
  assert.ok(result.pending.some(p=>p.label.includes('zero recorded') && p.amount===3000000));checkBalance(result);
  const feesOnly=splitBill({...data,energy:'0'});assert.equal(feesOnly.households[0].privateCost,0);checkBalance(feesOnly);
});
test('whole-payment agreements split without meter readings and deterministic kobo rounding stays exact', () => {
  const base={...example,mode:'agreement',paid:'100',allEnergy:true,households:[{},{},{}]};
  const equal=splitBill(base);
  assert.deepEqual(equal.households.map(h=>h.assigned),[3334,3333,3333]);checkBalance(equal);
  const percent=splitBill({...base,rule:'percent',households:[{percent:50},{percent:30},{percent:20}]});
  assert.deepEqual(percent.households.map(h=>h.assigned),[5000,3000,2000]);checkBalance(percent);
  const waiting=splitBill({...base,rule:'none'});assert.equal(waiting.unassigned,10000);checkBalance(waiting);
});
test('separate household and shared percentages conserve kobo with missing readings and tiny payments', () => {
  for (let n=0;n<200;n++) {
    const r=splitBill({...example,paid:(n/100).toFixed(2),allEnergy:true,mainKwh:10,sharedKwh:3,rule:'percent',
      households:[{opening:0,closing:2,percent:75},{percent:25}]});
    assert.equal(r.households[1].privateCost,null);
    assert.equal(r.unmatched,5000);checkBalance(r);
  }
});
test('mismatched dates, readings, money and percentages are flagged before a result can be shared', () => {
  for(const edit of [
    {from:'2026-11-31'},{until:'2026-10-31'},{paid:'-1'},{energy:'32000.01'},{paid:'1.999'},
    {mainKwh:'139.999'},{mainKwh:''},{mainKwh:0},{households:[{opening:4},{}]},
    {households:[{opening:10,closing:2},{}]},{rule:'percent',households:[{percent:40},{percent:30}]},
    {rule:'percent',households:[{percent:100},{}]}
  ]) assert.throws(()=>splitBill({...example,...edit}),undefined,JSON.stringify(edit));
});
