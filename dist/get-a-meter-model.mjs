// MAP & MAF meter acquisition rules, 10-working-day installation tracker and overcharge check.
// Grounded strictly in NERC Order NERC/2024/040 (MAP price deregulation), MAP Regulations,
// and NERC Order NERC/2026/121 (MAF Tranche C operationalisation, effective 2 November 2026).
import directory from './data/complaint-routes.mjs';
import {addWorkingDays, localDate, workingDaysBetween} from './complaint-record-model.mjs';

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
    const workingElapsed = workingDaysBetween(paymentDate, today);
    const dueDate = addWorkingDays(paymentDate, 10);
    const overdue = workingElapsed > 10;
    timeline = {
      paymentDate,
      dueDate,
      workingElapsed,
      workingRemaining: Math.max(0, 10 - workingElapsed),
      overdue,
      summary: overdue
        ? 'Overdue: ' + workingElapsed + ' working days have elapsed since ' + paymentDate + ' (10-working-day MAP installation window ended ' + dueDate + '). Log a formal complaint and request immediate installation.'
        : workingElapsed + ' of 10 working days elapsed since ' + paymentDate + ' (expected installation deadline: ' + dueDate + ', ' + Math.max(0, 10 - workingElapsed) + ' working day' + (10 - workingElapsed === 1 ? '' : 's') + ' remaining).',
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
  actions.push('Keep your official payment receipt (never share full account credentials publicly) and confirm how your upfront MAP payment will be reimbursed via energy credits.');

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
