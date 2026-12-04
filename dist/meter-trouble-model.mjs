// Zero-PII diagnostic for common Nigerian prepaid meter problems:
// previous-tenant debt migration, tamper lockouts, rejected tokens / STS TID rollover,
// faulty meters, credit transfer after meter swap, and unexpected receipt deductions.
import directory from './data/complaint-routes.mjs';

export const cprUrl = 'https://nerc.gov.ng/wp-content/uploads/2023/04/Customer%20Protection%20Regulations%202023_web.pdf';

export const troubleScenarios = Object.freeze({
  'debt-migration': {
    id: 'debt-migration',
    label: 'Previous tenant’s or landlord’s debt loaded onto my prepaid meter',
    issue: 'prepaid',
    category: 'Billing & debt dispute',
    headline: 'Challenge unverified prior-occupier arrears before paying',
    summary: 'Under NERC consumer protection principles, a new occupier should not be forced to inherit an unverified prior occupant’s accumulated arrears without an itemized billing ledger and clear tenancy verification.',
    checks: [
      'Do not enter your meter number or token here. Keep a copy of your tenancy agreement, move-in date, and the first prepaid receipt showing the debt deduction.',
      'Ask your distributor in writing for a full itemized statement showing the exact billing months that generated the migrated debt.',
      'Request separation of arrears accrued before your occupancy date and a written reconciliation reference.',
      'Check how much of each purchase is being diverted to debt recovery using PowerLens’s Prepaid Receipt Check.',
    ],
    safeguard: 'Never pay cash to an agent who promises to “wipe meter debt informally” — only an official written reconciliation from the distributor’s customer care or billing office removes arrears lawfully.',
    questionTemplate: (supplier, place) =>
      'I recently moved into my premises' + (place ? ' in ' + place : '') + (supplier ? ' supplied by ' + supplier : '')
      + ' and my prepaid purchases are suffering debt/recovery deductions relating to arrears accrued before my occupancy. '
      + 'Please provide an itemized billing ledger showing the exact dates of those arrears, review my tenancy start date, and separate/remove any prior-occupier debt from my vending profile.',
    sources: [
      {label: 'NERC Customer Protection Regulations 2023 (Billing, disputes & debt recovery)', url: cprUrl + '#page=17'},
      {label: 'NERC Customer Protection Regulations 2023, Section 43 (Complaint resolution deadlines)', url: cprUrl + '#page=21'},
    ],
    relatedLink: {label: 'Trace debt deductions on your receipt', href: '/receipt-check.html'},
  },
  'tamper-lockout': {
    id: 'tamper-lockout',
    label: 'Meter entered tamper mode / locked out after a power surge or wiring fault',
    issue: 'meter',
    category: 'Meter fault & tamper clearance',
    headline: 'Request a written inspection and official clear-tamper token',
    summary: 'Prepaid meters frequently enter tamper mode after grid voltage spikes, loose neutral cables, or earthing faults — not necessarily meter bypass. NERC rules require formal inspection rather than arbitrary cash penalties.',
    checks: [
      'Take a dated photo of the tamper symbol/code on the meter screen and check that the meter seal is intact.',
      'Report the tamper lockout immediately to your distributor’s official customer-care channel and collect a written ticket reference.',
      'Insist on a written inspection report if a technician visits. If the seal is intact and the trip followed a surge or earth fault, request a free/official clear-tamper token.',
      'If the distributor alleges energy theft or imposes a loss-of-revenue penalty, demand the written test report and statutory basis before paying.',
    ],
    safeguard: 'Do not allow anyone to break the meter seal or pay unofficial cash for a “tamper code”. Always obtain an official DisCo work order and receipt.',
    questionTemplate: (supplier, place) =>
      'My prepaid meter' + (supplier ? ' with ' + supplier : '') + (place ? ' in ' + place : '')
      + ' has entered tamper lockout with its seal intact following a supply disturbance/fault. '
      + 'Please schedule an official technical inspection, provide a written inspection report, and issue an authorized clear-tamper token to restore supply promptly.',
    sources: [
      {label: 'NERC Customer Protection Regulations 2023 (Metering & inspection rules)', url: cprUrl + '#page=14'},
      {label: 'NERC Customer Protection Regulations 2023, Section 43 (Complaint handling)', url: cprUrl + '#page=21'},
    ],
    relatedLink: {label: 'Check unlawful disconnection rules', href: '/disconnection-check.html'},
  },
  'token-reject': {
    id: 'token-reject',
    label: 'Prepaid token shows “Reject”, “Error”, or failed to load (including STS / TID rollover)',
    issue: 'prepaid',
    category: 'Vending & STS token error',
    headline: 'Check keypad link, Key Change Tokens (KCT1/KCT2), and tariff index',
    summary: 'Rejected 20-digit tokens usually stem from: (1) a split-meter CIU keypad losing communication with the pole/wall meter, (2) a pending STS TID key-change update (KCT1 + KCT2), or (3) a tariff-band index mismatch.',
    checks: [
      'Confirm the 20 digits carefully and test plugging the Customer Interface Unit (CIU) directly into a wall socket on the main circuit (not an extension box or inverter outlet) while grid power is ON.',
      'Check your vending receipt for two extra 20-digit Key Change Tokens (KCT1 and KCT2). If present, load KCT1 first, wait for Accept, load KCT2 second, then enter your energy token.',
      'If the meter still rejects the token after confirming keypad link and KCT status, ask your distributor to verify the meter’s Supply Group Code (SGC) and Key Revision Number (KRN) in writing.',
      'Keep the vending receipt showing the transaction reference, amount paid, and kWh purchased.',
    ],
    safeguard: 'Never share your full 20-digit token publicly in group chats or on unofficial social-media accounts pretending to be DisCo support.',
    questionTemplate: (supplier, place) =>
      'A valid prepaid electricity token I purchased' + (supplier ? ' from ' + supplier : '') + (place ? ' in ' + place : '')
      + ' is being rejected by my meter. Please verify my meter’s STS Key Revision Number (KRN), tariff index and vending profile, issue any required Key Change Tokens (KCT1/KCT2), or inspect the meter communication unit.',
    sources: [
      {label: 'NERC Customer Protection Regulations 2023 (Metering & vending obligations)', url: cprUrl + '#page=14'},
      {label: 'NERC Customer Protection Regulations 2023, Section 43 (Complaint resolution)', url: cprUrl + '#page=21'},
    ],
    relatedLink: {label: 'Check your prepaid receipt breakdown', href: '/receipt-check.html'},
  },
  'faulty-meter': {
    id: 'faulty-meter',
    label: 'Prepaid meter is dead, blank, burnt, or will not vend',
    issue: 'meter',
    category: 'Faulty meter replacement',
    headline: 'Log a formal fault ticket and protect yourself against uncapped estimated billing',
    summary: 'When a prepaid meter develops a fault not caused by customer tampering, the distributor is responsible for inspecting and replacing it under regulated timelines — and any interim billing cannot exceed NERC’s approved feeder energy cap.',
    checks: [
      'Report the fault in writing immediately and obtain a dated fault ticket reference.',
      'Take a dated photo of the meter display (or blank screen) and intact seals before any field crew touches it.',
      'If the distributor bills you on an estimated basis while waiting for replacement, check every monthly bill against NERC’s official feeder energy cap.',
      'Do not pay for a replacement meter if the fault is normal equipment failure or defect rather than documented customer damage.',
    ],
    safeguard: 'Keep your fault report date safe: if the DisCo delays replacement for weeks and sends inflated estimated bills, your dated ticket and NERC feeder cap protect you at the Forum Office.',
    questionTemplate: (supplier, place) =>
      'My prepaid meter' + (supplier ? ' with ' + supplier : '') + (place ? ' in ' + place : '')
      + ' has developed a technical fault and cannot load or dispense electricity normally. '
      + 'Please log a formal meter fault inspection, confirm the replacement timeline in writing, and ensure any interim billing strictly observes NERC’s monthly energy cap for my feeder.',
    sources: [
      {label: 'NERC Customer Protection Regulations 2023 (Faulty meters & replacement)', url: cprUrl + '#page=15'},
      {label: 'NERC Customer Protection Regulations 2023, Section 35 (Approved estimation method)', url: cprUrl + '#page=17'},
    ],
    relatedLink: {label: 'Check MAP & MAF meter replacement rules', href: '/get-a-meter.html'},
  },
  'credit-transfer': {
    id: 'credit-transfer',
    label: 'Old meter replaced without transferring my remaining unused units',
    issue: 'meter',
    category: 'Unused credit transfer',
    headline: 'Claim credit transfer for verified unused units on the retired meter',
    summary: 'When a distributor replaces a working or retiring prepaid meter (for example during an upgrade or MAF/MAP replacement), verified remaining kWh units belong to the customer and must be transferred or credited.',
    checks: [
      'Keep your photo/reading of the final remaining kWh shown on the old meter before removal and the technician’s meter-change form.',
      'Request written confirmation of the final kWh reading recorded by the installation crew.',
      'Ask your distributor to issue a credit token or account credit equal to the remaining kWh from the retired meter.',
    ],
    safeguard: 'Before letting any technician take away an old meter, photograph the remaining kWh balance, meter serial sticker, and signed meter-change sheet.',
    questionTemplate: (supplier, place) =>
      'My prepaid meter was replaced' + (supplier ? ' by ' + supplier : '') + (place ? ' in ' + place : '')
      + ' while it still held unused electricity credit units. Please confirm the closing kWh balance recorded on the meter-change form and credit/transfer the equivalent unused units to my replacement meter.',
    sources: [
      {label: 'NERC Customer Protection Regulations 2023 (Meter replacement & billing accuracy)', url: cprUrl + '#page=15'},
      {label: 'NERC Customer Protection Regulations 2023, Section 42–43 (Refunds & escalation)', url: cprUrl + '#page=20'},
    ],
    relatedLink: {label: 'Check MAP & MAF meter rules', href: '/get-a-meter.html'},
  },
  'deduction-surprise': {
    id: 'deduction-surprise',
    label: 'Units received are much lower than expected or show unexplained deductions',
    issue: 'prepaid',
    category: 'Tariff & deduction audit',
    headline: 'Trace every naira against the approved Band A–E tariff and VAT',
    summary: 'Smaller-than-expected units usually come from: (1) a Band reclassification (for instance, Band B/C moved to Band A), (2) a debt/arrears deduction percentage, or (3) a state vs. federal tariff mismatch.',
    checks: [
      'Use PowerLens’s Prepaid Receipt Check to divide your net electricity spend (after VAT and named deductions) by the kWh credited and compare with your distributor’s approved Band A–E tariff.',
      'Verify your feeder’s official Service Band and check whether your state has an active state-regulator tariff order (such as Enugu EERC).',
      'If your receipt shows a “debt” or “adjustment” line you do not recognize, ask for a written statement of how that balance arose.',
    ],
    safeguard: 'Compare the exact kWh rate on the receipt (excluding POS/bank convenience fees) against the approved tariff before escalating.',
    questionTemplate: (supplier, place) =>
      'My recent prepaid electricity purchase' + (supplier ? ' with ' + supplier : '') + (place ? ' in ' + place : '')
      + ' credited fewer kWh units than expected for my service band. Please confirm my feeder’s current approved Service Band, the exact tariff per kWh applied, and an itemized breakdown of any deductions taken from the purchase.',
    sources: [
      {label: 'NERC Customer Protection Regulations 2023, Section 42–43 (Billing accuracy & reconciliation)', url: cprUrl + '#page=20'},
    ],
    relatedLink: {label: 'Open the Prepaid Receipt Check', href: '/receipt-check.html'},
  },
});

export function diagnoseMeterTrouble({scenario = '', state = '', supplier = '', daysWaiting = ''} = {}) {
  const item = Object.hasOwn(troubleScenarios, scenario) ? troubleScenarios[scenario] : null;
  if (!item) throw new Error('Choose the prepaid meter problem that matches your situation.');

  const validState = Object.hasOwn(directory.states, state) ? state : '';
  const place = validState ? directory.states[validState] : null;
  const validSupplier = place && supplier && (place.suppliers.includes(supplier) || supplier === 'other') ? supplier : '';
  const supplierLabel = validSupplier && validSupplier !== 'other' ? directory.suppliers[validSupplier].label : '';

  const days = daysWaiting === '' || daysWaiting === null || daysWaiting === undefined ? null : Number(daysWaiting);
  let waitNotice = '';
  if (days !== null && Number.isFinite(days) && days >= 0) {
    if (days >= 30) {
      waitNotice = 'You have waited ' + days + ' days. Under Section 43 of NERC Customer Protection Regulations 2023, unresolved complaints past 30 days can be escalated directly to your NERC Forum Office or state regulator.';
    } else if (days >= 15) {
      waitNotice = 'You have waited ' + days + ' days. Ask your supplier for a written status update and escalate once the 30-day maximum window expires.';
    } else if (days >= 2 && (item.id === 'tamper-lockout' || item.id === 'faulty-meter')) {
      waitNotice = 'More than 48 hours (' + days + ' days) have passed since reporting a supply-affecting meter fault. Follow up in writing quoting your fault reference.';
    }
  }

  const question = item.questionTemplate(supplierLabel, place ? place.name : '')
    + (waitNotice ? ' This issue has now remained unresolved for ' + days + ' days.' : '');

  const stateNote = place?.scope === 'state'
    ? place.regulator + ' regulates electricity in ' + place.name + '. Start with your supplier’s written complaint desk and escalate to ' + place.regulator + ' if unresolved.'
    : '';

  const whatsapp = [
    '*Prepaid Meter Diagnostic — PowerLens Nigeria*',
    'Issue: ' + item.label,
    place ? 'Location: ' + place.name : '',
    supplierLabel ? 'Supplier: ' + supplierLabel : '',
    waitNotice ? 'Wait status: ' + waitNotice : '',
    '',
    question,
    '',
    'Prepared with PowerLens Nigeria (no meter number or token included).',
  ].filter(Boolean).join('\n');

  return {
    ...item,
    state: validState,
    supplier: validSupplier,
    supplierLabel,
    stateNote,
    waitNotice,
    question,
    whatsapp,
    whatsappUrl: 'https://wa.me/?text=' + encodeURIComponent(whatsapp),
  };
}
