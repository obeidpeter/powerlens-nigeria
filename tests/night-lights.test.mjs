import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { boundaryPath, extent, imagePoint, makeView, regionView, wipeRect } from '../dist/night-lights.mjs';

const dataFile = name => new URL('../dist/data/' + name, import.meta.url);

test('both annual image crops align with the Atlas WGS84 bounds', async () => {
  const atlas = JSON.parse(await readFile(dataFile('atlas-states.json'), 'utf8'));
  const [west, south, east, north] = atlas.night_extent;
  assert.deepEqual(imagePoint(west, north), [0, 0]);
  const [width, height] = imagePoint(east, south);
  assert.ok(Math.abs(width - extent.width) < 0.000001);
  assert.equal(height, extent.height);
  for (const year of [2012, 2016]) {
    const png = await readFile(dataFile('atlas-night-' + year + '.png'));
    assert.equal(png.readUInt32BE(16), extent.width);
    assert.equal(png.readUInt32BE(20), extent.height);
    assert.equal(png.readUInt8(25), 0); // Grayscale PNG.
  }
});

test('the wipe follows the camera at every preset including both extremes', () => {
  for (const name of ['nigeria', 'delta', 'lagos', 'abuja']) {
    const view = regionView(name);
    assert.ok(view.x >= 0 && view.y >= 0);
    assert.ok(view.x + view.w <= extent.width && view.y + view.h <= extent.height);
    assert.deepEqual(wipeRect(view, 0), { x: view.x, y: view.y, width: 0, height: view.h });
    assert.deepEqual(wipeRect(view, 100), { x: view.x, y: view.y, width: view.w, height: view.h });
    assert.ok(Math.abs(wipeRect(view, 50).width - view.w / 2) < 1e-12);
  }
  assert.deepEqual(makeView(.1, -20, 900), regionView('nigeria'));
  const limit = makeView(12, 999, -1);
  assert.equal(limit.scale, 5);
  assert.equal(limit.y, 0);
  assert.equal(limit.x + limit.w, extent.width);
});

test('the boundary overlay is projected into the same image space', async () => {
  const geo = JSON.parse(await readFile(dataFile('atlas-boundaries.geojson'), 'utf8'));
  assert.equal(geo.features.length, 37);
  const path = boundaryPath(geo.features);
  assert.ok(path.length > 3000 && !path.includes('NaN'));
  const ring = [[2, 14], [3, 14], [3, 13], [2, 14]];
  assert.equal(boundaryPath([{ geometry: { type: 'Polygon', coordinates: [ring] } }]),
    'M0.00,0.00L37.50,0.00L37.50,37.50L0.00,0.00Z');
});
