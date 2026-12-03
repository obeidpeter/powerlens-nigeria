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

test('the feature shows original sources, exact amounts and the citation for the active revision',async()=>{
  const {featureMarkup,selectFeaturedChange,compareEditions}=await import('../dist/evidence-register.mjs');
  const [first,second]=manifest.revisions;
  const older=JSON.parse(await readFile(new URL('data/evidence-editions/'+first.id+'.json',root),'utf8'));
  const later=JSON.parse(await readFile(new URL('data/evidence-editions/'+second.id+'.json',root),'utf8'));
  const changes=compareEditions(older,later), chosen=selectFeaturedChange(changes);
  const html=featureMarkup(chosen,first,second,manifest.sourceTitles);
  assert.equal(html.match(/₦728[.]979 billion/g)?.length,2);
  assert.ok(html.includes(chosen.before.source_url) && html.includes(chosen.after.source_url));
  assert.match(html,/Earlier State House citation/);assert.match(html,/NGX weekly report/);
  assert.match(html,/1 December 2026/);assert.match(html,/3 December 2026/);
  assert.ok(html.includes('data-citation-edition="'+second.id+'"'));
  assert.ok(html.includes('data-citation-record="'+chosen.id+'"'));
  assert.equal(selectFeaturedChange(changes,'an-unrelated-record'),undefined);
  const manual={id:'test',title:'Coverage <draft>',value:'22',unit:'% of accounts',period:'2026 Q2',source_url:'',status:'Reported'};
  const added=featureMarkup({id:manual.id,kind:'added',after:manual},first,second,{});
  assert.match(added,/Coverage &lt;draft&gt;/);assert.match(added,/Denominator: accounts/);
  assert.match(added,/This edition has no entry/);assert.match(added,/Original source unrecorded/);
  assert.doesNotMatch(added,/Series 2|weekly report|728[.]979/);
  const removed=featureMarkup({id:manual.id,kind:'removed',before:manual},first,second,{});
  assert.ok(removed.includes('data-citation-edition="'+first.id+'"'));
  const empty=featureMarkup(undefined,first,second,{});
  assert.doesNotMatch(empty,/Copy citation|register-sheets|Series 2/);
});

test('register search and script-free browsing appear before the featured comparison', async () => {
  const page = await readFile(new URL('evidence-register.html', root), 'utf8');
  const featureStart = page.indexOf('<section id="register-feature"');
  assert.ok(featureStart > 0);
  const opening = page.slice(0, featureStart);
  assert.ok(opening.includes('Search the ' + manifest.records + ' records'));
  assert.match(opening, /<a[^>]+href="#register-browse"[^>]*>Browse the [\d,]+ source records<\/a>/);
  assert.match(opening, /<form id="filters"[^>]+role="search"/);
  assert.equal(page.match(/<input[^>]+type="search"[^>]+name="q"/g)?.length, 1);
  assert.match(opening, /<button[^>]+type="submit">Search<\/button>/);
});
