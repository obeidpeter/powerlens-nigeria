import {compare, fields, fromQuery, toQuery} from './market-options-model.mjs';
import {clock} from './market-model.mjs';

const number = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 2});
const currency = new Intl.NumberFormat('en-NG', {style: 'currency', currency: 'NGN', maximumFractionDigits: 0});
const conditions = {full: 'Full', partial: 'Partial', off: 'Off'};
const baseEnergy = compare().grid.demand;
const controls = {
  load: {values: [0.5,1,1.5,2,3,4], label: value => number.format(baseEnergy * value) + ' kWh/day'},
  fuel: {values: [750,1100,1500,2000,2500], label: value => '₦' + number.format(value) + ' / litre'},
  duration: {values: [0,4,8,12,16,20,24], label: value => value + ' hours/day'},
};

export function initialHour(params) {
  const raw = params.get('hour');
  return /^(?:[0-9]|1[0-9]|2[0-3])$/.test(raw ?? '') ? Number(raw) : 18;
}

function makeSelect(select, field, current) {
  const values = [...new Set([...field.values, current])].sort((a,b) => a - b);
  const options = values.map(value => new Option(field.label(value), String(value)));
  select.replaceChildren(...options);
  select.value = String(current);
}

function renderTable(body, results) {
  const rows = results.grid.hours.map((slot, hour) => {
    const row = document.createElement('tr');
    const header = document.createElement('th');
    header.scope = 'row';
    header.textContent = clock(hour);
    row.append(header);
    for (const value of [slot.demand, slot.supplied, results.diesel.hours[hour].supplied,
      results.solar.hours[hour].supplied, results.solar.hours[hour].charge]) {
      const cell = document.createElement('td');
      cell.textContent = number.format(value);
      row.append(cell);
    }
    return row;
  });
  body.replaceChildren(...rows);
}

export function mountWorkbench(host, {onSettingsChange, onHourChange}) {
  const find = selector => host.querySelector(selector);
  const form = find('#lab-assumptions');
  const slider = find('#lab-hour');
  const details = find('#lab-table');
  const table = find('#lab-hours');
  const selects = Object.fromEntries(Object.keys(controls).map(key => [key, find('#lab-' + key)]));
  const cards = Array.from(host.querySelectorAll('.lab-card'), node => ({
    key: node.dataset.option,
    time: node.querySelector('.lab-card-time'),
    track: node.querySelector('.lab-track'),
    output: Object.fromEntries(Array.from(node.querySelectorAll('[data-result]'), item => [item.dataset.result, item])),
  }));
  const deep = Boolean(document.getElementById('opt-app'));
  const modelLink = find('#lab-details-link');
  let currentSettings;
  let currentResults;
  function showHour(hour) {
    slider.value = String(hour);
    slider.setAttribute('aria-valuetext', clock(hour) + ' Nigeria time');
    find('#lab-clock').textContent = clock(hour);
    find('.lab-range').style.setProperty('--hour-position', (hour / 23 * 100) + '%');
    for (const [i, tick] of Array.from(host.querySelectorAll('.lab-scale span')).entries()) {
      tick.toggleAttribute('data-overlap', Math.abs(hour - [0,12,23][i]) <= 2);
    }
    for (const card of cards) {
      const slot = currentResults[card.key].hours[hour];
      card.time.textContent = clock(hour);
      card.output.supply.textContent = conditions[slot.condition];
      card.output.supply.dataset.condition = slot.condition;
      card.output.energy.textContent = number.format(slot.supplied) + ' kWh';
      card.track.querySelector('[data-selected]')?.removeAttribute('data-selected');
      card.track.children[hour].setAttribute('data-selected','');
    }
    find('#lab-demand').textContent = 'From ' + clock(hour) + ' to ' + clock(hour + 1) + ', these loads need ' + number.format(currentResults.grid.hours[hour].demand) + ' kWh.';
    table.querySelector('[aria-current]')?.removeAttribute('aria-current');
    table.children[hour].setAttribute('aria-current', 'true');
    if (deep) {
      modelLink.href = '#opt-assumptions';
      modelLink.textContent = 'Detailed assumptions and costs';
    } else {
      const query = toQuery(currentSettings);
      if (hour !== 18) query.set('hour', String(hour));
      modelLink.href = '/market-power-options.html' + (query.size ? '?' + query : '');
    }
  }
  function showScenario(settings, results, hour) {
    currentSettings = settings;
    currentResults = results;
    for (const [key, field] of Object.entries(controls)) makeSelect(selects[key], field, settings[key]);
    for (const card of cards) {
      const result = results[card.key];
      card.output.cost.textContent = currency.format(result.market / 365);
      card.output.full.textContent = 'Full supply for ' + result.full + ' of 24 hours';
      card.track.replaceChildren(...result.hours.map(slot => {
        const mark = document.createElement('i');
        mark.dataset.state = slot.condition;
        return mark;
      }));
    }
    renderTable(table,results);
    showHour(hour);
  }
  form.hidden = false;
  find('.lab-time').hidden = false;
  details.hidden = false;
  slider.addEventListener('input', () => onHourChange(Number(slider.value)));
  form.addEventListener('change', () => {find('#lab-feedback').textContent = 'Update the comparison to apply these inputs.';});
  form.addEventListener('submit', event => {
    event.preventDefault();
    const changes = Object.fromEntries(Object.entries(selects).map(([key,node]) => [key,Number(node.value)]));
    onSettingsChange({...currentSettings, ...changes});
    find('#lab-feedback').textContent = 'Comparison updated.';
  });
  find('#lab-view-all').addEventListener('click', () => {
    details.open = true;
    details.querySelector('summary').focus();
  });
  if (deep) modelLink.addEventListener('click', () => {document.getElementById('opt-assumptions').open = true;});
  return {showScenario, showHour};
}

if (typeof document !== 'undefined' && document.body.dataset.page === 'solutions') {
  const host = document.querySelector('.lab-workbench');
  const params = new URLSearchParams(location.search);
  let settings = fromQuery(params);
  let hour = initialHour(params);
  function syncUrl() {
    const url = new URL(location.href);
    for (const key of [...fields.map(field => field.key), 'ice', 'hour']) url.searchParams.delete(key);
    for (const [key, value] of toQuery(settings)) url.searchParams.set(key, value);
    if (hour !== 18) url.searchParams.set('hour', String(hour));
    history.replaceState(null, '', url);
  }
  const bench = mountWorkbench(host, {
    onSettingsChange(next) {settings = next; bench.showScenario(settings, compare(settings), hour); syncUrl();},
    onHourChange(next) {hour = next; bench.showHour(hour); syncUrl();},
  });
  bench.showScenario(settings, compare(settings), hour);
}
