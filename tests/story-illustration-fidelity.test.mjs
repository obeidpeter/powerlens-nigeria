import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {futures} from '../dist/stories/outlook.mjs';
import {illustrationFor,readingFrames,renderRecipes} from '../dist/stories/illustrations.mjs';

const recipes=new Map(renderRecipes().map(frame=>[frame.src,frame]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

test('all 36 future pathway pairs select each street’s light state independently',()=>{
  const paths=futures.controls.find(control=>control.id==='pathA').options.map(option=>option.value);
  const portraits=new Set();
  for(const pathA of paths){
    for(const pathB of paths){
      for(const [hoursA,hoursB] of [[0,0],[0,24],[24,0],[24,24],[8,16]]){
        for(const clock of [7,8,15,19,23]){
          const state={pathA,pathB,hoursA,hoursB,clock};
          const result=futures.evaluate(state);
          const frame=illustrationFor('futures',state,result);
          assert.match(frame.caption,new RegExp(String(clock).padStart(2,'0')+':00'));
          for(const [i,path,hours] of [[0,pathA,hoursA],[1,pathB,hoursB]]){
            const supplied=(clock+24-8)%24<hours;
            const street=frame.streets[i],recipe=recipes.get(street.src);
            assert.equal(recipe.focus,'left');
            const photographed=futures.evaluate(recipe.state).visual.left;
            assert.equal(photographed.option,path);
            assert.equal(photographed.lit,supplied);
            assert.equal(street.label,'Street '+(i?'B':'A')+' · '+(supplied?'Supply on':'No supply'));
            assert.match(street.alt,supplied?/with lit windows/:/with unlit windows/);
            portraits.add(street.src);
          }
        }
      }
    }
  }
  assert.equal(portraits.size,12,'each reusable equipment and lighting portrait is reachable');
  assert.ok(readingFrames('futures').every(frame=>!recipes.get(frame.src).focus),'no-script readers see complete pairs');
});

test('each future pathway has distinct lit and unlit portrait files',async()=>{
  const paths=futures.controls.find(control=>control.id==='pathA').options;
  for(const path of paths){
    const digests=[];
    for(const hours of [0,24]){
      const state={pathA:path.value,pathB:path.value,hoursA:hours,hoursB:hours,clock:19};
      const [a,b]=illustrationFor('futures',state,futures.evaluate(state)).streets;
      assert.equal(a.src,b.src);
      digests.push(hash(await readFile(new URL('../dist'+a.src,import.meta.url))));
    }
    assert.notEqual(...digests,path.label);
  }
});
