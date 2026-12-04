import directory from './data/complaint-routes.mjs';

export const savedKey = 'powerlens.complaint-record.v1';
export const casesKey = 'powerlens.complaint-records.v2';
export const draftKey = 'powerlens.complaint-draft.v1';
export const autosaveKey = 'powerlens.complaint-autosave.v1';
export const maxCases = 25;
export const cprSource = 'https://nerc.gov.ng/wp-content/uploads/2023/04/Customer%20Protection%20Regulations%202023_web.pdf#page=21';
export const issues = {billing:'Bill or estimated charge', prepaid:'Prepaid purchase or credited units', meter:'Meter or connection', band:'Service band or tariff', supply:'Supply interruption', other:'Another electricity issue'};
export const events = {contact:'Contacted supplier', reference:'Received a complaint reference', reply:'Received supplier reply', followup:'Followed up with supplier', escalated:'Raised the issue with the regulator', regulator:'Received regulator reply', resolved:'Resolved the complaint'};

export function blankRecord() {
  return {version:1, state:'', supplier:'', otherSupplier:'', issue:'', question:'', amount:'', reference:'', entries:[]};
}

export function localDate(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value + 'T');
}

function text(value, limit) {
  if (typeof value !== 'string' || value.length > limit) throw new Error('The local record contains invalid text.');
  return value.trim();
}

export function validatedEntry(raw) {
  if (!raw || !validDate(raw.date) || !Object.hasOwn(events,raw.kind)) throw new Error('Choose a valid date and an action for this entry.');
  const note = text(raw.note,2500);
  if (!note) throw new Error('Write what was said or agreed.');
  return {date:raw.date, kind:raw.kind, channel:text(raw.channel,100), note};
}

function checkAmount(amount) {
  if (amount && !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) throw new Error('Enter a naira amount with up to two decimal places, or leave it blank.');
}

export function checkRecord(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.entries)) throw new Error('This saved copy could not be read.');
  const record = blankRecord();
  for (const [key,limit] of Object.entries({state:50,supplier:50,otherSupplier:120,issue:50,question:2500,amount:18,reference:120})) {
    record[key] = text(raw[key],limit);
  }
  if (record.state && !Object.hasOwn(directory.states,record.state)) throw new Error('Choose a state in the directory.');
  const place = directory.states[record.state];
  if (record.supplier && (!place || !(place.suppliers.includes(record.supplier) || record.supplier === 'other'))) throw new Error('Choose the supplier on your bill for that place.');
  if (record.issue && !Object.hasOwn(issues,record.issue)) throw new Error('Choose an electricity issue.');
  checkAmount(record.amount);
  if (record.supplier !== 'other') record.otherSupplier = '';
  record.entries = raw.entries.map(validatedEntry);
  return record;
}

// The tools that can hand a question to this record, by the issue they set.
const draftOrigins = {prepaid:'receipt check', band:'supply diary', billing:'bill check', meter:'meter check', supply:'disconnection check'};
export const draftOrigin = record => draftOrigins[record?.issue] || 'receipt check';

// Remove the temporary question before parsing so even an invalid handoff is consumed.
// A receipt check sends no issue, so a missing or unknown one stays a prepaid question.
export function takeReceiptDraft(storage) {
  const raw = storage.getItem(draftKey);
  if (raw === null) return null;
  storage.removeItem(draftKey);
  try {
    const draft = JSON.parse(raw);
    if (!draft || !Object.hasOwn(directory.states,draft.state)) return null;
    const question = text(draft.question,2500);
    const issue = Object.hasOwn(draftOrigins,draft.issue) ? draft.issue : 'prepaid';
    return question ? checkRecord({...blankRecord(),state:draft.state,supplier:draft.supplier || '',issue,question}) : null;
  } catch {
    return null;
  }
}

export function saveRecord(storage, record, expectedCopy) {
  if (storage.getItem(savedKey) !== expectedCopy) throw new Error('The device copy changed in another tab. Download your current notes or reopen that copy before saving.');
  const value = JSON.stringify(checkRecord(record));
  storage.setItem(savedKey,value);
  return value;
}

export function caseLabel(record, fallback = 'Untitled complaint') {
  const parts = [];
  if (record.issue && issues[record.issue]) parts.push(issues[record.issue]);
  if (record.supplier && record.supplier !== 'other' && directory.suppliers[record.supplier]) parts.push(directory.suppliers[record.supplier].label);
  else if (record.supplier === 'other' && record.otherSupplier) parts.push(record.otherSupplier);
  if (record.state && directory.states[record.state]) parts.push(directory.states[record.state].name);
  if (record.reference) parts.push('Ref ' + record.reference);
  return parts.length ? parts.join(' · ') : fallback;
}

export function loadCases(storage) {
  const raw = storage.getItem(casesKey);
  if (raw !== null) {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.cases)) throw new Error('The saved complaints list could not be read.');
    return parsed.cases.map(item => {
      if (!item || typeof item.id !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(item.id)) throw new Error('A saved complaint has an invalid identifier.');
      return {id:item.id, updatedAt:typeof item.updatedAt === 'string' ? item.updatedAt : '', record:checkRecord(item.record)};
    });
  }
  const legacy = storage.getItem(savedKey);
  if (legacy === null) return [];
  const migrated = checkRecord(JSON.parse(legacy));
  return [{id:'case-1', updatedAt:localDate(), record:migrated}];
}

export function nextCaseId(existing) {
  const used = new Set(existing.map(item => item.id));
  let n = existing.length + 1;
  while (used.has('case-' + n)) n++;
  return 'case-' + n;
}

export function saveCase(storage, record, caseId = null, today = localDate()) {
  const clean = checkRecord(record);
  const current = loadCases(storage);
  const id = caseId && current.some(item => item.id === caseId) ? caseId : nextCaseId(current);
  const exists = current.some(item => item.id === id);
  if (!exists && current.length >= maxCases) throw new Error('You can keep up to ' + maxCases + ' complaint cases on this device. Delete a closed case before adding another.');
  const entry = {id, updatedAt:today, record:clean};
  const updated = exists ? current.map(item => item.id === id ? entry : item) : [...current, entry];
  storage.setItem(casesKey, JSON.stringify({version:2, cases:updated}));
  storage.setItem(savedKey, JSON.stringify(clean));
  return {id, cases:updated};
}

export function deleteCase(storage, caseId) {
  const current = loadCases(storage);
  const remaining = current.filter(item => item.id !== caseId);
  if (remaining.length) {
    storage.setItem(casesKey, JSON.stringify({version:2, cases:remaining}));
    storage.setItem(savedKey, JSON.stringify(remaining[0].record));
  } else {
    storage.removeItem(casesKey);
    storage.removeItem(savedKey);
  }
  return remaining;
}

function addDays(isoDate, days) {
  const d = new Date(isoDate + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0,10);
}

export function addWorkingDays(isoDate, count, holidayDays = 0) {
  const target = Math.max(0, Math.floor(Number(count) || 0) + Math.max(0, Math.floor(Number(holidayDays) || 0)));
  const d = new Date(isoDate + 'T12:00:00Z');
  let added = 0;
  while (added < target) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toISOString().slice(0,10);
}

export function workingDaysBetween(startIso, endIso, holidayDays = 0) {
  if (!validDate(startIso) || !validDate(endIso) || endIso <= startIso) return 0;
  const d = new Date(startIso + 'T12:00:00Z');
  const end = new Date(endIso + 'T12:00:00Z');
  let count = 0;
  while (d < end) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) count++;
  }
  return Math.max(0, count - Math.max(0, Math.floor(Number(holidayDays) || 0)));
}

export function calendarDaysBetween(startIso, endIso) {
  if (!validDate(startIso) || !validDate(endIso) || endIso <= startIso) return 0;
  return Math.round((Date.parse(endIso + 'T12:00:00Z') - Date.parse(startIso + 'T12:00:00Z')) / 86400000);
}

// NERC Customer Protection Regulations 2023: 15 working days for initial CCU resolution,
// up to a 30-day maximum (including written extension / one billing cycle for bill reconciliation) before Forum Office referral.
export function escalationTimeline(record, today = localDate(), {holidayDays = 0} = {}) {
  const ordered = chronological(record.entries);
  const last = ordered.at(-1)?.entry;
  if (last?.kind === 'resolved') return {status:'resolved', summary:'Marked resolved on ' + last.date + '.', source:cprSource};
  if (last && ['escalated','regulator'].includes(last.kind)) {
    return {status:'escalated', summary:'Escalated to the regulator (' + last.date + '). Keep the regulator’s reference and record every reply.', source:cprSource};
  }
  const firstContact = ordered.find(({entry}) => ['contact','reference'].includes(entry.kind))?.entry;
  if (!firstContact) {
    return {status:'unstarted', summary:'Add a “Contacted supplier” or “Received a complaint reference” entry to start the 15-working-day / 30-day escalation clock.', source:cprSource};
  }
  const started = firstContact.date;
  const extraHolidays = Math.min(10, Math.max(0, Math.floor(Number(holidayDays) || 0)));
  const workingElapsed = workingDaysBetween(started, today, extraHolidays);
  const calendarElapsed = calendarDaysBetween(started, today);
  const initialDue = addWorkingDays(started, 15, extraHolidays);
  const maxDue = addDays(started, 30);
  const workingRemaining = Math.max(0, 15 - workingElapsed);
  const calendarRemaining = Math.max(0, 30 - calendarElapsed);
  const place = directory.states[record.state];
  const holidayNote = extraHolidays > 0
    ? ' Adjusted for ' + extraHolidays + ' Nigerian public holiday' + (extraHolidays === 1 ? '' : 's') + '.'
    : ' Working-day counts exclude weekends only; allow extra days for any Nigerian public holidays in this period.';
  const stateNote = place?.scope === 'state'
    ? ' Note: ' + place.regulator + ' regulates electricity in ' + place.name + ' and may set its own resolution window; the 15-working-day / 30-day benchmark below is NERC’s federal rule.'
    : '';
  const billingNote = record.issue === 'billing' ? ' Under Section 43 of NERC’s Customer Protection Regulations 2023, a billing reconciliation dispute must be resolved within one billing cycle (maximum 30 days).' : '';
  if (calendarElapsed >= 30) {
    return {
      status:'ready', started, workingElapsed, calendarElapsed, initialDue, maxDue, workingRemaining:0, calendarRemaining:0, holidayDays:extraHolidays, source:cprSource,
      summary:'30 calendar days have passed since ' + started + ' (' + calendarElapsed + ' days elapsed). Under NERC Customer Protection Regulations 2023 (Section 43), you can escalate this unresolved complaint with your dated record and reference.' + billingNote + stateNote
    };
  }
  if (workingElapsed >= 15) {
    return {
      status:'extended', started, workingElapsed, calendarElapsed, initialDue, maxDue, workingRemaining:0, calendarRemaining, holidayDays:extraHolidays, source:cprSource,
      summary:'15 working days have passed since ' + started + ' (due ' + initialDue + '). Ask your supplier for a written status update; the 30-day maximum window ends on ' + maxDue + ' (' + calendarRemaining + ' day' + (calendarRemaining === 1 ? '' : 's') + ' left).' + billingNote + stateNote + holidayNote
    };
  }
  return {
    status:'waiting', started, workingElapsed, calendarElapsed, initialDue, maxDue, workingRemaining, calendarRemaining, holidayDays:extraHolidays, source:cprSource,
    summary:'Supplier contacted on ' + started + ': ' + workingElapsed + ' of 15 working days elapsed (' + workingRemaining + ' working day' + (workingRemaining === 1 ? '' : 's') + ' until ' + initialDue + '; 30-day maximum deadline ' + maxDue + ').' + billingNote + stateNote + holidayNote
  };
}

// Build calendar reminder events for a complaint's 15-working-day CCU follow-up and 30-day regulator escalation deadline.
export function complaintDeadlineEvents(record, today = localDate(), {holidayDays = 0, origin = ''} = {}) {
  const info = escalationTimeline(record, today, {holidayDays});
  if (!info.started || !info.initialDue || !info.maxDue) return [];
  const label = caseLabel(record, 'Electricity complaint');
  const place = directory.states[record.state];
  const regulator = place ? place.regulator : 'NERC Forum Office / State Electricity Regulator';
  const refNote = record.reference ? ' (Ref: ' + record.reference + ')' : '';
  const url = origin ? origin + '/complaint-record.html' : '';
  return [
    {
      uid: 'complaint-15wd-' + info.started + '-' + (record.reference || 'case'),
      date: info.initialDue,
      summary: '15-Working-Day CCU Follow-Up: ' + label,
      description: 'First contact logged ' + info.started + refNote + '. Under NERC Customer Protection Regulations 2023 (Section 43), request a written status update from your supplier Customer Care Unit if still unresolved.',
      url,
    },
    {
      uid: 'complaint-30d-' + info.started + '-' + (record.reference || 'case'),
      date: info.maxDue,
      summary: '30-Day Escalation Deadline (' + regulator + '): ' + label,
      description: '30 calendar days since ' + info.started + refNote + '. Under NERC CPR 2023 Section 43, if unresolved you may file a formal petition with ' + regulator + ' using your dated PowerLens record.',
      url,
    },
  ];
}

export function whatsappText(record, prepared = localDate()) {
  const place = directory.states[record.state];
  const supplier = record.supplier === 'other' ? record.otherSupplier || 'Supplier on bill' : directory.suppliers[record.supplier]?.label;
  const timeline = escalationTimeline(record, prepared);
  const lines = [
    '*Electricity Complaint — ' + (supplier || 'Customer Care') + '*',
    'Date: ' + prepared,
    place ? 'Location: ' + place.name : '',
    record.issue && issues[record.issue] ? 'Issue: ' + issues[record.issue] : '',
    record.reference ? 'Complaint Ref: ' + record.reference : '',
    record.amount ? 'Disputed Amount: ₦' + record.amount : '',
    '',
    record.question ? '*Request:* ' + record.question : '*Request:* Please review my electricity account issue and provide a written complaint reference.',
  ].filter((line, index, arr) => line !== '' || (index > 0 && arr[index - 1] !== ''));
  if (record.entries.length) {
    const latest = chronological(record.entries).at(-1).entry;
    lines.push('', '*Latest log (' + latest.date + '):* ' + events[latest.kind] + ' — ' + latest.note);
  }
  if (timeline.started) {
    lines.push('', '*Timeline:* ' + timeline.summary);
  }
  lines.push('', 'Prepared with PowerLens Nigeria (no meter number or token included).');
  return lines.join('\n');
}

export function whatsappLink(message) {
  return 'https://wa.me/?text=' + encodeURIComponent(message);
}

export function chronological(entries) {
  return entries.map((entry,index)=>({entry,index})).sort((a,b)=>a.entry.date.localeCompare(b.entry.date) || a.index-b.index);
}

export function complaintRoute(record) {
  const place = directory.states[record.state];
  if (!place) return {first:'Choose your state, then match the supplier name to your bill.', notes:[], next:'Find a local escalation route in the state directory.', contacts:[],links:[['State and regulator directory','/regulators.html']]};
  const supplier = place.suppliers.includes(record.supplier) ? directory.suppliers[record.supplier] : null;
  let first = 'Choose the supplier on your bill before contacting customer care.';
  if (supplier) first = 'Report the issue to ' + supplier.label + ' customer care. Ask for a dated acknowledgment and a reference.';
  if (record.supplier === 'other') first = 'Use the contact printed on your bill for this supplier. Ask which office handles escalations for this supply arrangement.';
  // Cautions about who the supplier is and how to reach it. They belong with the first step.
  const notes = [];
  const licensed = place.licensees;
  if (licensed.length) {
    const several = licensed.length > 1;
    notes.push('NERC lists ' + (several ? licensed.slice(0,-1).join(', ') + ' and ' + licensed.at(-1) : licensed[0]) + ' as the state-licensed ' +
      (several ? 'distributors' : 'distributor') + ' in ' + place.name + '. If your bill carries ' + (several ? 'one of these names' : 'this name') +
      ' and gives another contact, use the contact on your bill.');
  }
  if (supplier?.contact_note) notes.push(supplier.contact_note);
  let next;
  if (place.scope === 'transition') next = 'The transfer to ' + place.regulator + ' is still in progress. Ask the supplier which office handles escalation until it is complete. NERC’s forum offices are the federal route.';
  else if (place.scope === 'federal') next = 'If your complaint remains unresolved under federal oversight, take the dated record and reference to the relevant NERC forum office.';
  else next = 'If your complaint remains unresolved under state oversight, take the dated record and reference to ' + place.regulator + '.';
  const links = [];
  if (supplier) links.push([supplier.label + ' customer care',supplier.contact]);
  if (place.contact) links.push([place.scope === 'federal' ? 'Find a NERC forum office' : 'Regulator contact',place.contact]);
  if (place.forum) links.push(['Find a NERC forum office',place.forum]);
  if (place.email) links.push(['Regulator email: ' + place.email,'mailto:' + place.email]);
  if (!place.contact && !place.email && !place.phone) links.push(['NERC state regulator directory',directory.directory]);
  links.push(['Jurisdiction source',place.source]);
  if (licensed.length) links.push(['Source for state-licensed companies',directory.licensees_source]);
  const contacts = [place.status,place.phone ? 'Regulator phone: ' + place.phone : '',place.note].filter(Boolean);
  for (const note of place.complaint_evidence || []) {
    contacts.push(note.text);
    links.push([note.label, note.url]);
  }
  return {first,notes,next,contacts,links};
}

export function nextStep(record) {
  const ordered = chronological(record.entries);
  const last = ordered.at(-1)?.entry.kind;
  if (last === 'resolved') return 'Marked resolved. Keep the outcome and the date for your records.';
  if (['escalated','regulator'].includes(last)) return 'Keep the regulator’s reference. Record its reply and any action that follows.';
  if (last) return 'Keep replies against your reference. If the issue stays unresolved, use the escalation route for your account.';
  return 'Describe the issue to the customer care unit on your bill and ask for a reference.';
}

export function recordText(record, prepared = localDate()) {
  const place = directory.states[record.state];
  const supplier = record.supplier === 'other' ? record.otherSupplier || 'Another supplier on the bill' : directory.suppliers[record.supplier]?.label;
  const route = complaintRoute(record);
  const lines = ['PowerLens Nigeria | Electricity complaint record','Prepared ' + prepared,'',
    'Place: ' + (place?.name || 'Not recorded'),'Supplier on bill: ' + (supplier || 'Not recorded'),
    'Issue: ' + (issues[record.issue] || 'Not recorded'),'Disputed amount: ' + (record.amount ? '₦' + record.amount : 'Not recorded'),
    'Complaint reference: ' + (record.reference || 'Not recorded'),'Question: ' + (record.question || 'Not recorded'),'','Contact and reply log'];
  if (!record.entries.length) lines.push('No entries yet.');
  for (const {entry} of chronological(record.entries)) {
    lines.push(entry.date + ' · ' + events[entry.kind] + (entry.channel ? ' · ' + entry.channel : ''),entry.note,'');
  }
  lines.push('Next step',nextStep(record),'',route.first,...route.notes,route.next,...route.contacts);
  for (const [label,url] of route.links) lines.push(url.startsWith('mailto:') || url.startsWith('/') ? label : label + ' — ' + url);
  lines.push('Complaint routes reviewed ' + directory.reviewed + '.');
  return lines.join('\n');
}

export const petitionRemedies = Object.freeze({
  reconcile: 'Reconciliation of disputed bills against NERC monthly energy caps and refund/credit of excess charges at the next billing cycle (NERC CPR 2023, Sections 35, 36 & 42).',
  band: 'Written confirmation of feeder service-band compliance, mandatory downgrade where Band A failed for 7 consecutive days, and tariff compensation under Order NERC/2023/003.',
  meter: 'Immediate installation/replacement of a working prepaid meter within the 10-working-day MAP window or verified free MAF allocation (Order NERC/2026/121), plus transfer of any verified unused credit.',
  reconnect: 'Immediate reconnection of electricity supply within 48 hours and cancellation of any unauthorized disconnection or reconnection fee (NERC CPR 2023, Sections 11–18).',
  debt: 'Itemized written billing statement separating prior-occupier arrears or unexplained prepaid deductions, and restoration of accurate vending.',
});

export function petitionText(record, selectedRemedies = [], prepared = localDate()) {
  const place = directory.states[record.state];
  const supplier = record.supplier === 'other'
    ? (record.otherSupplier || 'Electricity Distributor / Supplier on Bill')
    : (directory.suppliers[record.supplier]?.label || 'Electricity Distributor / Supplier on Bill');
  const route = complaintRoute(record);
  const timeline = escalationTimeline(record, prepared);
  const addressee = place?.scope === 'state'
    ? 'The Chairman / Head of Consumer Affairs,\n' + place.regulator + ' (' + place.name + ')'
    : 'The Secretary,\nNERC Consumer Complaints Forum Office' + (place ? ' (' + place.name + ' jurisdiction)' : '');
  const chosenRemedies = (selectedRemedies || []).filter(k => Object.hasOwn(petitionRemedies, k)).map(k => petitionRemedies[k]);
  if (!chosenRemedies.length) {
    if (record.issue === 'billing') chosenRemedies.push(petitionRemedies.reconcile);
    else if (record.issue === 'band') chosenRemedies.push(petitionRemedies.band);
    else if (record.issue === 'meter') chosenRemedies.push(petitionRemedies.meter);
    else if (record.issue === 'supply') chosenRemedies.push(petitionRemedies.reconnect);
    else if (record.issue === 'prepaid') chosenRemedies.push(petitionRemedies.debt);
    else chosenRemedies.push('A written investigation, reconciliation of the customer’s account, and appropriate statutory redress.');
  }

  const lines = [
    'FORMAL ELECTRICITY CONSUMER PETITION',
    '====================================',
    'Date: ' + prepared,
    '',
    'TO:',
    addressee,
    place?.email ? 'Email: ' + place.email : '',
    place?.phone ? 'Phone: ' + place.phone : '',
    place?.contact ? 'Directory / Portal: ' + place.contact : '',
    '',
    'COMPLAINANT DETAILS (Fill in by hand after printing — never stored in browser):',
    'Full Name: ____________________________________________',
    'Service Address: ______________________________________',
    'Account / Meter No.: __________________________________',
    'Phone / Email: ________________________________________',
    '',
    'RESPONDENT (SUPPLIER): ' + supplier,
    place?.licensees?.length ? 'State-Licensed Distribution Subsidiary (NERC 2025 Annual Report): ' + place.licensees.join('; ') : '',
    'State / Jurisdiction: ' + (place?.name || 'Not specified'),
    'Dispute Category: ' + (issues[record.issue] || 'Electricity service / billing dispute'),
    'Supplier Complaint Reference: ' + (record.reference || '________________ (Attach acknowledgement if issued)'),
    'Amount in Dispute: ' + (record.amount ? '₦' + record.amount : 'Not specified / non-monetary relief'),
    '',
    '1. STATEMENT OF COMPLAINT',
    record.question || 'Please state the exact billing, metering, tariff-band or disconnection complaint here.',
    '',
    '2. CHRONOLOGY OF PRIOR ENGAGEMENT WITH SUPPLIER',
  ].filter(line => line !== '');

  if (!record.entries.length) {
    lines.push('- No supplier contact entries recorded yet. Attach dates and copies of written complaint submissions before filing.');
  } else {
    for (const {entry} of chronological(record.entries)) {
      lines.push('- ' + entry.date + ' | ' + events[entry.kind] + (entry.channel ? ' (' + entry.channel + ')' : '') + ': ' + entry.note);
    }
  }

  lines.push(
    '',
    '3. STATUTORY ESCALATION STATUS',
    timeline.summary,
    route.next,
    '',
    '4. RELIEF / REMEDIES REQUESTED',
    ...chosenRemedies.map((text, idx) => (idx + 1) + '. ' + text),
    '',
    '5. EVIDENCE CHECKLIST (Tick attached copies)',
    '[ ] Copy of disputed bill(s) or prepaid vending receipt(s)',
    '[ ] Copy of written complaint to supplier and complaint reference / ticket number',
    '[ ] Copy of supplier reply (or proof that 15 working days / 30 days elapsed without resolution)',
    '[ ] Supporting photos / supply-hours log / NERC cap printout / tenancy agreement (where applicable)',
    '',
    'Complainant Signature: ___________________________    Date: _______________',
    '',
    'Prepared using PowerLens Nigeria (NERC Customer Protection Regulations 2023 reference; no account or meter number stored in browser).'
  );
  return lines.join('\n');
}
