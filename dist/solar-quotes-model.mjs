const number = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 3});
export const formatNumber = value => number.format(value);
const hours = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const modes = ['unknown', 'ac', 'dc', 'nominal'];

function optional(value, label, max = 1e12) {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return null;
  if (!['string', 'number'].includes(typeof value) || !Number.isFinite(Number(value)) ||
      Number(value) < 0 || Number(value) > max) throw Error('Check ' + label + '. Enter a non-negative number in the stated unit.');
  return Number(value);
}
function minutesOfDay(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw Error('Enter a valid start and end time.');
  const [h, m] = value.split(':').map(Number);
  return 60 * h + m;
}
export function eveningTarget({from, until, load, fullDay = false, profile = null}) {
  const start = minutesOfDay(from), end = minutesOfDay(until);
  const kw = optional(load, 'the equipment load', 1e6);
  if (kw === null || kw <= 0) throw Error('Enter the combined running load in kW, above zero.');
  if (fullDay && start !== end) throw Error('For a full day, use the same start and end time.');
  if (!fullDay && start === end) throw Error('Select 24 hours or enter a different end time.');
  const duration = fullDay ? 24 : ((end - start + 1440) % 1440) / 60;
  const label = hours(start) + ' to ' + hours(end) + (fullDay || end < start ? ' next day' : '');
  if (profile === null) return {kw, duration, energy: kw * duration, label};
  if (!Array.isArray(profile) || profile.length !== duration ||
      !profile.every(value => Number.isFinite(value) && value >= 0) || Math.abs(Math.max(...profile) - kw) > 1e-8) {
    throw Error('The hourly schedule does not match these hours and peak load. Check the working-hours plan.');
  }
  return {kw, duration, energy:profile.reduce((sum,value) => sum + value,0), label, profile:[...profile]};
}

// A scheduled shift can start with a light load, then exceed the inverter or run
// the battery down. Report uninterrupted time from the start of the shift.
function scheduledCoverage(profile, delivered, inverter, kva) {
  let elapsed = 0, remaining = delivered;
  for (const demand of profile) {
    if (demand === 0) { elapsed++; continue; }
    if (remaining === 0) return {hours:elapsed,limit:'energy'};
    if ((inverter !== null && demand > inverter + 1e-9) ||
        (kva !== null && demand > kva + 1e-9)) return {hours:elapsed,limit:'power'};
    if (inverter === null || remaining === null) return {hours:null,limit:'unknown'};
    if (remaining + 1e-9 < demand) return {hours:elapsed + remaining / demand,limit:'energy'};
    remaining = Math.max(0,remaining - demand);
    elapsed++;
  }
  return {hours:elapsed,limit:'complete'};
}
export const illustrativeQuotes = [
  {pv: 2.4, capacity: 5, basis: 'dc', efficiency: 90, inverter: 2, price: 1800000, warranty: 'Battery: 5 years; inverter: 2 years. Labour coverage unstated.'},
  {pv: 3, capacity: 8, basis: 'nominal', usable: 80, efficiency: 90, kva: 3, price: 2300000, warranty: 'Panel product cover: 10 years. Other terms unstated.'}
];

export function compareQuote(raw, target) {
  const basis = raw.basis || 'unknown';
  if (!modes.includes(basis)) throw Error('Select the energy basis stated on the quote.');
  const pv = optional(raw.pv, 'panel capacity');
  const capacity = optional(raw.capacity, 'battery energy');
  const usable = basis === 'nominal' ? optional(raw.usable, 'usable battery percentage', 100) : null;
  const efficiency = ['dc', 'nominal'].includes(basis) ? optional(raw.efficiency, 'one-way efficiency percentage', 100) : null;
  const inverter = optional(raw.inverter, 'continuous inverter output');
  const kva = optional(raw.kva, 'inverter apparent power');
  const price = optional(raw.price, 'installed price');
  const warranty = (raw.warranty || '').trim();
  if (kva !== null && inverter !== null && inverter > kva + 1e-9) throw Error('Continuous kW exceeds the entered kVA. Check that both ratings refer to the same operating mode.');
  let delivered = null;
  if (capacity !== null) {
    if (basis === 'ac') delivered = capacity;
    if (basis === 'dc' && efficiency !== null) delivered = capacity * efficiency / 100;
    if (basis === 'nominal' && usable !== null && efficiency !== null) delivered = capacity * usable / 100 * efficiency / 100;
  }
  const excludedByKva = inverter === null && kva !== null && kva < target.kw;
  let powerPass = null;
  if (inverter !== null) powerPass = inverter + 1e-9 >= target.kw;
  else if (excludedByKva) powerPass = false;
  const energyPass = delivered === null ? null : delivered + 1e-9 >= target.energy;
  const missing = [];
  if (powerPass === null || (target.profile && inverter === null)) missing.push('continuous backup output in kW');
  if (capacity === null) missing.push('battery energy in kWh');
  if (basis === 'unknown') missing.push('whether the battery figure is nominal DC, usable DC or usable AC');
  if (basis === 'nominal' && usable === null) missing.push('usable battery percentage above the reserve');
  if (['nominal', 'dc'].includes(basis) && efficiency === null) missing.push('one-way DC-to-AC efficiency');
  const scheduled = target.profile ? scheduledCoverage(target.profile, delivered, inverter, kva) : null;
  let coveredHours = null;
  if (scheduled) coveredHours = scheduled.hours;
  else if (powerPass === false || delivered === 0) coveredHours = 0;
  else if (powerPass === true && delivered !== null) coveredHours = Math.min(target.duration, delivered / target.kw);
  const questions = [];
  if (excludedByKva) questions.push('The ' + formatNumber(kva) + ' kVA continuous backup rating cannot supply my ' + formatNumber(target.kw) + ' kW load even at unity power factor. What continuous kW and kVA ratings would cover my appliances?');
  else if (inverter === null) questions.push('What continuous AC output in kW can the installed system supply in battery-backup mode' + (kva !== null ? ', alongside the ' + formatNumber(kva) + ' kVA rating' : '') + '?');
  else if (!powerPass) questions.push('The quoted ' + formatNumber(inverter) + ' kW falls below my ' + formatNumber(target.kw) + ' kW running load. Which loads would I have to leave off?');
  if (delivered === null) {
    if (capacity === null || basis === 'unknown') questions.push('How many usable kWh will reach my appliances from a full battery, after the operating reserve and conversion losses?');
    else if (basis === 'nominal' && usable === null) questions.push('What part of the nominal ' + formatNumber(capacity) + ' kWh can be discharged above the reserve, and what energy will reach the AC loads?');
    else questions.push('What one-way DC-to-AC efficiency applies at my running load, and how many usable AC kWh does that give?');
  } else if (!energyPass) questions.push('I need ' + formatNumber(target.energy) + ' kWh. How would your proposal cover the ' + formatNumber(target.energy - delivered) + ' kWh energy shortfall?');
  if (pv === null || pv === 0) questions.push('What panel capacity or other charging source is included, and how will the battery recharge before the next shift?');
  if (price === null) questions.push('What is the total installed price in naira, including delivery, taxes and labour?');
  if (!warranty) questions.push('What written warranties cover the panels, battery, inverter and labour, and who handles a claim?');
  if (pv !== null && pv > 0) questions.push('With the quoted ' + formatNumber(pv) + ' kWp of panels, how much energy can refill the battery on a cloudy day at my site?');
  if (warranty) questions.push('Which exclusions, battery cycle limits and labour charges apply to the written warranty?');
  questions.push('Can the battery and inverter deliver my simultaneous loads and any motor starting surges in backup mode?');
  if (price !== null) questions.push('Which items, commissioning work and ongoing charges are included in the ₦' + formatNumber(price) + ' installed price?');
  return {pv, capacity, basis, usable, efficiency, inverter, kva, price, warranty, delivered, excludedByKva, powerPass, energyPass, coveredHours, coverageLimit:scheduled?.limit, missing, questions: questions.slice(0, 3)};
}

export function readHouseholdTarget(hash) {
  if (typeof hash !== 'string' || hash.length > 2000) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.get('household') !== '1') return null;
  const load = Number(params.get('load'));
  const hours = Number(params.get('hours'));
  const energy = Number(params.get('energy'));
  if (!Number.isFinite(load) || load <= 0 || load > 1000) return null;
  if (!Number.isInteger(hours) || hours < 1 || hours > 24) return null;
  if (!Number.isFinite(energy) || energy <= 0 || energy > 24000) return null;
  const from = 18;
  const fullDay = hours === 24;
  const until = fullDay ? from : (from + hours) % 24;
  // Preserve both peak simultaneous power (for inverter testing) and actual daily backup kWh (for battery testing).
  let profile = null;
  let effectiveLoad = load;
  if (hours >= 2 && energy >= load - 1e-6 && energy < load * hours - 1e-6) {
    const rest = Math.max(0, (energy - load) / (hours - 1));
    profile = [load, ...Array(hours - 1).fill(rest)];
  } else if (energy < load) {
    effectiveLoad = Number((energy / hours).toFixed(3)) || load;
  }
  return {from, until, fullDay, hours, load: effectiveLoad, peakLoad: load, energy, profile};
}
