import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {monitorFields} from '../dist/monitor-filter.mjs';

class Element extends EventTarget {
  constructor(tagName='DIV'){super();this.tagName=tagName;this.hidden=false;this.value='';}
  focus(){this.focused=true;}
  select(){this.selected=true;}
  scrollIntoView(){this.scrolled=true;}
}

test('filters, copy fallback, anchor conflict and browser history use the current reader view',async()=>{
  const raw=readFileSync(new URL('../dist/monitor-ledger.html',import.meta.url),'utf8');
  const index=JSON.parse(raw.match(/id="monitor-search-index">([\s\S]*?)<\/script>/)[1]);
  const nodes=new Map();
  for(const id of ['ledger-filters','monitor-search-index','ledger-status','ledger-outside','ledger-manual-copy',
                  'ledger-view-link','ledger-clear','ledger-copy','ledger-share','ledger-share-feedback','ledger-sharing']){
    nodes.set(id,new Element());
  }
  const records=index.map(row=>{
    const record=new Element('ARTICLE');record.id=row.id;nodes.set(row.id,record);
    const detail=new Element('DETAILS');record.closest=s=>s==='article.mon-record'?record:null;record.querySelector=()=>detail;return record;
  });
  const outsideLink=new Element('A');nodes.get('ledger-outside').querySelector=()=>outsideLink;
  const form=nodes.get('ledger-filters');form.elements=Object.fromEntries(monitorFields.map(x=>[x,new Element(x==='q'?'INPUT':'SELECT')]));
  nodes.get('monitor-search-index').textContent=JSON.stringify(index);
  const doc={getElementById:id=>nodes.get(id),querySelectorAll:()=>records};
  const windowEvents=new EventTarget();
  const stack=['https://example.org/monitor-ledger.html'];let offset=0;
  const history={
    pushState(_d,_t,url){stack.splice(offset+1);stack.push(String(url));offset++;},
    replaceState(_d,_t,url){stack[offset]=String(url);},
    go(step){offset+=step;windowEvents.dispatchEvent(new Event('popstate'));}
  };
  const location={get href(){return stack[offset];},get hash(){return new URL(this.href).hash;}};
  class FormValues {constructor(f){this.fields=f.elements;}*[Symbol.iterator](){for(const key of monitorFields)yield [key,this.fields[key].value];}}
  const custom={document:doc,history,location,FormData:FormValues,addEventListener:windowEvents.addEventListener.bind(windowEvents)};
  const old=new Map(Object.keys(custom).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    for(const [k,v] of Object.entries(custom))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
    await import('../dist/monitor.js');
    const q=form.elements.q;
    q.value='Bay';q.dispatchEvent(new Event('input'));
    q.value='Bayelsa';q.dispatchEvent(new Event('input'));
    assert.equal(stack.length,2);
    assert.equal(new URL(location.href).searchParams.get('q'),'Bayelsa');
    form.elements.kind.value='Award';form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(nodes.get('ledger-status').textContent,'2 records');
    history.go(-1);assert.equal(form.elements.kind.value,'');assert.match(nodes.get('ledger-status').textContent,/^[3-9]/);
    history.go(1);assert.equal(form.elements.kind.value,'Award');
    nodes.get('ledger-copy').dispatchEvent(new Event('click'));
    await new Promise(done=>setImmediate(done));
    assert.equal(nodes.get('ledger-view-link').selected,true);
    assert.equal(nodes.get('ledger-view-link').value,location.href);
    history.pushState(null,'',location.href+'#ekowe-registration');
    windowEvents.dispatchEvent(new Event('hashchange'));
    assert.equal(nodes.get('ledger-outside').hidden,false);
    assert.equal(outsideLink.href,'https://example.org/monitor-ledger.html#ekowe-registration');
    nodes.get('ledger-clear').dispatchEvent(new Event('click',{cancelable:true}));
    assert.equal(nodes.get('ledger-status').textContent,'16 records');
    assert.equal(location.hash,'');
    history.go(-1);assert.equal(form.elements.kind.value,'Award');
    history.pushState(null,'',outsideLink.href);windowEvents.dispatchEvent(new Event('popstate'));
    assert.ok(nodes.get('ekowe-registration').querySelector('details').open);
    assert.ok(nodes.get('ekowe-registration').scrolled);
  }finally{
    for(const [k,prior] of old){if(prior)Object.defineProperty(globalThis,k,prior);else delete globalThis[k];}
  }
});
