// Unlawful Disconnection & Reconnection Rights Checker grounded in
// NERC Customer Protection Regulations 2023 (Sections 11–18, 36, 43).
import directory from './data/complaint-routes.mjs';

export const cprBase = 'https://nerc.gov.ng/wp-content/uploads/2023/04/Customer%20Protection%20Regulations%202023_web.pdf';

export const disconnectionSources = Object.freeze({
  notice: {
    label: 'NERC Customer Protection Regulations 2023, Sections 11–12 (Disconnection notice)',
    url: cprBase + '#page=8',
  },
  prohibited: {
    label: 'NERC Customer Protection Regulations 2023, Section 13 (When DisCos cannot disconnect)',
    url: cprBase + '#page=9',
  },
  reconnection: {
    label: 'NERC Customer Protection Regulations 2023, Sections 17–18 (Reconnection within 48 hours)',
    url: cprBase + '#page=11',
  },
  dispute: {
    label: 'NERC Customer Protection Regulations 2023, Section 36 & Section 43 (Disputed bills and escalation)',
    url: cprBase + '#page=17',
  },
});

export const disconnectionChecks = Object.freeze([
  {
    id: 'noWrittenNotice',
    label: 'Disconnected (or threatened) without at least 10 working days’ written notice after the bill due date',
    section: 'Sections 11–12',
    source: disconnectionSources.notice,
  },
  {
    id: 'activeDispute',
    label: 'Bill is under a formal written dispute and I have paid the undisputed 12-month average',
    section: 'Section 13(1)(a) & Section 36',
    source: disconnectionSources.dispute,
  },
  {
    id: 'massDisconnection',
    label: 'My paid/metered premises was cut off together with neighbours on a shared street or transformer over other people’s debt',
    section: 'Section 13',
    source: disconnectionSources.prohibited,
  },
  {
    id: 'lifeSupport',
    label: 'The supplier has been notified in writing that someone at the premises relies on medical life-support equipment',
    section: 'Section 13(1)(d)',
    source: disconnectionSources.prohibited,
  },
  {
    id: 'unpaidNoticePeriod',
    label: 'A payment plan was agreed in writing and I have kept up with the agreed instalments',
    section: 'Section 13(1)(b)',
    source: disconnectionSources.prohibited,
  },
  {
    id: 'reconnectionDelay',
    label: 'I already cleared arrears (or agreed a payment plan) and have waited more than 48 hours without reconnection',
    section: 'Section 17',
    source: disconnectionSources.reconnection,
  },
  {
    id: 'cashFeeDemand',
    label: 'Field staff demanded unofficial cash or a reconnection bribe without an official DisCo payment receipt',
    section: 'Section 18',
    source: disconnectionSources.reconnection,
  },
]);

function addWorkingDays(isoDate, count) {
  const d = new Date(isoDate + 'T12:00:00Z');
  let added = 0;
  while (added < count) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toISOString().slice(0, 10);
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const d = new Date(value + 'T12:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(value + 'T');
}

function hoursBetween(startIso, endIso) {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round(((end - start) / 3600000) * 10) / 10;
}

export function assessDisconnection(input = {}, now = new Date()) {
  const state = Object.hasOwn(directory.states, input.state) ? input.state : '';
  const place = state ? directory.states[state] : null;
  const supplier = place && input.supplier && (place.suppliers.includes(input.supplier) || input.supplier === 'other')
    ? input.supplier : '';
  const supplierLabel = supplier && supplier !== 'other' ? directory.suppliers[supplier].label : 'your electricity supplier';
  const flags = input.flags && typeof input.flags === 'object' ? input.flags : {};
  const dueDate = validDate(input.dueDate) ? input.dueDate : '';
  const noticeDate = validDate(input.noticeDate) ? input.noticeDate : '';
  const disconnectionDate = validDate(input.disconnectionDate) ? input.disconnectionDate : '';
  const paymentDate = validDate(input.paymentDate) ? input.paymentDate : '';

  const violations = [];
  const actions = [];
  const citedSources = new Map();
  const cite = src => citedSources.set(src.url, src);

  if (dueDate) {
    const earliestDisconnection = addWorkingDays(dueDate, 10);
    if (disconnectionDate && disconnectionDate < earliestDisconnection) {
      violations.push({
        id: 'noticeWindowShort',
        severity: 'high',
        title: 'Disconnected before the 10-working-day notice period expired',
        detail: 'Based on the bill due date (' + dueDate + '), 10 working days run until ' + earliestDisconnection
          + '. Disconnecting on ' + disconnectionDate + ' fell inside the protected notice period under NERC Customer Protection Regulations 2023 (Sections 11–12).',
      });
      cite(disconnectionSources.notice);
    } else if (noticeDate && disconnectionDate) {
      const earliestFromNotice = addWorkingDays(noticeDate, 10);
      if (disconnectionDate < earliestFromNotice) {
        violations.push({
          id: 'noticeShort',
          severity: 'high',
          title: 'Less than 10 working days between written notice and disconnection',
          detail: 'Written notice dated ' + noticeDate + ' requires at least 10 working days (until ' + earliestFromNotice
            + ') before disconnection on ' + disconnectionDate + ' (NERC CPR 2023, Sections 11–12).',
        });
        cite(disconnectionSources.notice);
      }
    }
  }

  if (flags.noWrittenNotice) {
    violations.push({
      id: 'noWrittenNotice',
      severity: 'high',
      title: 'Missing mandatory 10-working-day written disconnection notice',
      detail: 'Under NERC Customer Protection Regulations 2023 (Sections 11–12), a DisCo must serve written notice of at least 10 working days after a payment due date before disconnecting.',
    });
    cite(disconnectionSources.notice);
  }
  if (flags.activeDispute) {
    violations.push({
      id: 'activeDispute',
      severity: 'high',
      title: 'Disconnection prohibited during a formal bill dispute',
      detail: 'Under Sections 13(1)(a) and 36 of NERC CPR 2023, a DisCo may not disconnect supply for a disputed charge while the complaint is being reviewed, provided you pay your 12-month average undisputed bill.',
    });
    cite(disconnectionSources.dispute);
    cite(disconnectionSources.prohibited);
  }
  if (flags.massDisconnection) {
    violations.push({
      id: 'massDisconnection',
      severity: 'high',
      title: 'Collective or shared-transformer disconnection of paying customers is prohibited',
      detail: 'NERC rules prohibit disconnecting an individual paying or metered customer simply because neighbours on the same street or transformer owe arrears. Demand individual restoration immediately.',
    });
    cite(disconnectionSources.prohibited);
  }
  if (flags.lifeSupport) {
    violations.push({
      id: 'lifeSupport',
      severity: 'high',
      title: 'Protected premises with notified medical life-support equipment',
      detail: 'Under Section 13(1)(d) of NERC CPR 2023, a distributor must not disconnect premises where it has been notified that medical life-support apparatus depends on electricity supply.',
    });
    cite(disconnectionSources.prohibited);
  }
  if (flags.unpaidNoticePeriod) {
    violations.push({
      id: 'unpaidNoticePeriod',
      severity: 'high',
      title: 'Active agreed payment plan honoured',
      detail: 'Under Section 13(1)(b) of NERC CPR 2023, a distributor cannot disconnect while a customer is complying with an agreed written payment arrangement.',
    });
    cite(disconnectionSources.prohibited);
  }

  let hoursSincePayment = null;
  if (paymentDate) {
    hoursSincePayment = hoursBetween(paymentDate + 'T12:00:00Z', now.toISOString());
  }
  if (flags.reconnectionDelay || (hoursSincePayment !== null && hoursSincePayment > 48)) {
    violations.push({
      id: 'reconnectionDelay',
      severity: 'high',
      title: 'Reconnection overdue past the 48-hour limit',
      detail: (hoursSincePayment !== null && hoursSincePayment > 48
        ? 'More than 48 hours (' + Math.floor(hoursSincePayment) + ' hours since ' + paymentDate + ') have elapsed since payment. '
        : '')
        + 'Under Section 17 of NERC CPR 2023, a distributor must reconnect supply within 48 hours after arrears are settled or a payment arrangement is concluded.',
    });
    cite(disconnectionSources.reconnection);
  }
  if (flags.cashFeeDemand) {
    violations.push({
      id: 'cashFeeDemand',
      severity: 'high',
      title: 'Unofficial cash reconnection demand',
      detail: 'Do not pay unreceipted cash to field personnel. Any lawful reconnection charge must follow published NERC/SERC schedules and carry an official DisCo payment receipt (Section 18).',
    });
    cite(disconnectionSources.reconnection);
  }

  if (violations.length) {
    actions.push('Document the disconnection date, any paper notice (or lack of one), and recent payment receipts — never hand over unreceipted cash.');
    actions.push('Send a written restoration demand to ' + supplierLabel + ' customer care citing the exact NERC Customer Protection Regulations 2023 sections above and collect a written complaint reference.');
    if (flags.reconnectionDelay || (hoursSincePayment !== null && hoursSincePayment > 48)) {
      actions.push('Request immediate reconnection within 48 hours under Section 17 and ask for written confirmation of the restoration ticket.');
    }
    if (flags.activeDispute) {
      actions.push('Attach proof of your written bill dispute and proof of payment of your 12-month average bill (Section 36).');
    }
    actions.push(place?.scope === 'state'
      ? 'If unresolved, escalate with your dated reference to ' + place.regulator + ' (' + place.name + '). Note: a state regulator may publish state-specific disconnection standards alongside federal benchmarks.'
      : 'If unresolved or if reconnection is refused, escalate with your dated reference to your NERC Forum Office under Section 43.');
  } else {
    cite(disconnectionSources.notice);
    cite(disconnectionSources.reconnection);
    actions.push('Confirm whether you received a written disconnection notice giving at least 10 working days after the bill due date (Sections 11–12).');
    actions.push('If the bill amount itself is disputed, lodge a formal written dispute first and pay your undisputed 12-month average while the supplier reviews the bill (Section 36).');
    actions.push('Once payment or an agreed instalment plan is made, obtain an official receipt and note the time so you can hold the supplier to the 48-hour reconnection rule (Section 17).');
  }

  const stateNote = place?.scope === 'state'
    ? place.regulator + ' oversees intrastate electricity supply in ' + place.name + ' and may issue state-level customer protection rules. NERC Customer Protection Regulations 2023 remain the baseline federal reference cited below.'
    : '';

  const status = violations.length
    ? (violations.some(v => v.id === 'reconnectionDelay') ? 'reconnection-overdue' : 'unlawful-likely')
    : 'rights-summary';

  const headline = status === 'reconnection-overdue'
    ? 'Reconnection appears overdue under NERC rules (' + violations.length + ' protection' + (violations.length === 1 ? '' : 's') + ' triggered)'
    : status === 'unlawful-likely'
      ? 'This disconnection appears to breach NERC Customer Protection Regulations (' + violations.length + ' protection' + (violations.length === 1 ? '' : 's') + ' triggered)'
      : 'No automatic breach selected — review your disconnection & reconnection protections';

  const questionLines = [
    'I am writing regarding a disconnection / reconnection issue on my electricity account'
      + (supplier && supplier !== 'other' ? ' with ' + supplierLabel : '')
      + (place ? ' in ' + place.name : '') + '.',
  ];
  if (disconnectionDate) questionLines.push('Supply was disconnected on ' + disconnectionDate + '.');
  if (paymentDate) questionLines.push('Payment / settlement was made on ' + paymentDate + '.');
  if (violations.length) {
    questionLines.push('Based on NERC Customer Protection Regulations 2023, the following protections apply: '
      + violations.map(v => v.title).join('; ') + '.');
    questionLines.push('Please restore my supply immediately without unauthorized charges, issue a written complaint reference, and confirm compliance with Sections 11–18 of the Customer Protection Regulations 2023.');
  } else {
    questionLines.push('Please provide written confirmation of any disconnection notice served, the exact billing basis, and the published reconnection procedure.');
  }
  const question = questionLines.join(' ');

  const whatsapp = [
    '*Disconnection & Reconnection Check — PowerLens Nigeria*',
    place ? 'Location: ' + place.name : '',
    supplier && supplier !== 'other' ? 'Supplier: ' + supplierLabel : '',
    'Status: ' + headline,
    violations.length ? 'Issues flagged: ' + violations.map(v => v.title).join('; ') : '',
    '',
    question,
    '',
    'Source: NERC Customer Protection Regulations 2023 (Sections 11–18, 36, 43). No account or meter number included.',
  ].filter(Boolean).join('\n');

  return {
    status,
    headline,
    state,
    supplier,
    supplierLabel,
    stateNote,
    violations,
    actions,
    sources: [...citedSources.values()],
    question,
    whatsapp,
    whatsappUrl: 'https://wa.me/?text=' + encodeURIComponent(whatsapp),
  };
}
