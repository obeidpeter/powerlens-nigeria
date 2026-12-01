import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {controlFeedback} from '../dist/stories/control-feedback.mjs';
import {initialState, scenes} from '../dist/stories/registry.mjs';
import {fish, hours} from '../dist/stories/trade.mjs';
import {futures, loadFutureData} from '../dist/stories/outlook.mjs';

test('each mobile story opens with the same outcome as the full reading view', async () => {
  await loadFutureData(JSON.parse(await readFile(new URL('../dist/data/blueprint.json', import.meta.url))));
  for (const scene of scenes) {
    const story = (await scene.load())[scene.id];
    const current = story.evaluate(initialState(story));
    assert.equal(controlFeedback(current), current.headline, scene.id);
    assert.equal(controlFeedback(current, current), current.headline, scene.id);
  }
});

test('changing equipment surfaces a changed calculation even while the cold-room headline stays put', () => {
  const state = initialState(fish);
  const before = fish.evaluate(state);
  const after = fish.evaluate({...state, insulated:true});
  assert.equal(after.headline, before.headline);
  const fuel = after.metrics.find(metric => metric.label === 'Diesel used by sunrise');
  assert.equal(controlFeedback(after, before), fuel.label + ' · ' + fuel.value);
});

test('moving a trading-day clock shows the current visit even when the totals remain the same', () => {
  const state = initialState(hours);
  const before = hours.evaluate(state);
  const after = hours.evaluate({...state, hour:15});
  assert.deepEqual(after.metrics, before.metrics);
  assert.equal(controlFeedback(after, before), 'At 15:00, Market A is open with equipment idle and Market B is working on grid supply.');
});

test('local supply changes and a different national pathway surface their respective futures outcomes', async () => {
  await loadFutureData(JSON.parse(await readFile(new URL('../dist/data/blueprint.json', import.meta.url))));
  const state = {...initialState(futures), pathA:'renewables', pathB:'gradual', hoursA:0, hoursB:24};
  const before = futures.evaluate(state);
  const reversed = futures.evaluate({...state, hoursA:24, hoursB:0});
  assert.equal(controlFeedback(reversed, before), reversed.headline);
  const anotherPath = futures.evaluate({...state, pathB:'combined'});
  const delivery = anotherPath.metrics.find(metric => metric.label.startsWith('B · national delivery'));
  assert.equal(controlFeedback(anotherPath, before), delivery.label + ' · ' + delivery.value);
});
