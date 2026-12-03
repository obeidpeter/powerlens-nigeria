import {defaultAssumptions, evaluateHouseholdPower, householdSummary, naira, presets} from './household-power-model.mjs';

const el = id => document.getElementById('hp-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

const rows = presets.map(preset => {
  const tr = node('tr');
  const nameCell = node('th', preset.label);
  nameCell.scope = 'row';
  if (preset.surge >= 3) nameCell.append(' ', node('span', preset.surge + '× surge', 'hp-surge-tag'));

  const makeInput = (value, min, max, step, label) => {
    const input = node('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.setAttribute('aria-label', preset.label + ' ' + label);
    return input;
  };
  const count = makeInput(preset.count, 0, 20, 1, 'quantity');
  const watts = makeInput(preset.watts, 1, 15000, 1, 'running watts');
  const hours = makeInput(preset.hours, 0, 24, 0.5, 'hours per day');

  for (const input of [count, watts, hours]) {
    const td = node('td');
    td.append(input);
    tr.append(td);
  }
  tr.prepend(nameCell);
  el('appliances').append(tr);
  return {preset, count, watts, hours};
});

el('inverter').value = String(defaultAssumptions.inverterKva);
el('battery-type').value = defaultAssumptions.batteryType;
el('grid-hours').value = String(defaultAssumptions.gridHoursPerDay);
el('fuel-type').value = defaultAssumptions.fuelType;
el('fuel-price').value = String(defaultAssumptions.petrolPrice);
el('gen-maint').value = String(defaultAssumptions.genMonthlyMaint);
el('solar-quote').value = String(defaultAssumptions.solarQuote);

el('fuel-type').addEventListener('change', () => {
  el('fuel-price').value = String(el('fuel-type').value === 'diesel' ? defaultAssumptions.dieselPrice : defaultAssumptions.petrolPrice);
  update();
});

let latest = null;

function update() {
  el('error').textContent = '';
  el('fuel-price-out').textContent = '₦' + Number(el('fuel-price').value).toLocaleString('en-NG') + '/litre';
  el('grid-hours-out').textContent = el('grid-hours').value + ' hours/day';
  try {
    const appliances = rows.map(r => ({
      ...r.preset,
      count: Number(r.count.value),
      watts: Number(r.watts.value),
      hours: Number(r.hours.value),
    }));
    const fuelType = el('fuel-type').value;
    const fuelPrice = Number(el('fuel-price').value);
    const res = evaluateHouseholdPower(appliances, {
      inverterKva: Number(el('inverter').value),
      batteryType: el('battery-type').value,
      gridHoursPerDay: Number(el('grid-hours').value),
      fuelType,
      petrolPrice: fuelType === 'petrol' ? fuelPrice : defaultAssumptions.petrolPrice,
      dieselPrice: fuelType === 'diesel' ? fuelPrice : defaultAssumptions.dieselPrice,
      genMonthlyMaint: Number(el('gen-maint').value),
      solarQuote: Number(el('solar-quote').value),
    });
    latest = res;

    const metrics = el('metrics');
    metrics.replaceChildren();
    const add = (label, value, note) => {
      const box = node('div');
      box.append(node('dt', label), node('dd', value));
      if (note) box.append(node('dd', note, 'hp-note'));
      metrics.append(box);
    };
    add('Continuous running load', res.runningWatts.toLocaleString('en-NG') + ' W', 'Proposed ' + res.inverterKva + ' kVA ≈ ' + res.inverterContinuousW.toLocaleString('en-NG') + ' W max');
    add('Peak motor startup surge', res.peakSurgeWatts.toLocaleString('en-NG') + ' W', 'Proposed ' + res.inverterKva + ' kVA ≈ ' + res.inverterSurgeW.toLocaleString('en-NG') + ' W surge');
    add('Minimum safe inverter', res.recommendedInverterKva.toFixed(1) + ' kVA', 'Includes 25% continuous headroom');
    add('Daily backup energy', res.backupDailyKwh + ' kWh/day', 'Total household demand: ' + res.dailyKwh + ' kWh/day');
    add('Suggested battery bank', res.nominalBatteryKwh + ' kWh nominal', res.usableBatteryKwh + ' kWh usable (' + (res.batteryType === 'tubular' ? 'tubular 50% DoD' : 'LiFePO4 80% DoD') + ')');
    add('Suggested solar array', res.recommendedSolarKw + ' kWp', 'At 4.2 peak sun hours/day');
    add('Monthly ' + res.fuelType + ' generator cost', naira(res.monthlyGenCost) + '/mo', res.monthlyFuelLitres + ' L/mo + maintenance (' + naira(res.annualGenCost) + '/yr)');
    add('Simple payback on solar quote', res.simplePaybackMonths !== null ? res.simplePaybackMonths + ' months' : 'N/A (no backup needed)', 'Before battery replacement & financing');

    const warnBox = el('warnings');
    warnBox.replaceChildren();
    if (res.warnings.length) {
      warnBox.append(node('h3', 'Surge & sizing warnings'));
      const ul = node('ul');
      for (const w of res.warnings) ul.append(node('li', w));
      warnBox.append(ul);
      warnBox.hidden = false;
    } else {
      warnBox.hidden = true;
    }

    const summary = householdSummary(res);
    el('summary').textContent = summary;
    el('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(summary);
    el('result').hidden = false;
  } catch (err) {
    latest = null;
    el('result').hidden = true;
    el('error').textContent = err.message;
  }
}

el('form').addEventListener('input', update);
el('form').addEventListener('change', update);
el('form').addEventListener('submit', e => { e.preventDefault(); update(); });

el('copy').addEventListener('click', async () => {
  if (!latest) return;
  try {
    await navigator.clipboard.writeText(householdSummary(latest));
    el('copy-status').textContent = 'Summary copied for WhatsApp.';
  } catch {
    el('copy-status').textContent = 'Copying is blocked here. Copy from the summary box below.';
  }
});

el('app').hidden = false;
update();
