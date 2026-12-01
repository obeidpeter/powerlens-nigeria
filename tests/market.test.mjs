import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simulate,equipment,traders,priorities} from '../dist/market-model.mjs';

test('one weather day has reproducible trading outcomes and independent ice batches',()=>{
  const baseline=simulate(),midday=simulate({ice:'midday'}),eveningStalls=simulate({priority:'stalls'});
  assert.equal(baseline.paused,15);assert.equal(midday.paused,13);
  assert.equal(baseline.iceBatches,1);assert.equal(midday.iceBatches,2);
  assert.equal(baseline.hours[18].status.stalls,'paused');assert.equal(midday.hours[18].status.stalls,'working');
  assert.equal(eveningStalls.hours[18].status.stalls,'working');
  assert.equal(eveningStalls.iceBatches,0);
  assert.deepEqual(baseline,simulate());
});
test('all dispatch choices conserve energy, respect schedules, deliver complete work intervals and stay within the fuel allowance',()=>{
  for(const priority of Object.keys(priorities))for(const ice of ['midday','evening'])for(const fuel of ['0','1.2','2.4','4.8'])for(const reserve of [true,false]){
    const day=simulate({priority,ice,fuel,reserve});
    assert.equal(day.hours.length,24);
    assert.equal(day.hours[0].openingCharge,equipment.initial);
    assert.ok(day.litres<=Number(fuel)+1e-10);
    assert.equal(day.cost,Math.round(day.litres*equipment.nairaPerLitre));
    for(const [i,s] of day.hours.entries()){
      assert.equal(s.charge,s.openingCharge-s.fromBattery+s.recharge);
      if(i)assert.equal(s.openingCharge,day.hours[i-1].charge);
      const supplied=Object.keys(s.tasks).reduce((a,k)=>a+(s.status[k]==='working'?s.tasks[k]:0),0);
      assert.equal(s.solarWh+s.fromBattery+s.fromGenerator,supplied+s.recharge+s.curtailed);
      assert.ok(s.charge>=0&&s.charge<=equipment.capacity);
      assert.ok(s.fromGenerator<=(i<17?0:equipment.genLimit));assert.ok(s.fromBattery<=equipment.powerLimit);
      if(reserve&&i>=8&&i<18)assert.ok(s.fromBattery<=Math.max(0,s.openingCharge-5000));
      if(s.status.ice==='working')assert.equal(s.status.fish,'working');
      for(const t of traders)assert.equal(s.status[t.key]==='closed',i<t.start||i>=t.end);
    }
    for(const t of traders)assert.equal(day.trades[t.key].paused+day.trades[t.key].served,t.end-t.start);
  }
});
test('reserved storage and purchased fuel alter the allocation while an invalid saved plan safely falls back',()=>{
  const baseline=simulate(),protectedPlan=simulate({reserve:true}),fuelled=simulate({fuel:'2.4'});
  assert.notDeepEqual(baseline.trades,protectedPlan.trades);
  assert.ok(fuelled.paused<baseline.paused);assert.ok(fuelled.cost>0);
  assert.deepEqual(simulate({priority:'invalid',ice:'invalid',fuel:'100'}),baseline);
});
