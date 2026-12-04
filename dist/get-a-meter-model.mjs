// MAP & MAF meter acquisition rules, 10-working-day installation tracker, overcharge check,
// MAP upfront energy-credit reimbursement tracker, and local device persistence (zero PII).
// Grounded strictly in NERC Order NERC/2024/040 (MAP price deregulation), MAP Regulations,
// and NERC Order NERC/2026/121 (MAF Tranche C operationalisation, effective 2 November 2026).
import directory from './data/complaint-routes.mjs';
import {addWorkingDays, localDate, workingDaysBetween} from './complaint-record-model.mjs';
import {currentTariff} from './tariff-model.mjs';

export const storageKey = 'powerlens-meter-tracker-v1';

export const sources = Object.freeze({
  mafTrancheC: {
    label: 'NERC Order NERC/2026/121 (MAF Tranche C, effective 2 November 2026)',
    url: 'https://nerc.gov.ng/wp-content/uploads/2026/11/ORDER-ON-OPERATIONALISATION-OF-MAF-TRANCHE-C.pdf',
  },
  meteringFactsheet: {
    label: 'NERC Metering Factsheet (September–October 2026)',
    url: 'https://nerc.gov.ng/resources/metering-factsheet-for-september-and-october-2026/',
  },
  cpr2023: {
    label: 'NERC Customer Protection Regulations 2023',
    url: 'https://nerc.gov.ng/wp-content/uploads/2023/04/Customer%20Protection%20Regulations%202023_web.pdf',
  },
});

export const mafTranches = Object.freeze([
  {tranche: 'Tranche A', allocationBillion: 21, focus: 'Band A unmetered customers', fee: 'Free ("NOT FOR SALE")'},
  {tranche: 'Tranche B', allocationBillion: 28, focus: 'Remaining Band A and priority Band B customers', fee: 'Free ("NOT FOR SALE")'},
  {tranche: 'Tranche C (Order NERC/2026/121)', allocationBillion: 30, focus: 'All remaining unmetered Band A customers and accelerated Band B rollout across all 11 DisCos (effective 2 November 2026)', fee: 'Free ("NOT FOR SALE")'},
]);

const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value + 'T12:00:00Z').toISOString().startsWith(value + 'T');

function parseMoney(raw, label) {
  const text = String(raw ?? '').replaceAll(',', '').trim();
  if (!text) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error('Enter ' + label + ' as a valid naira amount.');
  const val = Number(text);
  if (!Number.isFinite(val) || val > 1e8) throw new Error('Check ' + label + '.');
  return val;
}

function parseNonNeg(raw, max, label) {
  const text = String(raw ?? '').replaceAll(',', '').trim();
  if (!text) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error('Enter ' + label + ' as a valid number.');
  const val = Number(text);
  if (!Number.isFinite(val) || val < 0 || val > max) throw new Error('Check ' + label + '.');
  return val;
}

export function suggestedTariffRate(supplier, band) {
  if (!supplier || !band) return null;
  const tariff = currentTariff(supplier);
  const rate = tariff?.rates?.[band];
  return Number.isFinite(rate) ? rate : null;
}

export function evaluateMeterPath(input, today = localDate()) {
  const state = input.state || '';
  const place = directory.states[state] || null;
  const supplier = input.supplier || (place && place.suppliers.length === 1 ? place.suppliers[0] : '');
  const supplierInfo = supplier && directory.suppliers[supplier] ? directory.suppliers[supplier] : null;
  const band = ['A', 'B', 'C', 'D', 'E'].includes(input.band) ? input.band : '';
  const channel = ['maf', 'map', 'unsure'].includes(input.channel) ? input.channel : 'unsure';
  const meterType = ['single', 'three'].includes(input.meterType) ? input.meterType : 'single';
  const publishedPrice = parseMoney(input.publishedPrice, 'the distributor’s published MAP price');
  const quotedPrice = parseMoney(input.quotedPrice, 'the amount requested from you');
  const paymentDate = (input.paymentDate || '').trim();
  const holidayDays = Math.min(10, Math.max(0, Math.floor(Number(input.holidayDays) || 0)));
  if (paymentDate && !validDate(paymentDate)) throw new Error('Enter a valid payment date (YYYY-MM-DD).');
  if (paymentDate && paymentDate > today) throw new Error('The payment date cannot be in the future.');

  const findings = [];
  const actions = [];
  let verdict = 'Choose your state, service band and metering route to check the rules that protect you.';
  let overcharge = null;
  let timeline = null;

  if (band === 'A' || band === 'B') {
    findings.push(
      'Band ' + band + ' MAF eligibility: Under NERC’s Meter Acquisition Fund (MAF) orders — including Tranche C (Order NERC/2026/121, ₦30bn, cumulative ₦79bn across Tranches A–C) — meters deployed under MAF for Band A and priority Band B customers are 100% FREE and must be marked “NOT FOR SALE”.'
    );
    if (channel === 'maf' || band === 'A') {
      verdict = 'Check MAF free-meter eligibility before paying anyone. MAF meters are 100% free and marked “NOT FOR SALE”.';
    }
  } else if (band) {
    findings.push(
      'Band ' + band + ' routes: MAF Tranches A–C prioritise Band A and Band B feeders. For Band ' + band + ', check whether your distributor is rolling out free DisCo/mass meters on your feeder or apply through an approved Meter Asset Provider (MAP).'
    );
  }

  findings.push(
    'MAP pricing rule (Order NERC/2024/040): Since 1 May 2024, NERC deregulated fixed MAP meter prices in favour of competitive bidding across approved MAP vendors. Always verify the current ' + (meterType === 'three' ? 'three-phase' : 'single-phase') + ' price published on your distributor’s official portal before paying, and pay only into the verified official account — never to an individual.'
  );

  if (channel === 'maf' && quotedPrice !== null && quotedPrice > 0) {
    overcharge = quotedPrice;
    verdict = 'Warning: No payment should be demanded for a MAF meter. Every MAF meter is free and marked “NOT FOR SALE”.';
    actions.push('Refuse any cash or informal payment for a MAF meter and report the demand with date and location to your distributor’s customer care and regulator.');
  } else if (publishedPrice !== null && quotedPrice !== null) {
    overcharge = Number((quotedPrice - publishedPrice).toFixed(2));
    if (overcharge > 0) {
      verdict = 'The amount requested exceeds your distributor’s published MAP price by ₦' + overcharge.toLocaleString('en-NG', {minimumFractionDigits: 2}) + '.';
      actions.push('Do not pay above the official published MAP vendor price. Ask the distributor in writing to explain any extra charge.');
    } else {
      verdict = 'The quoted amount is at or below the published MAP price you entered.';
    }
  }

  if (paymentDate) {
    const rawWorking = workingDaysBetween(paymentDate, today);
    const workingElapsed = Math.max(0, rawWorking - holidayDays);
    const dueDate = addWorkingDays(paymentDate, 10 + holidayDays);
    const overdue = workingElapsed > 10;
    const holidayNote = holidayDays > 0
      ? ' (adjusted for ' + holidayDays + ' Nigerian public holiday' + (holidayDays === 1 ? '' : 's') + ')'
      : ' (weekdays only — add any Nigerian public holidays that fell inside this window)';
    timeline = {
      paymentDate,
      dueDate,
      workingElapsed,
      workingRemaining: Math.max(0, 10 - workingElapsed),
      holidayDays,
      overdue,
      summary: overdue
        ? 'Overdue: ' + workingElapsed + ' working days have elapsed since ' + paymentDate + ' (10-working-day MAP installation window ended ' + dueDate + ')' + holidayNote + '. Log a formal complaint and request immediate installation.'
        : workingElapsed + ' of 10 working days elapsed since ' + paymentDate + ' (expected installation deadline: ' + dueDate + ', ' + Math.max(0, 10 - workingElapsed) + ' working day' + (10 - workingElapsed === 1 ? '' : 's') + ' remaining)' + holidayNote + '.',
    };
    findings.push('MAP installation timeline: ' + timeline.summary);
    if (overdue) {
      verdict = 'Your MAP meter installation is past the 10-working-day window (' + workingElapsed + ' working days since ' + paymentDate + ').';
      actions.push('Send a written follow-up citing your MAP payment receipt date (' + paymentDate + ') and escalate if unresolved.');
    }
  }

  if (place?.scope === 'state') {
    findings.push('State oversight note: ' + place.regulator + ' regulates electricity in ' + place.name + ' and may publish state-specific metering rules or vendor lists alongside NERC’s framework.');
  }

  actions.push('While awaiting installation without a meter, check your monthly estimated bill against NERC’s feeder energy cap so you are not overbilled.');
  actions.push('Keep your official payment receipt (never share full account credentials publicly) and track how your upfront MAP payment is reimbursed via energy credits below.');

  const question = buildComplaintQuestion({place, supplierInfo, band, channel, meterType, publishedPrice, quotedPrice, overcharge, timeline});

  return {
    state,
    place,
    supplier,
    supplierInfo,
    band,
    channel,
    meterType,
    publishedPrice,
    quotedPrice,
    overcharge,
    timeline,
    verdict,
    findings,
    actions,
    question,
  };
}

// Track upfront MAP payment reimbursement in energy credits (under NERC MAP & NMMP Regulations).
export function evaluateMapReimbursement({
  paidAmount,
  tariffRate,
  creditedNaira = '',
  creditedUnits = '',
  monthsSinceInstall = '',
  supplier = '',
} = {}) {
  const paid = parseMoney(paidAmount, 'the official MAP price paid');
  if (paid === null || paid <= 0) return null;
  const rate = parseNonNeg(tariffRate, 2000, 'your tariff rate (₦/kWh)');
  const recNairaRaw = parseMoney(creditedNaira, 'reimbursement credited so far (₦)');
  const recUnitsRaw = parseNonNeg(creditedUnits, 1e6, 'reimbursement units credited so far (kWh)');
  const months = parseNonNeg(monthsSinceInstall, 180, 'months since meter installation') ?? 0;

  let recoveredNaira = recNairaRaw ?? 0;
  if (recNairaRaw === null && recUnitsRaw !== null && rate && rate > 0) {
    recoveredNaira = Number((recUnitsRaw * rate).toFixed(2));
  }
  const recoveredUnits = recUnitsRaw !== null
    ? Number(recUnitsRaw.toFixed(2))
    : (rate && rate > 0 ? Number((recoveredNaira / rate).toFixed(2)) : null);

  const expectedTotalUnits = rate && rate > 0 ? Number((paid / rate).toFixed(1)) : null;
  const remainingNaira = Number(Math.max(0, paid - recoveredNaira).toFixed(2));
  const remainingUnits = rate && rate > 0 ? Number((remainingNaira / rate).toFixed(1)) : null;
  const percentRecovered = Number(Math.min(100, (recoveredNaira / paid) * 100).toFixed(1));
  const stalled = months >= 2 && recoveredNaira === 0;
  const completed = remainingNaira <= 0;

  const supplierLabel = supplier && directory.suppliers[supplier] ? directory.suppliers[supplier].label : 'my electricity distributor';
  const followUpQuestion = stalled
    ? 'I paid ₦' + paid.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' upfront for a MAP meter installed ' + months + ' months ago, and I have received ₦0.00 in MAP energy-credit reimbursements so far. Under NERC’s MAP Regulations, please confirm my amortisation schedule and when energy-credit refunds will begin on ' + supplierLabel + '.'
    : 'I paid ₦' + paid.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' upfront for a MAP meter and have recorded ₦' + recoveredNaira.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' (' + percentRecovered + '%) in energy-credit reimbursements so far, leaving an estimated balance of ₦' + remainingNaira.toLocaleString('en-NG', {minimumFractionDigits: 2}) + '. Please provide my written MAP energy-credit reimbursement statement.';

  return {
    paidAmount: paid,
    tariffRate: rate,
    recoveredNaira,
    recoveredUnits,
    expectedTotalUnits,
    remainingNaira,
    remainingUnits,
    percentRecovered,
    monthsSinceInstall: months,
    stalled,
    completed,
    followUpQuestion,
  };
}

export function saveMeterTracker(storage, stateObj) {
  if (!storage || !stateObj) return;
  const clean = {
    version: 1,
    state: String(stateObj.state || ''),
    supplier: String(stateObj.supplier || ''),
    band: String(stateObj.band || ''),
    channel: String(stateObj.channel || 'unsure'),
    meterType: String(stateObj.meterType || 'single'),
    publishedPrice: String(stateObj.publishedPrice || ''),
    quotedPrice: String(stateObj.quotedPrice || ''),
    paymentDate: String(stateObj.paymentDate || ''),
    holidayDays: Number(stateObj.holidayDays) || 0,
    reimburse: {
      paidAmount: String(stateObj.reimburse?.paidAmount || ''),
      tariffRate: String(stateObj.reimburse?.tariffRate || ''),
      creditedNaira: String(stateObj.reimburse?.creditedNaira || ''),
      creditedUnits: String(stateObj.reimburse?.creditedUnits || ''),
      monthsSinceInstall: String(stateObj.reimburse?.monthsSinceInstall || ''),
    },
  };
  storage.setItem(storageKey, JSON.stringify(clean));
}

export function loadMeterTracker(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildComplaintQuestion({place, supplierInfo, band, channel, meterType, publishedPrice, quotedPrice, overcharge, timeline}) {
  const parts = [];
  const label = supplierInfo ? supplierInfo.label : 'my electricity supplier';
  const phase = meterType === 'three' ? 'three-phase' : 'single-phase';
  if (channel === 'maf' && overcharge > 0) {
    parts.push('I was asked to pay ₦' + overcharge.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' for a Meter Acquisition Fund (MAF) ' + phase + ' meter' + (band ? ' on Band ' + band : '') + '. Under NERC Order NERC/2026/121, MAF meters are free and marked “NOT FOR SALE”. Please confirm whether my feeder is covered under MAF and investigate this demand.');
  } else if (timeline?.overdue) {
    parts.push('I paid for a ' + phase + ' MAP meter on ' + timeline.paymentDate + ' (' + timeline.workingElapsed + ' working days ago; 10-working-day installation window ended ' + timeline.dueDate + '). Please provide a complaint reference and a confirmed installation date.');
  } else if (overcharge !== null && overcharge > 0) {
    parts.push('I was quoted ₦' + quotedPrice.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' for a ' + phase + ' MAP meter, which is ₦' + overcharge.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' above the published MAP price of ₦' + publishedPrice.toLocaleString('en-NG', {minimumFractionDigits: 2}) + '. Please confirm the official approved vendor price and payment channel for ' + label + '.');
  } else {
    parts.push('Please confirm whether my ' + (band ? 'Band ' + band + ' ' : '') + 'address' + (place ? ' in ' + place.name : '') + ' is scheduled for a free MAF meter under NERC Order NERC/2026/121, or provide the current official MAP vendor list and ' + phase + ' meter price for ' + label + '.');
  }
  return parts.join(' ');
}
