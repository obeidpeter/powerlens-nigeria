import test from 'node:test';
import assert from 'node:assert/strict';
import directory from '../dist/data/complaint-routes.mjs';
import {bandHours} from '../dist/service-bands.mjs';
import {compensationOrder, serviceRules} from '../dist/supply-rules.mjs';
import {serviceTerms, tariffDistributors} from '../dist/tariff-model.mjs';

const rules = (band, state = '', supplier = '') => serviceRules({band, state, supplier});
const text = result => [...result.paragraphs, ...result.after].map(item => item.text).concat(result.points).join(' ');
const sources = result => [...result.paragraphs, ...result.after].filter(item => item.source).map(item => item.source.url);

test('the band minimum is stated before a place is chosen', () => {
  assert.deepEqual(rules('').paragraphs.map(item => item.text), ['Choose the band on your bill to see what it commits your supplier to.']);
  for (const [band, hours] of Object.entries(bandHours)) {
    const result = rules(band);
    assert.match(result.paragraphs[0].text, new RegExp('^Band ' + band + ' is a commitment of at least ' + hours + ' hours of supply a day\\.'));
    assert.match(result.paragraphs[0].text, /A 20, B 16, C 12, D 8, E 4\.$/);
    assert.equal(result.paragraphs[1].text, 'Choose your state and supplier to see whose rules apply.');
    assert.deepEqual([result.points, result.after, result.links], [[], [], []]);
  }
});

test('a Band A customer sees the duties the order places on the supplier, each with its page', () => {
  const kano = rules('A', 'kano', 'kano');
  assert.equal(kano.points.length, 4);
  assert.match(kano.points[0], /^KEDCO must publish on its website, by 10 am each day, the average daily hours of supply on every Band A feeder over the last seven days\.$/);
  assert.match(kano.points[1], /two days in a row, it must publish the reasons by 10 am the next day/);
  assert.equal(kano.points[2], 'If it misses them seven days in a row, the order says the feeder is automatically downgraded to the level of supply recorded.');
  assert.match(kano.points[3], /^In this order NERC told KEDCO to compensate customers on named Band A feeders that averaged more than 18 but less than 20 hours a day from 1 to 21 November 2026\.$/);
  const file = 'https://nerc.gov.ng/wp-content/uploads/2026/12/KEDCO_HOLDCO_YSS_December_2026_130.pdf';
  assert.deepEqual(sources(kano), [file + '#page=10', file + '#page=8', compensationOrder + '#page=3', file + '#page=11']);
  assert.deepEqual(kano.links.map(link => link[0]), ['December 2026 NERC order NERC/2026/130, paragraphs 18 to 20', 'KEDCO prices by band', 'Regulator and complaint route for Kano']);
  assert.deepEqual(kano.links.map(link => link[1]), [file + '#page=8', '/distributors/kano.html#tariffs', '/regulators.html#kano']);
  assert.equal(kano.checked, '2026-12-03');
  assert.match(text(kano), /Compare your average for the month with the 20-hour minimum before you rely on a single day\./);
});

test('what NERC ordered in December differs by company and is never borrowed from another', () => {
  const counts = Object.fromEntries(tariffDistributors().map(({key, states}) => [key, rules('A', states[0], key).points.length]));
  assert.deepEqual(counts, {abuja:4, benin:4, eko:3, enugu:5, ibadan:4, ikeja:4, jos:5, kaduna:3, kano:4, 'port-harcourt':4, yola:4});
  const kaduna = rules('A', 'kaduna', 'kaduna');
  assert.ok(kaduna.points.every(point => !/compensate/.test(point)), 'the December order for Kaduna directs no compensation');
  assert.equal(kaduna.links[0][0], 'December 2026 NERC order NERC/2026/129, paragraphs 18 and 19');
  assert.match(rules('A', 'plateau', 'jos').points[4], /^NERC also told JED to downgrade other named Band A feeders and compensate their customers\.$/);
  for (const {key, code, states} of tariffDistributors()) {
    const result = rules('A', states[0], key);
    assert.ok(result.points.every(point => !/[A-Z]{2,6}/.test(point.replace(/NERC/g, '').replaceAll(code, '').replace('Band A', ''))), key);
    assert.ok(sources(result).every(url => url.startsWith(serviceTerms(key).url + '#page=') || url === compensationOrder + '#page=3'), key);
  }
});

test('what a customer can claim is quoted from NERC’s compensation order, and Band E is told it has none', () => {
  assert.match(compensationOrder, /^https:\/\/nerc\.gov\.ng\/wp-content\/uploads\/2023\/05\/Order%20on%20Migration%20of%20Customers%20and%20Compensation/);
  for (const band of ['A', 'B', 'C', 'D']) {
    const claim = rules(band, 'kano', 'kano').after[0];
    assert.match(claim.text, /^NERC’s Order NERC\/2023\/003 says customers on a feeder in Bands A to D “shall be compensated” where the feeder “has failed to meet up to 90% of the committed service levels within one \(1\) month”\./);
    assert.match(claim.text, /A prepaid customer is to receive a token for units of energy, .+ A postpaid customer’s bill is to be issued at the tariff for the service actually received\./);
    assert.match(claim.text, /so ask KEDCO in writing whether your feeder qualified\.$/);
    assert.deepEqual(claim.source, {label:'Order NERC/2023/003, section 6, page 3', url:compensationOrder + '#page=3'});
  }
  assert.equal(rules('E', 'kano', 'kano').after[0].text, 'NERC’s Order NERC/2023/003 sets compensation for feeders in Bands A to D that miss their committed hours. It sets none for Band E.');
  for (const [state, supplier] of [['lagos', 'eko'], ['enugu', 'enugu'], ['abia', 'aba-power']]) assert.doesNotMatch(text(rules('A', state, supplier)), /2023\/003/, state);
});

test('lower bands are told the Band A duties do not extend to them', () => {
  for (const band of ['B', 'C', 'D', 'E']) {
    const result = rules(band, 'adamawa', 'yola');
    assert.deepEqual(result.points, []);
    assert.match(text(result), new RegExp('written for Band A feeders only\\. For Band ' + band + ' it states the committed hours and adds no step of its own\\.'));
    assert.match(text(result), new RegExp('the ' + bandHours[band] + '-hour minimum'));
    assert.equal(result.links[0][0], 'December 2026 NERC order NERC/2026/132, paragraphs 18 and 19');
  }
});

test('a state with its own regulator is flagged, and a state the order leaves out gets no NERC rules', () => {
  const ogun = rules('A', 'ogun', 'eko');
  assert.match(ogun.after.at(-1).text, /^NERC’s tariff order names Ogun\. NERC’s records also show Ogun State Electricity Regulatory Commission has regulated electricity there since 23 June 2025\. A state regulator can set its own service rules\. Ask EKEDP which order sets the hours for your feeder\.$/);
  assert.match(rules('B', 'akwa-ibom', 'port-harcourt').after.at(-1).text, /^NERC’s tariff order names Akwa Ibom\. NERC has ordered the transfer of oversight there to .+\. Ask PHED which order sets the hours for your feeder\.$/);
  assert.ok(rules('A', 'kano', 'kano').after.every(item => !/regulated electricity there/.test(item.text)));
  for (const [state, supplier] of [['lagos', 'eko'], ['lagos', 'ikeja'], ['enugu', 'enugu'], ['enugu', ''], ['abia', 'aba-power'], ['kogi', 'abuja'], ['lagos', 'other']]) {
    const result = rules('A', state, supplier), place = directory.states[state];
    assert.deepEqual(result.points, [], state);
    assert.deepEqual(sources(result), []);
    assert.ok(text(result).includes('NERC’s tariff orders do not cover this supplier’s customers in ' + place.name + '. ' + place.regulator + ' is the regulator there'), state + ' ' + supplier);
    assert.deepEqual(result.links, [['Regulator and complaint route for ' + place.name, '/regulators.html#' + state]]);
  }
  assert.match(text(rules('A', 'kaduna', 'other')), /PowerLens holds no NERC tariff order for this supplier in Kaduna\./);
});

test('the supplier is asked for only where more than one company serves the state', () => {
  assert.match(text(rules('A', 'ogun')), /Choose the supplier on your bill\. More than one company supplies Ogun/);
  assert.equal(rules('A', 'kano').points.length, 4, 'Kano has one supplier, so its order applies without asking');
});

test('the Enugu order’s missing feeder list is stated instead of linked', () => {
  const ebonyi = rules('B', 'ebonyi', 'enugu');
  assert.match(text(ebonyi), /Pages 10 to 19 of the file NERC published for this order are the appendices of the Benin order\. The file holds no Enugu feeder list\. Ask EEDC for the band and minimum hours of your feeder\./);
  assert.ok(sources(ebonyi).every(url => !/#page=1[1-9]$/.test(url)));
});

test('every place, supplier and band yields complete sentences', () => {
  for (const [state, place] of Object.entries(directory.states)) {
    for (const supplier of ['', ...place.suppliers, 'other']) {
      for (const band of Object.keys(bandHours)) {
        const result = rules(band, state, supplier), all = text(result) + ' ' + result.links.flat().join(' ');
        assert.ok(result.paragraphs.length >= 2, state + ' ' + supplier);
        assert.doesNotMatch(all, /undefined|null|NaN|\[object/);
        assert.ok(result.links.every(([label, url]) => label && /^(https:\/\/nerc\.gov\.ng\/|\/)/.test(url)));
      }
    }
  }
});
