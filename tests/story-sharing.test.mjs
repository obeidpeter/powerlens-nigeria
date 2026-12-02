import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {scenes} from '../dist/stories/registry.mjs';
import {restoreExperiment,experimentURL,cardSettings} from '../dist/stories/experiment-link.mjs';
import {scenarioQr} from '../dist/stories/vendor/scenario-qr.mjs';

const origin='https://powerlens.example';
const blueprint=JSON.parse(await readFile(new URL('../dist/data/blueprint.json',import.meta.url),'utf8'));

test('every story sharing link reproduces the result, controls, and selected display', async()=>{
  for (const scene of scenes) {
    const module=await scene.load();
    if(scene.id==='futures')await module.loadFutureData(blueprint);
    const story=module[scene.id];
    const state=Object.fromEntries(story.controls.map(c=>[c.id,c.type==='range' ? c.max :
      c.type==='button' ? 1001 : c.type==='checkbox' ? !c.initial : c.options.at(-1).value]));
    const paired=scene.id==='hours'||scene.id==='futures';
    const camera={yaw:-1.4521753,zoom:1.45,focus:paired?'right':'both'};
    for (const mode of ['3d','light']) {
      const url=experimentURL(origin+'/old?private=unrelated#receipt',scene.id,story,state,mode,camera);
      const parsed=new URL(url);
      assert.equal(parsed.origin,origin);
      assert.equal(parsed.pathname,'/stories/'+scene.id+'.html');
      assert.equal(parsed.hash,''); assert(!parsed.searchParams.has('private'));
      const restored=restoreExperiment(scene.id,story,parsed.search,mode==='3d'?'light':'3d');
      if (scene.calculator) {
        assert.deepEqual(restored.state,state,scene.id);
        for(const key of ['viewMode','side','yaw','zoom']) assert.ok(!parsed.searchParams.has(key));
      } else {
        assert.deepEqual(restored,{state,camera,mode},scene.id);
      }
      assert.deepEqual(story.evaluate(restored.state),story.evaluate(state));
      assert.equal(cardSettings(story,state).length,story.controls.length);
      const qr=scenarioQr(url);
      assert(qr.length >= 21 && qr.every(row=>row.length===qr.length));
    }
  }
});

test('old light-mode links, missing parameters, invalid choices and camera defaults work',async()=>{
  const {gudu}=await scenes[0].load();
  let restored=restoreExperiment('gudu',gudu,'?viewMode=light&press=1&change=battery','3d');
  assert.equal(restored.mode,'light');assert.equal(restored.state.press,'1');assert.equal(restored.state.change,'battery');
  assert.deepEqual(restored.camera,{yaw:0,zoom:1,focus:'both'});
  restored=restoreExperiment('gudu',gudu,'?elapsed=NaN&zoom=25&side=left&yaw=Infinity&viewMode=x&change=bad','light');
  assert.equal(restored.state.elapsed,0);assert.equal(restored.state.change,'none');
  assert.deepEqual(restored.camera,{yaw:0,zoom:1.65,focus:'both'});assert.equal(restored.mode,'light');
  assert.equal(restoreExperiment('gudu',gudu,'?press=8','light').state.press,'0');
  assert.equal(restoreExperiment('gudu',gudu,'?press=23','light').state.press,'1');
  const {fish}=await scenes.find(s=>s.id==='fish').load();
  const fishState=restoreExperiment('fish',fish,'?insulated=1&iceDay=false','3d').state;
  assert.equal(fishState.insulated,true);assert.equal(fishState.iceDay,false);
});
