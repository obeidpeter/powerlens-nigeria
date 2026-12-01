import {models} from './model-engine.mjs';

export const reforms = {
  metering: {
    title: 'Meter the shop',
    question: 'What did the shop’s old estimate assume?',
    cases: {above: '300 kWh a month · above actual use', below: '180 kWh a month · below actual use'},
    defaultCase: 'above'
  },
  support: {
    title: 'Target tariff support',
    question: 'Who receives the protected block?',
    cases: {account: 'The compound’s shared account', tenant: 'The eligible tenant individually'},
    defaultCase: 'account'
  },
  repair: {
    title: 'Repair the local circuit',
    question: 'Is incoming power available for the extra two hours?',
    cases: {available: 'Yes · usable until 18:00', constrained: 'No · supply still ends at 16:00'},
    defaultCase: 'available'
  }
};

export const assumptions = Object.freeze({
  days: 30,
  baseHours: 8,
  dailyShopHours: 10,
  shopLoad: 1,
  baseTenantUnits: 30,
  baseCompoundUnits: 180,
  rate: 200,
  protectedRate: 63,
  block: 50,
  meterCost: 140000,
  repairContribution: 600000
});

function charges(units, protectedUnits) {
  const a = assumptions;
  const rows = models.tariff.run({use:units, block:protectedUnits, price:a.rate, cost:a.rate,
    low:a.protectedRate, paid:100, collected:100, levy:0});
  return {bill: rows[0].value, support: rows[1].value};
}

function accounts(reform, scenario, apply) {
  const a = assumptions;
  const metered = apply && reform === 'metering';
  const support = apply && reform === 'support';
  const repaired = apply && reform === 'repair';
  const hours = repaired && scenario === 'available' ? 10 : a.baseHours;
  const tenantUnits = a.baseTenantUnits * hours / a.baseHours;
  const compoundUnits = a.baseCompoundUnits * hours / a.baseHours;
  const tenderedBlock = support ? a.block : 0;
  const tenantBlock = scenario === 'tenant' ? Math.min(tenantUnits, tenderedBlock)
    : Math.min(compoundUnits, tenderedBlock) * tenantUnits / compoundUnits;
  const compoundBlock = scenario === 'tenant' ? tenantBlock : tenderedBlock;
  const tenant = charges(tenantUnits, tenantBlock);
  const compound = charges(compoundUnits, compoundBlock);
  const shopUnits = a.days * Math.min(hours, a.dailyShopHours) * a.shopLoad;
  const estimate = reform === 'metering' && scenario === 'below' ? 180 : 300;
  const shopBilledUnits = metered ? shopUnits : estimate;
  const shopBill = shopBilledUnits * a.rate;
  const customerReceipts = compound.bill + shopBill;
  return {
    hours, shopHours:Math.min(hours, a.dailyShopHours), tenantUnits, compoundUnits, shopUnits, shopBilledUnits,
    tenantBill:tenant.bill, compoundBill:compound.bill, shopBill, customerReceipts,
    publicSupport:compound.support, distributorCash:customerReceipts + compound.support,
    distributorCapital:metered ? a.meterCost : 0, publicCapital:repaired ? a.repairContribution : 0
  };
}

export function compareReform(requestedReform, requestedCase) {
  const reform = Object.hasOwn(reforms, requestedReform) ? requestedReform : 'metering';
  const definition = reforms[reform];
  const scenario = Object.hasOwn(definition.cases, requestedCase) ? requestedCase : definition.defaultCase;
  return {reform, scenario, before:accounts(reform, scenario, false), after:accounts(reform, scenario, true)};
}

const labels = {
  above: 'The shop’s bill falls when its 300 kWh estimate is replaced by a 240 kWh reading. The distributor buys the meter and both premises still receive eight hours a day.',
  below: 'The shop’s bill rises when a 240 kWh reading replaces its 180 kWh estimate. The distributor collects the extra payment and both premises still receive eight hours a day.',
  account: 'All three tenants share one discount. The smallest user receives one-sixth of it. Public reimbursement keeps the distributor’s monthly receipts level.',
  tenant: 'The eligible tenant keeps the discount on all 30 kWh used. The shop’s bill holds steady, and the public budget reimburses the distributor.',
  available: 'A working local repair and available incoming power add two hours each day. The tenant buys more metered electricity, while the shop keeps its monthly estimate.',
  constrained: 'The repair is paid for, but incoming power still ends at 16:00. Neither customer gains hours and both monthly energy bills hold steady.'
};
export const explanation = scenario => labels[scenario];
