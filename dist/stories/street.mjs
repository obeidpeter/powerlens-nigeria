import {references} from '../lesson-data.mjs';

const option = (value, label) => ({value, label});
const metric = (label, value) => ({label, value});
const source = ([label, url]) => ({label, url});

const guduChanges = [
  option('none', 'Keep the original setup'),
  option('meter', 'Install a meter'),
  option('battery', 'Use a charged solar battery'),
  option('repair', 'Complete the local network repair'),
  option('settle', 'Pay a verified supplier invoice')
];

const batteryHours = 4;
const usableBatteryKWh = 2;
const shopLoadKW = usableBatteryKWh / batteryHours;
const guduPerspectives = ['shop', 'street', 'supply'];

function guduResult(state = {}) {
  const stage = Math.max(0, guduPerspectives.indexOf(state.view));
  const change = guduChanges.some(item => item.value === state.change) ? state.change : 'none';
  const localFault = state.constraint !== 'upstream';
  const switchOn = Math.abs(Math.trunc(Number(state.press) || 0)) % 2 === 1;
  const elapsed = Math.min(6, Math.max(0, Math.trunc(Number(state.elapsed) || 0)));
  const battery = change === 'battery';
  const energyLeft = Math.max(0, usableBatteryKWh - elapsed * shopLoadKW);
  const batteryReady = battery && energyLeft > 0;
  const networkReady = change === 'repair' && localFault;
  const available = batteryReady || networkReady;
  const lit = switchOn && available;

  const context = [
    'The buyer is waiting on a video call to see the chandelier.',
    'The lighting shop and the tailor next door share a grid circuit. Each has its own wall switch.',
    localFault ? 'The wider system has power in this example. The interruption began on the local delivery circuit.'
      : 'In this example the interruption begins upstream of the shops. Local equipment still needs incoming electricity.'
  ][stage];

  let effect;
  switch (change) {
    case 'meter':
      effect = 'The new meter can record delivered energy and help the trader check a bill. The shop still needs an available supply.';
      break;
    case 'battery':
      effect = batteryReady
        ? `Only the lighting shop has backup. The tailor’s lamp stays dark. At the assumed half-kilowatt lighting-shop load, the battery can supply ${energyLeft / shopLoadKW} more ${energyLeft / shopLoadKW === 1 ? 'hour' : 'hours'}.`
        : 'The modelled load has used all 2 kWh of evening backup. Without charging or another supply, the demonstration must wait.';
      break;
    case 'repair':
      effect = localFault
        ? 'The local repair restores grid supply to both shops. The tailor’s switch was already on, so the workshop lamp lights. The lighting shop’s switch controls its own display.'
        : 'The local repair still leaves the shops waiting for upstream supply to return.';
      break;
    case 'settle':
      effect = 'The supplier receives cash toward fuel or maintenance. Restoring service still needs available generation and a working delivery path.';
      break;
    default:
      effect = 'Choose an intervention to compare its effect on both shops.';
  }

  const sourceLabel = batteryReady ? 'Charged battery' : networkReady ? 'Grid' : 'Unavailable';
  const extraMetric = battery ? metric('Usable charge left', `${energyLeft} kWh`)
    : metric('Interruption begins', localFault ? 'Local circuit' : 'Upstream');

  return {
    headline: switchOn ? (lit ? 'The buyer can see the chandelier light up.' : 'The switch clicks. The chandelier stays dark.')
      : 'The chandelier switch is off.',
    body: `${context} ${effect}`,
    metrics: [metric('Shop supply', sourceLabel), metric('Wall switch', switchOn ? 'On' : 'Off'),
      metric('Tailor’s lamp', networkReady ? 'Lit on grid power' : 'Dark'), extraMetric],
    visual: {
      stage, option: change, lit, available, hour: (18 + elapsed) % 24,
      level: battery ? energyLeft / usableBatteryKWh : Number(networkReady),
      battery, solar: battery, network: networkReady, tailorLit: networkReady,
      upstreamAvailable: localFault, meter: change === 'meter',
      bottleneck: localFault ? 'local' : 'upstream'
    }
  };
}

export const gudu = {
  title: 'Will the chandelier come on?',
  question: 'Can I see the chandelier switched on?',
  intro: 'In a lighting shop inspired by Gudu Market, Abuja, a buyer calls to see a chandelier. Compare the effect of local repairs and backup power on the lighting shop and its neighbour.',
  primaryLabel: 'Set the lighting-shop switch',
  controls: [
    {id:'press', label:'Lighting-shop switch', type:'select', initial:'0', options:[option('0','Off'),option('1','On')]},
    {id:'view', label:'Supply perspective', type:'select', initial:'shop', options:[
      option('shop', 'Lighting shop'), option('street', 'Shared street circuit'), option('supply', 'Trace the delivery path')
    ]},
    {id:'constraint', label:'Where supply stops', type:'select', initial:'local', options:[
      option('local', 'Local circuit interrupted'), option('upstream', 'Incoming supply interrupted')
    ]},
    {id:'change', label:'Try one change', type:'select', initial:'none', options:guduChanges},
    {id:'elapsed', label:'Hours since the 6 pm interruption', type:'range', initial:0, min:0, max:6, step:1}
  ],
  evaluate: guduResult,
  evidence: [
    {label:'Gudu Market trading diary', url:'/gudu-diary.html'},
    source(references.chain), source(references.battery),
    {label:'Compare business backup costs', url:'/models.html?model=sme'}
  ],
  note: 'The tailor leaves the workshop lamp switched on and relies on grid supply. The lighting shop has its own switch. Its optional battery starts with 2 kWh of usable energy. The shop draws an assumed 0.5 kW continuously, including when the display is off, with no evening recharge. Gudu’s field diary can supply observed trading hours when traders contribute them.'
};

// These dated ledgers describe different payment bases and must not be summed.
const ledgers = {
  retail: {
    label:'Customer bills and receipts',
    headline:'A bill is issued. Cash is collected separately.',
    body:'Between April and June 2026, Nigeria’s distribution companies billed customers ₦744.67 billion and collected ₦603.64 billion. The two quarter totals give about 81% collection. Some receipts can settle earlier balances.',
    metrics:[metric('Customers billed', '₦744.67bn'), metric('Cash collected', '₦603.64bn'), metric('Period', 'Q2 2026')]
  },
  wholesale: {
    label:'Wholesale bills and payments',
    headline:'A distributor pays two upstream invoices.',
    body:'NERC recorded ₦410.38 billion due on adjusted bulk-electricity and market-operator invoices. Distributors remitted ₦385.44 billion. The roughly 94% settlement rate uses wholesale invoices as its denominator, while the customer collection rate uses customer bills.',
    metrics:[metric('Adjusted invoices', '₦410.38bn'), metric('Remitted', '₦385.44bn'), metric('Period', 'Q2 2026')]
  },
  support: {
    label:'Public tariff support',
    headline:'Part of the generation bill goes to a different payer.',
    body:'The federal tariff-support obligation was ₦321.26 billion in Q2 2026. The distributors’ adjusted bulk-generation invoice was ₦326.46 billion. Together they describe ₦647.72 billion of generation billing on this basis. Confirming receipt of public cash requires release and settlement records.',
    metrics:[metric('Public obligation', '₦321.26bn'), metric('Distributors’ generation invoice', '₦326.46bn'), metric('Period', 'Q2 2026')]
  },
  legacy: {
    label:'Old supplier debts',
    headline:'An earlier generation bill is settled on its own timetable.',
    body:'In April 2026 the State House described a ₦3.3 trillion settlement plan for debts accumulated from February 2015 to March 2025. It reported ₦223 billion disbursed by 6 April. A settlement plan, cash already released and current-quarter bills answer different questions.',
    metrics:[metric('Agreed settlement', '₦3.3tn'), metric('Reported disbursement', '₦223bn'), metric('Update', '6 Apr 2026')]
  }
};

function streetResult(state = {}) {
  const stage = Math.max(0, Math.trunc(Number(state.lift) || 0)) % 3;
  const record = Object.hasOwn(ledgers, state.ledger) ? state.ledger : 'retail';
  const ledger = ledgers[record];
  const visual = {stage, level:stage / 2, option:record, lit:true, hour:17, drawerOpen:stage === 2};
  if (stage === 2) {
    return {...ledger, visual};
  }
  if (stage === 1) {
    return {
      headline:'The street lifts to reveal the supply chain.',
      body:'Generation supplies energy, transmission carries it over distance and distribution delivers it to the street. The meter registers energy reaching the premises. Lift again to see how bills and payments move back through the market.',
      metrics:[metric('Layer', 'Electricity network'), metric('Unit at the meter', 'kWh'), metric('Selected ledger', ledger.label)],
      visual
    };
  }
  return {
    headline:'Start at the customer’s front door.',
    body:'A household buys prepaid units or pays a bill. The receipt records the customer’s payment to the distributor. Lift the street to see the equipment behind that transaction, then open the accounts below it.',
    metrics:[metric('Layer', 'Homes and shops'), metric('Customer record', 'Payment receipt'), metric('Selected ledger', ledger.label)],
    visual
  };
}

export const street = {
  title:'Turn the street over',
  question:'I paid for my power. Why might a supplier still be owed money?',
  intro:'Lift the neighbourhood to reveal its equipment, then open the accounts underneath. Choose a ledger to trace who was billed, who paid and which reporting period the figures cover.',
  primaryLabel:'Lift the street',
  controls:[
    {id:'lift', label:'Lift the street', type:'button', initial:0},
    {id:'ledger', label:'Ledger to inspect', type:'select', initial:'retail',
      options:Object.entries(ledgers).map(([value, ledger]) => option(value, ledger.label))}
  ],
  evaluate:streetResult,
  evidence:[
    source(references.market),
    {label:'NERC Q2 2026 report, market remittance and subsidy tables',url:'https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf'},
    {label:'State House settlement announcement, 6 April 2026',url:'https://statehouse.gov.ng/power-sector-reform-president-tinubu-approves-n3-3-trillion-payment-plan-to-restore-reliable-electricity/'},
    {label:'PowerLens financial investigation',url:'/reports/research-financial-flows.html'}
  ],
  note:'The houses are illustrative. Ledger amounts refer to the national market and each card’s stated period. Tracing an individual payment all the way to a supplier requires matched invoices and receipts.'
};
