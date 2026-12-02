import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL('../dist/' + name, import.meta.url), 'utf8');
const register = JSON.parse(read('data/intelligence/figure-revisions.json'));
const page = read('figure-revisions.html');
const csv = read('data/intelligence/figure-revisions.csv');
const records = register.records;

test('each published comparison retains its period, basis, precision and dated original pages', () => {
  assert.equal(new Set(records.map(row => row.id)).size, records.length);
  for (const row of records) {
    assert.ok(register.periods[row.period] && row.unit && row.geography && row.basis);
    const publications = [row.earlier, row.later].map(({source, value}) => {
      const loc = register.locators[source];
      const edition = register.editions[loc.edition];
      assert.ok(Number.isFinite(Number(value)) && value !== '');
      assert.match(edition.url, /^https:\/\/nerc\.gov\.ng\/.+\.pdf$/);
      assert.ok(Number.isInteger(loc.page) && loc.page > 0);
      assert.ok(page.includes(edition.url + '#page=' + loc.page));
      assert.ok(csv.includes(edition.url + '#page=' + loc.page));
      return edition;
    });
    assert.ok(publications[0].published < publications[1].published);
    assert.ok(page.includes('id="' + row.id + '"') && csv.includes(row.id));
    if (row.status === 'revised') assert.notEqual(Number(row.earlier.value), Number(row.later.value));
    if (row.status === 'unchanged') assert.equal(row.earlier.value, row.later.value);
    if (row.status === 'rounded') {
      assert.equal(Math.round(Number(row.earlier.value)), Number(row.later.value));
      assert.notEqual(row.earlier.value, row.later.value);
    }
  }
});

test('Q1 meter revisions reconcile and remain separate from Q2 deployments', () => {
  const changed = id => {
    const row = records.find(item => item.id === id + '-metering-2026-q1');
    return Number(row.later.value) - Number(row.earlier.value);
  };
  assert.equal(changed('national'), 69490);
  assert.equal(changed('ibadan') + changed('kano'), changed('national'));
  assert.match(page, /350,270 customers metered in April–June 2026/);
});

function start() {
  const listeners = {}, windowListeners = {}, message = {};
  const form = {elements: {period: {value: ''}, status: {value: ''}},
    addEventListener(type, cb) { listeners[type] = cb; },
    reset() { this.elements.period.value = ''; this.elements.status.value = ''; listeners.reset(); }};
  const cards = records.map(row => ({id:row.id, dataset:{period:row.period,status:row.status}, scrollIntoView() {}}));
  const location = {hash: ''};
  runInNewContext(read('figure-revisions.mjs'), {
    document: {querySelector: () => form, querySelectorAll: () => cards, getElementById: () => message},
    location, window: {addEventListener(type, cb) {windowListeners[type] = cb;}}, queueMicrotask
  });
  return {form,cards,listeners,windowListeners,location,message};
}

test('reader can filter, recover from an empty result and open a direct comparison link', async () => {
  const {form,cards,listeners,windowListeners,location,message} = start();
  assert.equal(form.hidden, false);
  form.elements.period.value = '2026-Q1'; form.elements.status.value = 'revised';
  listeners.change();
  assert.equal(cards.filter(row => !row.hidden).length, 3);
  assert.equal(message.textContent, '3 comparisons');
  form.elements.period.value = '2026-Q2'; listeners.change();
  assert.match(message.textContent, /No reviewed comparison/);
  location.hash = '#ibadan-billed-energy-2025-q4';
  windowListeners.hashchange();
  await Promise.resolve();
  const opened = cards.find(row => row.id === location.hash.slice(1));
  assert.ok(opened.open && !opened.hidden);
  assert.equal(cards.filter(row => !row.hidden).length, records.length);
});
