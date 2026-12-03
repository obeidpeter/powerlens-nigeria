import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import data from '../dist/data/tariffs.mjs';
import directory from '../dist/data/complaint-routes.mjs';
import {currentTariff, gapReason, orderNames, regulatedSince, regulatorCaution, tariffDistributors, tariffPeriod, tariffsReviewed} from '../dist/tariff-model.mjs';
import {checkReceipt, example, providerQuestion, receiptGuidance, receiptVerdict, supportsReceiptOrder} from '../dist/receipt-check-model.mjs';

const source = JSON.parse(readFileSync(new URL('../research/tariff-orders.json', import.meta.url), 'utf8'));
const printed = (key, month, label) => {
  const order = source.distributors.find(row => row.key === key).orders.find(item => item.month === month);
  return order.table.rows.find(row => row[0] === label)?.[1].map(Number);
};

test('eleven distributors each carry a July and a December 2026 table', () => {
  const rows = tariffDistributors();
  assert.deepEqual(rows.map(row => row.key), ['abuja','benin','eko','enugu','ibadan','ikeja','jos','kaduna','kano','port-harcourt','yola']);
  assert.equal(tariffsReviewed, source.reviewed);
  for (const row of rows) {
    assert.ok(Object.hasOwn(directory.suppliers, row.key), row.key + ' is a supplier in the complaint directory');
    assert.deepEqual(data.distributors[row.key].orders.map(order => order.month), ['2026-07','2026-12']);
    for (const state of row.states) assert.ok(directory.states[state].suppliers.includes(row.key), row.key + ' serves ' + state);
  }
});

test('the price in force is the last column of the December order, as printed', () => {
  for (const {key} of tariffDistributors()) {
    const now = currentTariff(key);
    assert.equal(now.month, '2026-12');
    assert.match(now.label, /^December 2026 NERC order .+, Table 3$/);
    assert.match(now.source, /^https:\/\/nerc\.gov\.ng\/wp-content\/uploads\/2026\/12\/.+\.pdf#page=7$/);
    for (const band of 'ABCDE') {
      const row = printed(key, '2026-12', band + ' – Non-MD');
      assert.equal(now.rates[band], row ? row.at(-1) : null, key + ' Band ' + band);
    }
    assert.deepEqual(tariffPeriod(key, '2026-12-03').rates, now.rates);
  }
  assert.deepEqual(currentTariff('kano').rates, {A:209.5, B:65.29, C:47.57, D:32.02, E:31.88});
  assert.equal(currentTariff('aba-power'), null);
});

test('each order month uses its own order and other months need the two tables to agree', () => {
  const july = tariffPeriod('abuja', '2026-07-15'), december = tariffPeriod('abuja', '2026-12-01');
  assert.match(july.label, /^July 2026 NERC order NERC\/2026\/063, Table 3$/);
  assert.equal(july.rates.E, 33.95);
  assert.equal(december.rates.E, 32.88);
  // The two orders print different Band E prices for Abuja, so months between and before them stay open.
  for (const date of ['2025-03-10', '2026-06-30', '2026-08-01', '2026-11-30']) {
    const row = tariffPeriod('abuja', date);
    assert.match(row.label, /^December 2026 NERC order NERC\/2026\/122, historical Table 3$/);
    assert.equal(row.rates.E, null, date);
    assert.equal(row.gaps.E, 'unsettled');
    assert.deepEqual([row.rates.A, row.rates.B, row.rates.C, row.rates.D], [209.5, 63.35, 51.79, 33.95]);
  }
  assert.equal(tariffPeriod('abuja', '2024-05-20').rates.A, 206.8);
  assert.equal(tariffPeriod('abuja', '2024-05-20').rates.E, 33.95);
  assert.equal(tariffPeriod('abuja', '2024-03-31'), null);
  assert.equal(tariffPeriod('abuja', '2027-01-01'), null);
  assert.equal(tariffPeriod('abuja', '12 July 2026'), null);
});

test('months the period headings leave open are not filled in', () => {
  // Ibadan and Kano: the December table has no column for July 2024.
  for (const key of ['ibadan', 'kano']) {
    assert.equal(tariffPeriod(key, '2024-07-15'), null);
    assert.equal(tariffPeriod(key, '2024-06-30').rates.A, 206.8);
    assert.equal(tariffPeriod(key, '2024-08-01').rates.A, 209.5);
  }
  // Ikeja: the two orders place July 2024 in different Band A columns.
  const ikeja = tariffPeriod('ikeja', '2024-07-15');
  assert.equal(ikeja.rates.A, null);
  assert.equal(ikeja.gaps.A, 'unsettled');
  assert.equal(ikeja.rates.B, 62.48);
  // Yola: neither order prints Band E rows.
  for (const date of ['2024-04-01', '2026-07-01', '2026-12-31']) {
    const yola = tariffPeriod('yola', date);
    assert.equal(yola.rates.E, null);
    assert.equal(yola.gaps.E, 'absent');
    assert.equal(yola.rates.D, 50.01);
  }
  assert.match(gapReason(tariffPeriod('yola', '2026-12-01'), 'E'), /^NERC’s table for YEDC prints no Band E price$/);
  assert.match(gapReason(ikeja, 'A'), /^The NERC tables read for IE do not settle the Band A price for this month$/);
});

test('a published rate is offered only where the order names the state', () => {
  const named = {abuja:['fct','nasarawa'], benin:['edo','delta'], eko:['ogun'], enugu:['abia','anambra','ebonyi'], ibadan:['kwara','ogun','osun','oyo'],
    ikeja:['ogun'], jos:['bauchi','benue','gombe','plateau'], kaduna:['kaduna','kebbi','sokoto','zamfara'], kano:['jigawa','kano','katsina'],
    'port-harcourt':['akwa-ibom','bayelsa','cross-river','rivers'], yola:['adamawa','borno','taraba','yobe']};
  for (const [key, states] of Object.entries(named)) {
    assert.deepEqual([...data.distributors[key].states].sort(), [...states].sort(), key);
    for (const state of Object.keys(directory.states)) {
      assert.equal(orderNames(state, key), states.includes(state), key + ' in ' + state);
      assert.equal(supportsReceiptOrder(state, key), states.includes(state));
    }
  }
  for (const [state, supplier] of [['lagos','eko'], ['lagos','ikeja'], ['enugu','enugu'], ['imo','enugu'], ['kogi','abuja'], ['niger','ibadan'], ['ekiti','benin'], ['abia','aba-power'], ['kano','other'], ['kano',''], ['constructor','kano'], ['kano','constructor']]) {
    assert.equal(orderNames(state, supplier), false, state + ' ' + supplier);
  }
});

test('a state with its own regulator is flagged beside the NERC price', () => {
  const stateRun = Object.entries(directory.states).filter(([, place]) => place.scope === 'state').map(([key]) => key);
  const cautioned = [];
  for (const {key, code, states} of tariffDistributors()) {
    for (const state of states) {
      const text = regulatorCaution(state, key), place = directory.states[state];
      if (place.scope === 'federal') assert.equal(text, '', state);
      else {
        cautioned.push(state);
        assert.ok(text.includes(place.name) && text.includes(place.regulator) && text.includes('Ask ' + code + ' which tariff order it applied.'), text);
      }
    }
  }
  assert.deepEqual([...new Set(cautioned)].sort(), ['abia','akwa-ibom','anambra','bayelsa','edo','gombe','nasarawa','ogun','oyo','plateau']);
  assert.ok(cautioned.every(state => stateRun.includes(state) || directory.states[state].scope === 'transition'));
  assert.match(regulatorCaution('nasarawa', 'abuja'), /has regulated electricity there since 3 February 2026\. A state regulator can approve a different price\./);
  assert.match(regulatorCaution('gombe', 'jos'), /since 30 June 2026 or earlier\./);
  assert.match(regulatorCaution('akwa-ibom', 'port-harcourt'), /NERC has ordered the transfer of oversight there to Akwa Ibom State Electricity Regulatory Commission\./);
  assert.equal(regulatorCaution('lagos', 'eko'), '');
  assert.equal(regulatedSince(directory.states.fct), '');
  for (const key of stateRun) assert.match(regulatedSince(directory.states[key]), /^since \d{1,2} [A-Z][a-z]+ 20\d\d( or earlier)?$/, key);
});

const receipt = changes => checkReceipt({...example, ...changes});

test('a Kano receipt reconciles against the KEDCO table and names KEDCO in every message', () => {
  // ₦10,000 less ₦697.67 VAT leaves ₦9,302.33. At ₦65.29 that buys 142.48 kWh.
  const base = {state:'kano', supplier:'kano', date:'2026-12-02', band:'B', paid:'10000.00', vat:'697.67', recovery:'0', other:'0'};
  const fair = receipt({...base, units:'142.48'});
  assert.equal(fair.rate, 65.29);
  assert.equal(fair.status, 'aligned');
  assert.equal(fair.caution, '');
  assert.equal(fair.basis, 'December 2026 NERC order NERC/2026/130, Table 3, Band B non-MD');
  assert.match(receiptVerdict(fair), /^Units match the approved KEDCO rate/);
  const short = receipt({...base, units:'120.00'});
  assert.equal(short.status, 'difference');
  assert.match(receiptVerdict(short), /fall short by 22\.47\d* kWh using the approved KEDCO rate\./);
  assert.match(providerQuestion(short), /from Kano DisCo in Kano/);
  assert.doesNotMatch(providerQuestion(short) + receiptVerdict(short), /AEDC|Abuja/);
  const earlier = receipt({...base, date:'2025-02-14', units:'142.48'});
  assert.equal(earlier.basis, 'December 2026 NERC order NERC/2026/130, historical Table 3, Band B non-MD');
  assert.equal(earlier.status, 'aligned');
});

test('receipts outside the tables are never given an approved rate', () => {
  for (const changes of [{state:'lagos', supplier:'eko'}, {state:'enugu', supplier:'enugu'}, {state:'kano', supplier:'kano', date:'2027-02-01'}, {state:'oyo', supplier:'ibadan', date:'2024-07-10'}]) {
    const r = receipt({date:'2026-12-02', band:'B', ...changes});
    assert.equal(r.reference, null);
    assert.equal(r.rate, null);
    assert.equal(r.status, 'unknown');
    assert.equal(r.caution, '');
    assert.match(receiptVerdict(r), /no verified tariff here/);
  }
});

test('an open band is explained and the supplier is named', () => {
  const yola = receipt({state:'adamawa', supplier:'yola', date:'2026-12-02', band:'E'});
  assert.equal(yola.status, 'unknown');
  assert.equal(receiptVerdict(yola), 'Cannot check the units at an approved rate. NERC’s table for YEDC prints no Band E price. Use the price printed on your receipt or ask YEDC to confirm it.');
  assert.ok(receiptGuidance(yola)[0].startsWith('NERC’s table for YEDC prints no Band E price. Ask YEDC for the rate and VAT treatment that applied on 2026-12-02.'));
  const abuja = receipt({date:'2026-10-20', band:'E'});
  assert.equal(abuja.status, 'unknown');
  assert.match(receiptVerdict(abuja), /The NERC tables read for AEDC do not settle the Band E price for this month\. .+ ask AEDC to confirm it\./);
  assert.equal(receipt({date:'2026-12-01', band:'E'}).rate, 32.88);
});

test('a receipt from a state with its own regulator carries the caution into the question', () => {
  const ogun = receipt({state:'ogun', supplier:'eko', date:'2026-12-02', band:'C'});
  assert.equal(ogun.rate, 48.53);
  assert.match(ogun.caution, /^NERC’s tariff order names Ogun\. NERC’s records also show Ogun State Electricity Regulatory Commission has regulated electricity there since 23 June 2025\./);
  assert.match(providerQuestion(ogun), /Please also confirm which regulator’s tariff order you applied\./);
  const nasarawa = receipt({state:'nasarawa'});
  assert.equal(nasarawa.status, 'aligned');
  assert.match(nasarawa.caution, /Nasarawa State Electricity Regulatory Commission/);
  assert.equal(receipt({}).caution, '');
  assert.doesNotMatch(providerQuestion(receipt({})), /which regulator/);
});
