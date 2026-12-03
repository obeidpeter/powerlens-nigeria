import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {deferRegisterSearch} from '../dist/evidence-register.mjs';
import {servePowerLensAsset} from '../worker/static-response.mjs';

test('the source register defers large indexes on a constrained connection while opening shared searches immediately',()=>{
  for (const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'slow-2g'}]) {
    assert.equal(deferRegisterSearch(connection,new URLSearchParams()),true);
    for (const key of ['edition','compare','record','product','q','source','page']) {
      assert.equal(deferRegisterSearch(connection,new URLSearchParams({[key]:'selection'})),false);
    }
  }
  for(const connection of [undefined,{saveData:false,effectiveType:'4g'}]) {
    assert.equal(deferRegisterSearch(connection,new URLSearchParams()),false);
  }
});

test('shared tracker URLs expose active advanced filters, including without JavaScript', async()=>{
  const route='/monitor-ledger.html';
  const buffer=await readFile(new URL('../dist'+route,import.meta.url));
  const files={[route]:{type:'text/html',data:buffer.toString('base64'),etag:'"research"',size:buffer.length}};
  async function page(query) {
    return servePowerLensAsset(new Request('https://example.org'+route+query),files).text();
  }
  assert.match(await page('?q=Bayelsa&kind=Award'),/<details id="ledger-more">/);
  assert.match(await page('?q=Bayelsa&kind=Award&gap=site-delivery'),/<details id="ledger-more" open>/);
  assert.match(await page('?stage=unrecognised'),/<details id="ledger-more">/);
});

test('an unavailable bookmarked chart keeps the current published evidence table visible', async()=>{
  const prior=new Map(['fetch','document','location'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  class Node {
    constructor(){this.children=[];}
    prepend(child){this.children.unshift(child);}
    append(...children){this.children.push(...children);}
    replaceChildren(...children){this.children=children;}
  }
  const main=new Node();
  const table=new Node();main.append(table);
  const mocks={fetch:async()=>{throw Error('Offline');},document:{querySelector:()=>main,createElement:()=>new Node()},
    location:new URL('https://example.org/chart.html?series=metering&edition=74c2a211e55df7b88a97')};
  try {
    for(const [key,value] of Object.entries(mocks))Object.defineProperty(globalThis,key,{value,configurable:true});
    await import('../dist/chart.js');
    assert.equal(main.children.at(-1),table);
    const message=main.children[0].children[0];
    assert.match(message.textContent,/tables below show the current published edition/);
    assert.equal(message.children[0].href,'/data.html');
    assert.equal(message.children.at(-1).href,mocks.location.href);
  } finally {
    for (const [key,descriptor] of prior) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
});
