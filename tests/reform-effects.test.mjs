import assert from 'node:assert/strict';
import test from 'node:test';
import {assumptions, compareReform, reforms} from '../dist/reform-effects-model.mjs';

test('metering replaces both high and low estimates with the same reading and service', () => {
  for (const [scenario, estimate, baselineBill] of [['above',300,60000],['below',180,36000]]) {
    const {before, after} = compareReform('metering',scenario);
    assert.equal(before.shopBilledUnits,estimate);
    assert.equal(before.shopBill,baselineBill);
    assert.equal(after.shopBilledUnits,240);
    assert.equal(after.shopBill,48000);
    assert.equal(after.distributorCapital,140000);
    assert.equal(after.publicCapital,0);
    assert.equal(after.hours,before.hours);
    assert.equal(after.tenantBill,before.tenantBill);
  }
});

test('the shared discount follows use, and an individual grant is capped at that tenant’s consumption', () => {
  const shared = compareReform('support','account');
  const individual = compareReform('support','tenant');
  assert.equal(shared.after.publicSupport,6850);
  assert.ok(Math.abs((shared.before.tenantBill-shared.after.tenantBill) - 6850/6)<1e-8);
  assert.equal(individual.after.tenantBill,1890);
  assert.equal(individual.after.publicSupport,4110);
  for (const {before,after} of [shared,individual]) {
    assert.equal(after.distributorCash,before.distributorCash);
    assert.equal(after.shopBill,before.shopBill);
    assert.equal(after.hours,before.hours);
    assert.equal(before.compoundBill-after.compoundBill,after.publicSupport);
  }
});

test('repair restores additional hours only with available incoming supply, and the shop estimate stays fixed', () => {
  const workable = compareReform('repair','available');
  const blocked = compareReform('repair','constrained');
  assert.equal(workable.after.shopHours,10);
  assert.equal(workable.after.shopUnits,300);
  assert.equal(workable.after.tenantBill,7500);
  assert.equal(workable.after.tenantUnits,37.5);
  assert.equal(workable.after.distributorCash,105000);
  assert.equal(workable.after.shopBill,workable.before.shopBill);
  assert.equal(blocked.after.shopHours,blocked.before.shopHours);
  assert.equal(blocked.after.distributorCash,blocked.before.distributorCash);
  assert.equal(blocked.after.publicCapital,workable.after.publicCapital);
});

test('both account boundaries reconcile before and after every reform, separately from capital payments', () => {
  for (const [id,options] of Object.entries(reforms)) {
    for (const variant of Object.keys(options.cases)) {
      const {before,after} = compareReform(id, variant);
      for (const state of [before,after]) {
        assert.equal(state.compoundBill+state.shopBill,state.customerReceipts);
        assert.equal(state.customerReceipts+state.publicSupport,state.distributorCash);
        assert.ok(Math.abs(state.compoundBill+state.publicSupport-state.compoundUnits*assumptions.rate)<1e-8);
      }
    }
  }
  assert.equal(compareReform('toString','wrong').reform,'metering');
  assert.equal(compareReform('support','toString').scenario,'account');
});
