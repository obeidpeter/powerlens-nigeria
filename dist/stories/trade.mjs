import {defaults, evaluate as evaluateModel} from '../model-engine.mjs';
import {decimal, naira} from '../sme-summary.mjs';

const business = defaults('sme');
const solarModel = defaults('solar');
const dayHours = Array.from({length: 24}, (_, hour) => hour);
const trades = {
  tailor: {name: 'Tailor', start: 8, length: 10, load: 0.8},
  lighting: {name: 'Lighting shop', start: 9, length: 10, load: 1.5},
  coldroom: {name: 'Cold room', start: 0, length: 24, load: 2}
};
const clock = hour => String(hour % 24).padStart(2, '0') + ':00';
const period = (start, length) => clock(start) + '–' + clock(start + length);
const onSchedule = (hour, start, length) => (hour - start + 24) % 24 < length;
const select = (id, label, entries, initial) => ({
  id, label, type: 'select', initial,
  options: entries.map(([value, name]) => ({value: String(value), label: name}))
});
const range = (id, label, min, max, initial, format) => ({
  id, label, type: 'range', min, max, initial, step: 1, format
});
const number = (value, fallback, max) => {
  const n = value === '' || value == null ? NaN : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : fallback;
};
const enabled = value => value === true || value === 'true' || value === '1' || value === 1;
const metric = (label, value) => ({label, value});
const businessUrl = '/models.html?model=sme';
const solarUrl = '/models.html?model=solar';

function marketDay(trade, start, backupLimit) {
  let backupHours = 0;
  let gridHours = 0;
  const schedule = dayHours.map(hour => {
    const grid = onSchedule(hour, start, 6);
    const open = onSchedule(hour, trade.start, trade.length);
    if (open && grid) gridHours++;
    const backup = open && !grid && backupHours < backupLimit;
    if (backup) backupHours++;
    return {grid, open, backup, working: open && (grid || backup)};
  });

  const off = trade.length - gridHours;
  const inputs = {...business, hours: trade.length, load: trade.load, out: off * 100 / trade.length,
    base: off ? backupHours * 100 / off : 0, fixed: 0};
  const results = evaluateModel('sme', inputs).results;
  const value = name => results.find(row => row.label === name).value;
  const days = 12 * inputs.days;
  return {
    schedule,
    calculatorUrl: businessUrl + '&' + new URLSearchParams({
      hours: String(inputs.hours), load: String(inputs.load), out: String(inputs.out),
      base: String(inputs.base), fixed: '0', days: String(inputs.days), grid: String(inputs.grid),
      old: String(inputs.old)
    }),
    served: Math.round(trade.length - value('Current unserved trading time') / days),
    totalCash: value('Current energy and backup cash expense') / days,
    backupCash: backupHours * trade.load * inputs.old
  };
}

function marketStatus(slot) {
  if (!slot.open) return slot.grid ? 'closed with grid supply available' : 'closed';
  if (slot.grid) return 'working on grid supply';
  return slot.backup ? 'working on backup' : 'open with equipment idle';
}

export const hours = {
  title: 'Six hours of power. Which six?',
  question: 'When does six hours of electricity actually help a trader?',
  intro: 'Set two six-hour supply windows for the same business. Move the clock to see which market can work, then compare the cost of a full day.',
  primaryLabel: 'Move the hours',
  controls: [
    select('trade', 'Business in both markets', [['tailor','Tailor · 08:00–18:00'],['lighting','Lighting shop · 09:00–19:00'],['coldroom','Cold room · 24 hours']], 'tailor'),
    range('startA', 'Market A · start of grid supply', 0, 23, 0, n => period(Number(n), 6)),
    range('startB', 'Market B · start of grid supply', 0, 23, 12, n => period(Number(n), 6)),
    range('hour', 'Look at the market at', 0, 23, 14, clock),
    select('backup', 'Backup available to each shop per day', [[0,'None'],[2,'2 hours'],[4,'4 hours'],[8,'8 hours']], '2')
  ],
  evaluate(state = {}) {
    const key = Object.hasOwn(trades, state.trade) ? state.trade : 'tailor';
    const trade = trades[key];
    const startA = number(state.startA, 0, 23), startB = number(state.startB, 12, 23);
    const hour = number(state.hour, 14, 23), backup = number(state.backup, 2, 8);
    const a = marketDay(trade, startA, backup), b = marketDay(trade, startB, backup);
    const left = a.schedule[hour], right = b.schedule[hour], gained = b.served - a.served;
    const comparison = gained === 0 ? 'Both markets get the same working time'
      : 'Market ' + (gained > 0 ? 'B' : 'A') + ' gains ' + Math.abs(gained) + (Math.abs(gained) === 1 ? ' working hour' : ' working hours');
    return {
      headline: comparison,
      body: trade.name + ' · ' + (trade.length === 24 ? 'continuous operation' : period(trade.start, trade.length)) +
        ' · ' + decimal(trade.load) + ' kW. At ' + clock(hour) + ', Market A is ' + marketStatus(left) +
        ' and Market B is ' + marketStatus(right) + '. A receives grid power ' + period(startA, 6) +
        ' and B receives it ' + period(startB, 6) + '.',
      metrics: [
        metric('Market A · powered working time', a.served + ' of ' + trade.length + ' h'),
        metric('Market B · powered working time', b.served + ' of ' + trade.length + ' h'),
        metric('Market A · backup spending', naira(a.backupCash) + '/day'),
        metric('Market B · backup spending', naira(b.backupCash) + '/day'),
        metric('A · grid and backup together', naira(a.totalCash) + '/day'),
        metric('B · grid and backup together', naira(b.totalCash) + '/day')
      ],
      links: [
        {label: 'Open Market A in the business calculator', url: a.calculatorUrl},
        {label: 'Open Market B in the business calculator', url: b.calculatorUrl}
      ],
      visual: {hour, stage: hour, option: key, trading: left.open, lit: left.working || right.working,
        level: b.served / trade.length, leftLit: left.working, rightLit: right.working,
        leftGrid: left.grid, rightGrid: right.grid, leftStart: startA, rightStart: startB,
        leftBackup: left.backup, rightBackup: right.backup}
    };
  },
  evidence: [{label: 'Business power-cost calculator', url: businessUrl}, {label: 'Record a real trading week in Gudu', url: '/gudu-diary.html'}],
  note: 'Illustrative trading day. Backup serves the earliest uncovered working hours. Each shop uses the business calculator’s example prices of ' + naira(business.grid) + '/kWh for grid power and ' + naira(business.old) + '/kWh for backup. The daily costs cover energy only. A cold-room hour means electrical service to its equipment.'
};

// Per-kWp AC yield in successive one-hour bins. The model day starts at noon
// with an empty battery; the next morning marks the end of the comparison.
const sunFactor = [.8, .75, .65, .5, .3, .12];
const coldRunHours = 18;
const dieselLitresPerKwh = 0.35, dieselPricePerLitre = 1000;
const insulationCost = 180000;

function coldRoomRun({panel, capacity, insulated, iceDay, fuelHours}) {
  const coldDemand = insulated ? 1.4 : 2;
  const usableCapacity = capacity * solarModel.dod / 100;
  const chargeEfficiency = solarModel.charge / 100, dischargeEfficiency = solarModel.eff / 100;
  const firstIceHour = iceDay ? 12 : 20;
  let stored = 0, genHours = 0, fuel = 0, coldHours = 0, iceServed = 0;
  const snapshots = [];
  for (let elapsed = 0; elapsed < coldRunHours; elapsed++) {
    const hour = (12 + elapsed) % 24;
    const iceDemand = onSchedule(hour, firstIceHour, 3) ? 2 : 0;
    const demand = coldDemand + iceDemand;
    const solar = panel * (sunFactor[elapsed] || 0);
    const direct = Math.min(solar, demand);
    const storedAtStart = stored;
    stored = Math.min(usableCapacity, stored + (solar - direct) * chargeEfficiency);
    const discharge = Math.min(demand - direct, stored * dischargeEfficiency);
    stored = Math.max(0, stored - discharge / dischargeEfficiency);
    const deficit = Math.max(0, demand - direct - discharge);
    const generator = deficit > 1e-8 && genHours < fuelHours ? deficit : 0;
    if (generator) genHours++;
    fuel += generator * dieselLitresPerKwh;
    const supplied = direct + discharge + generator;
    const coldFraction = Math.min(1, supplied / coldDemand);
    coldHours += coldFraction;
    iceServed += Math.min(iceDemand, Math.max(0, supplied - coldDemand));
    const sources = [['solar', direct], ['battery', discharge], ['generator', generator]]
      .filter(([, output]) => output > 1e-8).sort((a, b) => b[1] - a[1]);
    snapshots.push({hour, storedAtStart, coldFraction, generatorOn: generator > 1e-8,
      iceOn: iceDemand > 0 && supplied > coldDemand + 1e-8, source: sources[0]?.[0] || 'idle',
      mix: sources.map(([source]) => ({solar:'solar panels',battery:'stored energy',generator:'the generator'})[source]).join(' and ')});
  }
  const capital = panel * solarModel.pvCost + capacity * solarModel.batCost + (insulated ? insulationCost : 0);
  return {snapshots, stored, usableCapacity, genHours, fuel, coldHours, iceServed, capital};
}

function timeSinceNoon(n) {
  const offset = Number(n);
  return clock(12 + offset) + (offset >= 12 ? ' next morning' : '');
}

export const fish = {
  title: 'Keep the fish cold in Yenagoa',
  question: 'How much of a cold room’s overnight demand can a daytime system cover?',
  intro: 'Follow a riverside cold room from noon to 06:00. Give the shop a generator allowance, try solar and storage, and choose when to make ice.',
  primaryLabel: 'Explore the cold room',
  controls: [
    range('elapsed', 'Inspect the cold room at', 0, coldRunHours, 0, timeSinceNoon),
    select('panel', 'Rooftop solar capacity', [[0,'No panels'],[3,'3 kWp'],[6,'6 kWp'],[9,'9 kWp']], '6'),
    select('capacity', 'Battery nameplate capacity', [[0,'No battery'],[4,'4 kWh'],[8,'8 kWh'],[12,'12 kWh']], '8'),
    {id: 'insulated', label: 'Improve cold-room insulation', type: 'checkbox', initial: false},
    {id: 'iceDay', label: 'Move ice-making from 20:00 to 12:00', type: 'checkbox', initial: false},
    select('fuelHours', 'Generator run allowance', [[0,'No generator'],[4,'Up to 4 hours'],[8,'Up to 8 hours'],[18,'All 18 hours']], '4')
  ],
  evaluate(state = {}) {
    const panel = number(state.panel, 6, 9), capacity = number(state.capacity, 8, 12);
    const insulated = enabled(state.insulated), iceDay = enabled(state.iceDay);
    const fuelHours = number(state.fuelHours, 4, coldRunHours);
    const elapsed = number(state.elapsed, 0, coldRunHours);
    const r = coldRoomRun({panel, capacity, insulated, iceDay, fuelHours});
    const finished = elapsed === coldRunHours;
    const now = r.snapshots[Math.min(elapsed, coldRunHours - 1)];
    const hour = (12 + elapsed) % 24;
    const stored = finished ? r.stored : now.storedAtStart;
    const supplyAtCursor = now.mix || 'no electricity';
    const headline = finished ? '06:00 · the overnight account'
      : clock(hour) + ' · ' + (now.mix || 'equipment idle');
    const body = (finished ? 'The final hour used ' + supplyAtCursor + '. At sunrise the battery holds '
      : 'During ' + period(hour, 1) + ' the cold room gets ' + decimal(now.coldFraction * 100) +
        '% of its electrical demand. Stored energy at the start of that hour is ') + decimal(stored) +
      ' kWh. The totals cover the whole 18-hour run. The compressor has first call on power, followed by the ice machine.';
    return {
      headline, body,
      metrics: [
        metric('Cold-room power · equivalent runtime', decimal(r.coldHours) + ' of 18 h'),
        metric('Ice-machine energy supplied', decimal(r.iceServed) + ' of 6 kWh'),
        metric('Generator running time', r.genHours + ' h'),
        metric('Diesel used by sunrise', decimal(r.fuel) + ' L'),
        metric('Fuel spending for this run', naira(r.fuel * dieselPricePerLitre)),
        metric('Illustrative upfront upgrade cost', naira(r.capital))
      ],
      visual: {hour, stage: elapsed, lit: now.coldFraction >= 1 - 1e-8, level: now.coldFraction,
        solar: panel > 0, battery: capacity > 0, batteryLevel: r.usableCapacity ? stored / r.usableCapacity : 0,
        option: now.source, insulated, iceDay, iceOn: now.iceOn, generator: now.generatorOn,
        panelKW: panel, capacityKwh: capacity}
    };
  },
  evidence: [{label: 'Solar and battery investment calculator', url: solarUrl},
    {label: 'PowerLens assessment of local power options', url: '/solutions.html'}],
  note: 'Illustrative off-grid run with an empty battery at noon. Cooling draws 2 kW, or 1.4 kW with insulation. Ice-making adds 2 kW for three hours. The example afternoon produces 3.12 kWh per installed kWp, then no solar energy through 06:00. Battery depth of discharge is ' + solarModel.dod + '%, with ' + solarModel.charge + '% charging and ' + solarModel.eff + '% discharge efficiency. Diesel use is 0.35 L/kWh at ₦1,000/L. The example upgrade uses ' + naira(solarModel.pvCost) + '/kWp, ' + naira(solarModel.batCost) + '/kWh of battery and ₦180,000 for insulation. The existing cold room and generator are already paid for. Runtime measures electrical energy served. Temperature and food safety require measurements.'
};
