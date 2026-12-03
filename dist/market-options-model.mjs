import {traders, solar, equipment, priorities} from './market-model.mjs';
import {crf} from './model-engine.mjs';

import {supplyBands} from './trader-fuel.mjs';
export {tariffSource} from './trader-fuel.mjs';
export const options = {grid:'Improved grid', diesel:'Diesel generator', solar:'Solar and storage'};
export const fields = [
  ['all','load','Market load multiplier',1,0.25,4,0.05],
  ['all','rate','Financing rate (% per year)',12,0,60,0.1],
  ['grid','start','First grid hour (0–23)',6,0,23,1],
  ['grid','duration','Grid supply window (hours/day)',supplyBands.A.duration,0,24,1],
  ['grid','tariff','Energy tariff (₦/kWh)',supplyBands.A.tariff,0,5000,0.01],
  ['grid','upgrade','One-off network improvement (₦)',0,0,1e9,0.01],
  ['grid','share','Market share of upgrade (%)',40,0,100,1],
  ['diesel','generator','Generator output limit (kW)',4,0,50,0.05],
  ['diesel','fuel','Diesel price (₦/litre)',null,0,10000,0.01],
  ['diesel','genPrice','Generator purchase (₦/kW)',null,0,1e7,0.01],
  ['solar','panels','Solar array peak (kW)',6,0,50,0.05],
  ['solar','kwhPerKw','Solar yield (kWh per kW of array per day)',3.5,0,7,0.05],
  ['solar','storage','Usable battery capacity (kWh)',8,0,200,0.05],
  ['solar','power','Battery charge/discharge limit (kW)',3,0,50,0.05],
  ['solar','pvPrice','Array and inverter cost (₦/kW)',null,0,1e7,0.01],
  ['solar','cellPrice','Battery cost (₦/usable kWh)',null,0,1e7,0.01],
  ['solar','life','Battery replacement interval (years)',6,1,25,1],
].map(([group,key,label,value,min,max,step]) => ({group,key,label,value,min,max,step}));
export const defaults = Object.fromEntries(fields.map(f => [f.key,f.value]));
export const periods = ['evening','midday'];
const epsilon = 1e-8;
const efficiency = 0.95;
// Share of a day's solar energy produced in each clock hour. The curve comes from the
// market example; the amount of energy comes from the daily yield the reader enters.
const solarDayTotal = solar.reduce((sum,watts) => sum + watts,0);
export const solarShape = solar.map(watts => watts / solarDayTotal);
export const solarSource = 'https://globalsolaratlas.info/downloads/nigeria';

function validNumber(f,value) {
  if (value === null && f.value === null) return true;
  return typeof value === 'number' && Number.isFinite(value) && value >= f.min && value <= f.max
    && (f.step !== 1 || Number.isInteger(value));
}
export function fromQuery(params) {
  const values = {...defaults, ice:'evening'};
  for (const f of fields) {
    const raw = params.get(f.key);
    if (raw != null && raw.trim() && validNumber(f,Number(raw))) values[f.key] = Number(raw);
  }
  if (periods.includes(params.get('ice'))) values.ice = params.get('ice');
  return values;
}
export function toQuery(values) {
  const q = new URLSearchParams();
  for (const f of fields) if (values[f.key] != null && values[f.key] !== f.value) q.set(f.key, String(values[f.key]));
  if (values.ice === 'midday') q.set('ice','midday');
  return q;
}
function demandAt(hour,load,iceStart) {
  const active = t => hour >= t.start && hour < t.end;
  const tasks = Object.fromEntries(traders.map(t => [t.key,active(t) ? load * t.watts / 1000 : 0]));
  tasks.ice = hour >= iceStart && hour < iceStart + 2 ? load * 1.65 : 0;
  return {hour,tasks,demand:Object.values(tasks).reduce((a,b)=>a+b,0)};
}
function allocate(row,supply) {
  let available = supply;
  const status = {};
  for (const key of Object.hasOwn(row.tasks,'custom') ? [...priorities.fish,'custom'] : priorities.fish) {
    const need = row.tasks[key];
    const assigned = Math.min(need,available);
    available -= assigned;
    status[key] = need === 0 ? 'closed' : assigned + epsilon >= need ? 'working' : assigned > epsilon ? 'partial' : 'paused';
  }
  return status;
}
// Each entry spans an hour. Charging and discharge limits apply on the AC side.
function solarDay(profile,values,opening) {
  let charge = opening;
  return profile.map(row => {
    const sun = solarShape[row.hour] * values.kwhPerKw * values.panels;
    const direct = Math.min(row.demand,sun);
    const discharge = Math.min(row.demand - direct,values.power,charge*efficiency);
    const recharge = Math.min(sun - direct,values.power,(values.storage-charge)/efficiency);
    const initial = charge;
    charge = Math.min(values.storage, Math.max(0,charge + recharge*efficiency - discharge/efficiency));
    return {...row,supplied:direct+discharge,sun,direct,recharge,discharge,opening:initial,charge};
  });
}
function periodicSolar(profile,v) {
  // Daily storage changes form a sum of increments clipped to [0, C]. Its
  // fixed point is the lower endpoint for a deficit day, the upper for a surplus.
  const unconstrained = profile.reduce((net,row) => {
    const spare = solarShape[row.hour]*v.kwhPerKw*v.panels - row.demand;
    return net + (spare>=0 ? Math.min(v.power,spare)*efficiency : -Math.min(v.power,-spare)/efficiency);
  },0);
  const first = solarDay(profile,v,unconstrained>epsilon ? v.storage : 0);
  return solarDay(profile,v,first[23].charge);
}
function total(rows,key) {return rows.reduce((sum,r)=>sum+r[key],0);}
// A custom schedule has one row of kW loads per clock hour. An omitted task is idle.
function scheduledProfile(schedule) {
  if (!Array.isArray(schedule) || schedule.length !== 24) throw new RangeError('Expected 24 hourly loads');
  return Array.from(schedule, (row, hour) => {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        Object.keys(row).some(key => key !== 'custom' && !priorities.fish.includes(key))) throw new RangeError('Unknown hourly load');
    const tasks = {};
    for (const key of Object.hasOwn(row,'custom') ? [...priorities.fish,'custom'] : priorities.fish) {
      const kw = row[key] === undefined ? 0 : row[key];
      if (!Number.isFinite(kw) || kw < 0) throw new RangeError('Hourly loads must be non-negative kW');
      tasks[key] = kw;
    }
    return {hour, tasks, demand: Object.values(tasks).reduce((sum, kw) => sum + kw, 0)};
  });
}
export function compare(input={}, schedule) {
  const v = {...defaults,ice:'evening',...input};
  for (const f of fields) if (!validNumber(f,v[f.key])) throw new RangeError(f.label);
  if (!periods.includes(v.ice)) throw new RangeError('Ice-making window');
  const profile = schedule === undefined
    ? Array.from({length:24},(_,h)=>demandAt(h,v.load,v.ice==='midday'?12:18))
    : scheduledProfile(schedule);
  const gridHours = profile.map(row=>({...row,supplied:(row.hour-v.start+24)%24<v.duration ? row.demand : 0}));
  const dieselHours = profile.map(row=>({...row,supplied:Math.min(row.demand,v.generator)}));
  const solarHours = periodicSolar(profile,v);
  const demand = total(profile,'demand');
  const annualUpgrade = v.upgrade * crf(v.rate,15);
  const genCapex = v.generator*v.genPrice;
  const arrayCapex = v.panels*v.pvPrice;
  const batteryCapex = v.storage*v.cellPrice;
  const costs = {
    grid: {capital:annualUpgrade, running:total(gridHours,'supplied')*365*v.tariff, other:annualUpgrade*(1-v.share/100)},
    diesel: {capital:genCapex*crf(v.rate,8), running:total(dieselHours,'supplied')*365*equipment.litresPerKWh*v.fuel+genCapex*0.05, other:0},
    solar: {capital:arrayCapex*crf(v.rate,15)+batteryCapex*crf(v.rate,v.life), running:arrayCapex*0.015+batteryCapex*0.01, other:0}
  };
  const results = {};
  for (const [id,hours] of Object.entries({grid:gridHours,diesel:dieselHours,solar:solarHours})) {
    for (const row of hours) {
      row.missing = Math.max(0,row.demand-row.supplied);
      row.condition = row.missing < epsilon ? 'full' : row.supplied > epsilon ? 'partial' : 'off';
      row.status = allocate(row,row.supplied);
    }
    const cost = costs[id];
    const purchaseKnown = id === 'grid' || (id === 'diesel' ? v.genPrice !== null : v.pvPrice !== null && v.cellPrice !== null);
    const runningKnown = purchaseKnown && (id !== 'diesel' || v.fuel !== null);
    const capital = purchaseKnown ? cost.capital : null;
    const running = runningKnown ? cost.running : null;
    const other = cost.other;
    const annual = runningKnown ? capital+running : null;
    results[id] = {hours, full:hours.filter(h=>h.condition==='full').length,
      partial:hours.filter(h=>h.condition==='partial').length,off:hours.filter(h=>h.condition==='off').length,
      energy:total(hours,'supplied'), missing:total(hours,'missing'), demand,
      capital, running, other, annual, market:annual === null ? null : annual-other};
  }
  return results;
}

// The solar resource behind a result, in the units a reader can check against a state figure.
export function solarOutputNote(values) {
  const n = value => new Intl.NumberFormat('en-NG',{maximumFractionDigits:2}).format(value);
  return n(values.panels) + ' kW array × ' + n(values.kwhPerKw) + ' kWh per kW a day = ' +
    n(values.panels*values.kwhPerKw) + ' kWh of solar output a day, before battery losses.';
}

// Human-readable inputs for each priced scenario; the annual reconciliation appears beside it.
export function costInputs(id, values, energy) {
  const n = value => new Intl.NumberFormat('en-NG',{maximumFractionDigits:3}).format(value);
  if (id === 'grid') {
    return n(energy) + ' kWh/day × ₦' + n(values.tariff) + '/kWh = ₦' + n(energy*values.tariff) +
      ' energy/day. Upgrade: ₦' + n(values.upgrade) + ' × ' + n(values.share) + '% market share, financed over 15 years.';
  }
  if (id === 'diesel') {
    if (values.fuel===null || values.genPrice===null) return 'Diesel cost needs a pump price and generator purchase quote. For an owned generator, entering zero purchase cost compares fuel spending alone.';
    const litres=energy*equipment.litresPerKWh;
    return n(energy) + ' kWh/day × ' + n(equipment.litresPerKWh) + ' L/kWh × ₦' + n(values.fuel) +
      '/L = ₦' + n(litres*values.fuel) + ' fuel/day. Generator: ' + n(values.generator) + ' kW × ₦' + n(values.genPrice) + '/kW, financed over 8 years; annual upkeep is 5% of its purchase price.';
  }
  if (values.pvPrice===null || values.cellPrice===null) return 'Solar cost needs unit prices for the array with inverter and the usable battery capacity.';
  return 'Array: ' + n(values.panels) + ' kW × ₦' + n(values.pvPrice) + '/kW over 15 years. Battery: ' +
    n(values.storage) + ' usable kWh × ₦' + n(values.cellPrice) + '/kWh over ' + n(values.life) +
    ' years. Annual upkeep: 1.5% of the array and 1% of the battery purchase price.';
}
