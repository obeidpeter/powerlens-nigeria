// Household Generator vs. Solar Reality Check with inductive surge-load warnings,
// staggered-load simultaneity control, verified state solar yields (Global Solar Atlas 2.0),
// and 5-year Total Cost of Ownership (TCO) including battery replacement cycles.
import solarYields from './data/state-solar-yield.mjs';

export const storageKey = 'powerlens-household-power-v1';
export {solarYields};

export const presets = Object.freeze([
  {id: 'lights', label: 'LED bulbs', watts: 12, surge: 1.0, count: 6, hours: 6, inductive: false, staggered: false},
  {id: 'fans', label: 'Ceiling / standing fans', watts: 65, surge: 1.3, count: 2, hours: 8, inductive: true, staggered: false},
  {id: 'tv', label: 'TV, decoder & Wi-Fi / Starlink', watts: 120, surge: 1.0, count: 1, hours: 6, inductive: false, staggered: false},
  {id: 'laptops', label: 'Laptops & phone charging', watts: 80, surge: 1.0, count: 1, hours: 6, inductive: false, staggered: false},
  {id: 'freezer', label: 'Refrigerator / chest freezer', watts: 180, surge: 3.5, count: 1, hours: 10, inductive: true, staggered: false},
  {id: 'pump', label: '1 HP borehole / water pump', watts: 750, surge: 3.5, count: 0, hours: 0.5, inductive: true, staggered: true},
  {id: 'ac-inv', label: '1 HP Inverter AC', watts: 900, surge: 1.3, count: 0, hours: 4, inductive: true, staggered: false},
  {id: 'ac-std', label: '1 HP Non-inverter AC', watts: 1000, surge: 3.0, count: 0, hours: 4, inductive: true, staggered: false},
  {id: 'iron', label: 'Electric iron / kettle (resistive)', watts: 1200, surge: 1.0, count: 0, hours: 0.5, inductive: false, staggered: true},
]);

export const defaultAssumptions = Object.freeze({
  state: '',
  inverterKva: 2.5,
  powerFactor: 0.8,
  inverterSurgeMultiple: 2.0,
  batteryType: 'lifepo4', // lifepo4 (80% usable DoD, ~8 yr) or tubular (50% usable DoD, ~2.5 yr)
  batteryLifeYears: null, // null -> auto by chemistry (8 for lifepo4, 2.5 for tubular)
  batteryReplacementCost: null, // null -> default 45% of solar quote rounded to nearest ₦50k
  inverterEfficiency: 0.85,
  sunHours: 4.2,
  rooftopDerate: 0.85, // applied to Global Solar Atlas optimal free-standing PVOUT for rooftop tilt, dust & battery charging
  gridHoursPerDay: 8,
  fuelType: 'petrol', // petrol or diesel
  petrolPrice: 1000,
  dieselPrice: 1350,
  petrolLitresPerKwh: 0.55,
  dieselLitresPerKwh: 0.36,
  genMonthlyMaint: 12000,
  solarQuote: 3200000,
});

export const naira = value => '₦' + Math.round(value).toLocaleString('en-NG');

function finite(value, min, max, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error('Check ' + label + ' (expected ' + min + ' to ' + max + ').');
  return n;
}

export function solarYieldForState(stateSlug) {
  if (!stateSlug || !Object.hasOwn(solarYields.states, stateSlug)) return null;
  const entry = solarYields.states[stateSlug];
  const optimalDaily = entry.pvoutYear / 365;
  return {
    state: stateSlug,
    name: entry.name,
    zone: entry.zone,
    pvoutYear: entry.pvoutYear,
    optimalDailyKwhPerKwp: Number(optimalDaily.toFixed(2)),
    usableDailyKwhPerKwp: Number((optimalDaily * defaultAssumptions.rooftopDerate).toFixed(2)),
    sourceTitle: solarYields.sourceTitle,
    sourceOrg: solarYields.sourceOrg,
    sourceUrl: solarYields.sourceUrl,
  };
}

export function defaultBatteryLife(batteryType) {
  return batteryType === 'tubular' ? 2.5 : 8;
}

export function defaultBatteryReplacementCost(solarQuote) {
  return Math.max(50000, Math.round((Number(solarQuote || 0) * 0.45) / 50000) * 50000);
}

export function evaluateHouseholdPower(appliances, rawAssumptions = {}) {
  const a = {...defaultAssumptions, ...rawAssumptions};
  const inverterKva = finite(a.inverterKva, 0.5, 50, 'inverter rating (kVA)');
  const powerFactor = finite(a.powerFactor, 0.6, 1.0, 'power factor');
  const inverterSurgeMultiple = finite(a.inverterSurgeMultiple, 1.2, 3.0, 'inverter surge rating');
  const inverterEfficiency = finite(a.inverterEfficiency, 0.6, 0.98, 'inverter efficiency');
  const sunHours = finite(a.sunHours, 2.0, 7.0, 'peak sun hours');
  const gridHoursPerDay = finite(a.gridHoursPerDay, 0, 24, 'average grid hours per day');
  const petrolPrice = finite(a.petrolPrice, 100, 10000, 'petrol price (₦/L)');
  const dieselPrice = finite(a.dieselPrice, 100, 10000, 'diesel price (₦/L)');
  const genMonthlyMaint = finite(a.genMonthlyMaint, 0, 5e6, 'monthly generator maintenance');
  const solarQuote = finite(a.solarQuote, 100000, 1e8, 'solar + battery quote');
  const batteryType = a.batteryType === 'tubular' ? 'tubular' : 'lifepo4';
  const dod = batteryType === 'tubular' ? 0.50 : 0.80;
  const batteryLifeYears = a.batteryLifeYears !== null && a.batteryLifeYears !== '' && a.batteryLifeYears !== undefined
    ? finite(a.batteryLifeYears, 1, 15, 'battery lifespan (years)')
    : defaultBatteryLife(batteryType);
  const batteryReplacementCost = a.batteryReplacementCost !== null && a.batteryReplacementCost !== '' && a.batteryReplacementCost !== undefined
    ? finite(a.batteryReplacementCost, 0, 1e8, 'battery replacement cost')
    : defaultBatteryReplacementCost(solarQuote);

  let simultaneousWatts = 0;
  let unStaggeredWatts = 0;
  let maxStaggeredWatts = 0;
  let dailyWh = 0;
  const activeAppliances = [];

  for (const item of appliances) {
    const label = String(item.label || 'Custom appliance').trim().slice(0, 80) || 'Custom appliance';
    const count = finite(item.count, 0, 50, label + ' quantity');
    if (count === 0) continue;
    const watts = finite(item.watts, 1, 20000, label + ' watts');
    const surge = finite(item.surge ?? 1, 1, 6, label + ' surge multiplier');
    const hours = finite(item.hours, 0, 24, label + ' hours/day');
    const staggered = Boolean(item.staggered);
    const totalW = count * watts;
    const wh = totalW * hours;

    unStaggeredWatts += totalW;
    if (staggered) {
      if (totalW > maxStaggeredWatts) maxStaggeredWatts = totalW;
    } else {
      simultaneousWatts += totalW;
    }
    dailyWh += wh;
    activeAppliances.push({
      id: item.id || '',
      label,
      count,
      watts,
      totalW,
      surge,
      hours,
      staggered,
      dailyKwh: wh / 1000,
      inductive: Boolean(item.inductive) || surge > 1.05,
    });
  }

  if (!activeAppliances.length) {
    throw new Error('Select at least one appliance with quantity 1 or more.');
  }

  const runningWatts = simultaneousWatts + maxStaggeredWatts;
  const staggeredSavingsWatts = Math.max(0, unStaggeredWatts - runningWatts);

  // Peak startup surge: evaluate worst-case instant when any single motor starts.
  // - If a simultaneous appliance starts, it surges on top of simultaneous + heaviest staggered load.
  // - If a staggered appliance starts, it surges on top of simultaneous loads + itself (staggered loads don't run together).
  let peakSurgeWatts = runningWatts;
  let worstSurgeAppliance = null;
  for (const item of activeAppliances) {
    const extra = item.watts * (item.surge - 1);
    const candidatePeak = item.staggered
      ? simultaneousWatts + item.totalW + extra
      : runningWatts + extra;
    if (candidatePeak > peakSurgeWatts || (extra > 0 && !worstSurgeAppliance)) {
      if (extra > 0 && (!worstSurgeAppliance || candidatePeak > peakSurgeWatts || item.watts * item.surge > worstSurgeAppliance.surgeW)) {
        worstSurgeAppliance = {
          label: item.label,
          runningW: item.watts,
          surgeW: Math.round(item.watts * item.surge),
          multiplier: item.surge,
        };
      }
      if (candidatePeak > peakSurgeWatts) peakSurgeWatts = candidatePeak;
    }
  }
  peakSurgeWatts = Math.round(peakSurgeWatts);

  const dailyKwh = dailyWh / 1000;
  const offGridShare = (24 - gridHoursPerDay) / 24;
  const backupDailyKwh = dailyKwh * offGridShare;

  const inverterContinuousW = Math.round(inverterKva * 1000 * powerFactor);
  const inverterSurgeW = Math.round(inverterContinuousW * inverterSurgeMultiple);
  const continuousOverload = runningWatts > inverterContinuousW;
  const surgeOverload = peakSurgeWatts > inverterSurgeW;

  // Minimum safe inverter sizing with 25% continuous headroom and surge clearance.
  const minKvaContinuous = (runningWatts * 1.25) / (1000 * powerFactor);
  const minKvaSurge = peakSurgeWatts / (1000 * powerFactor * inverterSurgeMultiple);
  const recommendedInverterKva = Math.ceil(Math.max(minKvaContinuous, minKvaSurge) * 2) / 2;

  // Battery & solar sizing for off-grid backup portion.
  const usableBatteryKwh = backupDailyKwh / inverterEfficiency;
  const nominalBatteryKwh = usableBatteryKwh / dod;
  const stateSolar = solarYieldForState(a.state);
  const usableDailyKwhPerKwp = stateSolar
    ? stateSolar.usableDailyKwhPerKwp
    : Number((sunHours * 0.78).toFixed(3));
  const recommendedSolarKw = backupDailyKwh / usableDailyKwhPerKwp;

  // Generator fuel comparison for serving the same off-grid backup energy.
  const isDiesel = a.fuelType === 'diesel';
  const fuelPrice = isDiesel ? dieselPrice : petrolPrice;
  const litresPerKwh = isDiesel ? a.dieselLitresPerKwh : a.petrolLitresPerKwh;
  const monthlyBackupKwh = backupDailyKwh * 30;
  const monthlyFuelLitres = monthlyBackupKwh * litresPerKwh;
  const monthlyFuelCost = monthlyFuelLitres * fuelPrice;
  const monthlyGenCost = monthlyFuelCost + genMonthlyMaint;
  const annualGenCost = monthlyGenCost * 12;
  const simplePaybackMonths = monthlyGenCost > 0 ? solarQuote / monthlyGenCost : null;

  // 5-Year Total Cost of Ownership (60 months) incorporating battery replacement cycles.
  const fiveYearGenCost = Math.round(annualGenCost * 5);
  const batteryReplacementsIn5Years = batteryLifeYears < 5 ? Math.floor((5 - 0.01) / batteryLifeYears) : 0;
  const fiveYearBatteryReplacementCost = Math.round(batteryReplacementsIn5Years * batteryReplacementCost);
  const fiveYearSolarTco = Math.round(solarQuote + fiveYearBatteryReplacementCost);
  const fiveYearNetSavings = Math.round(fiveYearGenCost - fiveYearSolarTco);

  // Month-by-month TCO payback (up to 120 months / 10 years) accounting for scheduled battery replacements.
  let tcoPaybackMonths = null;
  if (monthlyGenCost > 0) {
    const lifeMonths = Math.max(12, Math.round(batteryLifeYears * 12));
    let solarCum = solarQuote;
    let genCum = 0;
    for (let m = 1; m <= 120; m++) {
      if (m > 1 && (m - 1) % lifeMonths === 0) solarCum += batteryReplacementCost;
      genCum += monthlyGenCost;
      if (genCum >= solarCum) {
        tcoPaybackMonths = m;
        break;
      }
    }
  }

  const warnings = [];
  if (continuousOverload) {
    warnings.push(
      'Continuous overload: Your simultaneous peak load is ' + Math.round(runningWatts).toLocaleString('en-NG') + ' W, which exceeds a ' + inverterKva + ' kVA inverter’s ~' + inverterContinuousW.toLocaleString('en-NG') + ' W continuous rating (at ' + powerFactor + ' power factor). Stagger heavy appliances or step up to at least ' + recommendedInverterKva.toFixed(1) + ' kVA.'
    );
  }
  if (surgeOverload && worstSurgeAppliance) {
    warnings.push(
      'Motor startup surge trip risk: Starting ' + worstSurgeAppliance.label + ' draws ~' + worstSurgeAppliance.surgeW.toLocaleString('en-NG') + ' W (' + worstSurgeAppliance.multiplier + '× startup surge), pushing peak load to ' + peakSurgeWatts.toLocaleString('en-NG') + ' W — above a ' + inverterKva + ' kVA inverter’s ~' + inverterSurgeW.toLocaleString('en-NG') + ' W surge ceiling. Keep high-surge pumps/ACs on grid/generator or size to ≥' + recommendedInverterKva.toFixed(1) + ' kVA.'
    );
  } else if (worstSurgeAppliance && worstSurgeAppliance.multiplier >= 3) {
    warnings.push(
      'Inductive startup note: ' + worstSurgeAppliance.label + ' surges to ~' + worstSurgeAppliance.surgeW.toLocaleString('en-NG') + ' W on startup (' + worstSurgeAppliance.multiplier + '×). Verify your inverter’s true pure-sine-wave surge spec before connecting it.'
    );
  }
  if (activeAppliances.some(item => item.label.toLowerCase().includes('iron') || item.label.toLowerCase().includes('kettle'))) {
    warnings.push('Heating load note: Resistive heating appliances (irons, kettles, cookers) drain solar batteries rapidly. Keep them on grid supply where possible.');
  }
  if (batteryType === 'tubular' && batteryReplacementsIn5Years >= 1) {
    warnings.push(
      'Tubular battery replacement cycle: At an assumed ' + batteryLifeYears + '-year lifespan, tubular lead-acid batteries require ' + batteryReplacementsIn5Years + ' replacement' + (batteryReplacementsIn5Years === 1 ? '' : 's') + ' within 5 years (~' + naira(fiveYearBatteryReplacementCost) + '). Compare 5-year TCO against LiFePO4.'
    );
  }

  return {
    state: stateSolar ? stateSolar.state : '',
    stateSolar,
    usableDailyKwhPerKwp,
    runningWatts: Math.round(runningWatts),
    gridHoursPerDay,
    simultaneousWatts: Math.round(simultaneousWatts),
    maxStaggeredWatts: Math.round(maxStaggeredWatts),
    unStaggeredWatts: Math.round(unStaggeredWatts),
    staggeredSavingsWatts: Math.round(staggeredSavingsWatts),
    peakSurgeWatts,
    worstSurgeAppliance,
    dailyKwh: Number(dailyKwh.toFixed(2)),
    backupDailyKwh: Number(backupDailyKwh.toFixed(2)),
    inverterKva,
    inverterContinuousW,
    inverterSurgeW,
    continuousOverload,
    surgeOverload,
    recommendedInverterKva,
    nominalBatteryKwh: Number(nominalBatteryKwh.toFixed(2)),
    usableBatteryKwh: Number(usableBatteryKwh.toFixed(2)),
    recommendedSolarKw: Number(recommendedSolarKw.toFixed(2)),
    batteryType,
    batteryLifeYears,
    batteryReplacementCost: Math.round(batteryReplacementCost),
    batteryReplacementsIn5Years,
    fiveYearBatteryReplacementCost,
    fiveYearSolarTco,
    fiveYearGenCost,
    fiveYearNetSavings,
    tcoPaybackMonths,
    fuelType: a.fuelType,
    fuelPrice,
    monthlyFuelLitres: Number(monthlyFuelLitres.toFixed(1)),
    monthlyFuelCost: Math.round(monthlyFuelCost),
    monthlyGenCost: Math.round(monthlyGenCost),
    annualGenCost: Math.round(annualGenCost),
    solarQuote: Math.round(solarQuote),
    simplePaybackMonths: simplePaybackMonths !== null ? Number(simplePaybackMonths.toFixed(1)) : null,
    warnings,
    activeAppliances,
  };
}

export function saveHouseholdPlan(storage, plan) {
  if (!storage || !plan) return;
  const clean = {
    version: 1,
    appliances: Array.isArray(plan.appliances) ? plan.appliances.slice(0, 40).map(item => ({
      id: String(item.id || '').slice(0, 40),
      label: String(item.label || 'Custom appliance').slice(0, 80),
      count: Number(item.count) || 0,
      watts: Number(item.watts) || 10,
      surge: Number(item.surge) || 1,
      hours: Number(item.hours) || 0,
      staggered: Boolean(item.staggered),
      custom: Boolean(item.custom),
    })) : [],
    assumptions: {
      state: String(plan.assumptions?.state || ''),
      inverterKva: Number(plan.assumptions?.inverterKva) || defaultAssumptions.inverterKva,
      batteryType: plan.assumptions?.batteryType === 'tubular' ? 'tubular' : 'lifepo4',
      batteryLifeYears: plan.assumptions?.batteryLifeYears ? Number(plan.assumptions.batteryLifeYears) : null,
      batteryReplacementCost: plan.assumptions?.batteryReplacementCost !== null && plan.assumptions?.batteryReplacementCost !== undefined && plan.assumptions?.batteryReplacementCost !== ''
        ? Number(plan.assumptions.batteryReplacementCost) : null,
      gridHoursPerDay: Number(plan.assumptions?.gridHoursPerDay ?? defaultAssumptions.gridHoursPerDay),
      fuelType: plan.assumptions?.fuelType === 'diesel' ? 'diesel' : 'petrol',
      fuelPrice: Number(plan.assumptions?.fuelPrice) || defaultAssumptions.petrolPrice,
      genMonthlyMaint: Number(plan.assumptions?.genMonthlyMaint ?? defaultAssumptions.genMonthlyMaint),
      solarQuote: Number(plan.assumptions?.solarQuote) || defaultAssumptions.solarQuote,
    },
  };
  storage.setItem(storageKey, JSON.stringify(clean));
}

export function loadHouseholdPlan(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function householdSummary(res) {
  const solarNote = res.stateSolar
    ? res.stateSolar.name + ' PVOUT (' + res.stateSolar.pvoutYear + ' kWh/kWp/yr, ~' + res.usableDailyKwhPerKwp + ' usable kWh/kWp/day)'
    : '~4.2 peak sun hours/day default';
  const lines = [
    '*Household Power & Surge Check — PowerLens Nigeria*',
    res.stateSolar ? 'State solar resource: ' + solarNote : '',
    'Simultaneous running load: ' + res.runningWatts.toLocaleString('en-NG') + ' W' + (res.staggeredSavingsWatts > 0 ? ' (staggering saves ' + res.staggeredSavingsWatts.toLocaleString('en-NG') + ' W)' : '') + ' · Peak startup surge: ' + res.peakSurgeWatts.toLocaleString('en-NG') + ' W',
    'Daily energy: ' + res.dailyKwh + ' kWh/day (backup share: ' + res.backupDailyKwh + ' kWh/day)',
    'Minimum safe inverter size: ' + res.recommendedInverterKva.toFixed(1) + ' kVA · Battery (' + (res.batteryType === 'tubular' ? 'tubular 50% DoD' : 'LiFePO4 80% DoD') + '): ' + res.nominalBatteryKwh + ' kWh · Solar panels: ~' + res.recommendedSolarKw + ' kWp',
    'Estimated ' + res.fuelType + ' generator cost at ₦' + res.fuelPrice.toLocaleString('en-NG') + '/L: ' + naira(res.monthlyGenCost) + '/month (' + naira(res.annualGenCost) + '/year)',
    '5-year TCO: Generator ' + naira(res.fiveYearGenCost) + ' vs. Solar + ' + res.batteryReplacementsIn5Years + ' battery replacement' + (res.batteryReplacementsIn5Years === 1 ? '' : 's') + ' ' + naira(res.fiveYearSolarTco) + ' (' + (res.fiveYearNetSavings >= 0 ? 'saves ' + naira(res.fiveYearNetSavings) : 'costs ' + naira(Math.abs(res.fiveYearNetSavings)) + ' more') + ')',
    res.simplePaybackMonths !== null ? 'Simple payback: ~' + res.simplePaybackMonths + ' months' + (res.tcoPaybackMonths !== null ? ' · TCO payback (with battery cycles): ~' + res.tcoPaybackMonths + ' months.' : '.') : '',
  ].filter(Boolean);
  if (res.warnings.length) lines.push('', '*Sizing warnings:*', ...res.warnings.map(w => '- ' + w));
  return lines.join('\n');
}

export function householdSolarQuoteLink(res) {
  if (!res || !(res.runningWatts > 0)) return '/solar-quotes.html';
  const loadKw = Math.max(0.05, Math.round((res.runningWatts / 1000) * 1000) / 1000);
  const backupHours = Math.max(1, Math.min(24, Math.round(24 - (res.gridHoursPerDay ?? 8))));
  const energy = Math.max(0.05, Number((res.backupDailyKwh || (loadKw * backupHours)).toFixed(2)));
  const params = new URLSearchParams({
    household: '1',
    load: String(loadKw),
    hours: String(backupHours),
    energy: String(energy),
  });
  return '/solar-quotes.html#' + params.toString();
}
