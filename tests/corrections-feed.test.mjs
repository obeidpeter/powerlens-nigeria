import assert from 'node:assert/strict';
import test from 'node:test';
import {createTestDB} from './hosted-corrections-db.mjs';
import {handleCorrections} from '../worker/corrections.mjs';

const origin = 'https://edition.example';
const owner = {'oai-authenticated-user-id':'test-owner','oai-authenticated-user-email':'editor@example.org'};
const reader = {'oai-authenticated-user-id':'test-reader','oai-authenticated-user-email':'reader@example.org'};
const html = title => ({type:'text/html; charset=utf-8', data:btoa('<!doctype html><title>'+title+'</title>')});
const pages = {
  '/data.html': html('Electricity data &amp; charts | PowerLens Nigeria'),
  '/states/index.html': html('State profiles | PowerLens Nigeria'),
  '/corrections.html': html('Corrections | PowerLens Nigeria'),
};
const privateNote = 'Internal assessment for the owner.';
const claim = 'A private reader claim about a period label.';

function queue(db) {
  const env = {DB:db, POWERLENS_REVIEW_OWNER_EMAIL:owner['oai-authenticated-user-email']};
  return async (path, identity={}, body, extraHeaders={}) => {
    const headers = {...identity,...(body ? {'Content-Type':'application/json',Origin:origin} : {}),...extraHeaders};
    return handleCorrections(new Request(origin+path,{method:body ? 'POST' : 'GET', headers, body:body ? JSON.stringify(body) : undefined}),env,pages);
  };
}

async function decide(call, key, decision) {
  const sent = await call('/corrections/intake',reader,{format:'powerlens-correction-v1',page:'/data.html',claim,
    source:'https://source.example/report',change:'Please check it against the source.'},{'Idempotency-Key':key.repeat(32)});
  const receipt = (await sent.json()).receipt;
  assert.equal((await call('/corrections/triage',owner,{receipt,expectedVersion:0,assessment:'possible_change',note:privateNote})).status,200);
  assert.equal((await call('/corrections/close',owner,{receipt,expectedVersion:1,...decision})).status,200);
}

const tag = (xml,name) => [...xml.matchAll(new RegExp('<'+name+'>([^<]*)</'+name+'>','g'))].map(match=>match[1]);

test('the corrections feed lists published amendments and nothing from the private queue',async t=>{
  const db=createTestDB(); t.after(()=>db.close());
  const call=queue(db);
  const empty=await call('/corrections/amendments.xml');
  assert.equal(empty.status,200);
  assert.match(empty.headers.get('Content-Type'),/^application\/atom\+xml/);
  const before=await empty.text();
  assert.match(before,/^<\?xml version="1\.0" encoding="utf-8"\?><feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom"/);
  assert.equal(tag(before,'id')[0],origin+'/corrections/amendments.xml');
  assert.doesNotMatch(before,/<entry>/);
  assert.match(tag(before,'updated')[0],/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/);

  await decide(call,'a',{decision:'amended',publicNote:'We updated the period label to match the source & its table.',publishedPage:'/data.html?series=grid#period'});
  await decide(call,'b',{decision:'no_change',publicNote:'The published figures match the quarterly report.'});
  await decide(call,'c',{decision:'amended',publicNote:'Corrected the count of state profiles.',publishedPage:'/states/'});

  const xml=await (await call('/corrections/amendments.xml')).text();
  assert.equal((xml.match(/<entry>/g) || []).length,2,'only amended decisions are entries');
  const titles=tag(xml,'title'), updated=tag(xml,'updated'), ids=tag(xml,'id'), summaries=tag(xml,'summary');
  assert.deepEqual(titles,['PowerLens Nigeria: published corrections','Correction: State profiles','Correction: Electricity data &amp; charts']);
  assert.deepEqual(summaries,['Corrected the count of state profiles.','We updated the period label to match the source &amp; its table.']);
  assert.equal(updated[0],updated[1],'the feed carries the date of its newest amendment');
  assert(updated[1] >= updated[2],'newest amendment first');
  assert.equal(new Set(ids).size,3,'each entry has its own permanent id');
  assert(ids[1].startsWith(origin+'/states/#amended=') && ids[2].startsWith(origin+'/data.html?series=grid#period&amp;amended='));
  assert.match(xml,/<link rel="alternate" type="text\/html" href="https:\/\/edition\.example\/data\.html\?series=grid#period"\/>/);
  for (const secret of [claim,privateNote,'source.example','test-reader','test-owner','editor@example.org','published figures match']) {
    assert(!xml.includes(secret),secret+' must stay out of the feed');
  }
});

test('the corrections feed reports an unavailable queue instead of an empty feed',async()=>{
  const response=await handleCorrections(new Request(origin+'/corrections/amendments.xml'),{},pages);
  assert.equal(response.status,503);
});
