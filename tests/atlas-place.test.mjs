import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const file = name => readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const page = file('atlas.html');
const data = JSON.parse(file('data/atlas-states.json'));
const feature = file('atlas-place.js');

test('every jurisdiction’s native service drawer leads to its own profile and complaint routes',()=>{
  for (const state of data.states) {
    const panel = state.id === 'fct' ? page.split('id="atlas-place-services">')[1].split('</article>')[0] :
      page.split('<template id="atlas-service-'+state.id+'">')[1].split('</template>')[0];
    assert.ok(panel.includes('href="/states/'+state.id+'.html"'));
    assert.ok(panel.includes('href="/complaint-record.html"'));
    assert.equal((panel.match(/<summary>/g)||[]).length,3);
    for (const name of state.distributors) assert.ok(panel.includes(name),state.id+': '+name);
  }
  assert.ok(page.includes('Nigerian Electricity Regulatory Commission (NERC)'));
  assert.ok(page.includes('https://nerc.gov.ng/forum-offices/'));
  assert.ok(!file('atlas-compare.html').includes('atlas-place-feature'));
});

test('locator paths exactly match the published administrative preview; photos stay in inert templates',()=>{
  const paths = svg => [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(m=>m[1]).sort();
  assert.deepEqual(paths(file('data/atlas-locator.svg')),paths(file('data/atlas-preview.svg')));
  for (const s of data.states) assert.ok(file('data/atlas-locator.svg').includes('id="'+s.id+'"'));
  assert.ok(page.includes('data-reader-module="/atlas.js"'));
  assert.ok(!page.includes('src="/atlas.js"'));
  const withoutTemplates = page.replace(/<template\b[^>]*>[\s\S]*?<\/template>/g,'');
  assert.ok(!withoutTemplates.includes('abuja-terrain.webp'));
  assert.ok(!withoutTemplates.includes('abuja-skyline.webp'));
  assert.ok(withoutTemplates.includes('href="/states/"'));
});

function start(search,saveData=false) {
  let url = new URL('https://edition.test/atlas.html'+search);
  const ids = new Map();
  function node(key) {
    const handlers = new Map();
    return {key,childNodes:[],dataset:{},handlers,content:{cloneNode:()=>({key})},
      cloneNode(){return node(key);},append(item){this.childNodes.push(item);},
      replaceChildren(...items){this.childNodes=items;},addEventListener(type,handler){handlers.set(type,handler);},
      dispatchEvent(event){handlers.get(event.type)?.(event);this['on'+event.type]?.(event);}};
  }
  for (const [,id] of page.matchAll(/\bid="([^"]+)"/g)) ids.set(id,node(id));
  const picker = ids.get('atlas-place-picker');
  picker.options = data.states.map(s=>({value:s.id,textContent:s.name}));
  Object.defineProperty(picker,'selectedOptions',{get(){return picker.options.filter(s=>s.value===picker.value);}});
  const nav = node('atlas-nav'), compare = ids.get('atlas-feature-compare');
  compare.href = new URL('/atlas-compare.html?state=fct',url).href;
  const parts = new Map();
  nav.querySelector = selector => {
    if (!parts.has(selector)) parts.set(selector,{...node(selector),setAttribute(){},removeAttribute(){}});
    return parts.get(selector);
  };
  const doc = {getElementById:id=>ids.get(id),createDocumentFragment:()=>node('copy'),createElement:tag=>node(tag),handlers:new Map(),
    querySelector:selector=>selector==='.atlas-view-nav'?nav:null,querySelectorAll:()=>[compare],
    dispatchEvent(event){this.handlers.get(event.type)?.(event);},
    addEventListener(type,handler){this.handlers.set(type,handler);}};
  const location = {get href(){return url.href;},get hash(){return url.hash;},replace(value){url=new URL(value);}};
  const history = {replaceState(st,title,value){url=new URL(value);}};
  const context = {document:doc,window:{matchMedia:()=>({matches:false}),addEventListener(){}},location,history,URL,Event,CustomEvent,navigator:{connection:{saveData}}};
  runInNewContext(file('atlas-navigation.js'),context);
  runInNewContext(feature,context);
  return {picker,ids,doc,location,select(id){picker.value=id;picker.dispatchEvent(new Event('change'));}};
}

test('default FCT and data-saving FCT use different assets, with the same real profile',()=>{
  const normal = start('');
  assert.equal(normal.picker.value,'fct');
  assert.equal(normal.ids.get('atlas-place-skyline').childNodes[0].key,'atlas-skyline-picture');
  assert.match(normal.ids.get('atlas-place-caption').textContent,/AI illustration/);
  const light = start('?state=fct',true);
  assert.equal(light.ids.get('atlas-place-skyline').childNodes.length,0);
  assert.equal(light.ids.get('atlas-place-visual').childNodes[0].src,'/data/atlas-locator.svg#fct');
});

test('deep links and both state selectors synchronise the drawer without retagging an Abuja photo',()=>{
  const local = start('?state=lagos&layer=pv&against=ogun&table=lagos,ogun');
  assert.equal(local.picker.value,'lagos');
  assert.equal(local.ids.get('atlas-place-visual').childNodes[0].src,'/data/atlas-locator.svg#lagos');
  assert.equal(local.ids.get('atlas-place-skyline').childNodes.length,0);
  const compare = new URL(local.ids.get('atlas-feature-compare').href);
  assert.equal(compare.pathname,'/atlas-compare.html');
  assert.equal(compare.searchParams.get('peer'),'ogun');
  assert.equal(compare.searchParams.get('compare'),'lagos,ogun');
  local.select('abia');
  assert.equal(new URL(local.location.href).searchParams.get('state'),'abia');
  assert.equal(local.ids.get('atlas-place-services').childNodes[0].key,'atlas-service-abia');
  const map = local.ids.get('state');
  map.onchange=()=>local.doc.handlers.get('powerlens-atlas-place')({detail:map.value});
  local.select('edo');
  assert.equal(map.value,'edo');
  assert.equal(local.ids.get('atlas-place-services').childNodes[0].key,'atlas-service-edo');
  local.doc.handlers.get('powerlens-atlas-place')({detail:'fct'});
  assert.equal(local.picker.value,'fct');
  assert.equal(local.ids.get('atlas-place-feature').dataset.picture,'illustration');
});

test('saved comparison links continue to the separate comparison page before any FCT images are requested',()=>{
  const local=start('?state=lagos&peer=edo#compare');
  assert.equal(new URL(local.location.href).pathname,'/atlas-compare.html');
  assert.equal(new URL(local.location.href).searchParams.get('peer'),'edo');
  assert.equal(local.ids.get('atlas-place-visual').childNodes.length,0);
});
