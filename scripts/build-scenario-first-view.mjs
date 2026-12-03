// Show the selected calculator before its interactive module arrives.
// Templates contain only published model definitions and reproducible starting values.
import {readFile,writeFile} from 'node:fs/promises';
import {models,defaults,evaluate} from '../dist/model-engine.mjs';
import {format,scenarioFields,assumptions,fieldNames,guidance} from '../dist/scenario-display.mjs';
import {guideValues} from '../dist/sme-guide.mjs';
const path=new URL('../dist/models.html',import.meta.url);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function field(label,key,value,unit='') {
  return '<label class="plm-field"><span>'+escape(label)+(unit?' <small>('+escape(unit)+')</small>':'')+'</span><input disabled data-preview-field="'+escape(key)+'" value="'+escape(value)+'"></label>';
}
function template(id,model) {
  const values=defaults(id);
  if(id==='sme'){
    const guide=guideValues(values);
    const fields=[
      ['Open for business','hours',guide.hours,'Hours per trading day'],['Grid power unavailable','outage',guide.outage,'Hours within the trading day'],
      ['Monthly backup spending','receipts',guide.receipts,'₦'],['Low lost contribution','low',0,'₦ per unserved hour'],['High lost contribution','high',guide.high,'₦ per unserved hour']
    ].map(row=>field(...row)).join('');
    return '<template data-model-preview="sme" data-title="Calculate your business power costs." data-intro="Compare today’s backup with an upgrade using your trading hours, receipts and lost trading income."><section class="plm-guide"><h2>Start with a trading day</h2><p>The starting figures are examples. Use a typical day, one month of backup receipts and a range for lost trading income.</p><div class="plm-fieldgrid">'+fields+'</div><p>Monthly backup costs and working hours are calculated from your chosen assumptions.</p></section></template>';
  }
  const names=fieldNames(id);
  const inputs=model.inputs.filter(f=>scenarioFields[id].includes(f.key)).map(f=>field(names[f.key]??f.label,f.key,f.value,f.unit)).join('');
  const metrics=evaluate(id,values).results.slice(0,id==='household'?5:3).map(r=>'<div class="plm-metric"><small>'+escape(r.label)+'</small><b>'+escape(format(r.value,r.unit))+'</b></div>').join('');
  return '<template data-model-preview="'+id+'" data-title="'+escape(model.title)+'" data-intro="'+escape(model.intro)+'"><div class="plm-modelhead"><h2>'+escape(model.question)+'</h2></div><div class="plm-grid"><section class="plm-panel"><div class="plm-titleline"><h3>Try your figures</h3><button type="button" class="plm-tool" disabled>Reset assumptions</button></div><p class="plm-footnote">The starting figures are examples. Change a figure to update the results.</p><div class="plm-fieldgrid">'+inputs+'</div><p class="plm-footnote">'+escape(assumptions[id])+'</p></section><section class="plm-outcomes"><h3>Estimated results</h3><div class="plm-metrics">'+metrics+'</div><p class="plm-footnote">'+escape(guidance[id])+'</p></section></div></template>';
}
const choosePreview = `(() => {
  const area=document.getElementById('model-body'), params=new URLSearchParams(location.search);
  const templates=[...document.querySelectorAll('template[data-model-preview]')];
  const selected=templates.find(t=>t.dataset.modelPreview===params.get('model'))||templates[0];
  document.querySelector('.plm-intro h1').textContent=selected.dataset.title;
  document.querySelector('.plm-intro p:last-child').textContent=selected.dataset.intro;
  const view=selected.content.cloneNode(true);
  if ([...params.keys()].some(key=>key!=='model')) {
    for (const input of view.querySelectorAll('[data-preview-field]')) {
      if (selected.dataset.modelPreview==='sme') input.value='';
      else if(params.has(input.dataset.previewField)) input.value=params.get(input.dataset.previewField);
    }
    for (const value of view.querySelectorAll('.plm-metric b')) value.textContent='Calculating…';
  }
  area.replaceChildren(view);
})();`;
const content='<!--scenario-preview-->'+Object.entries(models).map(([id,m])=>template(id,m)).join('')+'<script>'+choosePreview+'</script><!--/scenario-preview-->';
const original=await readFile(path,'utf8');
const plain=original.replace(/<!--scenario-preview-->[\s\S]*?<!--\/scenario-preview-->/,'');
const position=/<section id="model-body"[^>]*>[\s\S]*?<\/section>/;
if(!position.test(plain)) throw Error('Missing calculator mount');
const updated=plain.replace(position,match=>match+content);
if(original!==updated)await writeFile(path,updated);
