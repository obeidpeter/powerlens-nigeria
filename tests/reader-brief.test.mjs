import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTestDB} from './hosted-corrections-db.mjs';
import {handleCorrections} from '../worker/corrections.mjs';
import {findRecords,prepareRecords} from '../dist/library.mjs';

test('common reader searches open the matching task before other publications',()=>{
  const data=JSON.parse(readFileSync(new URL('../dist/data/catalogue.json',import.meta.url)));
  const records=prepareRecords(data.records,data.figures);
  const tasks={NEPA:'/learn.html?lesson=meter',PHCN:'/learn.html?lesson=meter',light:'/learn.html?lesson=meter',token:'/receipt-check.html',units:'/receipt-check.html',band:'/learn.html?lesson=tariffs','crazy bill':'/learn.html?lesson=meter','estimated bill':'/learn.html?lesson=meter',gen:'/service-window.html','I pass my neighbour':'/service-window.html'};
  const discos={AEDC:'abuja',BEDC:'benin',EKEDC:'eko',EEDC:'enugu',IBEDC:'ibadan',IKEDC:'ikeja',JED:'jos',KAEDCO:'kaduna',KEDCO:'kano',PHED:'port-harcourt',YEDC:'yola'};
  for(const [name,slug] of Object.entries(discos)) tasks[name]='/distributors/'+slug+'.html';
  for (const [q,url] of Object.entries(tasks)) assert.equal(findRecords(records,{q})[0]?.url,url,q);
});
test('a native form returns a private status link and deduplicates a retry',async()=>{
  const db=createTestDB(),env={DB:db,POWERLENS_REVIEW_OWNER_EMAIL:'test@example.invalid'};
  const origin='https://powerlens.example';
  const url=origin+'/corrections/form';
  const who={'oai-authenticated-user-id':'scratch-fixture'};
  try{
    const form=await handleCorrections(new Request(url,{headers:who}),env);
    const reference=(await form.text()).match(/name="reference" value="([a-f0-9]{32})"/)[1];
    const submit=()=>handleCorrections(new Request(url,{method:'POST',headers:{...who,Origin:origin},body:new URLSearchParams({reference,page:'/atlas.html',claim:'A synthetic observation',source:'https://evidence.example/quarter',change:'Check the period'})}),env);
    const accepted=await submit(),link=accepted.headers.get('location');
    assert.equal(accepted.status,303);
    assert.equal((await submit()).headers.get('location'),link);
    const privateStatus=await handleCorrections(new Request(origin+link),env);
    assert.match(await privateStatus.text(),/Received for review/);
    const published=await handleCorrections(new Request(origin+'/corrections/amendments'),env);
    const text=await published.text();
    assert.match(text,/No published amendments/);
    assert.doesNotMatch(text,/synthetic observation|scratch-fixture/);
  }finally{db.close();}
});
