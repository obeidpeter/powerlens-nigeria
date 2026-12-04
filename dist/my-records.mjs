import {clearVault, exportVault, inspectVault, restoreVault} from './local-vault-model.mjs';
import {buildHearingEvidencePack, collectActiveDeadlines} from './my-records-dashboard-model.mjs';
import {buildCalendarIcs, downloadCalendarIcs} from './calendar-ics.mjs';

const el = id => document.getElementById('vault-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

function setStatus(message) {
  el('status').textContent = message;
}

let currentCalendarEvents = [];
let currentPack = {text: '', sectionsCount: 0};

function renderRadar() {
  const list = el('radar-list');
  const empty = el('radar-empty');
  const actions = el('radar-actions');
  if (!list || !empty) return;
  const {alerts, calendarEvents} = collectActiveDeadlines(localStorage, undefined, {origin: location.origin});
  currentCalendarEvents = calendarEvents;
  list.replaceChildren();
  if (!alerts.length) {
    empty.hidden = false;
    list.hidden = true;
    if (actions) actions.hidden = true;
    return;
  }
  empty.hidden = true;
  list.hidden = false;
  for (const item of alerts) {
    const li = node('li', undefined, 'vault-radar-item vault-radar-' + item.severity);
    const body = node('div', undefined, 'vault-item-main');
    body.append(node('span', item.tool, 'vault-radar-tag'), node('strong', item.title), node('p', item.detail));
    const link = node('a', 'Open');
    link.href = item.href;
    li.append(body, link);
    list.append(li);
  }
  if (actions) actions.hidden = calendarEvents.length === 0;
}

function renderEvidencePack() {
  currentPack = buildHearingEvidencePack(localStorage);
  const hasPack = currentPack.sectionsCount > 0;
  el('pack-download').disabled = !hasPack;
  el('pack-copy').disabled = !hasPack;
  el('pack-print').disabled = !hasPack;
  const details = el('pack-details');
  const preview = el('pack-preview');
  const note = el('pack-note');
  if (hasPack) {
    if (note) note.textContent = 'Ready: combines ' + currentPack.sectionsCount + ' saved record ' + (currentPack.sectionsCount === 1 ? 'section' : 'sections') + ' into one zero-PII dossier (add your name and account number offline before filing).';
    if (preview) preview.textContent = currentPack.text;
    if (details) details.hidden = false;
  } else {
    if (note) note.textContent = 'Save a complaint case, supply diary, home feeder, MAP check or prepaid receipt log first to assemble a combined NERC Forum / state regulator dossier.';
    if (preview) preview.textContent = '';
    if (details) details.hidden = true;
  }
}

function render() {
  let info;
  try {
    info = inspectVault(localStorage);
  } catch {
    setStatus('Browser local storage is blocked in this tab. Enable storage to inspect or restore records.');
    return;
  }
  el('summary').textContent = info.savedCount
    ? info.savedCount + ' PowerLens ' + (info.savedCount === 1 ? 'record group is' : 'record groups are') + ' stored on this browser (' + (info.totalBytes / 1024).toFixed(1) + ' KB total). Nothing has been uploaded to any server.'
    : 'No saved PowerLens records found in this browser yet. Records you save in Supply Diary, Complaint Record, Prepaid Receipt Log, Shared Meter, or Before You Rent will appear here.';

  const list = el('list');
  list.replaceChildren();
  for (const item of info.items) {
    const li = node('li', undefined, 'vault-item');
    li.dataset.present = String(item.present);
    const main = node('div', undefined, 'vault-item-main');
    main.append(node('strong', item.label), node('span', item.summary, 'vault-item-meta'));
    const link = node('a', 'Open tool');
    link.href = item.toolHref;
    li.append(main, link);
    list.append(li);
  }
  el('export').disabled = info.savedCount === 0;
  el('clear').disabled = info.savedCount === 0;
  renderRadar();
  renderEvidencePack();
}

el('ics-all')?.addEventListener('click', () => {
  if (!currentCalendarEvents.length) return;
  const ics = buildCalendarIcs(currentCalendarEvents, {calendarName: 'PowerLens Active Electricity Deadlines'});
  downloadCalendarIcs(ics, 'powerlens-all-deadlines-' + new Date().toISOString().slice(0, 10) + '.ics');
  setStatus('Downloaded combined .ics calendar with ' + currentCalendarEvents.length + ' electricity deadline reminder' + (currentCalendarEvents.length === 1 ? '.' : 's.'));
});

el('pack-download')?.addEventListener('click', () => {
  if (!currentPack.text) return;
  const blob = new Blob([currentPack.text], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'powerlens-hearing-evidence-pack-' + new Date().toISOString().slice(0, 10) + '.txt';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus('Downloaded combined Hearing Evidence Pack (.txt). Add your personal account details offline before filing.');
});

el('pack-copy')?.addEventListener('click', async () => {
  if (!currentPack.text) return;
  try {
    await navigator.clipboard.writeText(currentPack.text);
    setStatus('Combined Hearing Evidence Pack copied to clipboard.');
  } catch {
    el('pack-details').open = true;
    setStatus('Copying is blocked here. Expand “Preview combined evidence pack” above to copy manually.');
  }
});

el('pack-print')?.addEventListener('click', () => {
  if (!currentPack.text) return;
  el('pack-details').open = true;
  window.print();
});

el('export').addEventListener('click', () => {
  try {
    const json = exportVault(localStorage);
    const blob = new Blob([json], {type: 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'powerlens-my-records-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Downloaded your unified PowerLens local backup. Keep the file somewhere safe.');
  } catch (error) {
    setStatus(error.message || 'Could not export local records.');
  }
});

el('import').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 4000000) throw new Error('That file is too large to be a PowerLens local backup.');
    const overwrite = el('overwrite').checked;
    const text = await file.text();
    const res = restoreVault(localStorage, text, {overwrite});
    render();
    setStatus('Restored ' + res.restored + ' record group' + (res.restored === 1 ? '' : 's')
      + (res.skipped ? ' (' + res.skipped + ' existing group' + (res.skipped === 1 ? '' : 's') + ' kept untouched).' : '.'));
  } catch (error) {
    setStatus(error.message);
  }
});

el('clear').addEventListener('click', () => {
  if (!window.confirm('Delete all saved PowerLens records (complaints, supply diary, receipt log, shared meter, viewing checklists and preferences) from this browser? Download a backup first if you need them.')) return;
  try {
    const removed = clearVault(localStorage);
    render();
    setStatus('Cleared ' + removed + ' saved record group' + (removed === 1 ? '' : 's') + ' from this browser.');
  } catch (error) {
    setStatus(error.message || 'Could not clear browser storage.');
  }
});

window.addEventListener('storage', render);
render();
el('app').hidden = false;
