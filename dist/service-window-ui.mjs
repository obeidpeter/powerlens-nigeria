import {referenceNote, setBandControls} from './trader-fuel.mjs';
import {mountPetrol} from './trader-fuel-ui.mjs';
import {plannerLink} from './cost-per-sale-model.mjs';
import {clock} from './market-model.mjs';
import {fields, options, costInputs} from './market-options-model.mjs';
import {appliances, initialTarget, planWindow, solarShiftLink} from './service-window-model.mjs';

const form = document.querySelector('#window-form');
const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 3});
const money = new Intl.NumberFormat('en-NG', {style: 'currency', currency: 'NGN', maximumFractionDigits: 0});
const num = value => number.format(value);
function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
}

for (const name of ['from', 'until']) {
  const select = form.elements.namedItem(name);
  for (let hour = 0; hour < 24; hour++) select.add(new Option(clock(hour), String(hour)));
  select.value = String(initialTarget[name]);
}
const petrol = mountPetrol(byId('owned-petrol'));
const equipmentInputs = appliances.map(appliance => {
  const input = node('input');
  input.type = 'checkbox';
  input.name = 'equipment';
  input.value = appliance.key;
  input.checked = initialTarget.equipment.includes(appliance.key);
  const label = node('label');
  label.append(input, appliance.label + ' · ' + num(appliance.kw) + ' kW');
  byId('window-equipment').append(label);
  return input;
});
const settingInputs = {};
for (const [group, name] of Object.entries({all: 'Financing', ...options})) {
  const fieldset = node('fieldset');
  fieldset.append(node('legend', name));
  for (const field of fields.filter(field => field.group === group && field.key !== 'load')) {
    const input = node('input');
    input.type = 'number';
    input.min = field.min;
    input.max = field.max;
    input.step = field.step === 1 ? '1' : 'any';
    input.value = field.value ?? '';
    input.required = field.value !== null;
    if (field.value === null) input.placeholder = 'Enter your dated price';
    input.name = field.key;
    const label = node('label', field.label);
    label.append(input);
    fieldset.append(label);
    settingInputs[field.key] = input;
  }
  byId('window-settings').append(fieldset);
}
setBandControls(byId('window-band'),settingInputs.tariff,settingInputs.duration,invalidateComparison);
byId('window-band-note').textContent = referenceNote();
function configSummary(id, assumptions) {
  if (id === 'grid') return assumptions.duration + ' h of supply each day from ' + clock(assumptions.start) + ' at ₦' + num(assumptions.tariff) + '/kWh.';
  if (id === 'diesel') return num(assumptions.generator) + ' kW generator.';
  return num(assumptions.panels) + ' kW array and ' + num(assumptions.storage) + ' usable kWh of storage with a ' + num(assumptions.power) + ' kW battery limit.';
}
function resultCard(id, result, hours, assumptions, target) {
  const card = node('article', undefined, 'window-card');
  card.append(node('h3', options[id]), node('p', configSummary(id, assumptions), 'window-config'));
  card.append(node('p', result.full + ' of ' + hours.length + ' hours fully supplied', 'window-coverage'));
  const strip = node('div', undefined, 'window-strip');
  strip.setAttribute('aria-hidden', 'true');
  for (const row of result.rows) strip.append(node('span', undefined, row.condition));
  card.append(strip, node('p', result.partial + ' partial · ' + result.off + ' off'));
  const list = node('dl');
  for (const [label, value] of [
    ['Hours short of target', hours.length - result.full],
    ['Energy shortfall', num(result.missing) + ' kWh'],
    ['Cost per shift', (result.dailyCost === null ? 'Enter your prices' : money.format(result.dailyCost))]
  ]) {
    const pair = node('div');
    pair.append(node('dt', label), node('dd', value));
    list.append(pair);
  }
  const working = node('details');
  working.append(node('summary','See the calculation'),node('p',costInputs(id,assumptions,result.supplied)));
  if (result.dailyCost !== null) working.append(node('p','(' + money.format(result.capital) + ' equipment + ' + money.format(result.running) + ' running − ' + money.format(result.external) + ' external contribution) ÷ 365 = ' + money.format(result.dailyCost) + ' per shift.'));
  card.append(list,working);
  if (result.dailyCost === null) return card;
  const unitLink = node('a', 'Use this shift cost per sale');
  unitLink.href = plannerLink(id, result, target);
  unitLink.setAttribute('aria-label', 'Calculate cost per sale with the ' + options[id].toLowerCase() + ' shift cost');
  card.append(unitLink);
  return card;
}
function render() {
  byId('window-results').hidden = true;
  const target = {
    from: Number(form.elements.namedItem('from').value), until: Number(form.elements.namedItem('until').value),
    equipment: equipmentInputs.filter(input => input.checked).map(input => input.value)
  };
  const settings = Object.fromEntries(Object.entries(settingInputs).map(([key, input]) => [key, String(input.value).trim() === '' ? null : input.valueAsNumber]));
  const {hours, load, energy, results} = planWindow(target, settings);
  const span = clock(target.from) + ' to ' + clock(target.until) + (target.until <= target.from ? ' next day' : '');
  petrol.update(results.grid.rows, target);
  byId('window-target').textContent = span + ' · ' + hours.length + ' hours · ' + num(load) + ' kW running together · ' + num(energy) + ' kWh required.';
  byId('window-quotes').href = solarShiftLink(target);
  byId('window-options').replaceChildren(...Object.entries(results).map(([id, result]) => resultCard(id, result, hours, settings, target)));
  const fullOptions = Object.keys(results).filter(id => results[id].full === hours.length && results[id].dailyCost !== null);
  if (fullOptions.length) {
    const minimum = Math.min(...fullOptions.map(id => results[id].dailyCost));
    const cheapest = fullOptions.filter(id => Math.abs(results[id].dailyCost - minimum) < 0.005);
    byId('window-outcome').textContent = 'Lowest available cost among fully priced grid, diesel and solar scenarios covering the shift is ' + money.format(minimum) + ' (' + cheapest.map(id => options[id]).join(' and ') + ').';
  } else {
    byId('window-outcome').textContent = 'No fully priced grid, diesel or solar scenario covers every selected hour. Inspect the shortfalls and enter missing quotes.';
  }
  byId('window-rows').replaceChildren(...hours.map((hour, index) => {
    const tr = node('tr');
    const th = node('th', clock(hour) + (hour < target.from ? ' next day' : ''));
    th.scope = 'row';
    tr.append(th, node('td', num(load)));
    for (const id of Object.keys(options)) {
      const row = results[id].rows[index];
      tr.append(node('td', num(row.supplied) + ' (' + row.condition + ')'));
    }
    return tr;
  }));
  const lines = Object.entries(results).map(([id,r]) => options[id] + ' · ' + r.full + '/' + hours.length + ' full hours · ' + (r.dailyCost === null ? 'cost pending' : money.format(r.dailyCost)));
  byId('window-share').href = 'https://wa.me/?text=' + encodeURIComponent('PowerLens · ' + span + '\n' + lines.join('\n') + '\n' + (globalThis.location?.origin || '') + '/service-window.html');
  byId('window-results').hidden = false;
}
function invalidateComparison() {
  petrol.clear?.();
  byId('window-results').hidden = true;
  equipmentInputs[0].setCustomValidity(equipmentInputs.some(input => input.checked) ? '' : 'Select at least one equipment load.');
  byId('window-status').textContent = 'Inputs changed. Select Compare my shift to update the results.';
}
form.addEventListener('input', invalidateComparison);
form.addEventListener('change', invalidateComparison);
form.addEventListener('invalid', event => {
  invalidateComparison();
  const panel = event.target.closest('details');
  if (panel) panel.open = true;
}, true);
form.addEventListener('submit', event => {
  event.preventDefault();
  render();
  byId('window-status').textContent = 'Comparison updated. ' + byId('window-outcome').textContent;
});
byId('window-print').addEventListener('click',()=>window.print());
render();
byId('window-app').hidden = false;
