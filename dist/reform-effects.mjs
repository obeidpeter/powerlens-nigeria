import {compareReform, explanation, reforms} from './reform-effects-model.mjs';

const units = {
  currency: new Intl.NumberFormat('en-NG', {style:'currency', currency:'NGN', minimumFractionDigits:0, maximumFractionDigits:2}),
  quantity: new Intl.NumberFormat('en-NG', {maximumFractionDigits:2})
};
const panels = [
  {title:'Tenant on a shared meter', detail:'One of three households in the compound.', rows:[
    ['Energy bill / month','tenantBill','currency'], ['Grid service / day','hours','h'], ['Grid use / month','tenantUnits','kWh']
  ]},
  {title:'Small shop', detail:'A separate account, open 08:00–18:00.', rows:[
    ['Energy bill / month','shopBill','currency'], ['Powered trading / day','shopHours','h'],
    ['Grid use / month','shopUnits','kWh'], ['Units billed / month','shopBilledUnits','kWh']
  ]},
  {title:'Electricity distributor', detail:'Cash from this compound and shop.', rows:[
    ['Customer payments / month','customerReceipts','currency'], ['Public support received / month','publicSupport','currency'],
    ['Total receipts / month','distributorCash','currency'], ['Meter purchase · once','distributorCapital','currency']
  ]},
  {title:'Public budget', detail:'Bill support and the repair contribution.', rows:[
    ['Tariff support / month','publicSupport','currency'], ['Repair contribution · once','publicCapital','currency']
  ]}
];
function format(value, unit) {
  return unit === 'currency' ? units.currency.format(value) : units.quantity.format(value) + ' ' + unit;
}
function node(tag, words) {
  const element = document.createElement(tag);
  if (words !== undefined) element.textContent = words;
  return element;
}
function renderCard(panel, before, after) {
  const card = node('article');
  card.className = 'effect-card';
  const title = node('h3',panel.title), description = node('p',panel.detail), table = node('table');
  table.setAttribute('aria-label',panel.title + ' before and after reform');
  const head = node('tr');
  for (const label of ['Measure','Before','After']) {
    const th = node('th',label); th.scope = 'col'; head.append(th);
  }
  table.createTHead().append(head);
  const body = table.createTBody();
  for (const [title,key,unit] of panel.rows) {
    const row = body.insertRow(), name = node('th',title);
    name.scope = 'row'; row.append(name);
    row.insertCell().textContent = format(before[key],unit);
    const cell = row.insertCell();
    cell.append(node('strong',format(after[key],unit)));
    const diff = after[key] - before[key];
    if (Math.abs(diff) > .005) {
      const delta = node('small',(diff>0 ? '+' : '−') + format(Math.abs(diff),unit));
      delta.className='effect-delta'; cell.append(delta);
    }
  }
  card.append(title,description,table);
  return card;
}
const controls = document.getElementById('reform-controls');
const scenarioSelect = document.getElementById('reform-case');
const scenarioLabel = document.querySelector('label[for="reform-case"]');
const choices = Array.from(controls.querySelectorAll('input[name="policy"]'));
const results = document.getElementById('effects-grid');
const finding = document.getElementById('reform-finding');
const url = new URL(location.href);
let active = compareReform(url.searchParams.get('reform'),url.searchParams.get('case'));
function refresh() {
  const def = reforms[active.reform];
  choices.forEach(input=>{input.checked = input.value === active.reform;});
  scenarioLabel.textContent = def.question;
  scenarioSelect.replaceChildren(...Object.entries(def.cases).map(([value,text])=>new Option(text,value)));
  scenarioSelect.value = active.scenario;
  results.replaceChildren(...panels.map(panel=>renderCard(panel,active.before,active.after)));
  finding.textContent = explanation(active.scenario);
}
function change(reform, scenario) {
  active = compareReform(reform, scenario);
  const address = new URL(location.href);
  address.searchParams.set('reform',active.reform);
  address.searchParams.set('case',active.scenario);
  history.replaceState(null,'',address);
  refresh();
}
choices.forEach(radio=>radio.addEventListener('change',()=>change(radio.value)));
scenarioSelect.addEventListener('change',()=>change(active.reform,scenarioSelect.value));
refresh();
controls.hidden = false;
document.getElementById('reform-output').hidden = false;
