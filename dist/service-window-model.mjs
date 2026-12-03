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

export const maxCustomItems = 12;
export const tailoringExample = {
  from:9, until:17, equipment:[],
  custom:[
    {label:'Sewing machine', watts:100, quantity:2, from:9, hours:6},
    {label:'Iron', watts:1000, quantity:1, from:13, hours:1},
    {label:'LED light', watts:10, quantity:4, from:9, hours:8}
  ]
};
const finitePositive = (value,max) => Number.isFinite(value) && value>0 && value<=max;

export function shiftProfile({from,until,equipment,custom=[]}) {
  const hours=requiredHours(from,until);
  if (!Array.isArray(equipment) || new Set(equipment).size !== equipment.length ||
      equipment.some(key=>!appliances.some(item=>item.key===key))) throw new RangeError('Choose supported preset equipment.');
  if (!Array.isArray(custom) || custom.length>maxCustomItems) throw new RangeError('Use up to 12 custom appliance rows.');
  if (!equipment.length && !custom.length) throw new RangeError('Choose a preset or add an appliance.');
  const items=appliances.filter(item=>equipment.includes(item.key));
  const fixed=Object.fromEntries(items.map(item=>[item.key,item.kw]));
  const schedule=Array.from({length:24},(_,h)=>hours.includes(h) ? {...fixed} : {});
  for (const [index,row] of custom.entries()) {
    if (!row || typeof row.label!=='string' || !row.label.trim() || row.label.trim().length>50) {
      throw new RangeError('Give appliance '+(index+1)+' a name of up to 50 characters.');
    }
    const {watts,quantity,from:start,hours:duration}=row;
    if (!finitePositive(watts,1000000) || watts<0.001 || !Number.isInteger(quantity) || !finitePositive(quantity,1000)) {
      throw new RangeError('Enter positive watts per appliance and a whole quantity for '+row.label+'.');
    }
    const offset=hours.indexOf(start);
    if (offset<0 || !Number.isInteger(duration) || duration<1 || offset+duration>hours.length) {
      throw new RangeError(row.label+' must start in the shift and finish by closing time.');
    }
    const kw=watts*quantity/1000;
    for(const h of hours.slice(offset,offset+duration)) schedule[h].custom=(schedule[h].custom || 0)+kw;
    items.push({key:'custom-'+index,label:row.label.trim(),watts,quantity,kw,from:start,hours:duration});
  }
  const profile=hours.map(h=>Math.round(Object.values(schedule[h]).reduce((sum,kw)=>sum+kw*1e9,0))/1e9);
  const load=Math.max(...profile);
  if(load>1e6) throw new RangeError('Check your equipment totals. The combined running limit is one million kW.');
  return {hours,schedule,profile,items,load,energy:custom.length ? Math.round(profile.reduce((sum,kw)=>sum+kw*1e9,0))/1e9 : hours.length*load,active:profile.filter(kw=>kw>0).length};
}

export function solarShiftLink(target) {
  const params = new URLSearchParams({shift:'1', from:String(target.from), until:String(target.until), equipment:target.equipment.join(',')});
  if(target.custom?.length) params.set('custom',JSON.stringify(target.custom.map(r=>[r.label,r.watts,r.quantity,r.from,r.hours])));
  return '/solar-quotes.html#' + params;
}

export function readSolarShift(hash) {
  if (typeof hash!=='string' || hash.length>16000) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.get('shift') !== '1' || ['shift','from','until','equipment'].some(key => params.getAll(key).length !== 1) ||
      params.getAll('custom').length>1) return null;
  if (!['from','until'].every(key => /^(?:[0-9]|1[0-9]|2[0-3])$/.test(params.get(key)))) return null;
  const from = Number(params.get('from')), until = Number(params.get('until'));
  const keys = params.get('equipment') ? params.get('equipment').split(',') : [];
  try {
    const custom = params.has('custom') ? JSON.parse(params.get('custom')).map(row=>{
      if(!Array.isArray(row) || row.length!==5) throw new RangeError('Incomplete row');
      const [label,watts,quantity,from,hours]=row;
      return {label,watts,quantity,from,hours};
    }) : [];
    const {items,profile,energy,load}=shiftProfile({from,until,equipment:keys,custom});
    return {from, until, fullDay:from===until,equipment:items,load,...(custom.length ? {profile,energy} : {})};
  } catch { return null; }
}

export function planWindow(target, assumptions = {}) {
  const {hours,schedule,profile,load,energy,active}=shiftProfile(target);
  const results = {};
  for (const [option, day] of Object.entries(compare(assumptions, schedule))) {
    const rows = hours.map(hour => day.hours[hour].demand>0 ? day.hours[hour] : {...day.hours[hour],condition:'idle'});
    const full = rows.filter(row => row.condition === 'full').length;
    const partial = rows.filter(row => row.condition === 'partial').length;
    results[option] = {
      rows, full, partial, off:active-full-partial,active,
      missing: day.missing, supplied: day.energy, capital:day.capital, running:day.running, external:day.other, dailyCost: day.market === null ? null : day.market / 365
    };
  }
  return {hours, load, energy, active, profile,results};
}
