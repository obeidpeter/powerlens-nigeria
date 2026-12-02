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

export function planWindow({from, until, equipment}, assumptions = {}) {
  const hours = requiredHours(from, until);
  if (!Array.isArray(equipment) || !equipment.length || new Set(equipment).size !== equipment.length ||
      equipment.some(key => !appliances.some(item => item.key === key))) {
    throw new RangeError('Select at least one of the listed equipment loads.');
  }
  const tasks = Object.fromEntries(appliances.filter(item => equipment.includes(item.key)).map(item => [item.key, item.kw]));
  const load = Object.values(tasks).reduce((sum, kw) => sum + kw, 0);
  const schedule = Array.from({length: 24}, (_, hour) => hours.includes(hour) ? tasks : {});
  const results = {};
  for (const [option, day] of Object.entries(compare(assumptions, schedule))) {
    const rows = hours.map(hour => day.hours[hour]);
    const full = rows.filter(row => row.condition === 'full').length;
    const partial = rows.filter(row => row.condition === 'partial').length;
    results[option] = {
      rows, full, partial, off: rows.length - full - partial,
      missing: day.missing, supplied: day.energy, dailyCost: day.market / 365
    };
  }
  return {hours, load, energy: hours.length * load, results};
}
