import {
  splitBill, householdDetail, summaryText, example, money, kwh,
  loadSharedMeter, rolloverToNextMonth, saveSharedMeter, sharedMeterKey,
} from './shared-meter-model.mjs';

const get = id => document.getElementById(id);
const form = get('split-form');
const fields = form.elements;
const field = name => fields.namedItem(name);
let edition = '', touched = false;
let activeMode = field('mode').value;
const agreements = new Map();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function numberField(text, step, maximum) {
  const label = element('label', text);
  const input = element('input');
  input.type = 'number'; input.min = '0'; input.step = step; input.inputMode = 'decimal';
  if (maximum !== undefined) input.max = String(maximum);
  label.append(input);
  return {label,input};
}
for (let i = 2; i <= 12; i++) field('count').add(new Option(String(i), String(i)));
const rows = Array.from({length:12}, (_, i) => {
  const box = element('fieldset');
  const legend = element('legend', 'Household ' + (i + 1));
  box.append(legend);
  const nameLabel = element('label', 'Unit label (optional — e.g. Flat ' + (i + 1) + ', BQ; no personal names)', 'split-house-name');
  const nameInput = element('input');
  nameInput.type = 'text';
  nameInput.maxLength = 40;
  nameInput.placeholder = 'Household ' + (i + 1);
  nameInput.addEventListener('input', () => {
    legend.textContent = nameInput.value.trim() || ('Household ' + (i + 1));
  });
  nameLabel.append(nameInput);
  const inputs = element('div', undefined, 'split-house-inputs');
  const opening = numberField('Opening reading (kWh)', '0.001');
  const closing = numberField('Closing reading (kWh)', '0.001');
  const percent = numberField('Agreed percentage (%)', '0.01', 100);
  percent.label.className = 'split-house-percent';
  inputs.append(opening.label, closing.label);
  box.append(nameLabel, inputs, percent.label);
  get('split-households').append(box);
  return {box, legend, name:nameInput, inputs, opening:opening.input, closing:closing.input, percent:percent.input, percentLabel:percent.label};
});

function syncFields() {
  const nextMode = field('mode').value;
  if (nextMode !== activeMode) {
    // An agreement for the pump is separate from an agreement for the entire bill.
    agreements.set(activeMode, {rule:field('rule').value, percentages:rows.map(row=>row.percent.value)});
    const previous = agreements.get(nextMode);
    field('rule').value = previous?.rule ?? 'none';
    rows.forEach((row,i) => { row.percent.value = previous?.percentages[i] ?? ''; });
    activeMode = nextMode;
  }
  const readings = field('mode').value === 'readings';
  const weighted = field('rule').value === 'percent';
  field('energy').disabled = field('allEnergy').checked;
  field('energy').closest('label').hidden = field('allEnergy').checked;
  get('split-meter-fields').hidden = !readings;
  get('split-meter-note').hidden = !readings;
  field('mainKwh').disabled = !readings;
  field('sharedKwh').disabled = !readings;
  get('split-rule-label').textContent = readings ? 'How should shared lighting or pumping be divided?' : 'How should the electricity amount be divided?';
  get('split-home-section').hidden = !readings && !weighted;
  get('split-home-note').textContent = readings ? 'Record both submeter readings for each household that has them. When use is unknown, leave both blank.' :
    'Enter each agreed share. Together the percentages must add up to 100%.';
  rows.forEach((row, i) => {
    row.box.disabled = row.box.hidden = i >= Number(field('count').value) || (!readings && !weighted);
    row.inputs.hidden = !readings;
    row.opening.disabled = row.closing.disabled = !readings;
    row.percentLabel.hidden = row.percent.disabled = !weighted;
    row.percent.required = weighted;
  });
}
function inputs() {
  const values = Object.fromEntries(['mode','rule','from','until','paid','energy','mainKwh','sharedKwh'].map(name => [name,field(name).value]));
  values.count = Number(field('count').value);
  values.allEnergy = field('allEnergy').checked;
  values.households = rows.slice(0,Number(field('count').value)).map(row => ({
    name:row.name.value, opening:row.opening.value, closing:row.closing.value, percent:row.percent.value
  }));
  return values;
}

function applyState(state) {
  if (!state) return;
  for (const name of ['mode','rule','from','until','paid','energy','mainKwh','sharedKwh']) {
    field(name).value = state[name] ?? '';
  }
  field('allEnergy').checked = Boolean(state.allEnergy);
  const count = Math.max(2, Math.min(12, Number(state.count ?? state.households?.length) || 2));
  field('count').value = String(count);
  rows.forEach((row, i) => {
    const h = state.households?.[i] || {};
    row.name.value = h.name ?? '';
    row.legend.textContent = row.name.value.trim() || ('Household ' + (i + 1));
    for (const name of ['opening','closing','percent']) row[name].value = h[name] ?? '';
  });
  activeMode = field('mode').value;
  agreements.clear();
  syncFields();
}
function invalidate() {
  const hadResult = !get('split-output').hidden;
  get('split-output').hidden = true;
  get('split-text').value = '';
  get('split-message').open = false;
  get('split-copy-status').textContent = '';
  if (hadResult) get('split-status').textContent = 'Figures changed. Calculate again for an updated breakdown.';
  touched = true;
  if (edition) edition = 'Adapted from the worked example.';
  syncFields();
}
form.addEventListener('input', invalidate);
form.addEventListener('change', invalidate);

function calculate(focus = true) {
  get('split-output').hidden = true;
  try {
    const result = splitBill(inputs());
    get('split-period').textContent = [edition,result.period].filter(Boolean).join(' · ');
    const figures = [['Total paid',result.paid],['Assigned to households',result.assigned],['Still unassigned',result.unassigned]];
    get('split-totals').replaceChildren(...figures.map(([label,amount]) => {
      const block = element('dl');
      block.append(element('dt',label), element('dd',money(amount)));
      return block;
    }));
    const notes = [result.energy === null ? 'The electricity amount for these dates is unknown.' : 'Electricity amount for these dates · ' + money(result.energy) + '.'];
    if (result.mode === 'readings') {
      notes.push('Main meter ' + kwh(result.main) + '. Shared use ' + (result.shared === null ? 'unrecorded' : kwh(result.shared)) + '. Unmatched use ' + kwh(result.unmatched) + '.');
      if (result.rate !== null) notes.push('Average cost from these entries · ₦' + result.rate.toLocaleString('en-NG',{maximumFractionDigits:3}) + '/kWh.');
    } else notes.push('Split by household agreement.');
    get('split-basis').textContent = notes.join(' ');
    const balances = get('split-balances');
    balances.replaceChildren();
    if (result.pending.length) {
      const list = element('ul',undefined,'split-balances-list');
      result.pending.forEach(item => list.append(element('li',item.label + ' · ' + money(item.amount))));
      balances.append(element('h3','What remains to explain or divide'), list);
    }
    get('split-rows').replaceChildren(...result.households.map(row => {
      const card = element('article'), heading = element('h4',row.label);
      heading.append(element('span', money(row.assigned) + ' assigned'));
      card.append(heading, element('p', householdDetail(result,row)));
      return card;
    }));
    const message = summaryText(result,edition);
    get('split-text').value = message;
    const wa = get('split-whatsapp');
    if (wa) wa.href = 'https://wa.me/?text=' + encodeURIComponent(message);
    get('split-copy-status').textContent = '';
    get('split-status').textContent = 'Breakdown ready.';
    get('split-output').hidden = false;
    if (focus) get('split-heading').focus();
  } catch (error) {
    get('split-text').value = '';
    get('split-status').textContent = error.message;
  }
}
form.addEventListener('submit', event => { event.preventDefault(); calculate(); });
get('split-example').addEventListener('click', () => {
  if (touched && !window.confirm('Replace the current entries with the worked example?')) return;
  applyState(example);
  edition = 'Illustrative worked example.'; touched = false;
  calculate();
});
get('split-save')?.addEventListener('click', () => {
  try {
    saveSharedMeter(localStorage, inputs());
    get('split-clear-saved').hidden = false;
    get('split-save-status').textContent = 'Compound setup and readings saved privately on this device.';
  } catch {
    get('split-save-status').textContent = 'Browser storage is unavailable here. Copy or print your breakdown instead.';
  }
});
get('split-rollover')?.addEventListener('click', () => {
  const next = rolloverToNextMonth(inputs());
  applyState(next);
  edition = '';
  get('split-output').hidden = true;
  try {
    if (localStorage.getItem(sharedMeterKey) !== null) {
      saveSharedMeter(localStorage, next);
    }
  } catch {}
  get('split-save-status').textContent = 'Carried closing submeter readings into opening readings for the new period. Enter the new closing readings and payment when ready.';
});
get('split-clear-saved')?.addEventListener('click', () => {
  if (!window.confirm('Remove the saved shared-meter compound setup from this browser?')) return;
  try { localStorage.removeItem(sharedMeterKey); } catch {}
  get('split-clear-saved').hidden = true;
  get('split-save-status').textContent = 'Saved compound setup removed from this browser.';
});
get('split-copy').addEventListener('click', async () => {
  const text = get('split-text');
  if (!text.value || get('split-output').hidden) return;
  try {
    await navigator.clipboard.writeText(text.value);
    get('split-copy-status').textContent = 'Summary copied. Paste it into the WhatsApp chat you choose.';
  } catch {
    get('split-message').open = true;
    text.focus(); text.select();
    get('split-copy-status').textContent = 'Select and copy the summary below to share it.';
  }
});
get('split-print').addEventListener('click', () => window.print());
try {
  const saved = loadSharedMeter(localStorage);
  if (saved) {
    applyState(saved);
    get('split-clear-saved').hidden = false;
    get('split-save-status').textContent = 'Restored your saved compound setup from this device.';
  } else {
    syncFields();
  }
} catch {
  syncFields();
}
get('split-app').hidden = false;
