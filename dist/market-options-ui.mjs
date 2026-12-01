import {compare,defaults,fields,fromQuery,toQuery,options,tariffSource} from './market-options-model.mjs';
import {clock,traders} from './market-model.mjs';
import {drawMarket} from './market-scene.mjs';

const byId = id => document.getElementById(id);
const el = (tag,value) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
};
const num = new Intl.NumberFormat('en-NG',{maximumFractionDigits:2});
const naira = new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0});
const money = n=> naira.format(n);
const q = new URLSearchParams(location.search);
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
    input.required=true;
    label.htmlFor=input.id;
    inputs[f.key] = input;
    section.append(label,input);
    if (f.key==='tariff') {
      const note=el('p');
      note.className='opt-label';
      const link=el('a','AEDC July 2025 order, Table 2');
      link.href=tariffSource;
      note.append('Historical starting tariff. ',link,'. Use the relevant local bill.');section.append(note);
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

const view=byId('opt-supply'),hourInput=byId('opt-hour');
if (Object.hasOwn(options,q.get('view'))) view.value=q.get('view');
if (/^([0-9]|1[0-9]|2[0-3])$/.test(q.get('hour')||'')) hourInput.value=q.get('hour');
function restoreFields() {
  for(const f of fields) inputs[f.key].value=settings[f.key];
  byId('opt-ice').value=settings.ice;
}
function syncLink() {
  const params=toQuery(settings);
  if (view.value!=='grid') params.set('view',view.value);
  if (hourInput.value!=='18') params.set('hour',hourInput.value);
  const url=new URL(location.href);url.search=params.toString();
  history.replaceState(null,'',url);
  byId('opt-url').value=url.href;
  byId('opt-url').hidden=true;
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
    details.append(el('summary','Energy and cost breakdown'),dl);
    card.append(el('h3',name),subtitle,cost,track,scale,coverage,details);cards.push(card);
  }
  byId('opt-results').replaceChildren(...cards);
  byId('opt-target').textContent='Daily demand is '+num.format(results.grid.demand)+' kWh. The target is full supply in every scheduled hour, including overnight cold storage.';
}
function updateTable(){
  const rows=results.grid.hours.map((grid,h)=>{
    const row=el('tr'),header=el('th',clock(h));header.scope='row';row.append(header);
    for(const value of [grid.demand,grid.supplied,results.diesel.hours[h].supplied,results.solar.hours[h].supplied,results.solar.hours[h].charge])
      row.append(el('td',num.format(value)));
    return row;
  });
  byId('opt-hours').replaceChildren(...rows);
}
const statusNames={working:'fully supplied',partial:'partly supplied',paused:'without power',closed:'off shift'};
function visit() {
  const key=view.value,h=Number(hourInput.value);
  const slot=results[key].hours[h],canvas=byId('opt-canvas');
  byId('opt-time').textContent=clock(h);
  byId('opt-supply-detail').textContent=num.format(slot.supplied)+' of '+num.format(slot.demand)+' kWh delivered from '+clock(h)+' to '+clock(h+1)+'.'+
    (key==='solar'?' Battery at hour end: '+num.format(slot.charge)+' of '+num.format(settings.storage)+' usable kWh.':'');
  const labels=[...traders,{key:'ice',name:'Ice making'}].map(t=>el('li',t.name+' · '+statusNames[slot.status[t.key]]));
  byId('opt-traders').replaceChildren(...labels);
  canvas.setAttribute('aria-label',options[key]+' at '+clock(h)+'. '+num.format(slot.supplied)+' of '+num.format(slot.demand)+' kWh served.');
  canvas.hidden=false;
  let displayed=false;
  try {
    displayed=drawMarket(canvas,{hour:h,status:slot.status,charge:(slot.charge||0)*1000,
      fromGenerator:key==='diesel'?slot.supplied:0},0,false,settings.storage*1000);
  } catch {
    // The textual service breakdown and reference image remain available when a graphics context fails.
  }
  byId('opt-poster').hidden=displayed;
  canvas.hidden=!displayed;
}
function render() {
  results=compare(settings);
  updateCards();updateTable();visit();syncLink();
}
function apply() {
  if (!form.reportValidity()) return false;
  settings=Object.fromEntries(fields.map(f=>[f.key,inputs[f.key].valueAsNumber]));
  settings.ice=byId('opt-ice').value;
  render();
  return true;
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  if (apply()) byId('opt-feedback').textContent='All three options now use your assumptions.';
});
form.addEventListener('input',()=>{byId('opt-feedback').textContent='Apply the edited assumptions to update the comparison.';});
byId('opt-reset').addEventListener('click',()=>{
  settings={...defaults,ice:'evening'};restoreFields();view.value='grid';hourInput.value='18';render();
  byId('opt-feedback').textContent='Starting values restored.';
});
for (const [control,event] of [[view,'change'],[hourInput,'input']])
  control.addEventListener(event,()=>{visit();syncLink();});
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
restoreFields();
byId('opt-app').hidden=false;
render();
if('ResizeObserver' in window) new ResizeObserver(visit).observe(byId('opt-canvas').parentElement);
