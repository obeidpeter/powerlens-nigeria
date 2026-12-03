import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {findRecords, prepareRecords} from '../dist/library.mjs';
import {comparisonPairResponse} from '../worker/atlas-comparison.mjs';
import {filteredMonitorResponse} from '../worker/monitor-view.mjs';
import {servePowerLensAsset} from '../worker/static-response.mjs';

const origin = 'https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site';
const file = name => readFile(new URL('../dist/' + name, import.meta.url));
const html = name => file(name).then(data => data.toString('utf8'));

test('the visible article, tool and episode headlines and two-place questions reach their destination', async () => {
  const {records, figures} = JSON.parse(await html('data/catalogue.json'));
  const indexed = prepareRecords(records, figures);
  for (const [q, dest] of [
    ['Zungeru across three presidencies','/history/zungeru.html'],
    ['Bills fell. Cash collections rose.','/intelligence/2026-q2.html'],
    ['More customers metered. A slower rollout.','/media/metering-rollout.html'],
    ['Promise tracker','/monitor-ledger.html'], ['Power options for a market','/market-power-options.html'],
    ['Compare electricity across states','/atlas-compare.html'],
    ['Lagos versus Kano','/atlas-compare.html?state=lagos&peer=kano'],
    ['metering documentary','/media/metering-rollout.html'],
  ]) assert.equal(findRecords(indexed,{q})[0]?.url,dest,q);
});

test('crawler and script-free Atlas pages retain both validated places in corrections and previews', async () => {
  const data = (await file('atlas-compare.html')).toString('base64');
  const asset = {data, type:'text/html'};
  for (const [state,peer] of [['fct','borno'],['rivers','edo'],['lagos','bayelsa']]) {
    const path = '/atlas-compare.html?state='+state+'&peer='+peer;
    const url = new URL(path+'&q=personal&phone=123',origin);
    const response = comparisonPairResponse(new Request(url),url,asset);
    const text = await response.text();
    const ref = text.match(/href="(\/corrections\.html\?[^"]+)"/)[1];
    assert.equal(new URL(ref,origin).searchParams.get('page'),path);
    const share = text.match(/<meta property="og:url" content="([^"]+)"/)[1].replaceAll('&amp;','&');
    assert.equal(share,origin+path);
    const title = text.match(/<meta property="og:title" content="([^"]+)"/)[1];
    assert.match(title,/^Compare .+ and .+ \| PowerLens Nigeria$/);
    assert.equal(await comparisonPairResponse(new Request(url,{method:'HEAD'}),url,asset).text(),'');
  }
});

test('document 404s give working keyboard links while missing assets and API paths retain their response', async () => {
  for (const path of ['/state/lagos.html','/journal/retired-report']) {
    const url = new URL(path,origin);
    const response = servePowerLensAsset(new Request(url,{headers:{Accept:'text/html'}}),{});
    assert.equal(response.status,404);
    assert.match(response.headers.get('Content-Type'),/^text\/html/);
    const text = await response.text();
    for (const link of ['/', '/library.html', '/states/', '/atlas.html#national-map']) assert.ok(text.includes('href="'+link+'"'),path);
    assert.equal(await servePowerLensAsset(new Request(url,{method:'HEAD'}),{}).text(),'');
  }
  for (const [path,accept] of [['/api/missing','text/html'],['/missing.css','text/html'],['/assets/missing-image','*/*'],['/data/retired','*/*'],['/state/lagos.html','application/json']]) {
    const response = servePowerLensAsset(new Request(new URL(path,origin),{headers:{Accept:accept}}),{});
    assert.equal(response.status,404);
    assert.match(response.headers.get('Content-Type'),/^text\/plain/);
  }
});

test('filtered tracker previews carry only recognised public categories', async () => {
  const raw=await html('monitor-ledger.html');
  const records=JSON.parse(raw.match(/id="monitor-search-index">([\s\S]*?)<\/script>/)[1]);
  const kind=records[0].kind;
  const url=new URL('/monitor-ledger.html',origin);
  url.search=new URLSearchParams({kind,q:'private example',owner:'unknown owner'}).toString();
  const response=filteredMonitorResponse(new Request(url),url,{data:Buffer.from(raw).toString('base64'),type:'text/html'});
  const head=(await response.text()).split('</head>')[0];
  const share=new URL(head.match(/<meta property="og:url" content="([^"]+)"/)[1].replaceAll('&amp;','&'));
  assert.deepEqual([...share.searchParams], [['kind',kind]]);
  assert.match(head,/og:image[^>]+powerlens-monitor\.jpg/);
  assert.ok(!head.includes('private example'));
});
