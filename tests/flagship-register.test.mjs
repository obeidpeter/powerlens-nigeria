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

test('compare the two archived source revisions and cite the correct version of the bond claim',async()=>{
  const {compareEditions,recordCitation,revisionLabel}=await import('../dist/evidence-register.mjs');
  const editions=manifest.revisions;
  const first=editions.find(e=>e.id==='07fe9b5355a444c8');
  const second=editions.find(e=>e.id==='b917156d5ef95159');
  assert.equal(revisionLabel(first),'Register revision 1 · 1 December 2026');
  assert.equal(revisionLabel(second),'Register revision 2 · 3 December 2026');
  assert.notEqual(revisionLabel({...first,recorded:second.recorded}),revisionLabel(second));
  const [earlier,later]=await Promise.all([first,second].map(r=>readFile(new URL('data/evidence-editions/'+r.id+'.json',root),'utf8').then(JSON.parse)));
  const changes=compareEditions(earlier,later);
  assert.equal(changes.length,1);
  const [bond]=changes;
  assert.equal(bond.kind,'changed');
  assert.ok(bond.fields.includes('source_url'));
  assert.ok(!bond.fields.includes('value'));
  assert.equal(bond.before.value,bond.after.value);
  assert.match(bond.before.source_url,/statehouse/);
  assert.match(bond.after.source_url,/NGX_Weekly/);
  const cite=recordCitation(bond.after,second,manifest.sourceTitles,'https://example.com');
  assert.match(cite,/NGX_Weekly.+#page=6/);
  assert.ok(cite.includes(bond.after.locator));
  assert.match(cite,/edition=b917156d5ef95159&record=monitor-federal/);
  assert.doesNotMatch(cite,/statehouse|Denominator:/i);
  const metered=recordCitation(later.find(r=>r.id==='national-metered'),second,manifest.sourceTitles,'https://example.com');
  assert.match(metered,/Denominator: 12,912,114 active DisCo customer accounts/);
  const unsourced=later.find(r=>!r.source_url);
  const missing=recordCitation(unsourced,second,manifest.sourceTitles,'https://example.com');
  assert.match(missing,/No original source recorded/);
  assert.doesNotMatch(missing,/Denominator:/);
});

test('record identity drives additions, removals and changes; row order and empty old optional fields are harmless',async()=>{
  const {compareEditions}=await import('../dist/evidence-register.mjs');
  const a={id:'a',value:'1',unit:'MW'}, b={id:'b',value:'0',unit:'MW'};
  const c={id:'c',value:'20',unit:'kW'};
  assert.deepEqual(compareEditions([a,b],[b,{...a,denominator:''}]),[]);
  const result=compareEditions([a,b],[c,{...a,value:'2',newField:'observation'}]);
  assert.deepEqual(result.map(r=>[r.id,r.kind]),[['c','added'],['a','changed'],['b','removed']]);
  assert.deepEqual(result[1].fields,['value','newField']);
});
