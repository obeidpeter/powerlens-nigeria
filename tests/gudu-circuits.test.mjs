import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {buildWorld} from '../dist/story-world.mjs';
import {illustrationFor, renderRecipes} from '../dist/stories/illustrations.mjs';
import {gudu} from '../dist/stories/street.mjs';

test('Gudu keeps the tailor on grid power while the lighting shop switches and exhausts its own backup', () => {
  for (const constraint of ['local','upstream']) {
    for (const change of ['none','meter','settle','repair','battery']) {
      for (const elapsed of [0,3,4,6]) {
        for (const press of [0,1]) {
          const {visual, metrics} = gudu.evaluate({constraint, change, elapsed, press});
          const restored = constraint === 'local' && change === 'repair';
          const backedUp = change === 'battery' && elapsed < 4;
          assert.equal(visual.lit, Boolean(press && (restored || backedUp)));
          assert.equal(visual.tailorLit, restored);
          assert.equal(metrics.find(m => m.label === 'Tailor’s lamp').value, restored ? 'Lit on grid power' : 'Dark');
        }
      }
    }
  }
});

function tailorMesh(options) {
  // At shop level the tailor is to the right of the lighting showroom.
  // Include its roof, walls and lamp so cross-wiring or misplaced backup equipment changes the comparison.
  const world = buildWorld('gudu', gudu.evaluate({...options, view:'shop'}).visual);
  const vertices = [];
  for (let index = 0; index < world.length; index += 6) {
    if (world[index] > 0.7) vertices.push(...world.subarray(index, index + 6));
  }
  assert.ok(vertices.length);
  return createHash('sha256').update(new Float32Array(vertices)).digest('hex');
}

test('Gudu renders shop-only battery equipment on the lighting-shop side and keeps the neighbour’s lamp independent', () => {
  const unpowered = tailorMesh({change:'none'});
  assert.equal(tailorMesh({change:'battery', press:1}), unpowered);
  assert.equal(tailorMesh({change:'battery', press:0}), unpowered);
  assert.equal(tailorMesh({change:'repair', constraint:'upstream', press:1}), unpowered);
  const repaired = tailorMesh({change:'repair', constraint:'local', press:0});
  assert.notEqual(repaired, unpowered);
  assert.equal(tailorMesh({change:'repair', constraint:'local', press:1}), repaired);
});

test('each Gudu cutaway is rendered with the visible shops, battery bars and incoming circuit in the selected state', () => {
  const recipes = new Map(renderRecipes().filter(frame => frame.id === 'gudu').map(frame => [frame.src, frame]));
  for (const view of ['shop','street','supply']) {
    for (const constraint of ['local','upstream']) {
      for (const change of ['none','meter','settle','repair','battery']) {
        for (const elapsed of [0,1,2,3,4,6]) {
          for (const press of [0,1]) {
            const state = {view, constraint, change, elapsed, press};
            const result = gudu.evaluate(state);
            const frame = illustrationFor('gudu', state, result);
            const recipe = recipes.get(frame.src);
            if (!recipe) {
              assert.equal(view, 'shop');
              assert.equal(result.visual.tailorLit, false);
              if (frame.src === '/assets/gudu-off.webp') {
                assert.equal(result.visual.lit, false);
                assert.equal(result.visual.battery, false);
                assert.equal(result.visual.meter, false);
              } else {
                assert.equal(frame.src, '/assets/gudu-on.webp');
                assert.equal(result.visual.lit, true);
                assert.equal(result.visual.level, 1);
              }
              continue;
            }
            const rendered = gudu.evaluate(recipe.state).visual;
            for (const field of ['lit','tailorLit','battery','meter','network','level']) {
              assert.equal(rendered[field], result.visual[field], frame.src + ' / ' + field);
            }
            if (view === 'supply') assert.equal(rendered.upstreamAvailable, result.visual.upstreamAvailable);
          }
        }
      }
    }
  }
});
