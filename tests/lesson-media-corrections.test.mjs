import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lessons, references} from '../dist/lesson-data.mjs';
import {handleCorrections} from '../worker/corrections.mjs';
import {createTestDB} from './hosted-corrections-db.mjs';

const read = path => readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');

test('the eight lesson links resolve to published HTML containing their text and sources without JavaScript',()=>{
  const html = read('learn.html');
  for (const [id, lesson] of Object.entries(lessons)) {
    assert.ok(html.includes('href="?lesson='+id+'#lesson-text-'+id+'"'));
    assert.ok(html.includes('id="lesson-text-'+id+'"'));
    assert.ok(html.includes(lesson.lede));
    for(const key of lesson.sources) assert.ok(html.includes(references[key][1]));
  }
});

test('media offers a supported in-page destination for each format and one audio playback button',()=>{
  for (const name of ['media.html','media/metering-rollout.html']) {
    const html=read(name);
    for(const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="'+match[1]+'"'),match[1]);
    assert.match(html,/<track[^>]+kind="captions"[^>]+default/);
    assert.equal((html.match(/id="audio-toggle"/g)||[]).length,1);
    assert.ok(!html.includes('id="episode-listen"'));
    const starts=[...html.matchAll(/class="recording-seek-link" href="\/media\/metering-rollout\.mp3#t=([\d.]+)"/g)].map(m=>Number(m[1]));
    const buttons=[...html.matchAll(/<button[^>]+data-seek="([\d.]+)"([^>]*)>/g)].map(m=>Number(/data-start="([\d.]+)"/.exec(m[2])?.[1] ?? m[1]));
    assert.equal(starts.length,16);
    assert.deepEqual(starts,buttons);
  }
});

test('the script-free correction form keeps entries after validation and accepts a pasted PowerLens link',async()=>{
  const db=createTestDB(), origin='https://edition.example';
  const env={DB:db,POWERLENS_REVIEW_OWNER_EMAIL:'owner@example.org'};
  const fields={reference:'2'.repeat(32),page:origin+'/atlas.html',claim:'Energy <sample>',source:'http://source.example/facts',change:'Check units.'};
  const send=()=>handleCorrections(new Request(origin+'/corrections/form',{method:'POST',headers:{origin,'oai-authenticated-user-id':'test-reader','content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields)}),env);
  try {
    const error=await send();
    assert.equal(error.status,400);
    const html=await error.text();
    assert.match(html,/Your entries are below/);
    assert.match(html,/Energy &lt;sample&gt;/);
    assert.match(html,/value="\/atlas.html"/);
    fields.source='https://source.example/facts';
    fields.page='https://another.example/atlas.html';
    assert.equal((await send()).status,400);
    fields.page=origin+'/atlas.html';
    assert.equal((await send()).status,303);
    assert.equal((await send()).status,303);
    const rows=await db.prepare('SELECT payload FROM reader_corrections').all();
    assert.equal(rows.results.length,1);
    assert.equal(JSON.parse(rows.results[0].payload).page,'/atlas.html');
  } finally {db.close();}
});

test('reduced motion advances one stage without scheduling animation and unsupported canvas returns to the diagram',async()=>{
  const {runInNewContext}=await import('node:vm');
  const {flowSteps}=await import('../dist/lesson-data.mjs');
  const elements=[];
  class Element {
    constructor(tag){this.tag=tag;this.children=[];this.events={};this.attr={};elements.push(this);}
    setAttribute(k,v){this.attr[k]=v;}
    append(...children){this.children.push(...children);}
    insertBefore(child,ref){this.children.splice(this.children.indexOf(ref),0,child);}
    replaceChildren(...children){this.children=children;}
    addEventListener(name,fn){this.events[name]=fn;}
    querySelector(tag){return this.children.find(ch=>ch.tag===tag);}
    getContext(){return null;}
    remove(){}
  }
  const roots=new Map();
  const doc={createElement:tag=>new Element(tag),querySelectorAll:()=>[],getElementById:id=>{
    if(!roots.has(id))roots.set(id,new Element('div'));
    return roots.get(id);
  },addEventListener(){}};
  let frames=0;
  runInNewContext(read('learn-ui.mjs').replace(/^import .*?;\s*/,''),
    {document:doc,lessons,references,flowSteps,location:{search:''},URLSearchParams,
     window:{matchMedia:()=>({matches:true,addEventListener(){}})},requestAnimationFrame(){frames++;}});
  const next=elements.find(e=>e.textContent==='Next stage');
  next.events.click();
  assert.equal(frames,0);
  assert.equal(elements.find(e=>e.tag==='button'&&e.textContent==='Generation').attr['aria-pressed'],'true');
  const rotate=elements.find(e=>e.textContent==='Rotate 3D scene');
  rotate.events.click();
  assert.ok(rotate.disabled);
  assert.match(elements.find(e=>e.tag==='figcaption').textContent,/could not draw the 3D scene/);
  assert.equal(elements.find(e=>e.textContent==='2D diagram').attr['aria-pressed'],'true');
});
