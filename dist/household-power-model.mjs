// Household Generator vs. Solar Reality Check with inductive surge-load warnings.
// Every wattage, surge factor, pump price and equipment quote is an editable assumption.

export const presets = Object.freeze([
  {id: 'lights', label: 'LED bulbs', watts: 12, surge: 1.0, count: 6, hours: 6, inductive: false},
  {id: 'fans', label: 'Ceiling / standing fans', watts: 65, surge: 1.3, count: 2, hours: 8, inductive: true},
  {id: 'tv', label: 'TV, decoder & Wi-Fi / Starlink', watts: 120, surge: 1.0, count: 1, hours: 6, inductive: false},
  {id: 'laptops', label: 'Laptops & phone charging', watts: 80, surge: 1.0, count: 1, hours: 6, inductive: false},
  {id: 'freezer', label: 'Refrigerator / chest freezer', watts: 180, surge: 3.5, count: 1, hours: 10, inductive: true},
  {id: 'pump', label: '1 HP borehole / water pump', watts: 750, surge: 3.5, count: 0, hours: 0.5, inductive: true},
  {id: 'ac-inv', label: '1 HP Inverter AC', watts: 900, surge: 1.3, count: 0, hours: 4, inductive: true},
  {id: 'ac-std', label: '1 HP Non-inverter AC', watts: 1000, surge: 3.0, count: 0, hours: 4, inductive: true},
  {id: 'iron', label: 'Electric iron / kettle (resistive)', watts: 1200, surge: 1.0, count: 0, hours: 0.5, inductive: false},
]);

export const defaultAssumptions = Object.freeze({
  inverterKva: 2.5,
  powerFactor: 0.8,
  inverterSurgeMultiple: 2.0,
  batteryType: 'lifepo4', // lifepo4 (80% usable DoD) or tubular (50% usable DoD)
  inverterEfficiency: 0.85,
  sunHours: 4.2,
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
  const dod = a.batteryType === 'tubular' ? 0.50 : 0.80;

  let runningWatts = 0;
  let dailyWh = 0;
  let maxSurgeExtra = 0;
  let worstSurgeAppliance = null;
  const activeAppliances = [];

  for (const item of appliances) {
    const count = finite(item.count, 0, 50, item.label + ' quantity');
    if (count === 0) continue;
    const watts = finite(item.watts, 1, 20000, item.label + ' watts');
    const surge = finite(item.surge ?? 1, 1, 6, item.label + ' surge multiplier');
    const hours = finite(item.hours, 0, 24, item.label + ' hours/day');
    const totalW = count * watts;
    const wh = totalW * hours;
    runningWatts += totalW;
    dailyWh += wh;
    // Assume one unit of the heaviest inductive motor starts while other selected loads run.
    const singleSurgeExtra = watts * (surge - 1);
    if (singleSurgeExtra > maxSurgeExtra) {
      maxSurgeExtra = singleSurgeExtra;
      worstSurgeAppliance = {label: item.label, runningW: watts, surgeW: Math.round(watts * surge), multiplier: surge};
    }
    activeAppliances.push({label: item.label, count, watts, totalW, surge, hours, dailyKwh: wh / 1000, inductive: Boolean(item.inductive)});
  }

  if (!activeAppliances.length) {
    throw new Error('Select at least one appliance with quantity 1 or more.');
  }

  const peakSurgeWatts = Math.round(runningWatts + maxSurgeExtra);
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
  const recommendedSolarKw = backupDailyKwh / (sunHours * 0.78);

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

  const warnings = [];
  if (continuousOverload) {
    warnings.push(
      'Continuous overload: Your selected appliances draw ' + runningWatts.toLocaleString('en-NG') + ' W continuously, which exceeds a ' + inverterKva + ' kVA inverter’s ~' + inverterContinuousW.toLocaleString('en-NG') + ' W continuous rating (at ' + powerFactor + ' power factor). Do not run all of them simultaneously, or step up to at least ' + recommendedInverterKva.toFixed(1) + ' kVA.'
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

  return {
    runningWatts: Math.round(runningWatts),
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
    batteryType: a.batteryType,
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

export function householdSummary(res) {
  const lines = [
    '*Household Power & Surge Check — PowerLens Nigeria*',
    'Running load: ' + res.runningWatts.toLocaleString('en-NG') + ' W · Peak startup surge: ' + res.peakSurgeWatts.toLocaleString('en-NG') + ' W',
    'Daily energy: ' + res.dailyKwh + ' kWh/day (backup share: ' + res.backupDailyKwh + ' kWh/day)',
    'Minimum safe inverter size: ' + res.recommendedInverterKva.toFixed(1) + ' kVA · Battery (' + (res.batteryType === 'tubular' ? 'tubular 50% DoD' : 'LiFePO4 80% DoD') + '): ' + res.nominalBatteryKwh + ' kWh · Solar panels: ~' + res.recommendedSolarKw + ' kWp',
    'Estimated ' + res.fuelType + ' generator cost at ₦' + res.fuelPrice.toLocaleString('en-NG') + '/L: ' + naira(res.monthlyGenCost) + '/month (' + naira(res.annualGenCost) + '/year)',
    res.simplePaybackMonths !== null ? 'Simple payback on ' + naira(res.solarQuote) + ' solar quote: ~' + res.simplePaybackMonths + ' months (before battery replacement/financing).' : '',
  ].filter(Boolean);
  if (res.warnings.length) lines.push('', '*Sizing warnings:*', ...res.warnings.map(w => '- ' + w));
  return lines.join('\n');
}
