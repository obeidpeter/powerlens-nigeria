import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {makeFinding, drawCard} from '../dist/atlas-finding.mjs';

const data = JSON.parse(readFileSync(new URL('../dist/data/atlas-states.json', import.meta.url), 'utf8'));
const atlas = readFileSync(new URL('../dist/atlas.js', import.meta.url), 'utf8');
const layerStart = atlas.indexOf('const percent = ');
const layerEnd = atlas.indexOf('\n};', layerStart) + 3;
const layers = runInNewContext(atlas.slice(layerStart, layerEnd) + '\nlayers');
const sources = new Map(data.sources.map(source => [source.id, source]));
const state = id => data.states.find(item => item.id === id);
const find = (left, right, id) => makeFinding({states:[left, right], layers, sources}, id, 'https://example.test');

test('published access difference, denominator, original and reproducible state pair', () => {
  const finding = find(state('lagos'), state('bayelsa'), 'member');
  assert.deepEqual(finding.rows.map(row => row.label), ['99.5%', '72.0%']);
  assert.match(finding.text, /2021 survey.*household members.*Lagos recorded 99.5% and Bayelsa recorded 72.0%.*27.5 percentage points/);
  assert.ok(finding.text.includes(sources.get('mics').url));
  assert.ok(finding.text.endsWith('/atlas-compare.html?state=lagos&peer=bayelsa#share-finding'));
  assert.equal(find(state('bayelsa'), state('lagos'), 'member').gapSentence, finding.gapSentence);
});

test('partial Borno sample cannot yield a statewide estimate or comparison gap on any MICS measure', () => {
  for (const id of ['member', 'grid', 'offgrid']) {
    const finding = find(state('borno'), state('lagos'), id);
    assert.equal(finding.rows[0].label, 'Partial sample');
    assert.equal(finding.rows[0].value, null);
    assert.equal(finding.gapSentence, '');
    assert.match(finding.text, /seven LGAs/);
    assert.doesNotMatch(finding.text, /percentage points/);
  }
});

test('nine-state pilot publications use the correct period, population, and source', () => {
  const covered = data.states.filter(s => s.pilot_supply_pct !== null);
  assert.equal(covered.length, 9);
  const feedback = find(covered[0], state('lagos'), 'receipt');
  assert.equal(feedback.rows[0].label, covered[0].pilot_supply_pct.toFixed(1) + '%');
  assert.equal(feedback.rows[1].label, 'Outside sample');
  assert.equal(feedback.gapSentence, '');
  assert.match(feedback.text, /19 April 2024 – 5 May 2024 survey.*of connected households.*previous 30 days/);
  assert.ok(feedback.text.includes(sources.get('pilot').url));
  assert.ok(feedback.text.includes('finding=receipt#share-finding'));
  assert.match(find(covered[0], covered[1], 'billing').text, /supplied households/);
  const neither = find(state('borno'), state('lagos'), 'pilot');
  assert.deepEqual(neither.rows.map(row => row.label), ['Outside sample', 'Outside sample']);
  assert.doesNotMatch(neither.text, /seven LGAs|percentage points/);
});

test('zero, equal estimates, and an unpublished measure stay distinct', () => {
  const a = {...state('lagos'), hh_offgrid_pct:0};
  const b = {...state('fct'), hh_offgrid_pct:0};
  assert.equal(find(a, b, 'offgrid').rows[0].label, '0.0%');
  assert.match(find(a, b, 'offgrid').text, /same published estimate/);
  assert.equal(find(a, {...b, hh_offgrid_pct:null}, 'offgrid').rows[1].label, 'Unavailable');
  const covered = data.states.find(s => s.pilot_grid_pct !== null);
  assert.equal(find(covered, {...covered, pilot_supply_pct:null}, 'receipt').rows[1].label, 'Unavailable');
});

test('the exported card carries original figures, survey qualification and citation', () => {
  const finding = find(state('borno'), state('fct'), 'member');
  const drawn = [];
  const ctx = {
    beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}, fillRect(){},
    createLinearGradient(){return {addColorStop(){}};},
    measureText(text){return {width:text.length * 12};},
    fillText(text,x,y){assert.ok(x >= 0 && x < 1080 && y >= 0 && y < 1060);drawn.push(text);}
  };
  drawCard(ctx, finding);
  const card = drawn.join(' ');
  assert.match(card, /Partial sample/);
  assert.match(card, /Federal Capital Territory/);
  assert.match(card, /seven LGAs/);
  assert.ok(card.includes(finding.rows[1].label));
  assert.ok(card.replaceAll(' ','').includes(finding.source.url));
  assert.doesNotMatch(card, /percentage points/);
});
