import {traders} from './market-model.mjs';
import {compare} from './market-options-model.mjs';

export const appliances = [
  ...traders.map(({key, task, watts}) => ({key, label: task, kw: watts / 1000})),
  {key: 'ice', label: 'Ice maker', kw: 1.65}
];
export const initialTarget = {from: 18, until: 22, equipment: ['fish', 'stalls']};

export function requiredHours(from, until) {
  if (![from, until].every(hour => Number.isInteger(hour) && hour >= 0 && hour <= 23)) {
    throw new RangeError('Select whole hours from 00:00 through 23:00.');
  }
  const length = (until - from + 24) % 24 || 24;
  return Array.from({length}, (_, offset) => (from + offset) % 24);
}

function selectedAppliances(equipment) {
  if (!Array.isArray(equipment) || !equipment.length || new Set(equipment).size !== equipment.length ||
      equipment.some(key => !appliances.some(item => item.key === key))) {
    throw new RangeError('Select at least one of the listed equipment loads.');
  }
  return appliances.filter(item => equipment.includes(item.key));
}
const runningLoad = items => items.reduce((watts, item) => watts + Math.round(item.kw * 1000), 0) / 1000;

export function solarShiftLink(target) {
  const params = new URLSearchParams({shift:'1', from:String(target.from), until:String(target.until), equipment:target.equipment.join(',')});
  return '/solar-quotes.html#' + params;
}

export function readSolarShift(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.get('shift') !== '1' || ['shift','from','until','equipment'].some(key => params.getAll(key).length !== 1)) return null;
  if (!['from','until'].every(key => /^(?:[0-9]|1[0-9]|2[0-3])$/.test(params.get(key)))) return null;
  const from = Number(params.get('from')), until = Number(params.get('until'));
  const keys = params.get('equipment').split(',');
  try {
    const items = selectedAppliances(keys);
    return {from, until, fullDay:from === until, equipment:items, load:runningLoad(items)};
  } catch { return null; }
}

export function planWindow({from, until, equipment}, assumptions = {}) {
  const hours = requiredHours(from, until);
  const items = selectedAppliances(equipment);
  const tasks = Object.fromEntries(items.map(item => [item.key, item.kw]));
  const load = runningLoad(items);
  const schedule = Array.from({length: 24}, (_, hour) => hours.includes(hour) ? tasks : {});
  const results = {};
  for (const [option, day] of Object.entries(compare(assumptions, schedule))) {
    const rows = hours.map(hour => day.hours[hour]);
    const full = rows.filter(row => row.condition === 'full').length;
    const partial = rows.filter(row => row.condition === 'partial').length;
    results[option] = {
      rows, full, partial, off: rows.length - full - partial,
      missing: day.missing, supplied: day.energy, capital:day.capital, running:day.running, external:day.other, dailyCost: day.market === null ? null : day.market / 365
    };
  }
  return {hours, load, energy: hours.length * load, results};
}
