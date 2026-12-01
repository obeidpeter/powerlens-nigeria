import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import { chartCsv, chartPath, chartSelection, scaleMaximum, visiblePoints } from '../dist/chart-view.mjs';

const archive = new URL('../dist/data/chart-editions/', import.meta.url);
// Keep testing the edition that readers could share, including after future data refreshes.
const revision = '74c2a211e55df7b88a97';
const edition = JSON.parse(readFileSync(new URL(revision + '.json', archive)));
edition.revision = revision;
edition.sourcesById = new Map(edition.sources.map(s => [s.id, s]));
const byId = new Map(edition.series.map(s => [s.id, s]));

test('a shared chart pins the revision, series and eight-period window', () => {
  const target = new URL(chartPath('/chart.html', 'access', 'recent', revision), 'https://example.org');
  const selection = chartSelection(edition, target.searchParams, 'all');
  assert.equal(target.searchParams.get('edition'), revision);
  assert.equal(selection.series.id, 'access');
  assert.equal(selection.range, 'recent');
  const rows = visiblePoints(selection.series, selection.range);
  assert.equal(rows.length, 8);
  assert.equal(rows.at(-1).value / scaleMaximum(selection.series), .625);
  const csv = chartCsv(edition, selection.series, rows);
  assert.equal(csv.trimEnd().split('\r\n').length, 9);
  assert.ok(csv.includes(edition.sourcesById.get('wdi-access').url));
});

test('invalid series and range offer recovery; old standalone links show all periods', () => {
  assert.ok(chartSelection(edition, new URLSearchParams('series=bogus'), 'all').error);
  assert.ok(chartSelection(edition, new URLSearchParams('series=access&range=bogus'), 'all').error);
  assert.equal(chartSelection(edition, new URLSearchParams('series=rural'), 'all').range, 'all');
  assert.equal(chartSelection(edition, new URLSearchParams(), 'recent').range, 'recent');
});

test('July generation and availability stay missing in the export while July and August meters have official values', () => {
  for (const id of ['generation-month', 'available-month']) {
    const series = byId.get(id);
    const gap = series.points.find(p => p.period === '2026-07');
    assert.equal(gap.value, null);
    assert.match(chartCsv(edition, series, [gap]), /"2026-07","","MW","No verified observation"/);
  }
  const metering = byId.get('metering');
  const two = metering.points.filter(p => p.sourceId === 'meter-aug');
  assert.deepEqual(two.map(p => p.value), [62.37,63.10]);
  assert.ok(chartCsv(edition, metering, two).includes('"63.10","%"'));
});
