import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { runInNewContext } from 'node:vm';
import { citationText } from '../dist/figure-search.mjs';
import { billingChoices, findRecords, loadCatalogue, prepareRecords, relatedPages } from '../dist/library.mjs';

const catalogue = JSON.parse(readFileSync(new URL('../dist/data/catalogue.json',import.meta.url),'utf8'));
const records = prepareRecords(catalogue.records,catalogue.figures);

test('common local names and task phrases lead to the correct document or tool', () => {
  const destinations = [
    ['Abuja','/states/fct.html'],['FCT','/states/fct.html'],['Federal Capital Territory','/states/fct.html'],
    ['grid collapse','/learn.html?lesson=grid'],['SME calculator','/models.html?model=sme'],['power costs','/models.html?model=sme']
  ];
  for (const [phrase,destination] of destinations) assert.equal(findRecords(records,{q:phrase})[0]?.url,destination,phrase);
});

test('the catalogue retains report scope, period and date without offering dates as location filters', () => {
  const nercreport=records.find(r=>r.url.includes('publishes-october-operational-performance-factsheet'));
  assert.deepEqual([nercreport.geography,nercreport.period,nercreport.date],['Nigeria, grid-connected plants','October 2026','2026-11-11']);
  assert.ok(records.every(r=>r.areas.every(area=>!/(?:19|20)\d{2}/.test(area))));
  assert.ok(findRecords(records,{area:'Federal Capital Territory'}).some(r=>r.url==='/states/fct.html'));
});

test('operating budgets remain discoverable in project materials and sector sources in the reader collection', () => {
  const budget='/reports/institution-sustainability-and-budget.html';
  assert.ok(findRecords(records,{q:'operating budget',collection:'Project materials'}).some(r=>r.url===budget));
  assert.ok(!findRecords(records).some(r=>r.url===budget));
  assert.equal(findRecords(records,{collection:''}).length,records.length);
});

test('everyday questions return the relevant lesson or current sourced figure', () => {
  const bill = findRecords(records,{q:'Why is my electricity bill so high?'})[0];
  assert.equal(bill.url, '/learn.html?lesson=meter');
  assert.match(bill.description, /units used/);
  assert.match(bill.reference[1], /^https:\/\/nerc\.gov\.ng/);
  const access = findRecords(records,{q:'How many Nigerians have electricity?'})[0];
  assert.match(access.title, /62\.5%/);
  assert.equal(access.period, '2024');
  assert.match(access.description, /population/);
});

test('exact dated figures keep their unit, denominator and source, and skip missing observations', () => {
  const hits = findRecords(records,{q:'64.69%',type:'Figure'});
  assert.equal(hits.length,1);
  const metering=hits[0];
  assert.match(metering.description,/8,352,714 metered out of 12,912,114 active/);
  assert.equal(metering.period,'October 2026');
  assert.match(metering.url,/series=metering.*edition=/);
  assert.match(citationText(metering,'https://edition.test'),/Metering Factsheet.*64\.69%.*October 2026.*https:\/\/nerc\.gov\.ng/);
  assert.equal(findRecords(records,{q:'64.69 MW',type:'Figure'}).length,0);
  assert.equal(findRecords(records,{q:'63.99%',type:'Figure'})[0].period,'September 2026');
  assert.equal(findRecords(records,{q:'63.10 per cent',type:'Figure'})[0].period,'August 2026');
  assert.equal(findRecords(records,{q:'4,047MW',type:'Figure'})[0].period,'October 2026');
  const receipts=findRecords(records,{q:'₦222.86bn',type:'Figure'});
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].period,'September 2026');
  assert.deepEqual(findRecords(records,{q:'64.69%', collection:'Project materials'}),[]);
  assert.equal(records.filter(r=>r.url.includes('series=generation-month') && r.period==='July 2026').length,0);
});

test('same distributed CSV is listed once while distinct lesson and report with a shared title remain', () => {
  assert.equal(findRecords(records,{q:'Disco performance 2026 Q2',type:'Dataset'}).length,1);
  const titles = findRecords(records,{q:'where does the money go?'}).filter(item=>item.title==='Where does the money go?');
  assert.equal(titles.length,2);
});

test('billing language gives the two intended paths while evidence searches and filters retain their scope', () => {
  const prepaid='/receipt-check.html', bill='/learn.html?lesson=meter';
  for (const q of ['NEPA bill', 'PHCN bill', 'my light bill']) {
    assert.deepEqual(findRecords(records,{q}).slice(0,2).map(r=>r.url),[bill,prepaid],q);
  }
  for (const q of ['estimated billing', 'my estimated bill', 'bill for a house with no meter', 'unmetered', 'energy cap']) {
    assert.deepEqual(findRecords(records,{q}).slice(0,2).map(r=>r.url),['/estimated-bill.html',bill],q);
  }
  for (const q of ['supply hours', 'hours of light', 'How many hours of light should I get?', 'Am I getting my band’s hours?']) {
    assert.equal(findRecords(records,{q})[0].url,'/supply-diary.html',q);
  }
  for (const q of ['compare DisCos', 'How is my DisCo performing?', 'DisCo scorecard']) assert.equal(findRecords(records,{q})[0].url,'/distributors/',q);
  for (const q of ['estimated billing statistics', 'meter installations']) assert.deepEqual(billingChoices(q),[],q);
  for (const q of ['prepaid token','Why did I get fewer units?', 'how many units did my ₦5000 buy?', 'my meter is eating units']) {
    assert.deepEqual(findRecords(records,{q}).slice(0,2).map(r=>r.url),[prepaid,bill],q);
  }
  for (const q of ['meter installations', 'NEPA privatisation history', 'billing efficiency report', '64.69%', 'split NEPA bill']) assert.deepEqual(billingChoices(q),[],q);
  assert.equal(findRecords(records,{q:'split NEPA bill'})[0].url,'/shared-meter.html');
  assert.equal(findRecords(records,{q:'NEPA took light'})[0].url,'/learn.html?lesson=grid');
  const calculators=findRecords(records,{q:'NEPA bill',type:'Calculator'});
  assert.equal(calculators[0].url,prepaid);
  assert.ok(calculators.every(r=>r.type==='Calculator' && r.url!==bill));
  assert.deepEqual(findRecords(records,{q:'NEPA bill',collection:'Project materials'}),[]);
});

test('reader questions, supplier aliases and common spelling errors open existing local services',()=>{
  const cases=[
    ['how much will petrol cost for my shop','/service-window.html'],
    ['I spent ₦6,000 on fuel','/service-window.html'],
    ['how many hours can I run my genrator','/service-window.html'],
    ['how can I tell if my units are short','/receipt-check.html'],
    ['electricty reciept','/receipt-check.html'],
    ['check my Nasarawa electricity receipt','/receipt-check.html'],
    ['PHEDC','/distributors/port-harcourt.html'],['JEDC complaint','/distributors/jos.html'],
    ['Ikeja complaint','/distributors/ikeja.html'],
    ['Federal Capital Territory complaint','/states/fct.html'],
    ['who regulates electricity in Bayelsa','/states/bayelsa.html'],
    ['where can I report a fault','/regulators.html'],
    ['my token was rejected','/regulators.html'],
    ['Ikeja prepaid token was rejected','/distributors/ikeja.html'],
    ['prepare my complaint','/complaint-record.html'],
    ['how do I report a mistake in your chart','/corrections.html'],
    ['contact the PowerLens editor','/contact.html']
  ];
  for (const [q,destination] of cases) assert.equal(findRecords(records,{q})[0]?.url,destination,q);
  for (const q of ['check my Lagos electricity receipt','verify Ikeja electricity receipt','EEDC prepaid token']) {
    const hits=findRecords(records,{q});
    assert.ok(hits.length,q);
    assert.notEqual(hits[0].url,'/receipt-check.html',q);
  }
});

test('no-match links stay separate from exact numerical and filtered results',()=>{
  for (const q of ['petrol price index report','generator efficiency 2025','AEDC collections Q2']) {
    assert.deepEqual(billingChoices(q,records),[],q);
  }
  assert.deepEqual(findRecords(records,{q:'electricty receipt',collection:'Project materials'}),[]);
  assert.deepEqual(findRecords(records,{q:'how much will petrol cost for my shop',type:'Figure'}),[]);
  assert.deepEqual(findRecords(records,{q:'64.687% electricity',type:'Figure'}),[]);
  assert.equal(relatedPages('64.687% electricity')[0].url,'/check.html');
  assert.equal(relatedPages('solar genrator at my kiosk')[0].url,'/service-window.html');
  const html=readFileSync(new URL('../dist/library.html',import.meta.url),'utf8');
  assert.match(html,/<nav aria-label="Browse by task">[\s\S]*?href="\/regulators\.html"/);
});

test('reader tasks find lessons, technology assessments, research, promises and media',()=>{
  const tasks=[
    ['How does electricity reach homes?','/learn.html?lesson=flow'],
    ['MW vs kWh','/learn.html?lesson=units'],['What is a megawatt?','/learn.html?lesson=units'],
    ['tariff information','/learn.html?lesson=tariffs'],['gas to power','/reports/blueprint-02-solutions-assessment.html'],
    ['solar energy solutions','/reports/blueprint-02-solutions-assessment.html'],['research publications','/reports/'],
    ['compare two states','/atlas-compare.html'],['historical electricity statistics','/history.html'],
    ['reform commitments','/monitor-ledger.html'],['watch a documentary','/media.html']
  ];
  for (const [query,route] of tasks) assert.equal(findRecords(records,{q:query})[0]?.url,route,query);
});
test('comparison searches carry the named pair without changing catalogue or filter scope',()=>{
  const q='compare Rivers and Abuja';
  const match=findRecords(records,{q})[0];
  assert.equal(match.url,'/atlas-compare.html?state=rivers&peer=fct');
  assert.match(match.title,/Rivers.*Federal Capital Territory/);
  assert.equal(findRecords(records,{q:'Compare Abuja and Rivers'})[0].url,'/atlas-compare.html?state=fct&peer=rivers');
  assert.equal(findRecords(records,{q,collection:'Project materials'}).some(row=>row.url.startsWith('/atlas-compare')),false);
  assert.equal(records.some(row=>row.url.includes('peer=rivers')),false);
});

test('the search field and browsable catalogue arrive before any search request completes',()=>{
  const html=readFileSync(new URL('../dist/library.html',import.meta.url),'utf8');
  assert.match(html,/<form class="library-form"[^>]*>[\s\S]*?name="q"[^>]*>[\s\S]*?<\/form>/);
  const indexStart=html.indexOf('class="reader-details library-index"');
  const resultsStart=html.indexOf('id="results"');
  assert.ok(indexStart>0 && indexStart<resultsStart);
  assert.match(html.slice(indexStart,resultsStart),/Source publication/);
});

test('the compact text catalogue retains every public evidence destination and numerical observation',()=>{
  const html=readFileSync(new URL('../dist/library.html',import.meta.url),'utf8');
  const index=html.slice(html.indexOf('class="reader-details library-index"'),html.indexOf('id="results"'));
  const attr=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const entries=records.filter(row=>row.collection==='Electricity evidence');
  for(const row of entries) {
    assert.ok(index.includes('href="'+attr(row.url)+'"'),row.url);
    if(row.type!=='Figure') continue;
    assert.ok(index.includes(row.title.split(' · ')[0]),row.title);
    assert.ok(index.includes(row.period), row.period);
    assert.ok(index.includes('href="'+attr(row.reference[1])+'"'),row.reference[1]);
  }

});


test('the early preload and fetch agree on one representation, with identical public records',async()=>{
  const raw=readFileSync(new URL('../dist/data/catalogue.json',import.meta.url));
  const packed=readFileSync(new URL('../dist/data/catalogue.json.gz',import.meta.url));
  assert.deepEqual(gunzipSync(packed),raw);
  const html=readFileSync(new URL('../dist/library.html',import.meta.url),'utf8');
  const preloader=html.match(/<script data-catalogue-preload>([\s\S]*?)<\/script>/)[1];
  for(const Decoder of [globalThis.DecompressionStream,null]) {
    const preload=[];
    runInNewContext(preloader,{DecompressionStream:Decoder,document:{
      createElement:()=>({}),head:{append:link=>preload.push(link)}
    }});
    const calls=[];
    const got=await loadCatalogue(async url=>{
      calls.push(url);
      return new Response(url.endsWith('.gz')?packed:raw);
    },Decoder);
    assert.equal(preload.length,1);
    assert.equal(preload[0].as,'fetch');
    assert.equal(preload[0].crossOrigin,'anonymous');
    assert.deepEqual(calls,[preload[0].href]);
    assert.deepEqual(got,catalogue);
  }
});

test('a failed transfer, invalid gzip or invalid decoded JSON recovers via one canonical request',async()=>{
  for(const failure of ['offline','missing','corrupt','malformed']) {
    const calls=[];
    const got=await loadCatalogue(async url=>{
      calls.push(url);
      if (url.endsWith('.gz')) {
        if (failure==='offline') throw TypeError('Interrupted');
        if (failure==='missing') return new Response(null,{status:404});
        return new Response(failure==='corrupt'?'bad gzip':gzipSync('bad JSON'));
      }
      return Response.json({records:[]});
    },DecompressionStream);
    assert.deepEqual(calls,['/data/catalogue.json.gz','/data/catalogue.json']);
    assert.deepEqual(got,{records:[]});
  }
  await assert.rejects(loadCatalogue(async()=>new Response(null,{status:503}),null),/unavailable/);
});
