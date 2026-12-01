import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {documentURL,matchRecords} from '../dist/evidence-register.mjs';

const root = new URL('../dist/',import.meta.url);
const manifest = JSON.parse(await readFile(new URL('data/evidence-editions/current.json',root)));
const bytes = await readFile(new URL('data/evidence-editions/'+manifest.edition+'.json',root));
const records = JSON.parse(bytes);
test('evidence item links survive a new edition and use the coordinates of the original document',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,16),manifest.edition);
  assert.equal(new Set(records.map(r=>r.id)).size,manifest.records);
  assert.deepEqual(manifest.products,['Atlas','History','Intelligence','Media','Monitor','Solutions Lab']);
  for (const r of records) assert.ok(r.view.startsWith('/') && r.status && r.geography,r.id);
  const example=matchRecords(records,{product:'Intelligence',q:'2026 q2 Energy received'}).find(r=>r.value==='6982.32');
  assert.ok(example);
  assert.equal(matchRecords(records,{record:example.id}).length,1);
  assert.ok(matchRecords(records,{source:documentURL(example.source_url)}).length>1);
});
test('award and site evidence stays scoped to the original project and source',()=>{
  const places=matchRecords(records,{product:'Monitor',q:'Akeddei'});
  assert.ok(places.some(r=>r.value==='532828'&&new URL(r.source_url).hostname.endsWith('all-on.com')));
  assert.ok(!places.some(r=>r.value==='115.66'));
  const lab=matchRecords(records,{product:'Solutions Lab',q:'AEDC July 2025'}).find(r=>r.id.endsWith('aedc-202507'));
  assert.match(lab.view,/market-power-options/);
});
