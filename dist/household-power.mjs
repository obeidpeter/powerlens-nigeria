import {
  defaultAssumptions, defaultBatteryLife, defaultBatteryReplacementCost, evaluateHouseholdPower,
  householdSolarQuoteLink, householdSummary, loadHouseholdPlan, naira, presets, saveHouseholdPlan, solarYields,
} from './household-power-model.mjs';
import {loadDiary, review as reviewDiary} from './supply-diary-model.mjs';

const el = id => document.getElementById('hp-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

for (const [slug, info] of Object.entries(solarYields.states)) {
  el('state').add(new Option(info.name + ' (' + info.pvoutYear + ' kWh/kWp/yr)', slug));
}

let rows = [];
let customCounter = 0;

function makeNumberInput(value, min, max, step, ariaLabel) {
  const input = node('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.setAttribute('aria-label', ariaLabel);
  return input;
}

function addApplianceRow(item, isCustom = false) {
  const tr = node('tr');
  const nameCell = node('th');
  nameCell.scope = 'row';

  let labelInput = null;
  let surgeSelect = null;
  if (isCustom) {
    labelInput = node('input');
    labelInput.type = 'text';
    labelInput.maxLength = 80;
    labelInput.value = item.label || 'Custom appliance';
    labelInput.placeholder = 'e.g. POS terminal, Microwave';
    labelInput.setAttribute('aria-label', 'Custom appliance name');

    surgeSelect = node('select', undefined, 'hp-surge-select');
    surgeSelect.setAttribute('aria-label', 'Startup surge type');
    for (const [val, txt] of [['1', '1.0× (electronic/resistive)'], ['1.5', '1.5× (light motor)'], ['3', '3.0× (compressor/pump)']]) {
      surgeSelect.add(new Option(txt, val));
    }
    surgeSelect.value = String(item.surge >= 2.5 ? 3 : item.surge > 1.1 ? 1.5 : 1);
    nameCell.append(labelInput, surgeSelect);
  } else {
    nameCell.textContent = item.label;
    if (item.surge >= 3) nameCell.append(' ', node('span', item.surge + '× surge', 'hp-surge-tag'));
  }

  const count = makeNumberInput(item.count, 0, 50, 1, (item.label || 'Custom appliance') + ' quantity');
  const watts = makeNumberInput(item.watts, 1, 20000, 1, (item.label || 'Custom appliance') + ' running watts');
  const hours = makeNumberInput(item.hours, 0, 24, 0.5, (item.label || 'Custom appliance') + ' hours per day');

  const stagger = node('input');
  stagger.type = 'checkbox';
  stagger.checked = Boolean(item.staggered);
  stagger.setAttribute('aria-label', 'Run ' + (item.label || 'custom appliance') + ' staggered (non-simultaneous)');

  const actionTd = node('td');
  const rowObj = {
    id: item.id || ('custom-' + (++customCounter)),
    preset: item,
    custom: isCustom,
    labelInput,
    surgeSelect,
    count,
    watts,
    hours,
    stagger,
    tr,
  };

  if (isCustom) {
    const rm = node('button', 'Remove', 'hp-remove-btn');
    rm.type = 'button';
    rm.addEventListener('click', () => {
      rows = rows.filter(r => r !== rowObj);
      tr.remove();
      update();
    });
    actionTd.append(rm);
  } else {
    actionTd.textContent = '—';
  }

  tr.append(nameCell);
  for (const ctrl of [count, watts, hours, stagger]) {
    const td = node('td');
    td.append(ctrl);
    tr.append(td);
  }
  tr.append(actionTd);
  el('appliances').append(tr);
  rows.push(rowObj);
}

function loadDefaults() {
  rows = [];
  el('appliances').replaceChildren();
  for (const preset of presets) addApplianceRow(preset, false);
  el('state').value = defaultAssumptions.state;
  el('inverter').value = String(defaultAssumptions.inverterKva);
  el('battery-type').value = defaultAssumptions.batteryType;
  el('battery-life').value = String(defaultBatteryLife(defaultAssumptions.batteryType));
  el('battery-cost').value = String(defaultBatteryReplacementCost(defaultAssumptions.solarQuote));
  el('grid-hours').value = String(defaultAssumptions.gridHoursPerDay);
  el('fuel-type').value = defaultAssumptions.fuelType;
  el('fuel-price').value = String(defaultAssumptions.petrolPrice);
  el('gen-maint').value = String(defaultAssumptions.genMonthlyMaint);
  el('solar-quote').value = String(defaultAssumptions.solarQuote);
}

function applyUrlHours() {
  const rawHours = new URLSearchParams(location.search).get('hours');
  if (rawHours === null || rawHours === '') return null;
  const parsed = Number(rawHours);
  if (!Number.isFinite(parsed)) return null;
  const clamped = Math.max(0, Math.min(22, Math.round(parsed)));
  el('grid-hours').value = String(clamped);
  return clamped;
}

function renderDiaryBar(urlHours) {
  const bar = el('diary-bar');
  if (!bar) return;
  bar.replaceChildren();
  let diaryAvg = null;
  let diaryDays = 0;
  try {
    const saved = loadDiary(localStorage);
    const rev = reviewDiary(saved);
    if (rev?.week && rev.week.counted > 0) {
      diaryAvg = rev.week.average;
      diaryDays = rev.week.counted;
    }
  } catch {}
  if (urlHours !== null) {
    bar.append(node('span', 'Grid hours set to ' + urlHours + ' h/day from your Supply Diary link. Adjust the slider anytime.'));
    bar.hidden = false;
    return;
  }
  if (diaryAvg !== null) {
    const rounded = Math.max(0, Math.min(22, Math.round(diaryAvg)));
    const text = node('span', 'Your local Supply Diary averages ' + diaryAvg.toFixed(1) + ' h/day (' + diaryDays + ' full ' + (diaryDays === 1 ? 'day' : 'days') + ').');
    const btn = node('button', 'Use ' + rounded + ' h/day from my Supply Diary');
    btn.type = 'button';
    btn.id = 'hp-use-diary-hours';
    btn.addEventListener('click', () => {
      el('grid-hours').value = String(rounded);
      update();
    });
    bar.append(text, btn);
    bar.hidden = false;
    return;
  }
  bar.hidden = true;
}

function restoreSavedOrDefaults() {
  let saved = null;
  try { saved = loadHouseholdPlan(localStorage); } catch {}
  if (!saved || !saved.appliances?.length) {
    loadDefaults();
    // Respect ?state= URL parameter first, then pinned home feeder state.
    const urlState = new URLSearchParams(location.search).get('state') || '';
    if (urlState && Object.hasOwn(solarYields.states, urlState)) {
      el('state').value = urlState;
    } else {
      try {
        const home = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null');
        if (home?.state && Object.hasOwn(solarYields.states, home.state)) el('state').value = home.state;
      } catch {}
    }
    renderDiaryBar(applyUrlHours());
    return;
  }
  rows = [];
  el('appliances').replaceChildren();
  const byId = new Map(saved.appliances.map(item => [item.id, item]));
  for (const preset of presets) {
    const match = byId.get(preset.id);
    addApplianceRow(match ? {...preset, count: match.count, watts: match.watts, hours: match.hours, staggered: match.staggered} : preset, false);
  }
  for (const item of saved.appliances.filter(i => i.custom)) {
    addApplianceRow(item, true);
  }
  const a = saved.assumptions || {};
  const urlState = new URLSearchParams(location.search).get('state') || '';
  el('state').value = urlState && Object.hasOwn(solarYields.states, urlState)
    ? urlState
    : (a.state && Object.hasOwn(solarYields.states, a.state) ? a.state : '');
  el('inverter').value = String(a.inverterKva || defaultAssumptions.inverterKva);
  el('battery-type').value = a.batteryType === 'tubular' ? 'tubular' : 'lifepo4';
  el('battery-life').value = String(a.batteryLifeYears || defaultBatteryLife(el('battery-type').value));
  el('solar-quote').value = String(a.solarQuote || defaultAssumptions.solarQuote);
  el('battery-cost').value = String(a.batteryReplacementCost ?? defaultBatteryReplacementCost(el('solar-quote').value));
  el('grid-hours').value = String(a.gridHoursPerDay ?? defaultAssumptions.gridHoursPerDay);
  el('fuel-type').value = a.fuelType === 'diesel' ? 'diesel' : 'petrol';
  el('fuel-price').value = String(a.fuelPrice || defaultAssumptions.petrolPrice);
  el('gen-maint').value = String(a.genMonthlyMaint ?? defaultAssumptions.genMonthlyMaint);
  renderDiaryBar(applyUrlHours());
}

el('fuel-type').addEventListener('change', () => {
  el('fuel-price').value = String(el('fuel-type').value === 'diesel' ? defaultAssumptions.dieselPrice : defaultAssumptions.petrolPrice);
  update();
});
el('battery-type').addEventListener('change', () => {
  el('battery-life').value = String(defaultBatteryLife(el('battery-type').value));
  update();
});
el('solar-quote').addEventListener('change', () => {
  const quote = Number(el('solar-quote').value);
  if (Number.isFinite(quote) && quote >= 100000) {
    el('battery-cost').value = String(defaultBatteryReplacementCost(quote));
  }
  update();
});
el('add-custom').addEventListener('click', () => {
  addApplianceRow({label: 'POS terminal / Microwave', count: 1, watts: 500, surge: 1.0, hours: 1, staggered: true}, true);
  update();
});
el('reset').addEventListener('click', () => {
  try { localStorage.removeItem('powerlens-household-power-v1'); } catch {}
  loadDefaults();
  update();
});

let latest = null;

function collectAppliances() {
  return rows.map(r => ({
    id: r.id,
    label: r.custom ? (r.labelInput.value.trim() || 'Custom appliance') : r.preset.label,
    watts: Number(r.watts.value),
    surge: r.custom ? Number(r.surgeSelect.value) : r.preset.surge,
    count: Number(r.count.value),
    hours: Number(r.hours.value),
    inductive: r.custom ? Number(r.surgeSelect.value) > 1.05 : r.preset.inductive,
    staggered: r.stagger.checked,
    custom: r.custom,
  }));
}

function update() {
  el('error').textContent = '';
  el('fuel-price-out').textContent = '₦' + Number(el('fuel-price').value).toLocaleString('en-NG') + '/litre';
  el('grid-hours-out').textContent = el('grid-hours').value + ' hours/day';
  const advSummary = el('advanced-summary');
  if (advSummary) {
    const fuelLbl = el('fuel-type').value === 'diesel' ? 'Diesel' : 'Petrol';
    const batLbl = el('battery-type').value === 'tubular' ? 'Tubular' : 'LiFePO4';
    advSummary.textContent = 'Fuel, generator & battery assumptions (' + fuelLbl + ' ₦' + Number(el('fuel-price').value).toLocaleString('en-NG') + '/L · ' + batLbl + ' ' + el('battery-life').value + ' yr)';
  }
  try {
    const appliances = collectAppliances();
    const fuelType = el('fuel-type').value;
    const fuelPrice = Number(el('fuel-price').value);
    const assumptions = {
      state: el('state').value,
      inverterKva: Number(el('inverter').value),
      batteryType: el('battery-type').value,
      batteryLifeYears: Number(el('battery-life').value),
      batteryReplacementCost: Number(el('battery-cost').value),
      gridHoursPerDay: Number(el('grid-hours').value),
      fuelType,
      petrolPrice: fuelType === 'petrol' ? fuelPrice : defaultAssumptions.petrolPrice,
      dieselPrice: fuelType === 'diesel' ? fuelPrice : defaultAssumptions.dieselPrice,
      genMonthlyMaint: Number(el('gen-maint').value),
      solarQuote: Number(el('solar-quote').value),
    };
    const res = evaluateHouseholdPower(appliances, assumptions);
    latest = res;

    try {
      saveHouseholdPlan(localStorage, {appliances, assumptions: {...assumptions, fuelPrice}});
    } catch {}

    const srcEl = el('solar-source');
    if (res.stateSolar) {
      srcEl.replaceChildren(
        'Verified state solar resource: ' + res.stateSolar.name + ' averages ' + res.stateSolar.pvoutYear.toLocaleString('en-NG')
        + ' kWh/kWp/year (' + res.stateSolar.optimalDailyKwhPerKwp + ' optimal kWh/day → ' + res.stateSolar.usableDailyKwhPerKwp
        + ' usable kWh/kWp/day after 15% rooftop/battery derate). Source: '
      );
      const a = node('a', res.stateSolar.sourceTitle + ' (' + res.stateSolar.sourceOrg + ')');
      a.href = res.stateSolar.sourceUrl;
      srcEl.append(a, '.');
    } else {
      srcEl.textContent = 'Using national default 4.2 peak sun hours/day (~3.28 usable kWh/kWp/day). Choose your state above for verified Global Solar Atlas 2.0 state yield.';
    }

    const metrics = el('metrics');
    metrics.replaceChildren();
    const add = (label, value, note) => {
      const box = node('div');
      box.append(node('dt', label), node('dd', value));
      if (note) box.append(node('dd', note, 'hp-note'));
      metrics.append(box);
    };
    add(
      'Simultaneous running load',
      res.runningWatts.toLocaleString('en-NG') + ' W',
      res.staggeredSavingsWatts > 0
        ? 'Staggering saves ' + res.staggeredSavingsWatts.toLocaleString('en-NG') + ' W (vs. ' + res.unStaggeredWatts.toLocaleString('en-NG') + ' W all-on) · ' + res.inverterKva + ' kVA ≈ ' + res.inverterContinuousW.toLocaleString('en-NG') + ' W max'
        : 'Proposed ' + res.inverterKva + ' kVA ≈ ' + res.inverterContinuousW.toLocaleString('en-NG') + ' W max'
    );
    add('Peak motor startup surge', res.peakSurgeWatts.toLocaleString('en-NG') + ' W', 'Proposed ' + res.inverterKva + ' kVA ≈ ' + res.inverterSurgeW.toLocaleString('en-NG') + ' W surge');
    add('Minimum safe inverter', res.recommendedInverterKva.toFixed(1) + ' kVA', 'Includes 25% continuous headroom');
    add('Daily backup energy', res.backupDailyKwh + ' kWh/day', 'Total household demand: ' + res.dailyKwh + ' kWh/day');
    add('Suggested battery bank', res.nominalBatteryKwh + ' kWh nominal', res.usableBatteryKwh + ' kWh usable (' + (res.batteryType === 'tubular' ? 'tubular 50% DoD' : 'LiFePO4 80% DoD') + ')');
    add(
      'Suggested solar array',
      res.recommendedSolarKw + ' kWp',
      res.stateSolar ? res.stateSolar.name + ' yield (' + res.usableDailyKwhPerKwp + ' usable kWh/kWp/day)' : 'At 4.2 peak sun hours/day default'
    );
    add('Monthly ' + res.fuelType + ' generator cost', naira(res.monthlyGenCost) + '/mo', res.monthlyFuelLitres + ' L/mo + maintenance (' + naira(res.annualGenCost) + '/yr)');
    add(
      '5-year TCO (solar vs. generator)',
      naira(res.fiveYearSolarTco) + ' vs. ' + naira(res.fiveYearGenCost),
      (res.fiveYearNetSavings >= 0 ? 'Net 5-yr saving: ' + naira(res.fiveYearNetSavings) : '5-yr extra cost: ' + naira(Math.abs(res.fiveYearNetSavings)))
      + ' · ' + res.batteryReplacementsIn5Years + ' battery replacement' + (res.batteryReplacementsIn5Years === 1 ? '' : 's')
    );
    add(
      'Payback on solar quote',
      res.simplePaybackMonths !== null ? res.simplePaybackMonths + ' mo simple' : 'N/A (no backup needed)',
      res.tcoPaybackMonths !== null ? '~' + res.tcoPaybackMonths + ' months including battery cycles' : 'Beyond 10 years with current assumptions'
    );

    const warnBox = el('warnings');
    warnBox.replaceChildren();
    if (res.warnings.length) {
      warnBox.append(node('h3', 'Surge, sizing & battery warnings'));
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
    const quoteLink = el('solar-quotes');
    if (quoteLink) {
      quoteLink.href = householdSolarQuoteLink(res);
      quoteLink.textContent = 'Check solar quotes for this ' + (res.runningWatts / 1000).toFixed(2) + ' kW / ' + res.backupDailyKwh + ' kWh load';
    }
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

restoreSavedOrDefaults();
el('app').hidden = false;
update();
