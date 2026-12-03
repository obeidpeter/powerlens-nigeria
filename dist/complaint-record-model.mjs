import directory from './data/complaint-routes.mjs';

export const savedKey = 'powerlens.complaint-record.v1';
export const draftKey = 'powerlens.complaint-draft.v1';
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
const draftOrigins = {prepaid:'receipt check', band:'supply diary', billing:'bill check'};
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
