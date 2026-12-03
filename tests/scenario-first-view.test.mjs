import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {models,defaults,evaluate} from '../dist/model-engine.mjs';
import {format} from '../dist/scenario-display.mjs';
const html=readFileSync(new URL('../dist/models.html',import.meta.url),'utf8');
const preview=html.split('<!--scenario-preview-->')[1].split('<!--/scenario-preview-->')[0];
const templates=Array.from(preview.matchAll(/<template data-model-preview="([^"]+)" data-title="([^"]+)" data-intro="([^"]+)">([\s\S]*?)<\/template>/g));
const script=preview.match(/<script>([\s\S]*)<\/script>/)[1];
function firstView(search) {
  let visible;
  const heading={},intro={};
  const document={
    querySelector:q=>q.includes('h1')?heading:intro,
    querySelectorAll:()=>templates.map(([,id,title,lead,markup])=>({
      dataset:{modelPreview:id,title,intro:lead},content:{cloneNode(){
        const inputs=Array.from(markup.matchAll(/data-preview-field="([^"]+)" value="([^"]*)"/g),([,key,value])=>({dataset:{previewField:key},value}));
        const values=Array.from(markup.matchAll(/<b>([^<]*)<\/b>/g),([,textContent])=>({textContent}));
        return {inputs,values,querySelectorAll:q=>q.includes('data-preview')?inputs:values};
      }}
    })),
    getElementById:()=>({replaceChildren:x=>{visible=x;}})
  };
  vm.runInNewContext(script,{location:{search},URLSearchParams,document});
  return {...visible,heading:heading.textContent};
}

test('every initial calculator view matches its model; the picker, related links and handbook are ordinary HTML',()=>{
  assert.equal(templates.length,7);
  assert.ok(html.indexOf('id="model-list"')<html.indexOf('id="model-body"'));
  assert.ok(html.indexOf('class="story-related"')>html.indexOf('id="model-body"'));
  assert.match(html,/<p[^>]+id="model-handbook"[^>]*>.*?model-methods\.md/);
  for(const [id,model] of Object.entries(models)){
    const v=firstView('?model='+id);
    assert.ok(v.inputs.length>=3);
    if(id==='sme') assert.equal(v.heading,'Calculate your business power costs.');
    else {
      assert.equal(v.heading,model.title);
      assert.deepEqual(v.values.map(x=>x.textContent),evaluate(id,defaults(id)).results.slice(0,id==='household'?5:3).map(x=>format(x.value,x.unit)));
    }
  }
});
test('shared inputs show their values without presenting illustrative results as the shared calculation',()=>{
  const changed=firstView('?model=household&use=100');
  assert.equal(changed.inputs.find(x=>x.dataset.previewField==='use').value,'100');
  assert.ok(changed.values.every(x=>x.textContent==='Calculating…'));
  const customSme=firstView('?model=sme&out=75');
  assert.ok(customSme.inputs.every(x=>x.value===''));
  assert.equal(firstView('?model=missing').heading,models.tariff.title);
});
