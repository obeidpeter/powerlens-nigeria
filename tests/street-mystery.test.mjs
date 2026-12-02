import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {cases,conclusions,assess} from '../dist/mystery-cases.mjs';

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

test('every case and clue remains readable in the static edition',async()=>{
  const html=await readFile(new URL('../dist/street-mystery.html',import.meta.url),'utf8');
  assert.doesNotMatch(html, /<canvas|\/assets\/mystery\/|myst-turn/);
  for(const item of cases){
    assert.ok(html.includes(item.reason));
    for(const clue of item.clues)assert.ok(html.includes(clue.detail));
  }
});
