import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const script=readFileSync(new URL('../dist/correction.js',import.meta.url),'utf8');
const origin='https://powerlens.test';
const receipt='a'.repeat(48);
const base={receivedAt:'2026-12-01',triagedAt:'2026-12-01',closedAt:'2026-12-02'};

async function renderReceipt(record,items=[]) {
  const line={textContent:'',links:[],append(value){
    if(typeof value==='string') this.textContent+=value;
    else { this.links.push(value);this.textContent+=value.textContent; }
  }};
  const form={elements:{},addEventListener(){}};
  const panel={hidden:true};
  const document={
    querySelector:selector=>({'#suggest':form,'#receipt-panel':panel,'#receipt-status':line}[selector]||{}),
    createElement:tag=>({tag})
  };
  const reads=[];
  async function fetch(path) {
    reads.push(path);
    const routes={'/data/correction-channel.json':{enabled:false},['/corrections/receipt/'+receipt]:record,'/data/editorial.json':{items}};
    assert.ok(Object.hasOwn(routes,path),'Unexpected receipt request '+path);
    return {ok:true,json:async()=>routes[path]};
  }
  const location=new URL('/corrections.html#receipt='+receipt,origin);
  runInNewContext(script,{document,location,URL,URLSearchParams,fetch,addEventListener(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(panel.hidden,false);
  return {line,reads};
}

test('a hosted amendment shows the public decision and its article without exposing the private assessment',async()=>{
  const {line,reads}=await renderReceipt({...base,decision:'amended',publicNote:'Corrected the figure for September.',
    publishedPage:'/data.html#collections',note:'Private assessment.'});
  assert.match(line.textContent,/Corrected the figure for September/);
  assert.doesNotMatch(line.textContent,/Private assessment|pending/);
  assert.deepEqual(line.links.map(link=>[link.textContent,link.href]),[['Read the amended page',origin+'/data.html#collections']]);
  assert.ok(!reads.includes('/data/editorial.json'));
});

test('a closed report with no amendment shows the decision and has no article link',async()=>{
  const {line}=await renderReceipt({...base,decision:'no_change',publicNote:'The reported value matches the source.',publishedPage:null});
  assert.match(line.textContent,/kept the publication as written/);
  assert.match(line.textContent,/matches the source/);
  assert.equal(line.links.length,0);
});

test('triaged reports remain pending and cannot display an internal note or premature amendment',async()=>{
  const {line}=await renderReceipt({...base,closedAt:null,note:'Private evidence note.',publicNote:'Unreleased decision.'});
  assert.match(line.textContent,/Independent editorial decision pending/);
  assert.doesNotMatch(line.textContent,/Private evidence|Unreleased decision/);
  assert.equal(line.links.length,0);
});

test('legacy desk receipts still resolve through the edition’s published revisions',async()=>{
  const record={...base,recordId:'collections-review',revision:2};
  const {line}=await renderReceipt(record,[{id:record.recordId,revision:3}]);
  assert.equal(line.links[0].href,'/editorial/collections-review.html');
  const unpublished=await renderReceipt(record,[{id:record.recordId,revision:1}]);
  assert.equal(unpublished.line.links.length,0);
  assert.match(unpublished.line.textContent,/yet to be confirmed/);
});
