import directory from './data/complaint-routes.mjs';
import {savedKey, issues, events, blankRecord, localDate, validatedEntry, checkRecord, takeReceiptDraft, draftOrigin, saveRecord, chronological, complaintRoute, nextStep, recordText} from './complaint-record-model.mjs';

const id = key => document.getElementById(key);
const controls = {state:id('complaint-state'),supplier:id('complaint-supplier'),otherSupplier:id('other-supplier'),
  issue:id('complaint-issue'),question:id('complaint-question'),amount:id('complaint-amount'),reference:id('complaint-reference')};
const status = message => {id('complaint-status').textContent = message;};
let record = blankRecord();
let saved = null;
let draft = null;
let replacing = false;
let storageChanged = false;
try {
  draft = takeReceiptDraft(window.sessionStorage);
} catch {
  status('Temporary browser storage is unavailable. You can type your question below.');
}
try {
  saved = localStorage.getItem(savedKey);
  if (saved !== null) record = checkRecord(JSON.parse(saved));
} catch {
  replacing = saved !== null;
  status('The device copy could not be opened. Download any notes you make here. You can deliberately delete an unreadable device copy.');
}
if (draft) {
  if (saved === null) {
    record = draft;
    draft = null;
    status('The question from your ' + draftOrigin(record) + ' is ready. Edit it before contacting customer care.');
  } else {
    id('draft-title').textContent = 'Question from your ' + draftOrigin(draft);
    id('draft-preview').textContent = draft.question;
    id('draft-choice').hidden = false;
  }
}

function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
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
      renderLog();
      updateSummary();
      status('Entry removed from this tab. Choose Save to update the device copy.');
    });
    row.append(remove);
    list.append(row);
  }
  id('complaint-progress').textContent = record.entries.length ? nextStep(record) : '';
}

function updateSummary() {
  id('complaint-summary').textContent = recordText(record);
  id('other-supplier-label').hidden = record.supplier !== 'other';
  id('complaint-reopen').hidden = saved === null && !storageChanged;
  id('complaint-delete').hidden = saved === null;
}
function render() {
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
    updateSummary();
    status('');
  });
}
id('use-draft').addEventListener('click',()=>{
  if (!draft) return;
  record = draft;
  draft = null;
  replacing = true;
  id('draft-choice').hidden = true;
  render();
  status('The question from your ' + draftOrigin(record) + ' is open in this tab. Your previous device copy is still available.');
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
    renderLog();
    updateSummary();
    resetEntry();
    status('Entry added to this tab. Choose Save to keep the updated log on this device.');
  } catch (error) {
    status(error.message);
  }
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
  if (replacing && saved !== null && !window.confirm('Replace the saved complaint with the record open in this tab?')) return;
  try {
    saved = saveRecord(localStorage,record,saved);
    storageChanged = false;
    replacing = false;
    updateSummary();
    status('Saved on this device.');
  } catch (error) {
    if (error.message?.startsWith('The device copy changed')) {
      storageChanged = true;
      updateSummary();
      status(error.message);
    } else {
      status('The device copy could not be saved. Download the text to keep your record.');
    }
  }
});
id('complaint-reopen').addEventListener('click',()=>{
  if (!window.confirm('Reopen the saved copy and discard unsaved notes in this tab?')) return;
  try {
    const copy = localStorage.getItem(savedKey);
    record = copy === null ? blankRecord() : checkRecord(JSON.parse(copy));
    saved = copy;
    storageChanged = false;
    replacing = false;
    resetEntry();
    render();
    status(copy === null ? 'The other tab removed the saved copy.' : 'Opened the device copy.');
  } catch {
    status('The saved copy could not be read.');
  }
});
id('complaint-delete').addEventListener('click',()=>{
  if (!window.confirm('Delete the complaint saved in this browser? Notes in this tab will remain.')) return;
  try {
    if (localStorage.getItem(savedKey) !== saved) {
      status('The saved copy changed in another tab. Reopen it before deleting.');
      return;
    }
    localStorage.removeItem(savedKey);
    saved = null;
    storageChanged = false;
    replacing = false;
    updateSummary();
    status('Device copy deleted. Clear this tab to remove the notes shown here.');
  } catch {
    status('The browser could not delete the saved copy.');
  }
});
id('complaint-clear').addEventListener('click',()=>{
  if (!window.confirm('Clear the complaint and unfinished entries in this tab? Any device copy will remain.')) return;
  record = blankRecord();
  replacing = saved !== null;
  resetEntry();
  render();
  status('This tab has been cleared.');
});
window.addEventListener('storage',event=>{
  if (event.key !== savedKey && event.key !== null) return;
  // Keep unsaved edits visible while allowing the reader to reopen a new copy.
  storageChanged = true;
  updateSummary();
  status('The saved copy changed in another tab. Download your edits or reopen the saved copy.');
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
resetEntry();
render();
id('complaint-app').hidden = false;
