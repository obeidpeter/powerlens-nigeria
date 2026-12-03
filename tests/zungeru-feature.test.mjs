import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const page=readFileSync(new URL('../dist/history/zungeru.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../dist/history/milestones.js',import.meta.url),'utf8');
const data=JSON.parse(readFileSync(new URL('../dist/data/history-records.json',import.meta.url),'utf8'));
const ids=['zungeru-contract','zungeru-concession','zungeru-grid'];
const sources=ids.map(id=>data.sources[data.chapters.flatMap(ch=>ch.records).find(r=>r.id===id).source]);

class Element {
  constructor(){this.attributes={};this.listeners={};}
  setAttribute(key,value){this.attributes[key]=value;}
  getAttribute(key){return this.attributes[key];}
  addEventListener(event,handler){this.listeners[event]=handler;}
  focus(){this.focused=true;}
  key(key){this.listeners.keydown({key,preventDefault(){}});}
}

function setup(hash=''){
  const tablist=new Element(), sourceButton=new Element(), sourceName=new Element();
  const tabs=ids.map(id=>Object.assign(new Element(),{id:'select-'+id,hash:'#milestone-'+id}));
  const panels=ids.map((id,i)=>{
    const panel=new Element(), link=new Element();
    link.href=sources[i].url;link.setAttribute('aria-label','Source '+i);
    panel.id='milestone-'+id;panel.querySelector=s=>s==='.hy-source-action'?link:{textContent:sources[i].publisher};return panel;
  });
  tablist.querySelectorAll=()=>tabs;
  const feature={dataset:{firstMilestone:'select-zungeru-contract'},querySelector:selector=>({
    '.hy-rail':tablist,'#hy-active-source':sourceButton,'#hy-active-credit':sourceName,
  })[selector]};
  const window=new Element(), location={hash};
  const document={querySelector:()=>feature,getElementById:id=>panels.find(p=>p.id===id)};
  const history={replaceState(_a,_b,newHash){location.hash=newHash;}};
  vm.runInNewContext(script,{document,window,history,location});
  return {tabs,panels,sourceName,sourceButton,location,window};
}

test('the unenhanced project cover preserves all three dated records, links and sources',()=>{
  assert.match(page,/<body[^>]*class="grid-after-dark-feature"/);
  assert.match(page,/src="\/assets\/feature-edition\/zungeru-dusk\.webp"/);
  assert.match(page,/AI-generated editorial illustration/);
  assert.match(page,/<h1 id="hy-project-title"><span>Zungeru across<\/span> <span>three presidencies<\/span><\/h1>/);
  assert.ok(page.includes('href="'+sources[0].url+'" id="hy-active-source"'));
  for(const [i,id] of ids.entries()){
    assert.ok(page.includes('href="#milestone-'+id+'"'));
    assert.ok(page.includes('id="milestone-'+id+'"'));
    assert.ok(page.includes(sources[i].url));
  }
  assert.ok(page.includes('/hydropower.html') && page.includes('Financing and generation') && page.includes('Where did the power go?'));
});

test('mouse, keyboard and hash navigation keep the selected document and CTA in agreement',()=>{
  const {tabs,panels,sourceButton,sourceName,location,window}=setup();
  function selected(i){
    assert.equal(sourceButton.href,sources[i].url);assert.equal(sourceName.textContent,sources[i].publisher);
    assert.equal(tabs[i].getAttribute('aria-selected'),'true');assert.equal(tabs[i].tabIndex,0);
    assert.deepEqual(panels.map(panel=>panel.hidden),panels.map((_,n)=>n!==i));
  }
  selected(0);
  tabs[1].listeners.click({preventDefault(){}});selected(1);
  assert.equal(location.hash,'#milestone-zungeru-concession');
  tabs[1].key('ArrowRight');selected(2);assert.ok(tabs[2].focused);
  tabs[2].key('Home');selected(0);
  location.hash='#milestone-zungeru-grid';window.listeners.hashchange();selected(2);
  const direct=setup('#milestone-zungeru-concession');assert.equal(direct.sourceButton.href,sources[1].url);
});
