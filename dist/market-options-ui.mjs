import {adoptSupplier,matchingBand,referenceOrder,setBandControls} from './trader-fuel.mjs';
import {compare,defaults,fields,fromQuery,toQuery,options,costInputs,solarSource,solarOutputNote} from './market-options-model.mjs';
import {clock,traders} from './market-model.mjs';
import {initialHour,mountWorkbench} from './solutions-workbench.mjs';

const byId = id => document.getElementById(id);
const el = (tag,value) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
};
const num = new Intl.NumberFormat('en-NG',{maximumFractionDigits:2});
const naira = new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0});
const money = n=> n == null ? 'Enter your prices' : naira.format(n);
const q = new URLSearchParams(location.hash.startsWith('#scenario=') ? location.hash.slice(10) : location.search);
let settings = fromQuery(q);
let results;
const form = byId('opt-form');
const grouper = byId('opt-fields');
const inputs = {};
for (const [group,name] of Object.entries({all:'Market and finance',...options})) {
  const section = el('fieldset');
  section.append(el('legend',name));
  for (const f of fields.filter(f=>f.group===group)) {
    const label = el('label',f.label);
    const input = el('input');
    input.id = 'input-'+f.key;
    input.type='number';
    input.min=f.min;
    input.max=f.max;
    input.step=f.step===1?'1':'any';
    input.required=f.value !== null;
    if (f.value === null) input.placeholder='Your dated quote';
    label.htmlFor=input.id;
    inputs[f.key] = input;
    section.append(label,input);
    if (f.key==='tariff') {
      const note=el('p');
      note.className='opt-label';
      const link=el('a');
      link.id='opt-tariff-order';
      note.append('Starting tariff. ',link,'. Use the relevant local bill.');section.append(note);
    }
    if (f.key==='kwhPerKw') {
      const note=el('p');
      note.className='opt-label';
      const link=el('a','Global Solar Atlas'),atlas=el('a','State atlas');
      link.href=solarSource;atlas.href='/atlas.html';
      note.append('Starting value is close to the long-term modelled average for Bayelsa. ',link,'. For another state, divide its yearly yield in the ',atlas,' by 365.');section.append(note);
    }
  }
  if (group==='all') {
    const label=el('label','Two ice-making hours');
    const select=el('select');select.id='opt-ice';label.htmlFor=select.id;
    for (const [value,name] of [['evening','18:00–20:00'],['midday','12:00–14:00']]) {
      const option=el('option',name);option.value=value;select.append(option);
    }
    section.append(label,select);
  }
  grouper.append(section);
}

adoptSupplier(settings.tariff,settings.duration);
setBandControls({supplier:byId('opt-supplier'), band:byId('opt-band'), rate:inputs.tariff, hours:inputs.duration, note:byId('opt-band-note'),
  onSupplier(key) {
    const order=referenceOrder(key), link=byId('opt-tariff-order');
    link.textContent=order.label;link.href=order.source;
  }});
const view=byId('opt-supply');
let hour=initialHour(q);
const workbench=mountWorkbench(document.querySelector('.lab-workbench'), {
  onSettingsChange(next) {
    settings=next;
    restoreFields();
    render();
    byId('opt-feedback').textContent='Comparison updated with your assumptions.';
  },
  onHourChange(next) {
    hour=next;
    workbench.showHour(hour);
    visit();
    syncLink();
  },
});
if (Object.hasOwn(options,q.get('view'))) view.value=q.get('view');
function restoreFields() {
  for(const f of fields) inputs[f.key].value=settings[f.key] ?? '';
  byId('opt-band').value=matchingBand(settings.tariff,settings.duration);
  byId('opt-ice').value=settings.ice;
}
function syncLink() {
  const params=toQuery(settings);
  if (view.value!=='grid') params.set('view',view.value);
  if (hour!==18) params.set('hour',String(hour));
  const url=new URL(location.href);url.search='';url.hash=params.size ? 'scenario='+params : '';
  byId('opt-url').value=url.href;
  byId('opt-url').hidden=true;
  const lines = Object.entries(results).map(([id,result]) =>
    options[id]+' · '+result.full+'/24 full hours · '+(result.market===null?'cost pending':money(result.market/365)+'/day'));
  const message = ['PowerLens market comparison',...lines,url.href].join('\n');
  byId('opt-whatsapp').href='https://wa.me/?text='+encodeURIComponent(message);
}
function updateCards(){
  const cards=[];
  for(const [key,name] of Object.entries(options)){
    const result=results[key];
    const card=el('article'),subtitle=el('p','Annual cost to the market'),cost=el('p',money(result.market));
    subtitle.className='opt-label';cost.className='opt-cost';
    const track=el('div');track.className='opt-track';track.setAttribute('aria-hidden','true');
    for(const row of result.hours){const segment=el('span');segment.className=row.condition;track.append(segment);}
    const scale=el('div');scale.className='opt-scale';scale.setAttribute('aria-hidden','true');scale.append(el('span','00:00'),el('span','12:00'),el('span','24:00'));
    const coverage=el('p');coverage.className='opt-coverage';
    for (const [state,count] of [['full',result.full],['partial',result.partial],['off',result.off]]) {
      const label=el('span'),swatch=el('i');
      swatch.className=state;swatch.setAttribute('aria-hidden','true');
      label.append(swatch,count+' '+state);coverage.append(label);
    }
    const details=el('details'),dl=el('dl');
    const lines=[['Energy supplied',num.format(result.energy)+' kWh/day'],['Energy unmet',num.format(result.missing)+' kWh/day'],
      ['Annualised equipment',money(result.capital)],['Running costs/year',money(result.running)],
      ['Market pays/year',money(result.market)],['External funder/year',money(result.other)],['Combined cost/year',money(result.annual)]];
    for(const [item,value] of lines) dl.append(el('dt',item),el('dd',value));
    const arithmetic = result.market === null ? 'Enter current prices to calculate the annual and daily costs.' :
      '(' + money(result.capital) + ' equipment + ' + money(result.running) + ' operating − ' + money(result.other) + ' external) ÷ 365 = ' + money(result.market/365) + ' per day.';
    details.append(el('summary','Energy and cost breakdown'),dl);
    if (key==='solar') details.append(el('p',solarOutputNote(settings)));
    details.append(el('p',costInputs(key,settings,result.energy)),el('p',arithmetic));
    card.append(el('h3',name),subtitle,cost,track,scale,coverage,details);cards.push(card);
  }
  byId('opt-results').replaceChildren(...cards);
  byId('opt-target').textContent='Daily demand is '+num.format(results.grid.demand)+' kWh. The target is full supply in every scheduled hour, including overnight cold storage.';
}
const statusNames={working:'fully supplied',partial:'partly supplied',paused:'without power',closed:'off shift'};
function visit() {
  const key=view.value,h=hour;
  const slot=results[key].hours[h];
  byId('opt-time').textContent=clock(h);
  byId('opt-supply-detail').textContent=num.format(slot.supplied)+' of '+num.format(slot.demand)+' kWh delivered from '+clock(h)+' to '+clock(h+1)+'.'+
    (key==='solar'?' Battery at hour end: '+num.format(slot.charge)+' of '+num.format(settings.storage)+' usable kWh.':'');
  const labels=[...traders,{key:'ice',name:'Ice making'}].map(t=>el('li',t.name+' · '+statusNames[slot.status[t.key]]));
  byId('opt-traders').replaceChildren(...labels);
}
function render() {
  results=compare(settings);
  workbench.showScenario(settings,results,hour);
  updateCards();visit();syncLink();

}
function apply() {
  if (!form.reportValidity()) return false;
  settings=Object.fromEntries(fields.map(f=>[f.key,inputs[f.key].value.trim() === '' ? null : inputs[f.key].valueAsNumber]));
  settings.ice=byId('opt-ice').value;
  render();
  return true;
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  if (apply()) byId('opt-feedback').textContent='Comparison updated with your assumptions.';
});
form.addEventListener('input',()=>{byId('opt-feedback').textContent='Apply the edited assumptions to update the comparison.';});
byId('opt-reset').addEventListener('click',()=>{
  settings={...defaults,ice:'evening'};restoreFields();view.value='grid';hour=18;render();
  byId('opt-feedback').textContent='Starting values restored.';
});
view.addEventListener('change',()=>{visit();syncLink();});
byId('opt-share').addEventListener('click',async()=>{
  if (!apply()) {byId('opt-assumptions').open=true;form.reportValidity();return;}
  const input=byId('opt-url');
  try{
    await navigator.clipboard.writeText(input.value);
    byId('opt-feedback').textContent='Scenario link copied.';
  }catch{
    input.hidden=false;input.focus();input.select();
    byId('opt-feedback').textContent='Copy the selected scenario link.';
  }
});
window.addEventListener('hashchange',event=>{
  // Opening another scenario in the same tab does not reload the document.
  const hash=location.hash;
  if (!hash.startsWith('#scenario=') && (hash || !new URL(event.oldURL).hash.startsWith('#scenario='))) return;
  const params=new URLSearchParams(hash.startsWith('#scenario=') ? hash.slice(10) : location.search);
  settings=fromQuery(params);
  adoptSupplier(settings.tariff,settings.duration);
  hour=initialHour(params);
  view.value=Object.hasOwn(options,params.get('view')) ? params.get('view') : 'grid';
  restoreFields();
  render();
});
byId('opt-print').addEventListener('click',()=>window.print());
restoreFields();
byId('opt-app').hidden=false;
render();
