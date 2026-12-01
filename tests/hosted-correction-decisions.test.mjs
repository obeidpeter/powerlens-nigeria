import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {createTestDB} from './hosted-corrections-db.mjs';
import {handleCorrections} from '../worker/corrections.mjs';

const origin = 'https://edition.example';
const owner = {'oai-authenticated-user-id':'test-owner','oai-authenticated-user-email':'editor@example.org'};
const reader = {'oai-authenticated-user-id':'test-reader','oai-authenticated-user-email':'reader@example.org'};
const pages = {
  '/data.html': {type:'text/html; charset=utf-8'},
  '/states/index.html': {type:'text/html; charset=utf-8'},
  '/corrections.html': {type:'text/html; charset=utf-8'},
  '/scripts.js': {type:'text/javascript'},
};
const privateNote = 'Internal assessment for the owner.';
const submission = {
  format:'powerlens-correction-v1', page:'/data.html', claim:'A period label needs checking.',
  source:'https://source.example/report', change:'Please check it against the source.'
};

function queue(db) {
  const env = {DB:db, POWERLENS_REVIEW_OWNER_EMAIL:owner['oai-authenticated-user-email']};
  return async (path, identity={}, body, extraHeaders={}) => {
    const headers = {...identity,...(body ? {'Content-Type':'application/json',Origin:origin} : {}),...extraHeaders};
    const request = new Request(origin+path,{method:body ? 'POST' : 'GET', headers, body:body ? JSON.stringify(body) : undefined});
    return handleCorrections(request,env,pages);
  };
}

async function submit(call,key) {
  const response=await call('/corrections/intake',reader,submission,{'Idempotency-Key':key.repeat(32)});
  assert.equal(response.status,201);
  return (await response.json()).receipt;
}

const assessment=(receipt,version=0)=>({receipt,expectedVersion:version,assessment:'possible_change',note:privateNote});
const amendment=receipt=>({receipt,expectedVersion:1,decision:'amended',publicNote:'We updated the period label to match the source.',publishedPage:'/data.html?series=grid#period'});
const closeWithoutAmendment=receipt=>({receipt,expectedVersion:1,decision:'no_change',publicNote:'The published figures match the quarterly report.'});

test('only the owner can close a triaged case, and the receipt shows exactly its public decision',async t=>{
  const db=createTestDB(); t.after(()=>db.close());
  const call=queue(db), receipt=await submit(call,'a');
  const accept=amendment(receipt), triage=assessment(receipt);
  const close=(fields=accept,identity=owner,headers={})=>call('/corrections/close',identity,fields,headers);
  assert.equal((await close({...accept,expectedVersion:0})).status,409);
  assert.equal((await call('/corrections/triage',owner,triage)).status,200);
  for (const identity of [{},reader,{'oai-authenticated-user-id':'test-owner'}]) {
    assert.equal((await close(accept,identity)).status,403);
  }
  assert.equal((await close(accept,owner,{Origin:'https://other.example'})).status,403);
  const mcp=await (await call('/mcp',owner,{jsonrpc:'2.0',id:1,method:'tools/list'})).json();
  assert.deepEqual(mcp.result.tools.map(tool=>tool.name),['list_powerlens_corrections','triage_powerlens_correction']);
  assert.equal((await close({...accept,expectedVersion:0})).status,409);
  assert.equal((await close({...accept,publicNote:''})).status,400);
  assert.equal((await close({...accept,publicNote:'a'.repeat(501)})).status,400);
  for (const link of [null,'https://other.example/article','//other.example/article','/article-that-is-missing.html','/scripts.js','/corrections/review','/corrections.html#receipt=another']) {
    assert.equal((await close({...accept,publishedPage:link})).status,400,link);
  }
  const saved=await close();
  assert.equal(saved.status,200);
  assert.deepEqual(await saved.json(),{status:'closed',version:2});
  const check=async()=> (await call('/corrections/receipt/'+receipt,reader)).json();
  const read=await check();
  assert(read.receivedAt && read.triagedAt && read.closedAt);
  assert.deepEqual(read,{
    receivedAt:read.receivedAt,triagedAt:read.triagedAt,closedAt:read.closedAt,
    decision:accept.decision,publicNote:accept.publicNote,publishedPage:accept.publishedPage,revision:null,recordId:null,
  });
  assert.equal((await close()).status,200,'retrying the same write acknowledges the original decision');
  assert.equal((await close({...accept,publicNote:'An alternative decision.'})).status,409);
  assert.equal((await close({...accept,expectedVersion:2})).status,409);
  assert.deepEqual(await check(),read);
  assert.equal((await call('/corrections/triage',owner,assessment(receipt,2))).status,409);
  const rpc=await (await call('/mcp',owner,{jsonrpc:'2.0',id:2,method:'tools/call',params:{
    name:'triage_powerlens_correction',arguments:assessment(receipt,2)
  }})).json();
  assert.equal(rpc.result.isError,true);
  const pending=await (await call('/corrections/queue?status=triaged',owner)).json();
  assert.deepEqual(pending.records,[]);
  assert.equal((await call('/corrections/queue?status=closed',reader)).status,403);
  const closed=await (await call('/corrections/queue?status=closed',owner)).json();
  assert.equal(closed.records.length,1);
  assert.equal(closed.records[0].publicNote,accept.publicNote);
  assert.equal(closed.records[0].note,privateNote);
});

test('no-change decisions leave the link empty and concurrent decisions have one winner',async t=>{
  const db=createTestDB(); t.after(()=>db.close());
  const call=queue(db), receipt=await submit(call,'b');
  assert.equal((await call('/corrections/triage',owner,assessment(receipt))).status,200);
  const decision=closeWithoutAmendment(receipt), accept=amendment(receipt);
  assert.equal((await call('/corrections/close',owner,{...decision,publishedPage:'/data.html'})).status,400);
  assert.equal((await call('/corrections/close',owner,decision)).status,200);
  const read=await (await call('/corrections/receipt/'+receipt)).json();
  assert.equal(read.publicNote,decision.publicNote);
  assert.equal(read.decision,'no_change');
  assert.equal(read.publishedPage,null);
  assert.equal((await call('/corrections/close',owner,accept)).status,409);
  const other=await submit(call,'c');
  assert.equal((await call('/corrections/triage',owner,assessment(other))).status,200);
  const racers=[{...amendment(other),publishedPage:'/states?state=bayelsa#profile'},closeWithoutAmendment(other)];
  const responses=await Promise.all(racers.map(body=>call('/corrections/close',owner,body)));
  assert.deepEqual(responses.map(res=>res.status).sort(),[200,409]);
  const winner=racers[responses.findIndex(res=>res.status===200)];
  const after=await (await call('/corrections/receipt/'+other)).json();
  assert.equal(after.publicNote,winner.publicNote);
  assert.equal(after.decision,winner.decision);
  assert.equal(after.publishedPage,winner.decision==='amended' ? '/states/?state=bayelsa#profile' : null);
});

test('the additive migration preserves a pre-existing receipt, version and assessment',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'powerlens-migration-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const path=join(directory,'old.sqlite'), receipt='f'.repeat(48);
  const old=new DatabaseSync(path);
  try {
    old.exec(readFileSync(new URL('../drizzle/0000_reader_corrections.sql',import.meta.url),'utf8'));
    old.exec("CREATE TABLE applied_migrations (tag TEXT PRIMARY KEY); INSERT INTO applied_migrations VALUES ('0000_reader_corrections')");
    old.prepare("INSERT INTO reader_corrections(receipt,actor,request_key,payload,received_at,status,version,assessment,note,triaged_at) VALUES(?,?,?,?,?,'triaged',4,'possible_change',?,?)")
      .run(receipt,'reader-id','1'.repeat(32),JSON.stringify(submission),'2026-10-10T10:00:00Z',privateNote,'2026-10-10T11:00:00Z');
  } finally { old.close(); }
  const db=createTestDB(path);
  try {
    const call=queue(db);
    const before=await (await call('/corrections/receipt/'+receipt)).json();
    assert.equal(before.receivedAt,'2026-10-10T10:00:00Z');
    assert.equal(before.triagedAt,'2026-10-10T11:00:00Z');
    assert.equal(before.closedAt,null);
    assert.equal(before.publicNote,null);
    assert.equal((await call('/corrections/close',owner,{...closeWithoutAmendment(receipt),expectedVersion:4})).status,200);
  } finally { db.close(); }
  const reopened=createTestDB(path);
  try {
    const call=queue(reopened);
    assert.equal((await (await call('/corrections/receipt/'+receipt)).json()).decision,'no_change');
    const {records}=await (await call('/corrections/queue?status=closed',owner)).json();
    assert.equal(records[0].version,5);
    assert.equal(records[0].note,privateNote);
  } finally { reopened.close(); }
});
