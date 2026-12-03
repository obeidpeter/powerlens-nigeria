import test from 'node:test';
import assert from 'node:assert/strict';
import caps from '../dist/data/energy-caps.mjs';
import directory from '../dist/data/complaint-routes.mjs';
import {takeReceiptDraft, draftOrigin} from '../dist/complaint-record-model.mjs';
import {capMonth, consumedMonth, capFile, businessUnits, findFeeders, feederById, appliedSupplier, capCoverage, checkBill, verdict, sourceLine,
  complaintQuestion, summaryText} from '../dist/estimated-bill-model.mjs';

const one = (supplier, query, unit) => findFeeders(supplier, {query}).rows.find(row => row.unit === unit);
const kukwaba = one('abuja', 'kukwaba l36', 'GARKI');
const tukuntawa = one('kano', 'tukuntawa', 'KANO INDUSTRIAL');

test('the caps are the eleven December files, each row kept', () => {
  assert.equal(capMonth, 'December 2026');
  assert.equal(consumedMonth, 'November 2026');
  const counts = Object.fromEntries(Object.keys(caps.files).map(key => [key, capFile(key).rows]));
  assert.deepEqual(counts, {abuja:642, benin:243, eko:17, enugu:17, ibadan:509, ikeja:34, jos:98, kaduna:206, kano:158, 'port-harcourt':236, yola:149});
  for (const [key, file] of Object.entries(caps.files)) {
    const listed = file.groups.reduce((sum, [, , feeders]) => sum + feeders.reduce((rows, row) => rows + row.length - 2, 0), 0);
    assert.equal(listed, file.rows, key);
    assert.equal(findFeeders(key, {}, 1e6).total, file.groups.reduce((sum, group) => sum + group[2].length, 0));
    assert.match(capFile(key).url, /^https:\/\/nerc\.gov\.ng\/wp-content\/uploads\/2026\/12\/[A-Z]+-Monthly-Energy-Cap-December-2026\.pdf$/);
  }
  assert.equal(capFile('aba-power'), null);
  assert.equal(capFile('toString'), null);
  assert.deepEqual(capFile('abuja').states, ['the FCT', 'Nasarawa']);
});

test('a feeder is found by any part of its name, whatever the spacing or punctuation', () => {
  assert.equal(tukuntawa.caps.join(), '175');
  assert.deepEqual([tukuntawa.feeder, tukuntawa.state, tukuntawa.page], ['11 KV TUKUNTAWA', 'Kano', 2]);
  assert.deepEqual(findFeeders('kano', {query:'11kv tukuntawa'}).rows.map(row => row.id), [tukuntawa.id]);
  assert.deepEqual(findFeeders('kano', {query:'  TUKUNTAWA 11 '}).rows.map(row => row.id), [tukuntawa.id]);
  assert.equal(findFeeders('abuja', {query:'life camp'}).total, findFeeders('abuja', {query:'lifecamp'}).total);
  assert.ok(findFeeders('abuja', {query:'lifecamp'}).total > 0);
  assert.equal(findFeeders('kano', {query:'no such feeder'}).total, 0);
  assert.deepEqual(findFeeders('aba-power', {query:'a'}), {total:0, rows:[]});
  const all = findFeeders('abuja', {}, 5);
  assert.equal(all.rows.length, 5);
  assert.ok(all.total > 500);
});

test('a business unit lists its own feeders and the state NERC prints beside it', () => {
  const units = businessUnits('abuja');
  const garki = units.find(row => row.unit === 'GARKI');
  assert.equal(garki.state, 'FCT');
  const inGarki = findFeeders('abuja', {unit:garki.id}, 1e6);
  assert.equal(inGarki.total, garki.feeders);
  assert.ok(inGarki.rows.every(row => row.unit === 'GARKI'));
  assert.deepEqual(feederById('abuja', kukwaba.id), kukwaba);
  for (const id of ['', 'x', '999:0', '0:999', '-1:0', '1.5:0']) assert.equal(feederById('abuja', id), null, id);
  assert.equal(feederById('other', '0:0'), null);
  assert.deepEqual(businessUnits('ikeja').map(row => [row.unit, row.state]), [['ABULE-EGBA BU', 'Ogun']]);
  assert.deepEqual(businessUnits('other'), []);
  assert.ok(businessUnits('port-harcourt').some(row => row.state === 'Akwa Ibom'));
});

test('a feeder NERC lists twice keeps both caps, and a repeated row counts once', () => {
  assert.deepEqual([kukwaba.caps, kukwaba.listings], [[257, 598], 2]);
  const repeated = feederById('abuja', '0:2');
  assert.deepEqual([repeated.feeder, repeated.caps, repeated.listings], ['GW_L35_L4_FD2', [118], 2]);
  let different = 0;
  for (const key of Object.keys(caps.files)) different += findFeeders(key, {}, 1e6).rows.filter(row => row.caps.length > 1).length;
  assert.equal(different, 50);
});

test('the bill is judged against the cap for the month', () => {
  const within = checkBill({feeder:tukuntawa, kwh:'175', rate:''});
  assert.deepEqual([within.status, within.least, within.most, within.leastValue], ['within', 0, 0, null]);
  assert.equal(verdict(within, tukuntawa).headline, 'Within the cap');
  assert.equal(complaintQuestion(within, tukuntawa, 'kano'), '');
  const above = checkBill({feeder:tukuntawa, kwh:'1,230.5', rate:'65.29'});
  assert.deepEqual([above.status, above.billed, above.least, above.most, above.leastValue], ['above', 1230.5, 1055.5, 1055.5, 68913.6]);
  const words = verdict(above, tukuntawa);
  assert.equal(words.headline, '1,055.5 kWh above the cap');
  assert.deepEqual(words.lines, ['Your bill charges 1,230.5 kWh. NERC’s cap for this feeder is 175 kWh for electricity used in November 2026.',
    'At ₦65.29 per kWh, 1,055.5 kWh comes to ₦68,913.60 before tax and any other charges.',
    'The cap limits the energy that can be billed for the month. Check that the kWh you entered is for November 2026 alone, without arrears.']);
  assert.deepEqual(sourceLine(tukuntawa), {label:'NERC, “Kano Electricity Distribution Plc - Monthly Energy Cap (December 2026); Energy Consumed in November 2026”, page 2',
    url:'https://nerc.gov.ng/wp-content/uploads/2026/12/KEDCO-Monthly-Energy-Cap-December-2026.pdf#page=2'});
});

test('two caps give a range instead of one answer', () => {
  const cases = {'200':['within', 'Within every cap NERC lists'], '300':['between', 'Above one cap NERC lists, within another'], '700':['above', 'At least 102 kWh above the cap']};
  for (const [kwh, [status, headline]] of Object.entries(cases)) {
    const result = checkBill({feeder:kukwaba, kwh, rate:'63.35'});
    assert.equal(result.status, status);
    assert.equal(verdict(result, kukwaba).headline, headline);
    assert.match(verdict(result, kukwaba).lines[0], /lists this feeder twice, with caps of 257 kWh and 598 kWh, and does not say what separates them\.$/);
    assert.equal(verdict(result, kukwaba).lines.includes('Ask AEDC in writing which cap applies to your account.'), status !== 'within');
  }
  const between = checkBill({feeder:kukwaba, kwh:'300', rate:'63.35'});
  assert.deepEqual([between.least, between.most, between.leastValue, between.mostValue], [0, 43, null, 2724.05]);
  const above = checkBill({feeder:kukwaba, kwh:'700', rate:'63.35'});
  assert.ok(verdict(above, kukwaba).lines.includes('At ₦63.35 per kWh, that is between ₦6,461.70 and ₦28,064.05 before tax and any other charges.'));
  assert.match(complaintQuestion(between, kukwaba, 'fct'), /Please tell me in writing which cap applies to my account, review the bill and credit any excess\./);
});

test('entries that are not a bill are refused in plain words', () => {
  assert.throws(() => checkBill({feeder:null, kwh:'10', rate:''}), /Choose your feeder first\./);
  for (const kwh of ['', ' ', '0', '-5', 'abc', '1e3', '12.', '100001']) assert.throws(() => checkBill({feeder:tukuntawa, kwh, rate:''}), /the energy charged on the bill in kWh\.$/, kwh);
  for (const rate of ['0', 'x', '2001', '-1']) assert.throws(() => checkBill({feeder:tukuntawa, kwh:'10', rate}), /Check the rate per kWh on the bill\./, rate);
  assert.equal(checkBill({feeder:tukuntawa, kwh:'10', rate:' '}).rate, null);
});

test('the question for the supplier states the cap, its source and, under NERC, the refund rule', () => {
  const result = checkBill({feeder:tukuntawa, kwh:'230.5', rate:''});
  const question = complaintQuestion(result, tukuntawa, 'kano');
  assert.equal(question, 'I have no meter. My bill for electricity used in November 2026 charges 230.5 kWh. '
    + 'NERC’s December 2026 monthly energy cap for feeder 11 KV TUKUNTAWA (business unit KANO INDUSTRIAL, listed under Kano) is 175 kWh. '
    + 'The bill is 55.5 kWh above the cap. Please review the bill and credit the excess. '
    + 'Section 42 of NERC’s Customer Protection Regulations 2023 says that where a distributor has not followed the approved method for billing unmetered customers, it must refund the excess charges at the next billing cycle. '
    + 'Source: NERC, “Kano Electricity Distribution Plc - Monthly Energy Cap (December 2026); Energy Consumed in November 2026”, page 2. '
    + 'https://nerc.gov.ng/wp-content/uploads/2026/12/KEDCO-Monthly-Energy-Cap-December-2026.pdf#page=2');
  const priced = complaintQuestion(checkBill({feeder:tukuntawa, kwh:'230.5', rate:'65.29'}), tukuntawa, 'kano');
  assert.match(priced, /The bill is 55\.5 kWh above the cap, which is ₦3,623\.60 at the ₦65\.29 per kWh on the bill\./);
  const ogun = one('eko', 'ajara', 'AGBARA');
  assert.doesNotMatch(complaintQuestion(checkBill({feeder:ogun, kwh:'900', rate:''}), ogun, 'ogun'), /Section 42/);
  assert.ok(question.length < 2500);
  const store = new Map([['powerlens.complaint-draft.v1', JSON.stringify({question, state:'kano', supplier:appliedSupplier('kano', ''), issue:'billing'})]]);
  const draft = takeReceiptDraft({getItem:key => store.get(key) ?? null, removeItem:key => store.delete(key)});
  assert.deepEqual([draft.state, draft.supplier, draft.issue, draft.question], ['kano', 'kano', 'billing', question]);
  assert.equal(draftOrigin(draft), 'bill check');
  const summary = summaryText(result, tukuntawa, 'kano');
  assert.match(summary, /^Estimated-bill check · PowerLens Nigeria\n\nSupplier: Kano DisCo · Kano\nFeeder: 11 KV TUKUNTAWA · Business unit: KANO INDUSTRIAL · NERC lists it under Kano\n/);
  assert.match(summary, /Caps read from NERC’s files on 3 December 2026\.$/);
});

test('each state and supplier is told where NERC’s files stand', () => {
  assert.deepEqual(capCoverage('', ''), {status:'choose', search:false, lines:['Choose your state and the supplier on your bill.'], links:[]});
  assert.equal(capCoverage('ogun', '').status, 'choose');
  const kano = capCoverage('kano', '');
  assert.deepEqual([kano.status, kano.search, kano.supplier, kano.lines], ['listed', true, 'kano', []]);
  assert.deepEqual(capCoverage('ogun', 'eko').lines, ['NERC’s file lists feeders under Ogun. NERC’s records also show Ogun State Electricity Regulatory Commission has regulated electricity there since 23 June 2025. '
    + 'A state regulator can set its own caps. Ask EKEDP or the regulator which cap applies to your bill.']);
  assert.match(capCoverage('akwa-ibom', '').lines[0], /^NERC’s file lists feeders under Akwa Ibom\. NERC has ordered the transfer of oversight there to .+\. Ask PHED which cap applies to your bill\.$/);
  const lagos = capCoverage('lagos', 'ikeja');
  assert.deepEqual([lagos.status, lagos.search], ['unlisted', true]);
  assert.deepEqual(lagos.lines, ['NERC’s December 2026 file for Ikeja Electric lists feeders under Ogun only. It lists none under Lagos.',
    'Lagos State Electricity Regulatory Commission regulates electricity in Lagos and can set its own caps. Ask it or IE for the cap that applies to your feeder.',
    'You can still search the file in case NERC lists your business unit under another state.']);
  assert.match(capCoverage('niger', 'abuja').lines[0], /lists feeders under the FCT and Nasarawa only\. It lists none under Niger\.$/);
  for (const [state, supplier] of [['abia', 'aba-power'], ['fct', 'other'], ['lagos', 'other']]) {
    const none = capCoverage(state, supplier);
    assert.deepEqual([none.status, none.search], ['none', false]);
    assert.equal(none.lines[0], 'NERC published December 2026 cap files for eleven distribution companies. None is for this supplier.');
  }
  const statuses = {};
  for (const [state, place] of Object.entries(directory.states)) {
    for (const supplier of ['', ...place.suppliers, 'other']) {
      const coverage = capCoverage(state, supplier), text = coverage.lines.join(' ') + coverage.links.flat().join(' ');
      assert.doesNotMatch(text, /undefined|null|NaN|\[object/, state + ' ' + supplier);
      assert.equal(coverage.search, coverage.status === 'listed' || coverage.status === 'unlisted');
      if (coverage.status !== 'choose') assert.deepEqual(coverage.links, [['Regulator and complaint route for ' + place.name, '/regulators.html#' + state]]);
      if (coverage.status === 'listed' && place.scope !== 'federal') assert.equal(coverage.lines.length, 1, state);
      if (supplier && supplier !== 'other') (statuses[coverage.status] ??= []).push(state + '/' + supplier);
    }
  }
  assert.deepEqual(statuses.unlisted.sort(), ['abia/enugu', 'anambra/enugu', 'bayelsa/port-harcourt', 'ekiti/benin', 'ekiti/ibadan', 'enugu/enugu', 'imo/enugu', 'kogi/abuja',
    'kogi/ibadan', 'lagos/eko', 'lagos/ikeja', 'niger/abuja', 'niger/ibadan', 'ondo/benin', 'plateau/jos']);
  assert.deepEqual(statuses.none, ['abia/aba-power']);
  assert.equal(statuses.listed.length, 28);
});
