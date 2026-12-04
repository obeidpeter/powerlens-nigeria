import directory from './data/complaint-routes.mjs';
import {savedKey, casesKey, autosaveKey, issues, events, blankRecord, localDate, validatedEntry, checkRecord, takeReceiptDraft, draftOrigin,
  loadCases, saveCase, deleteCase, caseLabel, escalationTimeline, complaintDeadlineEvents, whatsappText, whatsappLink, chronological, complaintRoute, nextStep, recordText,
  petitionRemedies, petitionText} from './complaint-record-model.mjs';
import {buildCalendarIcs, downloadCalendarIcs} from './calendar-ics.mjs';

const id = key => document.getElementById(key);
const controls = {state:id('complaint-state'),supplier:id('complaint-supplier'),otherSupplier:id('other-supplier'),
  issue:id('complaint-issue'),question:id('complaint-question'),amount:id('complaint-amount'),reference:id('complaint-reference')};
const status = message => {id('complaint-status').textContent = message;};
let cases = [];
let activeCaseId = null;
let record = blankRecord();
let draft = null;
let storageChanged = false;
let dirty = false;

function writeAutosave() {
  try {
    sessionStorage.setItem(autosaveKey, JSON.stringify({activeCaseId, record}));
  } catch {}
}
function clearAutosave() {
  dirty = false;
  try { sessionStorage.removeItem(autosaveKey); } catch {}
}
function markDirty() {
  dirty = true;
  writeAutosave();
}
function hasUnsavedEntryText() {
  return Boolean(id('entry-note')?.value.trim() || id('entry-channel')?.value.trim());
}
window.addEventListener('beforeunload', event => {
  if (!dirty && !hasUnsavedEntryText()) return;
  event.preventDefault();
  event.returnValue = '';
});

try {
  draft = takeReceiptDraft(window.sessionStorage);
} catch {
  status('Temporary browser storage is unavailable. You can type your question below.');
}
try {
  cases = loadCases(localStorage);
  if (cases.length) {
    activeCaseId = cases[0].id;
    record = checkRecord(cases[0].record);
  }
} catch {
  status('The saved complaints on this device could not be opened. Download any notes you make here, or start a new complaint.');
}
if (draft) {
  if (!cases.length) {
    record = draft;
    draft = null;
    markDirty();
    status('The question from your ' + draftOrigin(record) + ' is ready. Edit it before contacting customer care.');
  } else {
    id('draft-title').textContent = 'Question from your ' + draftOrigin(draft);
    id('draft-preview').textContent = draft.question;
    id('draft-choice').hidden = false;
  }
} else {
  // Recover an unsaved tab auto-draft after an accidental browser refresh.
  try {
    const rawAuto = sessionStorage.getItem(autosaveKey);
    if (rawAuto) {
      const parsed = JSON.parse(rawAuto);
      const recovered = checkRecord(parsed?.record);
      const hasContent = Boolean(recovered.state || recovered.question || recovered.reference || recovered.entries.length);
      if (hasContent) {
        activeCaseId = parsed.activeCaseId && cases.some(c => c.id === parsed.activeCaseId) ? parsed.activeCaseId : null;
        record = recovered;
        dirty = true;
        status('Recovered your unsaved notes from this browser tab. Choose “Save on this device” when ready.');
      }
    }
  } catch {}
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}
for (const [key,place] of Object.entries(directory.states)) controls.state.add(new Option(place.name,key));
for (const [key,label] of Object.entries(issues)) controls.issue.add(new Option(label,key));
for (const [key,label] of Object.entries(events)) id('entry-kind').add(new Option(label,key));

function supplierChoices() {
  const place = directory.states[record.state];
  controls.supplier.replaceChildren(new Option(place ? 'Choose the supplier on your bill' : 'Choose your state first',''));
  controls.supplier.disabled = !place;
  if (!place) return;
  for (const slug of place.suppliers) controls.supplier.add(new Option(directory.suppliers[slug].label,slug));
  controls.supplier.add(new Option('Another supplier on my bill','other'));
  controls.supplier.value = record.supplier;
}

function renderCases() {
  const list = id('complaint-case-list');
  if (!list) return;
  list.replaceChildren();
  if (!cases.length) {
    list.append(element('p','No saved complaints yet. Save this record to keep separate cases on this browser.','reader-note'));
    return;
  }
  for (const item of cases) {
    const btn = element('button', caseLabel(item.record, 'Saved case') + (item.updatedAt ? ' (' + item.updatedAt + ')' : ''), 'complaint-case-btn');
    btn.type = 'button';
    btn.setAttribute('role','listitem');
    if (item.id === activeCaseId) btn.setAttribute('aria-current','true');
    btn.addEventListener('click',() => {
      activeCaseId = item.id;
      record = checkRecord(item.record);
      storageChanged = false;
      clearAutosave();
      resetEntry();
      render();
      status('Opened saved case: ' + caseLabel(record) + '.');
    });
    list.append(btn);
  }
}

function renderRoute() {
  const route = complaintRoute(record);
  const box = id('complaint-route');
  box.replaceChildren(element('p',route.first));
  for (const note of route.notes) box.append(element('p',note));
  if (record.state) {
    box.append(element('h3','Unresolved complaint'),element('p',route.next));
    for (const contact of route.contacts) box.append(element('p',contact));
  }
  const links = document.createElement('ul');
  for (const [label,url] of route.links) {
    const anchor = element('a',label);
    anchor.href = url;
    const entry = document.createElement('li');
    entry.append(anchor);
    links.append(entry);
  }
  box.append(links,element('small','Routes reviewed ' + directory.reviewed + '.'));
}

function renderCountdown() {
  const box = id('complaint-countdown');
  if (!box) return;
  const info = escalationTimeline(record);
  box.dataset.state = info.status;
  box.replaceChildren();
  const title = info.status === 'ready' ? 'Escalation window reached'
    : info.status === 'extended' ? 'Initial 15-working-day window passed'
    : info.status === 'waiting' ? 'Escalation countdown'
    : info.status === 'resolved' ? 'Resolved'
    : info.status === 'escalated' ? 'With regulator'
    : 'Escalation timeline';
  box.append(element('strong', title), element('p', info.summary));
  const ref = element('a','NERC Customer Protection Regulations 2023 (Section 43)');
  ref.href = info.source;
  box.append(ref);
  const icsBtn = id('complaint-ics');
  if (icsBtn) icsBtn.hidden = !info.started || info.status === 'resolved' || info.status === 'escalated';
  const petitionDrawer = id('complaint-petition-drawer');
  if (petitionDrawer && (info.status === 'ready' || info.status === 'extended')) petitionDrawer.open = true;
}

function renderLog() {
  const list = id('entry-list');
  list.replaceChildren();
  id('entry-empty').hidden = record.entries.length > 0;
  for (const {entry,index} of chronological(record.entries)) {
    const row = document.createElement('li');
    const heading = entry.date + ' · ' + events[entry.kind] + (entry.channel ? ' · ' + entry.channel : '');
    row.append(element('strong',heading),element('p',entry.note));
    const remove = element('button','Remove this entry');
    remove.type = 'button';
    remove.setAttribute('aria-label','Remove ' + events[entry.kind] + ' entry dated ' + entry.date);
    remove.addEventListener('click',()=>{
      record.entries.splice(index,1);
      markDirty();
      renderLog();
      updateSummary();
      status('Entry removed from this tab. Choose Save to update the device copy.');
    });
    row.append(remove);
    list.append(row);
  }
  id('complaint-progress').textContent = record.entries.length ? nextStep(record) : '';
  renderCountdown();
}

function selectedRemedies() {
  const box = id('petition-remedy-list');
  if (!box) return [];
  return [...box.querySelectorAll('input[type="checkbox"]:checked')].map(cb => cb.value);
}

function updatePetition() {
  const preview = id('petition-preview');
  if (preview) preview.textContent = petitionText(record, selectedRemedies());
}

function updateSummary() {
  id('complaint-summary').textContent = recordText(record);
  const wa = id('complaint-whatsapp');
  if (wa) wa.href = whatsappLink(whatsappText(record));
  updatePetition();
  id('other-supplier-label').hidden = record.supplier !== 'other';
  id('complaint-reopen').hidden = !activeCaseId && !storageChanged;
  id('complaint-delete').hidden = !activeCaseId;
}
function render() {
  renderCases();
  supplierChoices();
  for (const [key,control] of Object.entries(controls)) control.value = record[key];
  renderRoute();
  renderLog();
  updateSummary();
}
for (const [key,control] of Object.entries(controls)) {
  control.addEventListener(control.tagName === 'SELECT' ? 'change' : 'input',()=>{
    record[key] = control.value;
    if (key === 'state') {
      record.supplier = '';
      record.otherSupplier = '';
      controls.otherSupplier.value = '';
      supplierChoices();
    }
    if (key === 'supplier' && record.supplier !== 'other') {
      record.otherSupplier = '';
      controls.otherSupplier.value = '';
    }
    if (key === 'supplier' || key === 'state') renderRoute();
    if (key === 'state' || key === 'issue') renderCountdown();
    markDirty();
    updateSummary();
    status('');
  });
}
id('complaint-new-case')?.addEventListener('click',()=>{
  activeCaseId = null;
  record = blankRecord();
  storageChanged = false;
  clearAutosave();
  resetEntry();
  render();
  status('Started a new blank complaint in this tab. Your previously saved cases remain intact.');
});
id('use-draft').addEventListener('click',()=>{
  if (!draft) return;
  activeCaseId = null;
  record = draft;
  draft = null;
  id('draft-choice').hidden = true;
  markDirty();
  render();
  status('Started a new case with the question from your ' + draftOrigin(record) + '. Your earlier saved cases remain intact.');
});
id('ignore-draft').addEventListener('click',()=>{
  draft = null;
  id('draft-choice').hidden = true;
  status('Kept the current record.');
});
function resetEntry() {
  id('entry-form').reset();
  id('entry-date').value = localDate();
}
id('entry-form').addEventListener('submit',event=>{
  event.preventDefault();
  try {
    const entry = validatedEntry({date:id('entry-date').value,kind:id('entry-kind').value,channel:id('entry-channel').value,note:id('entry-note').value});
    record.entries.push(entry);
    markDirty();
    renderLog();
    updateSummary();
    resetEntry();
    status('Entry added to this tab. Choose Save to keep the updated log on this device.');
  } catch (error) {
    status(error.message);
  }
});
id('complaint-ics')?.addEventListener('click', () => {
  const calEvents = complaintDeadlineEvents(record, localDate(), {origin: location.origin});
  if (!calEvents.length) return;
  const ics = buildCalendarIcs(calEvents, {calendarName: 'PowerLens Complaint Escalation Deadlines'});
  downloadCalendarIcs(ics, 'powerlens-complaint-deadlines-' + localDate() + '.ics');
  status('Downloaded .ics calendar file with 15-working-day CCU and 30-day escalation reminders.');
});
function ready() {
  if (id('entry-note').value.trim() || id('entry-channel').value.trim()) {
    status('Add the unfinished entry to the log, or clear its text before continuing.');
    id('entry-note').focus();
    return false;
  }
  try {
    checkRecord(record);
    return true;
  } catch (error) {
    status(error.message);
    controls.amount.focus();
    return false;
  }
}
id('complaint-save').addEventListener('click',()=>{
  if (!ready()) return;
  try {
    const savedResult = saveCase(localStorage, record, activeCaseId);
    activeCaseId = savedResult.id;
    cases = savedResult.cases;
    storageChanged = false;
    clearAutosave();
    renderCases();
    updateSummary();
    status('Saved on this device (' + cases.length + (cases.length === 1 ? ' case stored' : ' cases stored') + ').');
  } catch (error) {
    status(error.message || 'The device copy could not be saved. Download the text to keep your record.');
  }
});
id('complaint-reopen').addEventListener('click',()=>{
  if (!window.confirm('Reopen the saved copy and discard unsaved notes in this tab?')) return;
  try {
    cases = loadCases(localStorage);
    const found = cases.find(item => item.id === activeCaseId) || cases[0] || null;
    activeCaseId = found ? found.id : null;
    record = found ? checkRecord(found.record) : blankRecord();
    storageChanged = false;
    clearAutosave();
    resetEntry();
    render();
    status(found ? 'Opened the saved case.' : 'No saved cases remain on this device.');
  } catch {
    status('The saved copy could not be read.');
  }
});
id('complaint-delete').addEventListener('click',()=>{
  if (!activeCaseId) return;
  if (!window.confirm('Delete this saved complaint case from this browser? Other saved cases remain untouched.')) return;
  try {
    cases = deleteCase(localStorage, activeCaseId);
    const next = cases[0] || null;
    activeCaseId = next ? next.id : null;
    record = next ? checkRecord(next.record) : blankRecord();
    storageChanged = false;
    clearAutosave();
    resetEntry();
    render();
    status('Saved case deleted.');
  } catch {
    status('The browser could not delete the saved copy.');
  }
});
id('complaint-clear').addEventListener('click',()=>{
  if (!window.confirm('Clear the complaint and unfinished entries in this tab? Any saved cases will remain.')) return;
  activeCaseId = null;
  record = blankRecord();
  clearAutosave();
  resetEntry();
  render();
  status('This tab has been cleared.');
});
window.addEventListener('storage',event=>{
  if (event.key !== savedKey && event.key !== casesKey && event.key !== null) return;
  storageChanged = true;
  updateSummary();
  status('Saved cases changed in another tab. Download your edits or reopen the saved copy.');
});
id('complaint-copy-wa')?.addEventListener('click',async()=>{
  if (!ready()) return;
  const text = whatsappText(record);
  try {
    await navigator.clipboard.writeText(text);
    status('WhatsApp message copied. Paste it into your supplier’s customer-care chat.');
  } catch {
    status('Copying is blocked here. Use “Send on WhatsApp” or copy from the summary below.');
  }
});
id('complaint-print').addEventListener('click',()=>{
  if (!ready()) return;
  updateSummary();
  window.print();
});
window.addEventListener('beforeprint',updateSummary);
id('complaint-export').addEventListener('click',()=>{
  if (!ready()) return;
  const blob = new Blob([recordText(record) + '\n'],{type:'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'powerlens-electricity-complaint-' + localDate() + '.txt';
  anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  status('Downloaded the complaint record as text.');
});

const remedyBox = id('petition-remedy-list');
if (remedyBox) {
  for (const [key, labelText] of Object.entries(petitionRemedies)) {
    const lbl = element('label', undefined, 'complaint-remedy-item');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = key;
    cb.addEventListener('change', updatePetition);
    lbl.append(cb, element('span', labelText));
    remedyBox.append(lbl);
  }
}
id('petition-copy')?.addEventListener('click', async () => {
  if (!ready()) return;
  const text = petitionText(record, selectedRemedies());
  try {
    await navigator.clipboard.writeText(text);
    status('Formal petition copied. Fill in your personal account details offline before submitting.');
  } catch {
    status('Copying is blocked here. Expand “Preview formal petition text” to copy manually.');
  }
});
id('petition-print')?.addEventListener('click', () => {
  if (!ready()) return;
  updatePetition();
  const details = id('petition-preview')?.closest('details');
  if (details) details.open = true;
  document.body.classList.add('print-petition');
  window.print();
  window.setTimeout(() => document.body.classList.remove('print-petition'), 500);
});
id('petition-export')?.addEventListener('click', () => {
  if (!ready()) return;
  const blob = new Blob([petitionText(record, selectedRemedies()) + '\n'], {type:'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'powerlens-formal-petition-' + localDate() + '.txt';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  status('Downloaded the formal regulator petition as text.');
});
resetEntry();
render();
id('complaint-app').hidden = false;
