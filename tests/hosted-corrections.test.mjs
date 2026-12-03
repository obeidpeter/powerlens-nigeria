import test from 'node:test';
import assert from 'node:assert/strict';
import {createTestDB} from './hosted-corrections-db.mjs';
import {handleCorrections} from '../worker/corrections.mjs';

const origin='https://edition.example';
const owner='designated@example.org';
const reader={'oai-authenticated-user-id':'fixture-reader','oai-authenticated-user-email':'reader@example.org'};
const staff={'oai-authenticated-user-id':'fixture-owner','oai-authenticated-user-email':owner};

test('hosted correction intake, private owner review, compatibility and retry',async()=>{
  const db=createTestDB();
  const env={DB:db,POWERLENS_REVIEW_OWNER_EMAIL:owner};
  const key='3'.repeat(32);
  const draft={format:'powerlens-correction-v1',page:'/data.html',claim:'Test claim',period:'September',source:'https://source.example/report',change:'Please check the period.'};
  async function call(path,identity={},options={},bindings=env) {
    const headers={...identity,...(options.body?{'Content-Type':'application/json','Origin':origin}:{}),...options.headers};
    return handleCorrections(new Request(origin+path,{method:options.body?'POST':'GET',headers,body:options.body?JSON.stringify(options.body):undefined}),bindings);
  }
  const submit=(body,headers={},identity=reader)=>call('/corrections/intake',identity,{body,headers:{'Idempotency-Key':key,...headers}});
  const mcp=(name,args,identity=staff)=>call('/mcp',identity,{body:{jsonrpc:'2.0',id:4,method:'tools/call',params:{name,arguments:args}}});
  try {
    assert.equal(await call('/unrelated-page.html'),null);
    assert.deepEqual(await (await call('/data/correction-channel.json',reader)).json(),{enabled:true,canSubmit:true,reviewer:false,mode:'interim-ai'});
    assert.deepEqual(await (await call('/data/correction-channel.json',reader,{},{})).json(),{enabled:false});
    assert.equal((await submit(draft,{},{})).status,401);
    assert.equal((await submit(draft,{Origin:'https://other.example'})).status,403);
    assert.equal((await submit({...draft,source:'data:text/plain,example'})).status,400);
    const initial=await submit(draft);
    assert.equal(initial.status,201);
    const {receipt}=await initial.json();
    assert.match(receipt,/^[a-f0-9]{48}$/);
    const retry=await submit(draft);
    assert.equal(retry.status,200);
    assert.deepEqual(await retry.json(),{receipt});
    assert.equal((await submit({...draft,period:'October'})).status,409);
    assert.equal((await call('/corrections/review',reader)).status,403);
    assert.equal((await call('/corrections/review',staff)).status,200);
    assert.equal((await call('/corrections/queue',reader)).status,403);
    assert.equal((await call('/corrections/queue',{})).status,403);
    const denied=await (await mcp('list_powerlens_corrections',{},reader)).json();
    assert.equal(denied.result.isError,true);
    const rpcQueue=await (await mcp('list_powerlens_corrections',{})).json();
    assert.equal(JSON.parse(rpcQueue.result.content[0].text).records[0].receipt,receipt);
    const triage={receipt,expectedVersion:0,assessment:'more_evidence_needed',note:'Private preliminary assessment.',source:'https://source.example/report'};
    assert.equal((await call('/corrections/triage',reader,{body:triage})).status,403);
    const done=await (await mcp('triage_powerlens_correction',triage)).json();
    assert.equal(done.result.isError,false);
    assert.equal((await call('/corrections/triage',staff,{body:triage})).status,409);
    assert.deepEqual((await (await call('/corrections/queue',staff)).json()).records,[]);
    const rec=(await (await call('/corrections/queue?status=triaged',staff)).json()).records[0];
    assert.equal(rec.version,1);
    assert.equal(rec.note,triage.note);
    const receiptInfo=await (await call('/corrections/receipt/'+receipt,reader)).json();
    assert(receiptInfo.receivedAt && receiptInfo.triagedAt);
    assert.equal(receiptInfo.closedAt,null);
    assert.equal(receiptInfo.revision,null);
    assert.equal(receiptInfo.note,undefined);
    assert.equal(receiptInfo.claim,undefined);
    assert.equal(receiptInfo.actor,undefined);
  } finally {db.close();}
});
