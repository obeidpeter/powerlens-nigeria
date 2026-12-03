import {mountAppliances} from './window-appliance-inputs.mjs';
import {setBandControls,petrolPlan} from './trader-fuel.mjs';
import {mountPetrol} from './trader-fuel-ui.mjs';
import {plannerLink} from './cost-per-sale-model.mjs';
import {clock} from './market-model.mjs';
import {fields, options, costInputs, solarOutputNote} from './market-options-model.mjs';
import {appliances, initialTarget, tailoringExample, planWindow, solarShiftLink} from './service-window-model.mjs';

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
let activeView=null;
const petrol = mountPetrol(byId('owned-petrol'), result=>{
  if (activeView) paint(activeView,result);
});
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
const custom=mountAppliances(byId('window-custom-rows'),byId('window-add'),byId('window-example'),
  form.elements.namedItem('from'),form.elements.namedItem('until'),equipmentInputs,invalidateComparison);
custom.setTarget(tailoringExample, false);
byId('window-cold-example').addEventListener('click', () => custom.setTarget(initialTarget));

const editButton = byId('window-edit');
const editor = byId('window-editor');
editButton.hidden = false;
function showEditor(open) {
  editor.hidden = !open;
  editButton.setAttribute('aria-expanded', String(open));
  if (open) form.elements.namedItem('from').focus?.();
}
editButton.addEventListener('click', () => {
  if (editor.hidden || activeView) showEditor(editor.hidden);
  else form.elements.namedItem('from').focus?.();
});

const tabOrder = ['grid', 'petrol', 'diesel', 'solar'];
let selected = 'petrol';
let cards = {};
function selectSupply(id, focus = false) {
  selected = id;
  for (const key of tabOrder) {
    const tab = byId('window-tab-' + key);
    const current = key === id;
    tab.setAttribute('aria-selected', String(current));
    tab.tabIndex = current ? 0 : -1;
    if (cards[key]) cards[key].hidden = !current;
  }
  byId('window-fuel-inputs').hidden = id !== 'petrol';
  if (focus) byId('window-tab-' + id).focus?.();
}
for (const [index, key] of tabOrder.entries()) {
  const button = byId('window-tab-' + key);
  button.addEventListener('click', () => selectSupply(key));
  button.addEventListener('keydown', event => {
    const count = tabOrder.length;
    const destinations = {ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1};
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    selectSupply(tabOrder[destinations[event.key]], true);
  });
}

const exampleNames = {'Sewing machine': 'sewing machine', Iron: 'iron', 'LED light': 'LED light'};
function scheduleRows(target) {
  const shiftHours = (target.until - target.from + 24) % 24 || 24;
  const lines = appliances
    .filter(item => target.equipment.includes(item.key))
    .map(item => ({name: item.label, from: target.from, hours: shiftHours}));
  for (const appliance of target.custom) {
    const {label, quantity, from, hours} = appliance;
    const name = Object.hasOwn(exampleNames, label)
      ? quantity + ' ' + exampleNames[label] + (quantity === 1 ? '' : 's')
      : quantity + ' × ' + label;
    lines.push({name, from, hours});
  }
  return lines.map(line => {
    const startOffset = (line.from - target.from + 24) % 24;
    const startsTomorrow = target.from + startOffset >= 24;
    const endsTomorrow = target.from + startOffset + line.hours >= 24;
    const startLabel = clock(line.from) + (startsTomorrow ? ' next day' : '');
    const endLabel = clock((line.from + line.hours) % 24) + (endsTomorrow ? ' next day' : '');
    const row = node('tr');
    const name = node('th', line.name);
    name.scope = 'row';
    row.append(name, node('td', startLabel + '–' + endLabel));
    return row;
  });
}
function showSchedule(target, plan) {
  const example = target.from === tailoringExample.from && target.until === tailoringExample.until &&
    target.equipment.length === 0 && JSON.stringify(target.custom) === JSON.stringify(tailoringExample.custom);
  byId('window-shift-kind').textContent = example ? 'Illustrative shift' : 'Your shift';
  byId('window-energy').textContent = num(plan.energy) + ' kWh';
  byId('window-peak').textContent = num(plan.load) + ' kW peak';
  byId('window-schedule').replaceChildren(...scheduleRows(target));
}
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
setBandControls({supplier:byId('window-supplier'), band:byId('window-band'), rate:settingInputs.tariff, hours:settingInputs.duration,
  note:byId('window-band-note'), refresh:invalidateComparison});
function configSummary(id, assumptions) {
  if (id === 'grid') return assumptions.duration + ' h of supply each day from ' + clock(assumptions.start) + ' at ₦' + num(assumptions.tariff) + '/kWh.';
  if (id === 'diesel') return num(assumptions.generator) + ' kW generator.';
  return num(assumptions.panels) + ' kW array yielding ' + num(assumptions.kwhPerKw) + ' kWh per kW a day, ' + num(assumptions.storage) + ' usable kWh of storage and a ' + num(assumptions.power) + ' kW battery limit.';
}
function resultCard(id, result, hours, assumptions, target) {
  const card = node('article', undefined, 'window-card');
  card.append(node('h3', options[id]), node('p', configSummary(id, assumptions), 'window-config'));
  card.append(node('p', result.full + ' of ' + result.active + ' active hours fully supplied', 'window-coverage'));
  const strip = node('div', undefined, 'window-strip');
  strip.setAttribute('aria-hidden', 'true');
  for (const row of result.rows) strip.append(node('span', undefined, row.condition));
  card.append(strip, node('p', result.partial + ' partial · ' + result.off + ' off'));
  const list = node('dl');
  for (const [label, value] of [
    ['Active hours short of target', result.active - result.full],
    ['Energy shortfall', num(result.missing) + ' kWh'],
    ['Cost per shift', (result.dailyCost === null ? 'Enter your prices' : money.format(result.dailyCost))]
  ]) {
    const pair = node('div');
    pair.append(node('dt', label), node('dd', value));
    list.append(pair);
  }
  const working = node('details');
  working.append(node('summary','See the calculation'));
  if (id === 'solar') working.append(node('p',solarOutputNote(assumptions)));
  working.append(node('p',costInputs(id,assumptions,result.supplied)));
  if (result.dailyCost !== null) working.append(node('p','(' + money.format(result.capital) + ' equipment + ' + money.format(result.running) + ' running − ' + money.format(result.external) + ' external contribution) ÷ 365 = ' + money.format(result.dailyCost) + ' per shift.'));
  card.append(list,working);
  if (result.dailyCost === null) return card;
  const unitLink = node('a', 'Use this shift cost per sale');
  unitLink.href = plannerLink(id, result, target);
  unitLink.setAttribute('aria-label', 'Calculate cost per sale with the ' + options[id].toLowerCase() + ' shift cost');
  card.append(unitLink);
  return card;
}
function petrolCard(r,target) {
  const card=node('article',undefined,'window-card'), active=r.active;
  card.append(node('h3','Owned petrol generator'),node('p','Fuel only. Excludes purchase and maintenance.','window-config'));
  card.append(node('p', r.full===null ? 'Coverage unknown · enter continuous kW.' : r.full+' of '+active+' active hours fully supplied','window-coverage'));
  if (r.full!==null) card.append(node('p',r.partial+' partial · '+num(r.missing)+' kWh short'));
  card.append(node('p',r.dailyCost===null ? 'Fuel cost pending · '+r.issue : 'Petrol cost per shift: '+money.format(r.dailyCost)));
  if (r.dailyCost!==null) {
    card.append(node('p',r.working+' = '+money.format(r.hourly)+'/h × '+active+' running hours.'));
    const link=node('a','Use this fuel cost per sale');link.href=plannerLink('petrol',r,target);card.append(link);
  } else {const edit=node('a','Enter petrol figures');edit.href='#owned-petrol';card.append(edit);}
  return card;
}
function paint(view,petrolResult) {
  const {target,settings,plan,span}=view;
  const {hours, load, energy, active, profile, results}=plan;
  const names=Object.entries(results);
  const scheduleDescription=span+' · '+hours.length+' shift hours · '+active+' hours with demand · '+num(load)+' kW peak · '+num(energy)+' kWh required.';
  showSchedule(target,plan);
  byId('window-target').textContent=scheduleDescription;
  byId('window-quotes').href=solarShiftLink(target);
  cards=Object.fromEntries(names.map(([id,r])=>[id,resultCard(id,r,hours,settings,target)]));
  cards.petrol=petrolCard(petrolResult,target);
  for(const key of tabOrder) {
    const card=cards[key];
    card.id='window-panel-'+key;card.setAttribute('role','tabpanel');card.setAttribute('aria-labelledby','window-tab-'+key);card.tabIndex=0;
  }
  byId('window-options').replaceChildren(...tabOrder.map(k=>cards[k]));
  selectSupply(selected);
  const fullOptions=names.filter(([,r])=>r.full===active && r.dailyCost!==null);
  if(fullOptions.length) {
    const minimum=Math.min(...fullOptions.map(([,r])=>r.dailyCost));
    const winners=fullOptions.filter(([,r])=>Math.abs(r.dailyCost-minimum)<0.005);
    byId('window-outcome').textContent='Lowest priced grid, diesel or solar scenario covering every active hour: '+money.format(minimum)+' ('+winners.map(([id])=>options[id]).join(' and ')+'). The owned petrol figure counts fuel spending only.';
  } else {
    byId('window-outcome').textContent='No fully priced grid, diesel or solar scenario covers every active hour. The owned petrol figure counts fuel spending only.';
  }
  byId('window-rows').replaceChildren(...hours.map((hour,i)=>{
    const tr=node('tr'),th=node('th',clock(hour)+(hour<target.from?' next day':''));th.scope='row';
    tr.append(th,node('td',num(profile[i])));
    for (const r of [...Object.values(results),petrolResult]) {
      const row=r.rows[i];
      tr.append(node('td',row.supplied===null ? 'Unknown' : num(row.supplied)+' ('+row.condition+')'));
    }
    return tr;
  }));
  const lines = names.map(([id,r])=>options[id]+' · '+r.full+'/'+active+' active hours fully supplied · '+(r.dailyCost===null?'cost pending':money.format(r.dailyCost)));
  lines.push('Owned petrol generator · '+(petrolResult.full===null?'coverage unknown':petrolResult.full+'/'+active+' active hours fully supplied')+' · '+(petrolResult.dailyCost===null?'fuel cost pending':money.format(petrolResult.dailyCost)+' fuel only'));
  byId('window-share').href='https://wa.me/?text='+encodeURIComponent('PowerLens · '+scheduleDescription+'\n'+lines.join('\n')+'\n'+(globalThis.location?.origin || '')+'/service-window.html');
  byId('window-results').hidden=false;
}
function render() {
  byId('window-results').hidden=true;
  const target={from:Number(form.elements.namedItem('from').value),until:Number(form.elements.namedItem('until').value),
    equipment:equipmentInputs.filter(i=>i.checked).map(i=>i.value),custom:custom.values()};
  const settings=Object.fromEntries(Object.entries(settingInputs).map(([key,input])=>[key,String(input.value).trim()==='' ? null : input.valueAsNumber]));
  const plan=planWindow(target,settings);
  const span=clock(target.from)+' to '+clock(target.until)+(target.until<=target.from?' next day':'');
  activeView={target,settings,plan,span};
  // A real fuel panel calls paint itself, including on any later change made to its own form.
  const current=petrol.update(plan.results.grid.rows,target);
  if(!current) paint(activeView,petrolPlan({mode:'spend'},plan.results.grid.rows));
}
function invalidateComparison() {
  activeView=null;
  byId('window-shift-kind').textContent='Edits pending';
  byId('window-energy').textContent='—';
  byId('window-peak').textContent='Apply to update';
  const pendingRow = node('tr');
  const message = node('td', 'Apply your edits to update the schedule.');
  message.colSpan = 2;
  pendingRow.append(message);
  byId('window-schedule').replaceChildren(pendingRow);
  petrol.clear?.();
  byId('window-results').hidden = true;
  equipmentInputs[0].setCustomValidity(equipmentInputs.some(input => input.checked) || custom.count ? '' : 'Select a preset or add an appliance.');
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
  try {
    render();
    showEditor(false);
    byId('window-tab-'+selected).focus?.();
    byId('window-status').textContent='Comparison updated. '+byId('window-outcome').textContent;
  } catch(error) {
    invalidateComparison();
    byId('window-status').textContent=error.message;
  }
});
byId('window-print').addEventListener('click',()=>window.print());
render();
byId('window-app').hidden = false;
