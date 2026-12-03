import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { scenes, initialState } from '../dist/stories/registry.mjs';
import { gudu, street } from '../dist/stories/street.mjs';
import { hours, fish } from '../dist/stories/trade.mjs';
import { meter, plan } from '../dist/stories/reform.mjs';
import { grant } from '../dist/stories/outlook.mjs';

const dist = new URL('../dist/', import.meta.url);
const expectedIds = ['gudu', 'street', 'hours', 'fish', 'meter', 'plan', 'grant', 'futures'];
const metric = (result, label) => {
  const row = result.metrics.find(item => item.label === label);
  assert.ok(row, 'Missing metric: ' + label);
  return row.value;
};
const naira = formatted => Number(formatted.replace(/[₦,]/g, ''));

test('the public scene registry loads eight distinct teaching experiences with valid controls and evidence', async () => {
  assert.deepEqual(scenes.map(s => s.id), expectedIds);
  for (const scene of scenes) {
    const story = (await scene.load())[scene.id];
    assert.ok(story.question && story.intro && story.note, scene.id);
    const state = initialState(story);
    assert.equal(Object.keys(state).length, story.controls.length, 'Control IDs must be unique');
    for (const control of story.controls) {
      assert.ok(control.label);
      if (control.type === 'select') assert.ok(control.options.some(opt => opt.value === control.initial));
      if (control.type === 'range') assert.ok(control.min <= control.initial && control.initial <= control.max);
    }
    const result = story.evaluate(state);
    assert.ok(result.headline && result.body && result.metrics.length > 0);
    assert.ok(result.metrics.every(m => m.label && m.value && !/NaN|undefined/.test(m.value)));
    assert.equal(typeof result.visual.lit, 'boolean');
    assert.ok(result.visual.level >= 0 && result.visual.level <= 1);
    for (const source of story.evidence) {
      assert.ok(source.label);
      const link = new URL(source.url, 'https://powerlens.test/');
      if (link.origin === 'https://powerlens.test') {
        assert.ok(existsSync(new URL(link.pathname.slice(1), dist)), source.url);
      } else {
        assert.match(link.protocol, /^https?:$/);
      }
    }
  }
});

test('Gudu replays the same switch while separating measurement, settlement, local repair and finite backup', () => {
  const run = (change, extra = {}) => gudu.evaluate({ ...initialState(gudu), press: 1, change, ...extra });
  for (const change of ['none', 'meter', 'settle']) assert.equal(run(change).visual.lit, false);
  assert.equal(run('repair').visual.lit, true);
  assert.equal(run('repair', { constraint: 'upstream' }).visual.lit, false);
  assert.equal(run('battery', { constraint: 'upstream', elapsed: 3 }).visual.lit, true);
  assert.equal(run('battery', { elapsed: 4 }).visual.lit, false);
  assert.equal(run('battery', { press: 2 }).visual.lit, false);
  assert.deepEqual(['shop', 'street', 'supply'].map(view => run('none', { view }).visual.stage), [0, 1, 2]);
});

test('lifting the street opens distinct retail, adjusted wholesale, subsidy and legacy ledgers', () => {
  const run = (lift, ledger) => street.evaluate({ lift, ledger });
  assert.deepEqual([0, 1, 2, 3].map(lift => run(lift, 'retail').visual.stage), [0, 1, 2, 0]);
  assert.equal(metric(run(2, 'retail'), 'Cash collected'), '₦603.64bn');
  assert.equal(metric(run(2, 'wholesale'), 'Remitted'), '₦385.44bn');
  assert.equal(metric(run(2, 'support'), 'Public obligation'), '₦321.26bn');
  assert.equal(metric(run(2, 'legacy'), 'Update'), '6 Apr 2026');
});

test('the six-hour comparison handles midnight, business hours and equal access to backup', () => {
  const run = (extra = {}) => hours.evaluate({ ...initialState(hours), backup: '0', ...extra });
  const tailor = run();
  assert.equal(metric(tailor, 'Market A · powered working time'), '0 of 10 h');
  assert.equal(metric(tailor, 'Market B · powered working time'), '6 of 10 h');
  assert.equal(tailor.visual.leftLit, false);
  assert.equal(tailor.visual.rightLit, true);
  const coldRoom = run({ trade: 'coldroom', startA: 22, startB: 12, hour: 1 });
  assert.equal(coldRoom.visual.leftGrid, true);
  assert.equal(coldRoom.visual.rightGrid, false);
  assert.equal(metric(coldRoom, 'Market A · powered working time'), metric(coldRoom, 'Market B · powered working time'));
  const backup = run({ backup: '2', hour: 8 });
  assert.equal(backup.visual.leftBackup, true);
  assert.equal(metric(backup, 'Market A · powered working time'), '2 of 10 h');
  assert.equal(metric(backup, 'Market A · backup spending'), '₦816/day');
});

test('Yenagoa separates capital from fuel and gives stored energy, insulation and ice timing distinct effects', () => {
  const run = (extra = {}) => fish.evaluate({ ...initialState(fish), elapsed: 18, panel: 0, capacity: 0, fuelHours: 0, ...extra });
  const emptyBattery = run({ capacity: 12 });
  assert.equal(metric(emptyBattery, 'Cold-room power · equivalent runtime'), '0 of 18 h');
  const diesel = run({ fuelHours: 18 });
  assert.equal(metric(diesel, 'Cold-room power · equivalent runtime'), '18 of 18 h');
  assert.equal(metric(diesel, 'Diesel used by sunrise'), '14.7 L');
  assert.equal(metric(diesel, 'Fuel spending for this run'), '₦14,700');
  const insulated = run({ fuelHours: 18, insulated: true });
  assert.ok(naira(metric(insulated, 'Fuel spending for this run')) < naira(metric(diesel, 'Fuel spending for this run')));
  assert.ok(naira(metric(insulated, 'Illustrative upfront upgrade cost')) > 0);
  assert.equal(run({ elapsed: 6, panel: 9 }).visual.lit, false);
  assert.equal(run({ elapsed: 6, panel: 9, capacity: 12 }).visual.option, 'battery');
  const shifted = run({ panel: 9, capacity: 12, iceDay: true });
  assert.equal(metric(shifted, 'Ice-machine energy supplied'), '6 of 6 kWh');
  assert.notEqual(metric(run({ panel: 9, capacity: 12 }), 'Ice-machine energy supplied'), metric(shifted, 'Ice-machine energy supplied'));
});

test('shared-meter and eligible-household rules reconcile the same 180 kWh for every door', () => {
  const run = (rule, eligible, door = 0, block = 50) => meter.evaluate({ rule, eligible, door, block });
  for (const count of [1, 2, 3]) for (const rule of ['shared', 'household']) {
    for (const block of [0, 50, 100]) for (const door of [0, 1, 2]) {
      const result = run(rule, count, door, block);
      const protectedUnits = rule === 'shared' ? block : [30, 60, 90].slice(0, count).reduce((n, use) => n + Math.min(use, block), 0);
      const support = naira(metric(result, 'Public funding for the month'));
      assert.equal(support, protectedUnits * 137);
      assert.equal(naira(metric(result, 'Three families pay')) + support, 180 * 200);
      assert.equal(result.visual.meters, 1);
      assert.ok(result.visual.doors.every(fraction => fraction >= 0 && fraction <= 1));
    }
  }
  assert.equal(metric(run('household', 2, 2), 'Door 3 discount'), '₦0');
  assert.ok(naira(metric(run('shared', 2, 2), 'Door 3 discount')) > 0);
});

test('all weight combinations preserve the single budget and require payment plus both commissioned repairs', () => {
  const investment = ['invoices', 'plant', 'network', 'meters', 'support'];
  for (let index = 0; index < 5 ** investment.length; index++) {
    let digits = index;
    const weights = {};
    for (const purpose of investment) {
      weights[purpose] = digits % 5;
      digits = Math.floor(digits / 5);
    }
    for (const month of [1, 6, 12, 24]) {
      const result = plan.evaluate({ ...weights, month });
      const shares = result.visual.allocations;
      const total = Object.values(shares).reduce((n, v) => n + v, 0);
      assert.ok(Math.abs(total - (index ? 1 : 0)) < 1e-8);
      assert.equal(result.visual.network, month >= 6 && shares.network >= 0.2);
      assert.equal(result.visual.lit, month >= 12 && Math.min(shares.invoices, shares.plant, shares.network) >= 0.2);
    }
  }
});

test('exploring a later Bayelsa project milestone never marks it installed or in service without evidence', () => {
  for (const milestone of [0, 1, 2, 3]) {
    const result = grant.evaluate({ milestone });
    assert.equal(result.visual.stage, milestone);
    assert.equal(result.visual.verifiedStage, 0);
    assert.equal(result.visual.confirmed, milestone === 0);
    assert.equal(result.visual.lit, false);
    assert.match(metric(result, 'Evidence status'), milestone === 0 ? /documented/i : /unverified/i);
  }
});

test('future readings retry an unavailable edition, use all 18 source rows and keep local hours independent', async t => {
  const { futures } = await import('../dist/stories/outlook.mjs?test-source-edition');
  const bundle = JSON.parse(readFileSync(new URL('data/blueprint.json', dist), 'utf8'));
  let valid = false;
  let fetches = 0;
  t.mock.method(globalThis, 'fetch', async path => {
    assert.equal(path, '/data/blueprint.json');
    fetches++;
    return new Response(JSON.stringify(valid ? bundle : { scenarios: bundle.scenarios.slice(1) }));
  });
  await futures.prepare();
  assert.equal(metric(futures.evaluate({}), 'A · national delivery in 2035'), 'Table unavailable');
  valid = true;
  await Promise.all([futures.prepare(), futures.prepare()]);
  assert.equal(fetches, 2);
  const paths = futures.controls.find(c => c.id === 'pathA').options;
  assert.equal(paths.length, 6);
  for (const path of paths) for (const year of [2030, 2035, 2040]) {
    const row = bundle.scenarios.find(item => item.year === year && item.name === path.label);
    const result = futures.evaluate({ pathA: path.value, pathB: path.value, year, hoursA: 0, hoursB: 24, clock: 12 });
    assert.equal(metric(result, 'A · national delivery in ' + year), row.netTWh.toFixed(1) + ' TWh');
    assert.equal(metric(result, 'B · national delivery in ' + year), row.netTWh.toFixed(1) + ' TWh');
    assert.equal(metric(result, 'A · national sensitivity range'), row.lowTWh.toFixed(1) + '–' + row.highTWh.toFixed(1) + ' TWh');
    assert.deepEqual(result.visual.sides.map(side => side.lit), [false, true]);
  }
});

test('every illustrated story builds spatial triangles and updates the rendered model after a reader choice', async () => {
  const { buildWorld } = await import('../dist/story-world.mjs');
  const choices = {
    street: { lift: 2, ledger: 'support' },
    meter: { rule: 'household', eligible: '3', door: '2' },
    plan: { network: 4, meters: 0, month: '24' },
    grant: { milestone: 3 },
    futures: { pathA: 'renewables', pathB: 'gas-grid' },
  };
  for (const scene of scenes.filter(s => !s.calculator)) {
    const story = (await scene.load())[scene.id];
    const state = initialState(story);
    const original = buildWorld(scene.id, story.evaluate(state).visual);
    const changed = buildWorld(scene.id, story.evaluate({ ...state, ...choices[scene.id] }).visual);
    for (const vertices of [original, changed]) {
      assert.ok(vertices.length > 0 && vertices.length % 18 === 0, scene.id + ' has complete xyz/RGB triangles');
      assert.ok(vertices.every(Number.isFinite), scene.id + ' has finite triangle data');
      assert.ok(vertices.every((v, i) => i % 6 < 3 || (v >= 0 && v <= 1)), scene.id + ' has valid RGB');
    }
    assert.ok(original.length !== changed.length || original.some((v, i) => v !== changed[i]), scene.id + ' changed its geometry or surface colours');
  }
});

test('the software depth renderer changes the frame on rotation and zoom, and reproduces it on camera reset', async () => {
  const { drawWorld } = await import('../dist/story-world.mjs');
  const frames = [];
  const ctx = new Proxy({
    createRadialGradient: () => ({ addColorStop() {} }),
    getImageData: (_x, _y, width, height) => ({
      width, height, data: new Uint8ClampedArray(4 * width * height).fill(255),
    }),
    putImageData(image) {
      assert.ok(image.data.some((value, i) => i % 4 < 3 && value !== 255), 'Projected mesh paints foreground pixels');
      frames.push(createHash('sha256').update(image.data).digest('hex'));
    },
  }, { get(target, key) { return target[key] ?? (() => {}); } });
  const canvas = { clientWidth: 320, clientHeight: 200, getContext: kind => kind === '2d' ? ctx : null };
  const visual = meter.evaluate(initialState(meter)).visual;
  for (const camera of [{ yaw: 0, zoom: 1 }, { yaw: 0.8, zoom: 1 }, { yaw: 0.8, zoom: 1.25 }, { yaw: 0, zoom: 1 }]) {
    assert.equal(drawWorld(canvas, 'meter', visual, camera), true);
  }
  assert.equal(frames.length, 4);
  assert.notEqual(frames[0], frames[1], 'Rotating changes the model projection');
  assert.notEqual(frames[1], frames[2], 'Zooming changes the image scale');
  assert.equal(frames[3], frames[0], 'Reset restores the original frame');
});

test('market stories keep their calculations and reading material without a 3D scene', async () => {
  const {renderRecipes,readingFrames} = await import('../dist/stories/illustrations.mjs');
  const {makeScenes} = await import('../dist/story-world-scenes.mjs');
  for (const id of ['gudu', 'hours', 'fish']) {
    const page = readFileSync(new URL('stories/'+id+'.html',dist),'utf8');
    assert.match(page, /id="story-controls"/);
    assert.match(page, /id="metrics"/);
    assert.match(page, /Read the worked example/);
    const activity = page.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
    assert.ok(activity);
    assert.doesNotMatch(activity, /<canvas|<img|id="camera-tools"|id="view-mode"/);
    assert.equal(makeScenes[id], undefined);
    assert.deepEqual(readingFrames(id), []);
    assert.ok(!renderRecipes().some(recipe => recipe.id === id));
  }
});
