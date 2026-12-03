import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialTarget, planWindow, requiredHours} from '../dist/service-window-model.mjs';
import {compare} from '../dist/market-options-model.mjs';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' differs from ' + b);

test('counts shift hours only, with midnight exclusive and equal endpoints covering 24 hours', () => {
  assert.deepEqual(requiredHours(23, 0), [23]);
  assert.deepEqual(requiredHours(22, 2), [22, 23, 0, 1]);
  assert.deepEqual(requiredHours(17, 17), [...Array(7).keys()].map(i => i + 17).concat([...Array(17).keys()]));
  const {hours, load, energy, results} = planWindow(initialTarget);
  assert.equal(hours.length, 4);
  near(load, 1.95);
  near(energy, 7.8);
  for (const result of Object.values(results)) {
    assert.equal(result.full + result.partial + result.off, hours.length);
    near(result.missing + result.supplied, energy);
  }
});

test('wraps grid availability independently of the requested shift and prices only delivered energy', () => {
  const target = {...initialTarget, from: 22, until: 2};
  const {results} = planWindow(target, {start: 23, duration: 2, upgrade: 0, tariff: 215, generator: 1});
  assert.deepEqual(results.grid.rows.map(row => row.condition), ['off', 'full', 'full', 'off']);
  near(results.grid.dailyCost, 2 * 1.95 * 215);
  assert.equal(results.diesel.full, 0);
  assert.equal(results.diesel.partial, 4);
  near(results.diesel.missing, 3.8);
});

test('night shift uses energy charged in daylight and meets settled battery continuity', () => {
  const target = {from: 23, until: 1, equipment: ['fish']};
  const {solar} = planWindow(target).results;
  assert.equal(solar.full, 2);
  near(solar.rows[0].charge, solar.rows[1].opening);
  near(solar.rows[0].sun + solar.rows[1].sun, 0);
  for (const settings of [{panels: 0}, {storage: 0}, {power: 0}, {sun: 0}]) {
    assert.equal(planWindow(target, settings).results.solar.off, 2);
  }
});

test('a 24-hour constant load agrees with the original dispatch and cost calculations', () => {
  const schedule = Array.from({length: 24}, () => ({fish: 0.75}));
  const original = compare({}, schedule);
  const {results} = planWindow({from: 7, until: 7, equipment: ['fish']});
  for (const [id, day] of Object.entries(original)) {
    assert.equal(results[id].full, day.full);
    near(results[id].dailyCost, day.market / 365);
    near(results[id].supplied, day.energy);
  }
  const empty = planWindow(initialTarget, {duration: 0, generator: 0, panels: 0});
  for (const result of Object.values(empty.results)) assert.equal(result.off, 4);
});

test('invalid targets and profiles cannot silently produce a favourable comparison', () => {
  for (const value of [-1, 24, 2.5, NaN]) assert.throws(() => requiredHours(value, 8), RangeError);
  for (const equipment of [[], ['desk'], ['fish', 'fish']]) {
    assert.throws(() => planWindow({...initialTarget, equipment}), RangeError);
  }
  for (const row of [{fish: Infinity}, {fish: -1}, {ice: '1.65'}, {desk: 0.5}, null]) {
    assert.throws(() => compare({}, Array(24).fill(row)), RangeError);
  }
  assert.throws(() => compare({}, Array(23).fill({})), RangeError);
});

test('both Solutions entry points expose the planner and its script exists', () => {
  for (const page of ['solutions', 'market-power-options']) {
    assert.match(readFileSync(new URL('../dist/' + page + '.html', import.meta.url), 'utf8'), /href="\/service-window\.html"/);
  }
  const page = readFileSync(new URL('../dist/service-window.html', import.meta.url), 'utf8');
  assert.match(page, /src="\/service-window-ui\.mjs"/);
  const fallback = page.match(/<noscript>(.*?)<\/noscript>/s)[1];
  const money = new Intl.NumberFormat('en-NG', {style: 'currency', currency: 'NGN', maximumFractionDigits: 0});
  const {energy, results} = planWindow(initialTarget);
  assert.ok(fallback.includes(energy + ' kWh'));
  for (const result of Object.values(results).filter(r=>r.dailyCost !== null)) assert.ok(fallback.includes(money.format(result.dailyCost)));
});

test('any edit hides handoff actions and a valid recomparison creates updated links', async () => {
  class TestNode extends EventTarget {
    hidden = true;
    children = [];
    value = '';
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    add(option) { this.append(option); }
    setAttribute() {}
    setCustomValidity() {}
    get valueAsNumber() { return Number(this.value); }
  }
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id,new TestNode());
    return nodes.get(id);
  };
  const form = get('window-form');
  form.elements = {namedItem:get};
  const previousDocument = globalThis.document, previousOption = globalThis.Option;
  globalThis.document = {querySelector:() => form, getElementById:get, createElement:() => new TestNode()};
  globalThis.Option = class {};
  try {
    await import('../dist/service-window-ui.mjs');
    const results = get('window-results'), gridLink = () => get('window-options').children[0].children.at(-1).href;
    assert.equal(results.hidden,false);
    assert.match(gridLink(),/from=18&until=22/);
    assert.match(get('window-quotes').href,/from=18&until=22&equipment=fish%2Cstalls/);
    get('from').value = 20;
    form.dispatchEvent(new Event('input'));
    assert.equal(results.hidden,true);
    form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(results.hidden,false);
    assert.match(gridLink(),/from=20&until=22/);
    get('until').value = 23;
    form.dispatchEvent(new Event('change'));
    assert.equal(results.hidden,true);
    form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(results.hidden,false);
    assert.match(gridLink(),/from=20&until=23/);
    assert.match(get('window-quotes').href,/from=20&until=23/);
  } finally {
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
    if (previousOption === undefined) delete globalThis.Option; else globalThis.Option = previousOption;
  }
});
