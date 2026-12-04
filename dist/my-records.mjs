import {clearVault, exportVault, inspectVault, restoreVault} from './local-vault-model.mjs';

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
    : 'No saved PowerLens records found in this browser yet. Records you save in Supply Diary, Complaint Record, or Before You Rent will appear here.';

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
}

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
  if (!window.confirm('Delete all saved PowerLens records (complaints, supply diary, viewing checklists and preferences) from this browser? Download a backup first if you need them.')) return;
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
