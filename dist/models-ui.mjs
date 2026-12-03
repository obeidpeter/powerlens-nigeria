import {format,scenarioFields,assumptions,fieldNames,guidance} from './scenario-display.mjs';
import {models,defaults,evaluate} from './model-engine.mjs';
const el=(tag,attrs={},txt='')=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(txt)e.textContent=txt;return e};
const append=(parent,...children)=>{parent.append(...children);return parent};
const query=new URLSearchParams(location.search), selected=query.get('model');
const id=Object.hasOwn(models,selected)?selected:'tariff', model=models[id];
const createSmeGuide = id === 'sme' ? (await import('./sme-guide.mjs')).createSmeGuide : null;
// Household results compare equivalent alternatives. Give each the same emphasis.
const primaryMetric = {
  tariff: 'Monthly customer bill',
  generation: 'Annual gross generation',
  reform: 'Current cash gap',
  solar: 'Estimated installed cost',
  state: 'Energy delivered',
}[id];
for(const a of document.querySelectorAll('#model-list a'))if(a.getAttribute('href')==='?model='+id)a.setAttribute('aria-current','page');
const area=document.querySelector('#model-body'), h=el('div',{class:'plm-modelhead'});
area.replaceChildren();
const definitions=fieldNames(id);
if (id!=='sme') {
  document.querySelector('.plm-intro h1').textContent=model.title;
  document.querySelector('.plm-intro p:last-child').textContent=model.intro;
}

append(h,el('h2',{},model.question));area.append(h);
const metrics=el('div',{class:'plm-metrics','aria-label':'Scenario results','aria-live':'polite','aria-atomic':'true'}), errors=el('div',{class:'plm-error',role:'alert'});
const grid=el('div',{class:'plm-grid'}), inputPanel=el('section',{class:'plm-panel'}), other=el('section',{class:'plm-panel plm-sticky'});
const reset=el('button',{type:'button',class:'plm-tool'},'Reset assumptions');
inputPanel.append(append(el('div',{class:'plm-titleline'}),el('h3',{},id==='sme'?'Your assumptions':'Try your figures'),reset));
if (id!=='sme') inputPanel.append(el('p',{class:'plm-footnote'},'The starting figures are examples. Change a figure to update the results.'));
const form=el('form',{novalidate:''});form.addEventListener('submit',e=>e.preventDefault());inputPanel.append(form);
const basicFields=el('div',{class:'plm-fieldgrid'});
form.append(basicFields);
const advancedSettings=el('details',{class:'plm-method plm-more-settings'});
const advancedFields=el('div',{class:'plm-fieldgrid'});
if (scenarioFields[id]) {
  advancedSettings.append(el('summary',{},assumptions[id]),advancedFields);
  form.append(advancedSettings);
}
const baseline=defaults(id);
const inputs={};
const fieldMessages={};
for(const f of model.inputs) {
 const label=el('label',{class:'plm-field',for:'model-'+f.key});
 const heading=el('span',{},definitions[f.key] ?? f.label);if(f.unit)heading.append(' ',el('small',{},'('+f.unit+')'));label.append(heading);
 let field;
 if(f.type==='choice'){field=el('select',{id:'model-'+f.key,name:f.key});for(const c of f.choices)field.append(el('option',{value:c},c));}
 else field=el('input',{id:'model-'+f.key,name:f.key,type:'number',min:f.min,max:f.max,step:f.integer?1:'any',required:'',inputmode:'decimal'});
 field.value=query.has(f.key)?query.get(f.key):baseline[f.key];
 if(f.type==='choice'&&!f.choices.includes(field.value))field.value=baseline[f.key];
 const message=el('small',{class:'plm-field-error',id:'model-'+f.key+'-error',hidden:''});
 field.setAttribute('aria-describedby','model-'+f.key+'-error');
 label.append(field,message);
 fieldMessages[f.key]=message;
 const destination = scenarioFields[id] && !scenarioFields[id].includes(f.key) ? advancedFields : basicFields;
 destination.append(label);
 inputs[f.key]=field;
}
// The household and business calculators can start from a distribution company's approved band price.
let tariffPick=null;
if((id==='household'||id==='sme')&&inputs.grid){
 tariffPick=(await import('./tariff-picker.mjs')).mountTariffPicker(inputs.grid,'model-grid');
 inputs.grid.closest('label').after(tariffPick.element);
}
const heading=el('h3',{},'Scenario and starting example'), tbl=el('table'),thead=el('thead'),tbody=el('tbody');
thead.append(append(el('tr'),...['Output','Your scenario','Starting example'].map(c=>el('th',{scope:'col'},c))));tbl.append(thead,tbody);
other.append(heading,append(el('div',{class:'plm-tablewrap'}),tbl));
const orig=evaluate(id,baseline).results;
const note=el('p',{class:'plm-footnote'});other.append(note);
const actions=el('div',{class:'plm-actions'});
const save=el('button',{type:'button',class:'plm-tool'},'Download scenario'),share=el('button',{type:'button',class:'plm-tool'},'Copy scenario link');
append(actions,save,share);other.append(actions);
const status=el('p',{class:'plm-polite','aria-live':'polite'});other.append(status);
const guide=id==='sme'?createSmeGuide({el,inputs,query,onChange:draw}):null;
const chart=el('details',{class:'plm-chart'}), chartTitle=el('summary'), chartContent=el('div');
chart.append(chartTitle,chartContent);
if(guide){
 const hero=document.querySelector('.plm-intro');
 hero.querySelector('h1').textContent='Calculate your business power costs.';
 hero.querySelector('p:last-child').textContent='Compare today’s backup with an upgrade using your trading hours, receipts and lost trading income.';
 h.remove();
 const advanced=el('details',{class:'plm-method sme-advanced',id:'sme-advanced'});
 advanced.append(el('summary',{},'Advanced assumptions and equipment quote'),inputPanel);
 heading.textContent='Detailed comparison at the high contribution estimate';
 metrics.className='plm-sme-results';
 area.append(guide.section,errors,metrics,guide.preview,advanced,chart,other);
 other.classList.remove('plm-sticky');
} else {
 const outcomes=el('section',{class:'plm-outcomes','aria-label':'Estimated results'});
 const breakdown=el('details',{class:'plm-method'});
 breakdown.append(el('summary',{},'Compare all results with the starting example'),tbl.parentElement);
 other.replaceChildren(breakdown,note,actions,status);
 outcomes.append(el('h3',{},'Estimated results'),metrics,el('p',{class:'plm-footnote'},guidance[id]),chart,other);
 grid.append(inputPanel,outcomes);
 area.append(errors,grid);
 other.classList.remove('plm-sticky');
}
const chartDefs={
 tariff:['Monthly cost and cash','Monthly amounts in naira. The government contribution shown as due can exceed the cash received.',[0,1,2,3,4]],
 generation:['Annual energy by source','Each bar shows the annual gross energy from one source in GWh.',[3,4,5]],
 reform:['Annual electricity market cash flows','Each bar shows a distinct annual financial measure in ₦ billion.',[1,4,5,6]],
 household:['Five ways to meet the same annual demand','Bars include annualised capital and the maintenance entered for each option.',[0,1,2,3,4]],
 sme:['Annual costs before and after the investment','Economic cost includes lost trading contribution. Energy and backup expenses exclude lost trade and annualised upgrade capital.',[0,1,5,6]],
 state:['How much of annual demand is served?','Delivered energy and unserved demand together equal the scheme’s annual electricity requirement.',[0,1]]
};
const SVG='http://www.w3.org/2000/svg';
function sEl(tag,props,content=''){const element=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(props))element.setAttribute(k,v);if(content)element.textContent=content;return element;}
function chartDraw(result){
 chartContent.replaceChildren();chart.hidden=false;
 if(id==='solar'){
  chartTitle.textContent='Cumulative cash flow over the project life';
  const v=result.values,r=result.results,capital=r[2].value,annual=r[4].value,replacement=r[1].value*v.batCost;
  const series=[-capital];for(let y=1;y<=v.life;y++)series.push(series.at(-1)+annual-(y%v.bLife===0&&y<v.life?replacement:0));
  const lo=Math.min(0,...series),hi=Math.max(0,...series),span=hi-lo||1;
  const px=i=>36+500*i/v.life,py=n=>170-133*(n-lo)/span;
  const figure=sEl('svg',{viewBox:'0 0 572 208',class:'solar-line',role:'img','aria-label':'Cumulative cash flow from '+format(series[0],'₦')+' initially to '+format(series.at(-1),'₦')+' in year '+v.life});
  figure.append(sEl('path',{d:'M36 '+py(0)+' H536',stroke:'#698398','stroke-dasharray':'5 4',fill:'none'}),sEl('polyline',{points:series.map((n,i)=>px(i)+','+py(n)).join(' '),fill:'none',stroke:'#50e6f5','stroke-width':'3'}),sEl('text',{x:37,y:194,fill:'currentColor','font-size':13},'Start'),sEl('text',{x:536,y:194,fill:'currentColor','font-size':13,'text-anchor':'end'},'Year '+v.life),sEl('text',{x:14,y:py(0)+4,fill:'currentColor','font-size':13},'₦0'));
  chartContent.append(el('p',{class:'plot-legend'},'Undiscounted savings after annual operating costs and battery replacements. Starts at '+format(series[0],'₦')+' and ends at '+format(series.at(-1),'₦')+'.'),figure);
  return;
 }
 const [title,legend,indices]=chartDefs[id];chartTitle.textContent=title;chartContent.append(el('p',{class:'plot-legend'},legend));
 const rows=indices.map(i=>result.results[i]);const upper=Math.max(1,...rows.map(r=>Math.max(0,r.value??0)));
 for(const r of rows){const line=el('div',{class:'plot-row'}),rail=el('div',{class:'rail','aria-hidden':'true'}),bar=el('span',{class:'bar'});bar.style.width=(100*(r.value??0)/upper)+'%';rail.append(bar);line.append(el('span',{},r.label),rail,el('span',{class:'plot-value'},format(r.value,r.unit)));chartContent.append(line);}
}
const details=el('details',{class:'plm-method'}), formulas=el('ol');
model.equations.forEach(line=>formulas.append(el('li',{},line)));
const sources=el('p',{class:'plm-srcs'});model.sources.forEach(([label,url])=>sources.append(el('a',{href:url,rel:'noopener noreferrer'},label)));
append(details,el('summary',{},'Formulas, limitations and sources'),formulas,el('p',{},model.limits),sources);area.append(details);
function values(){return Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]));}
function scenarioURL(values) {
 const url = new URL(location.href);
 url.search = '';
 url.hash = '';
 url.searchParams.set('model',id);
 for (const [key,value] of Object.entries(values)) {
   if (guide || value !== baseline[key]) url.searchParams.set(key,value);
 }
 guide?.shareParams(url.searchParams);
 return url.href;
}
function draw(){
 const result=evaluate(id,values());errors.replaceChildren();tbody.replaceChildren();metrics.replaceChildren();status.textContent='';
 for (const f of model.inputs) {
   const field=inputs[f.key], message=fieldMessages[f.key];
   const invalid=Boolean(field.validity && !field.validity.valid);
   field.setAttribute('aria-invalid',String(invalid));
   message.hidden=!invalid;
   message.textContent=invalid
     ? 'Enter '+(f.integer?'a whole number':'a number')+' from '+Number(f.min).toLocaleString('en-NG')+' to '+Number(f.max).toLocaleString('en-NG')+' '+f.unit+'.'
     : '';
 }
 const issues=[...result.errors];
 if(guide?.extraError()) issues.push(guide.extraError());
 save.disabled=share.disabled=issues.length>0;
 if(issues.length){errors.textContent=issues.join(' ');
 if (advancedFields.querySelector('[aria-invalid="true"]')) advancedSettings.open=true;
 metrics.hidden=true;chart.hidden=true;guide?.invalidate();note.textContent='Correct the highlighted assumptions to recalculate.';return}
 metrics.hidden=false;chartDraw(result);
 if(guide)guide.showResult(result,metrics,scenarioURL(result.values));
 else for (const r of result.results.slice(0,id==='household'?5:3)) {
   const div=el('div',{class:r.label===primaryMetric?'plm-metric plm-metric-primary':'plm-metric'});
   append(div,el('small',{},r.label),el('b',{},format(r.value,r.unit)));
   if (r.value===null) div.append(el('em',{},r.description));
   metrics.append(div);
 }
 result.results.forEach((r,i)=>{const tr=el('tr');const res=el('td',{},format(r.value,r.unit));if(r.value===null)res.append(' · '+r.description);append(tr,el('th',{scope:'row'},r.label),res,el('td',{},format(orig[i].value,r.unit)));tbody.append(tr)});
 note.textContent=id==='state'?'Planning jurisdiction: '+result.values.place+'. The starting example is identical in all 37 jurisdictions.':'Computed from the assumptions shown. All starting values are illustrative.';
}
form.addEventListener('input',()=>{guide?.syncAdvanced();draw();});
reset.addEventListener('click',()=>{for(const f of model.inputs) inputs[f.key].value=baseline[f.key];tariffPick?.clear();guide?.reset();draw();status.textContent='Starting assumptions restored.'});
save.addEventListener('click',()=>{const r=evaluate(id,values());if(r.errors.length||guide?.extraError())return;const data={model:id,version:guide?'1.1':'1.0',classification:'Modelled scenario',inputs:r.values,results:r.results,formulas:model.equations,limitations:model.limits};if(guide)data.sensitivity=guide.scenario(r.values);const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const link=el('a',{href:url,download:'PowerLens-'+id+'-scenario.json'});link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status.textContent='Scenario file prepared.'});
share.addEventListener('click',async()=>{const r=evaluate(id,values());if(r.errors.length||guide?.extraError())return;const url=scenarioURL(r.values);try{await navigator.clipboard.writeText(url);status.textContent='Scenario link copied.';}catch{const field=el('input',{type:'text','aria-label':'Shareable scenario URL',readonly:''});field.value=url;status.replaceChildren(field);field.select();}});
draw();
const fallbackHandbook=document.querySelector('#model-handbook');
if (fallbackHandbook) fallbackHandbook.hidden=true;
