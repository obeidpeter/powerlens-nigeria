import { models } from '../model-engine.mjs';

const number = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 1 });
const count = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 });
const money = amount => '₦' + count.format(amount);
const millions = amount => '₦' + number.format(amount / 1e6) + 'm';
const option = (value, label) => ({ value, label });

function bounded(value, fallback, min, max) {
  const parsed = Number(value);
  if (value === undefined || value === null || value === '' || !Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

const usage = [30, 60, 90];
const totalUse = usage.reduce((total, units) => total + units, 0);
const retail = 200;
const protectedPrice = 63;
const discount = retail - protectedPrice;

function billsForRule(rule, eligibleCount, block) {
  return usage.map((units, index) => {
    // A shared registered account allocates its single grant by consumption.
    // Separate entitlements can be recorded behind the same physical meter.
    const protectedUnits = rule === 'shared'
      ? units / totalUse * Math.min(block, totalUse)
      : Math.min(units, index < eligibleCount ? block : 0);
    const [bill, publicContribution] = models.tariff.run({
      use: units, block: protectedUnits, cost: retail, price: retail,
      low: protectedPrice, levy: 0, paid: 100, collected: 100,
    });
    return { units, protectedUnits, bill: bill.value, support: publicContribution.value };
  });
}

export const meter = {
  title: 'One meter, three front doors',
  question: 'Which family receives the discount on a shared meter?',
  intro: 'Open the compound and inspect a bill. Three families use 30, 60 and 90 kWh in one month. Give the compound one protected block, then try giving each eligible family a block of its own.',
  primaryLabel: 'Open the compound',
  controls: [
    { id: 'rule', label: 'Where the allowance goes', type: 'select', initial: 'shared', options: [
      option('shared', 'Once per shared meter'), option('household', 'Once per eligible household'),
    ] },
    { id: 'eligible', label: 'Households eligible in this example', type: 'select', initial: '2', options: [
      option('1', 'Door 1 only'), option('2', 'Doors 1 and 2'), option('3', 'All three doors'),
    ] },
    { id: 'door', label: 'Inspect a front door', type: 'select', initial: '0', options: [
      option('0', 'Door 1 · 30 kWh'), option('1', 'Door 2 · 60 kWh'), option('2', 'Door 3 · 90 kWh'),
    ] },
    { id: 'block', label: 'Protected block (kWh per month)', type: 'range', min: 0, max: 100, step: 5, initial: 50 },
  ],
  evaluate(state = {}) {
    const rule = state.rule === 'household' ? 'household' : 'shared';
    const eligible = Math.round(bounded(state.eligible, 2, 1, 3));
    const selected = Math.round(bounded(state.door, 0, 0, 2));
    const block = bounded(state.block, 50, 0, 100);
    const bills = billsForRule(rule, eligible, block);
    const other = billsForRule(rule === 'shared' ? 'household' : 'shared', eligible, block);
    const family = bills[selected];
    const compoundSupport = bills.reduce((total, bill) => total + bill.support, 0);
    const eligibleText = selected < eligible ? 'eligible' : 'outside the eligible group';
    const allocationText = rule === 'shared'
      ? 'The registered meter qualifies because at least one resident is eligible. The compound splits the single discount in proportion to each family’s use.'
      : 'Each eligible family receives its own block up to its consumption. Someone must verify the households behind the meter and provide an appeal for tenants.';
    return {
      headline: 'Door ' + (selected + 1) + ' pays ' + money(family.bill) + ' this month',
      body: allocationText + ' This family is ' + eligibleText + ' and uses ' + family.units +
        ' kWh. Under the other rule its bill would be ' + money(other[selected].bill) + '.',
      metrics: [
        { label: 'Door ' + (selected + 1) + ' protected units', value: number.format(family.protectedUnits) + ' kWh' },
        { label: 'Door ' + (selected + 1) + ' discount', value: money(family.support) },
        { label: 'Three families pay', value: money(totalUse * retail - compoundSupport) },
        { label: 'Public funding for the month', value: money(compoundSupport) },
      ],
      visual: {
        stage: rule === 'shared' ? 0 : 1, option: rule, selectedDoor: selected,
        doors: bills.map(bill => bill.protectedUnits / bill.units), meters: 1,
        registeredHouseholds: eligible, level: compoundSupport / (totalUse * discount),
        lit: true, network: true, hour: 17,
      },
    };
  },
  note: 'Illustrative energy charges only. The proposal uses ₦63 per protected kWh and ₦200 for the rest, giving a ₦137 discount. Each rule uses the same physical meter and assumed household readings. Eligibility, VAT, existing lifeline rights and tenant billing need separate review.',
  evidence: [
    { label: 'PowerLens assessment of the proposed block', url: '/reports/blueprint-04-proposal-audit.html' },
    { label: 'Open the tariff calculator with these rates', url: '/models.html?model=tariff&use=180&cost=200&price=200&block=50&low=63&levy=0&paid=100&collected=100' },
    { label: 'NERC’s May 2026 Port Harcourt tariff order', url: 'https://nerc.gov.ng/wp-content/uploads/2026/05/PHED_MYTO_MAY_2026.pdf' },
  ],
};

const budget = 100e6;
const workPackage = 20e6;
const firstMeterCost = 140000;
const protectedFamilyMonth = 50 * discount;
const registeredFamilies = 100;
const months = [1, 6, 12, 24];
const activatedShare = [0, 0.4, 0.8, 1];
const purposes = [
  { id: 'invoices', label: 'Pay verified current invoices' },
  { id: 'plant', label: 'Restore existing generation' },
  { id: 'network', label: 'Repair local distribution' },
  { id: 'meters', label: 'Activate first-time meters' },
  { id: 'support', label: 'Protect household bills' },
];

export const plan = {
  title: 'What would you fix first?',
  question: 'How would you divide a ₦100 million pilot budget?',
  intro: 'Move the weights on the planning table. Each weight draws a share of one fixed budget. Advance the calendar to see which repairs can open a service trial and what happens to bills before then.',
  primaryLabel: 'Open the planning table',
  controls: [
    ...purposes.map(purpose => ({
      id: purpose.id, label: purpose.label + ' · weight', type: 'range',
      min: 0, max: 4, step: 1, initial: 1,
    })),
    { id: 'month', label: 'Inspect the pilot at', type: 'select', initial: '1', options: [
      option('1', 'Month 1'), option('6', 'Month 6'), option('12', 'End of year 1'), option('24', 'End of year 2'),
    ] },
  ],
  evaluate(state = {}) {
    const weights = Object.fromEntries(purposes.map(p => [p.id, bounded(state[p.id], 1, 0, 4)]));
    const totalWeight = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    const shares = Object.fromEntries(purposes.map(p => [p.id, totalWeight ? weights[p.id] / totalWeight : 0]));
    const allocated = Object.fromEntries(purposes.map(p => [p.id, shares[p.id] * budget]));
    const month = months.includes(Number(state.month)) ? Number(state.month) : 1;
    const stage = months.indexOf(month);

    const paid = Math.min(allocated.invoices, workPackage);
    const billsCovered = paid >= workPackage;
    const plantFunded = allocated.plant >= workPackage;
    const networkFunded = allocated.network >= workPackage;
    const plantReady = plantFunded && month >= 12;
    const networkReady = networkFunded && month >= 6;
    const serviceReady = billsCovered && plantReady && networkReady;
    const metersActive = Math.floor(Math.floor(allocated.meters / firstMeterCost) * activatedShare[stage]);
    const protectedMonths = Math.min(registeredFamilies * month, Math.floor(allocated.support / protectedFamilyMonth));
    const milestones = totalWeight === 0 ? 'The budget is unassigned. Add weight to a purpose to release its share.' : [
      billsCovered ? 'The verified opening invoice is paid.' : money(workPackage - paid) + ' of the verified opening invoice remains due.',
      plantFunded ? (plantReady ? 'The plant lot is commissioned.' : 'The plant lot is funded for month 12.') : 'The plant lot needs more funding.',
      networkFunded ? (networkReady ? 'Local repairs are commissioned.' : 'Local repairs are funded for month 6.') : 'The local repair lot needs more funding.',
    ].join(' ');
    return {
      headline: serviceReady ? 'The pilot can begin measuring delivered service' :
        (totalWeight ? 'Month ' + month + ' · the full service trial is pending' : '₦100 million is available to assign'),
      body: milestones + (serviceReady ? ' Meter readings and customer outage diaries would establish any actual change in service hours.' : ''),
      metrics: [
        { label: 'Invoices · ' + millions(allocated.invoices) + ' assigned', value: millions(paid) + ' paid' },
        { label: 'Generation · ' + millions(allocated.plant) + ' assigned', value: plantReady ? 'Commissioned' : plantFunded ? 'Funded' : 'Below lot cost' },
        { label: 'Local repairs · ' + millions(allocated.network) + ' assigned', value: networkReady ? 'Commissioned' : networkFunded ? 'Funded' : 'Below lot cost' },
        { label: 'Metering · ' + millions(allocated.meters) + ' assigned', value: count.format(metersActive) + ' active' },
        { label: 'Bill support · ' + millions(allocated.support) + ' assigned', value: count.format(protectedMonths) + ' family-months' },
      ],
      visual: {
        stage, option: 'month-' + month, allocations: shares, network: networkReady,
        plant: plantReady, lit: serviceReady, hour: 14, level: [billsCovered, plantReady, networkReady].filter(Boolean).length / 3,
      },
    };
  },
  note: 'Teaching assumptions for one fixed pilot. One verified ₦20m invoice, one ₦20m plant lot ready at month 12 and one ₦20m local repair lot ready at month 6 are required for this trial. Each first-time meter costs ₦140,000. The four dates assume 0%, 40%, 80% and 100% of funded meters active. Up to 100 eligible families receive ₦6,850 per month while their budget lasts. Surplus stays in its assigned pot. The example covers one invoice cohort and excludes recurring operating costs.',
  evidence: [
    { label: 'PowerLens reform blueprint and scorecard', url: '/reports/blueprint-01-national-reform-blueprint.html' },
    { label: 'Explore the national reform calculator', url: '/models.html?model=reform' },
    { label: 'NERC’s Q2 2026 operational and commercial report', url: 'https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf' },
    { label: 'World Bank distribution recovery programme', url: 'https://documents1.worldbank.org/curated/en/099032426142099000/pdf/P172891-e9852201-ce59-45f1-bfed-bb1a35f0bdeb.pdf' },
  ],
};
