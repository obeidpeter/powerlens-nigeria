import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
const page = read('atlas-compare.html');
const data = JSON.parse(read('data/atlas-states.json'));
const options = id => [...page.match(new RegExp('<select id="'+id+'"[^>]*>([\\s\\S]*?)</select>'))[1]
  .matchAll(/<option value="([^"]+)"(?: data-access="([^"]+)")?(?: selected)?>([^<]+)<\/option>/g)]
  .map(([,value,access,textContent])=>({value,textContent,dataset:{access}}));

test('map-free pair includes the published member estimate or its coverage restriction for all 37 places',()=>{
  const first = options('state');
  assert.equal(first.length,37);
  assert.equal(options('pair-state').length,37);
  for (const state of data.states) {
    const option=first.find(o=>o.value===state.id);
    assert.equal(option.dataset.access,state.partial?'Partial sample (seven local government areas)':state.member_access_pct.toFixed(1)+'%');
  }
  assert.match(page,/share of people living in a household with electricity/i);
  assert.ok(page.includes(data.sources.find(source=>source.id==='mics').url));
});

function openComparison(search){
  let current=new URL('https://edition.test/atlas-compare.html'+search);
  const links=[{},{}];
  const nav={querySelector:()=>({addEventListener(){}})};
  const ids = new Map(Object.entries({
    'comparison-start':{hidden:true},
    'state':{options:options('state')},'pair-state':{options:options('pair-state')},
    'pair-quick-result':{textContent:''},'pair-profiles':{querySelectorAll:()=>links}
  }));
  const listeners = new Map();
  const document = {querySelector:()=>nav,querySelectorAll:()=>[],getElementById:id=>ids.get(id),
    addEventListener:(type,handler)=>listeners.set(type,handler)};
  runInNewContext(read('atlas-navigation.js'),{document,location:{get href(){return current.href;}},
    history:{replaceState(_state,_title,href){current=new URL(href);}},URL});
  return {get:id=>ids.get(id),links,update(detail){listeners.get('powerlens-atlas-links')({detail});}};
}

test('quick comparison stays in sync after choosing, swapping or opening the full map, with no fetch',()=>{
  const ui=openComparison('?state=lagos&peer=bayelsa');
  const result=()=>ui.get('pair-quick-result').textContent;
  assert.match(result(),/Lagos · 99.5%.*Bayelsa · 72.0%/);
  ui.get('state').value='bayelsa';ui.get('state').onchange();
  assert.match(result(),/Bayelsa · 72.0%.*Lagos · 99.5%/);
  ui.get('pair-state').value='borno';ui.get('pair-state').onchange();
  assert.match(result(),/Borno · Partial sample \(seven local government areas\)/);
  assert.equal(new URL(ui.links[1].href).pathname,'/states/borno.html');
  ui.update({state:'fct',peer:'kano'});
  assert.match(result(),/FCT \(Abuja\) · 76.5%.*Kano · 53.5%/);
});

function basicNode(){
  return {textContent:'',dataset:{},children:[],attrs:new Map(),
    classList:{add(){},remove(){}},
    setAttribute(key,value){this.attrs.set(key,value);},removeAttribute(key){this.attrs.delete(key);},
    querySelector(){return this.children.find(child=>child.className==='atlas-load-message')||null;},
    prepend(...items){this.children.unshift(...items);},replaceChildren(...items){this.children=items;},
    focus(){this.focused=true;}
  };
}

test('failed data requests expose a retriable map action and keep state profiles available',async()=>{
  const ids=new Map();
  const get=id=>{if(!ids.has(id))ids.set(id,basicNode());return ids.get(id);};
  get('atlas').dataset.atlasView='compare';
  const context={URL, location:{href:'https://edition.test/atlas-compare.html',hash:''},
    document:{getElementById:get,createElement:basicNode},
    fetch:async()=>({ok:false}),window:{}};
  runInNewContext(read('atlas.js'),context);
  await new Promise(resolve=>setImmediate(resolve));
  const workspace=get('workspace'), panel=workspace.querySelector('.atlas-load-message');
  assert.equal(panel.children[0].textContent,'The map data could not load');
  assert.equal(panel.children.at(-1).href,'/states/');
  assert.ok(get('compare').hidden && get('share-finding').hidden);
  const retry=panel.children[2];
  retry.onclick();
  assert.ok(retry.disabled);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(workspace.children.length,1);
  assert.ok(panel.children[2].focused);
  assert.equal(workspace.attrs.has('aria-busy'),false);
});

test('map arrow keys move the only state tab stop, wrap around, and leave the pan handler untouched',()=>{
  const viewport=basicNode(), ids=new Map(data.states.map(state=>[state.id,basicNode()]));
  ids.get('abia').setAttribute('tabindex','0');
  viewport.querySelector=selector=>selector==='[tabindex="0"]'?[...ids.values()].find(node=>node.attrs.get('tabindex')==='0'):
    ids.get(selector.match(/data-state="([^"]+)"/)[1]);
  const document={getElementById:id=>id==='viewport'?viewport:{dataset:{atlasView:'compare'}}};
  const code=read('atlas.js').split('if(!followOldComparison())openAtlas();')[0];
  const context={document,URL,location:{href:'https://edition.test/atlas-compare.html'},testedStates:data.states};
  runInNewContext(code+'\nstates=testedStates;',context);
  const browse=(key,index)=>{
    const event={key,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}};
    context.mapKey(event,data.states[index]);
    assert.ok(event.prevented && event.stopped);
    const active=[...ids.entries()].filter(([,node])=>node.attrs.get('tabindex')==='0');
    assert.equal(active.length,1);return active[0][0];
  };
  assert.equal(browse('ArrowLeft',0),'zamfara');
  assert.equal(browse('Home',36),'abia');
  assert.equal(browse('ArrowRight',0),'adamawa');
  assert.equal(browse('End',1),'zamfara');
});

test('coverage search accepts a hyphenated name, reports no match and clears both filters',()=>{
  const ids=new Map();
  function get(id){
    if (!ids.has(id)) ids.set(id,{...basicNode(),value:'',addEventListener(type,handler){this[type]=handler;}});
    return ids.get(id);
  }
  const rows=[{dataset:{place:'akwa ibom',sample:'outside'}},{dataset:{place:'fct (abuja)',sample:'outside'}}];
  const document={
    getElementById:id=>id==='coverage'?null:get(id),
    querySelector:()=>get('controls'),querySelectorAll:()=>rows
  };
  runInNewContext(read('atlas-coverage.js'),{document});
  const query=get('coverage-query'),sample=get('coverage-sample'),clear=get('coverage-clear');
  query.value='Akwa-Ibom';query.input();
  assert.equal(rows[0].hidden,false);assert.ok(rows[1].hidden);
  sample.value='included';sample.change();
  assert.equal(get('coverage-count').textContent,'0 of 2 jurisdictions');
  assert.ok(!get('coverage-empty').hidden && !clear.hidden);
  clear.click();
  assert.ok(rows.every(row=>!row.hidden));
  assert.ok(clear.hidden && query.focused && get('coverage-empty').hidden);
});

test('the default evidence and named profile links are visible before scripts run',()=>{
  const start=page.match(/<section id="comparison-start"[^>]*>/)[0];
  assert.doesNotMatch(start,/\bhidden\b/);
  assert.match(page,/<p id="pair-quick-result"[^>]*>Lagos · 99\.5%\s+\|\s+Bayelsa · 72\.0%<\/p>/);
  for (const id of ['state','pair-state']) {
    assert.match(page,new RegExp('<select id="'+id+'" disabled>'));
    assert.equal(openComparison('').get(id).disabled,false);
  }
  assert.match(page,/href="\/states\/lagos.html">Lagos profile/);
  assert.match(page,/href="\/states\/bayelsa.html">Bayelsa profile/);
  assert.match(page,/Open the text directory for 37 profiles/);
});

test('initial shared responses and browser hydration agree for 37 states and fallback cases',async()=>{
  const {servePowerLensAsset}=await import('../worker/static-response.mjs');
  const file={type:'text/html; charset=utf-8',size:Buffer.byteLength(page),data:Buffer.from(page).toString('base64'),etag:'"test"'};
  const files={'/atlas-compare.html':file};
  const queries=['?compare=kano,borno,fct','?state=bayelsa&peer=bayelsa','?state=unknown&peer=unknown',
    '?state=fct&peer=kano&layer=night','?state=borno&peer=lagos',
    ...data.states.map(s=>'?state='+s.id+'&peer=fct')];
  for(const query of queries){
    const url='https://edition.test/atlas-compare.html'+query;
    const body=await servePowerLensAsset(new Request(url),files).text();
    const ui=openComparison(query);
    const result=body.match(/<p id="pair-quick-result"[^>]*>([^<]+)<\/p>/)[1];
    assert.equal(result,ui.get('pair-quick-result').textContent,query);
    for(const [id,key] of [['state','state'],['pair-state','pair-state']]){
      const list=body.match(new RegExp('<select id="'+id+'" disabled>([\\s\\S]*?)</select>'))[1];
      const selected=list.match(/<option (?=[^>]*\bselected\b)[^>]*value="([^"]+)"[^>]*>/)[1];
      assert.equal(selected,ui.get(key).value,query);
      assert.ok(body.includes('href="/states/'+selected+'.html">'),query);
    }
    const head=servePowerLensAsset(new Request(url,{method:'HEAD'}),files);
    assert.equal(head.status,200);assert.equal(await head.text(),'');
  }
});
