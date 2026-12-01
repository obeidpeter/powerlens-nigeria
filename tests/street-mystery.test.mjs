import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {cases,conclusions,assess,streetEvidence} from '../dist/mystery-cases.mjs';
import '../dist/mystery-world.mjs';
import {buildWorld} from '../dist/story-world.mjs';

test('a diagnosis follows the evidence actually opened, including irreducible uncertainty',()=>{
  for(const story of cases){
    for(let mask=0; mask<(1<<story.clues.length);mask++){
      const opened=story.clues.filter((clue,i)=>mask&(1<<i)).map(c=>c.id);
      const supported=story.decisive&&opened.includes(story.decisive)?story.answer:'unknown';
      for(const [id] of conclusions){
        const verdict=assess(story,opened,id);
        assert.equal(verdict.kind==='supported',id===supported);
        assert.equal(assess(story,opened.toReversed(),id).title,verdict.title);
      }
    }
  }
  assert.equal(assess(cases[2],['tailor','house','service'],'unknown').title,'The cause remains open');
});

test('each opened clue reveals its exhibit without leaking other evidence, in 3D and illustrated modes',async()=>{
  for(const story of cases){
    const meshes=new Set(),plates=new Set();
    for(let mask=0;mask<(1<<story.clues.length);mask++){
      const clues=story.clues.filter((c,i)=>mask&(1<<i));
      const visual=streetEvidence(story,clues.map(c=>c.id));
      assert.deepEqual(visual.exhibits,clues.map(c=>c.visual));
      const mesh=buildWorld('street-mystery',visual);
      assert.ok(mesh.length>0);
      meshes.add(createHash('sha256').update(Buffer.from(mesh.buffer)).digest('hex'));
      const image=await readFile(new URL('../dist/assets/mystery/'+story.id+'-'+mask+'.webp',import.meta.url));
      assert.equal(image.toString('ascii',8,12),'WEBP');
      plates.add(createHash('sha256').update(image).digest('hex'));
    }
    assert.equal(meshes.size,8);assert.equal(plates.size,8);
  }
});
test('every case and clue remains readable in the static edition',async()=>{
  const html=await readFile(new URL('../dist/street-mystery.html',import.meta.url),'utf8');
  for(const item of cases){
    assert.ok(html.includes(item.reason));
    for(const clue of item.clues)assert.ok(html.includes(clue.detail));
  }
});
