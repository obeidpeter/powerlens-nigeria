import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {monitorFilterState,monitorViewURL,matchingMonitorIds,monitorCount} from '../dist/monitor-filter.mjs';
import {servePowerLensAsset} from '../worker/static-response.mjs';

const html=readFileSync(new URL('../dist/monitor-ledger.html',import.meta.url),'utf8');
const index=JSON.parse(html.match(/id="monitor-search-index">([\s\S]*?)<\/script>/)[1]);
const file={data:Buffer.from(html).toString('base64'),etag:'"edition"',size:Buffer.byteLength(html),type:'text/html; charset=utf-8'};
const files={'/monitor-ledger.html':file};
const page='https://example.org/monitor-ledger.html';
const view=param=>monitorFilterState(new URLSearchParams(param),index);
const ids=param=>Array.from(matchingMonitorIds(index,view(param)));
const serve=(params,init={})=>servePowerLensAsset(new Request(page+params,init),files);

test('search includes events, documents, operating locations, sources and institutions',()=>{
  assert.deepEqual(ids('q=728.979'),['federal-legacy-power-debt-settlement']);
  assert.deepEqual(ids('q=Nigerian+Exchange'),['federal-legacy-power-debt-settlement']);
  assert.deepEqual(ids('q=Ekowe+Southern+Ijaw'),['ekowe-registration']);
  assert.ok(ids('q=section+7.2').includes('dares-distributed-renewable-access'));
  assert.deepEqual(ids('q=Ekowe&kind=Award'),[]);
});

test('the Bayelsa view keeps each award at its own scope and distinguishes payment from site delivery',()=>{
  const awards=['darway-six-state-award','akeddei-all-on-grant'];
  assert.deepEqual(ids('q=bayelsa&kind=award&gap=site-delivery'),awards);
  assert.deepEqual(ids('q=Bayelsa&kind=Award&gap=payment&stage=award'),awards);
  assert.deepEqual(ids('q=Bayelsa&kind=Award&money=Grant+award'),['akeddei-all-on-grant']);
  assert.deepEqual(ids('stage=regulatory&gap=site-delivery'),['ekowe-registration','okumbiri-registration']);
  assert.equal(ids('stage=operation&kind=Award').length,0);
});

test('URLs are stable across decode, link copy and forward history',()=>{
  const initial=page+'?ref=reader&q=Akeddei#akeddei';
  const s=view('query=Bayelsa&kind=award&gap=site-delivery');
  const next=monitorViewURL(initial,s,false);
  assert.equal(next.search,'?ref=reader&q=Bayelsa&kind=Award&gap=site-delivery');
  assert.equal(next.hash,'');
  assert.deepEqual(monitorFilterState(next.searchParams,index),s);
  assert.equal(monitorViewURL(initial,{q:'Ekowe'},true).hash,'#akeddei');
  assert.equal(view('kind=nonexistent&owner=made-up').kind,'');
  assert.equal(view('q='+encodeURIComponent('a'.repeat(1000))).q.length,180);
});

test('normal HTTP entry renders the filter controls, count and matching records without JavaScript',async()=>{
  const params='?q=Bayelsa&kind=Award&gap=site-delivery';
  const res=serve(params);
  assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/no-store/);
  const out=await res.text();
  const visible=[...out.matchAll(/<article class="mon-record" id="([^"]+)"( hidden)?/g)].filter(m=>!m[2]).map(m=>m[1]);
  assert.deepEqual(visible,ids(params));
  assert.match(out,/name="q" maxlength="180" value="Bayelsa"/);
  assert.match(out,/<option value="site-delivery" selected>/);
  assert.match(out,/<option value="Award" selected>/);
  assert.match(out,/id="ledger-status"[^>]*>2 records</);
  assert.match(out,/<form[^>]+method="get"/);
  assert.match(await serve('?q=nothing-matches').text(),/No matching records/);
  assert.equal(await serve(params,{method:'HEAD'}).text(),'');
  assert.equal(serve(params,{method:'POST'}).status,405);
  assert.equal(serve('').headers.get('etag'),'"edition"');
  assert.equal(monitorCount(1),'1 record');
});

test('reader supplied query text is encoded in HTML, bounded and separate from the immutable page',async()=>{
  const text='"><img src=x onerror=alert(1)>';
  const out=await serve('?q='+encodeURIComponent(text)).text();
  assert.ok(!out.includes('<img src=x onerror'));assert.ok(out.includes('&lt;img src=x onerror'));
  assert.equal(serve('?q='+'x'.repeat(4400)).status,414);
  assert.match(await serve('').text(),/id="ledger-status"[^>]*>16 records</);
});
