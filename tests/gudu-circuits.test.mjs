import assert from 'node:assert/strict';
import test from 'node:test';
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
