import {dates, importWeek, labels, lagosTime} from './gudu-week-model.mjs';
import {checkPilot, codes, emptyCase, fields, makeReview, newPilot, revisedConsent} from './gudu-report-model.mjs';

const el = id => document.getElementById('g-'+id);
const today = () => lagosTime().slice(0,10);
const makeOption = (value, label = value) => new Option(label,value);
let figuresReconfirmed = false, wordsReconfirmed = false;
let db, pilot, revision, selectedCase, selectedDay, reference, dirty = false, busy = false;
const notice = message => { el('notice').textContent = message; };
function openDB() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open('powerlens-gudu-five-trader-report',1);
    req.onupgradeneeded = () => req.result.createObjectStore('weeks');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(Error('Private storage is unavailable. Open the workbook on a browser that allows device storage.'));
    req.onblocked = () => reject(Error('Close other open workbook tabs and reopen this page.'));
  });
}
function get(start) {
  return new Promise((resolve,reject) => {
    const req = db.transaction('weeks').objectStore('weeks').get(start);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(Error('The saved workbook could not be read.'));
  });
}
function put(next, expected) {
  checkPilot(next);
  return new Promise((resolve,reject) => {
    const tx = db.transaction('weeks','readwrite'), store = tx.objectStore('weeks');
    let error;
    const req = store.get(next.start);
    req.onsuccess = () => {
      if ((req.result?.revision || 0) !== expected) {
        error = Error('A newer copy of this week is already saved. Reopen the week and verify its entries before saving again.');
        tx.abort();
        return;
      }
      store.put({revision:expected+1,pilot:next}, next.start);
    };
    tx.oncomplete = () => resolve(expected+1);
    tx.onabort = tx.onerror = () => reject(error || Error('Could not save on this device. Your last saved workbook is intact.'));
  });
}
function gates() {
  el('record').disabled = !el('enrol').checked;
  el('figures').disabled = el('words').disabled = !el('enrol').checked;
  el('quote').disabled = !el('enrol').checked;
}
function evidence() {
  const list = el('evidence');
  list.replaceChildren();
  if (!reference) return;
  const items = reference.entries.filter(e => e.case === el('ref-case').value && e.at.slice(0,10) === selectedDay);
  const lines = items.map(e => e.at.slice(11)+' · '+labels[e.kind]+(e.kind === 'spending' ? ' · ₦'+e.amount.toLocaleString('en-NG')+' ('+e.basis+')' : ''));
  for (const line of lines.length ? lines : ['No phone events recorded for this case on this date.']) {
    const item = document.createElement('li'); item.textContent = line; list.append(item);
  }
}
function render() {
  const c = pilot.cases[selectedCase], row = c.days[selectedDay];
  el('start').value = pilot.start;
  el('case').value = selectedCase;
  el('day').replaceChildren(...dates(pilot.start).map(d => makeOption(d)));
  el('day').value = selectedDay;
  el('enrol').checked = c.enrolled;
  el('figures').checked = c.figures;
  el('words').checked = c.words;
  el('quote').value = c.quote;
  for (const f of fields) el(f).value = row?.[f] ?? '';
  el('basis').value = row?.basis || '';
  el('withdraw').disabled = !c.enrolled;
  const count = Object.values(pilot.cases).filter(x=>x.enrolled).length;
  el('progress').textContent = count+' of 5 enrolled · Case '+selectedCase+' has entries on '+Object.keys(c.days).length+' of 7 dates · '+(row ? 'This date has saved observations.' : 'This date has no observations.');
  dirty = false; figuresReconfirmed = false; wordsReconfirmed = false;
  gates(); evidence();
}
async function open(start) {
  dates(start);
  const stored = await get(start);
  pilot = stored ? checkPilot(stored.pilot) : newPilot(start);
  revision = stored?.revision || 0;
  selectedDay = start; selectedCase = 'A'; reference = null;
  el('reference').value = ''; render();
}
async function save(next, expected = revision) {
  revision = await put(next,expected);
  pilot = next;
  render();
}
function discard() { return !dirty || window.confirm('Discard unsaved changes to this case and date?'); }
function download(name, object) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(object,null,2)],{type:'application/json'}));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function readJSON(input) {
  const file = input.files[0];
  if (!file || file.size > 2*1024*1024) throw Error('Choose a JSON workbook under 2 MB.');
  try { return JSON.parse(await file.text()); } catch { throw Error('This file contains invalid JSON.'); }
}
function act(id,event,handler) {
  el(id).addEventListener(event,async e => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    document.getElementById('report-app').inert = true;
    try { await handler(); } catch (err) { notice(err.message); }
    finally { busy = false; document.getElementById('report-app').inert = false; }
  });
}
async function start() {
  document.getElementById('report-app').hidden = false;
  el('case').replaceChildren(...codes.map(c => makeOption(c,'Case '+c)));
  try {
    db = await openDB();
    await open(today());
  } catch (err) {
    el('form').hidden = true;
    for (const id of ['load','packet','backup','restore','reference','case','day']) el(id).disabled = true;
    notice(err.message); return;
  }
  el('form').addEventListener('input',event=>{
    dirty = true;
    if ([...fields,'basis'].some(f => event.target === el(f))) {
      if (el('figures').checked) notice('Figures changed. Obtain permission again for the revised week before including it in totals.');
      el('figures').checked = false; figuresReconfirmed = false;
    }
    if (event.target === el('quote')) {
      if (el('words').checked) notice('Wording changed. Obtain permission for these exact words before saving.');
      el('words').checked = false; wordsReconfirmed = false;
    }
    if (event.target === el('figures')) figuresReconfirmed = el('figures').checked;
    if (event.target === el('words')) wordsReconfirmed = el('words').checked;
    gates();
  });
  el('form').addEventListener('change',()=>{dirty = true; gates();});
  act('load','click',async()=>{ if (discard()) { await open(el('start').value); notice('Opened the selected week.'); } });
  function choose(id,previous,update) {
    act(id,'change',()=>{
      if (!discard()) { el(id).value = previous(); return; }
      update(el(id).value); render(); notice('');
    });
  }
  choose('case',()=>selectedCase,code=>{selectedCase=code;});
  choose('day',()=>selectedDay,day=>{selectedDay=day;});
  act('form','submit',async()=>{
    const next = structuredClone(pilot), c = next.cases[selectedCase];
    if (!el('enrol').checked) {
      if (c.enrolled) throw Error('Use “Withdraw this case” to remove consent and all its entries.');
      throw Error('Obtain and record permission before saving a private diary.');
    }
    c.enrolled = true;
    const row = Object.fromEntries(fields.map(f => [f, el(f).value === '' ? null : Number(el(f).value)]));
    row.basis = el('basis').value;
    const missing = fields.every(f => row[f] === null);
    Object.assign(c,revisedConsent(pilot.cases[selectedCase],selectedDay,missing ? null : row,{
      figures:el('figures').checked, words:el('words').checked, quote:el('quote').value, figuresReconfirmed, wordsReconfirmed
    }));
    if (missing) {
      if (row.basis) throw Error('Enter the generator payment amount or clear its evidence basis.');
      if (c.days[selectedDay] && !window.confirm('Remove this date’s saved observations and mark it missing?')) return;
      delete c.days[selectedDay];
    } else {
      if (selectedDay > today()) throw Error('Record actual observations only after the trading date begins in Abuja.');
      c.days[selectedDay] = row;
    }
    await save(next); notice('Saved Case '+selectedCase+' on this device.');
  });
  act('withdraw','click',async()=>{
    if (!window.confirm('Remove all seven dates, any words and all permissions for Case '+selectedCase+' from this workbook?')) return;
    const next = structuredClone(pilot); next.cases[selectedCase] = emptyCase();
    await save(next); notice('Case withdrawn. Replace earlier backups and pending review packets held by the reporting team.');
  });
  async function checkExport() {
    if (dirty) throw Error('Save this case and date before exporting.');
    const stored = await get(pilot.start);
    if ((stored?.revision || 0) !== revision) throw Error('This week changed in another tab. Reopen the week before exporting.');
  }
  act('backup','click',async()=>{
    await checkExport();
    download('gudu-private-'+pilot.start+'.json',pilot); notice('Private workbook prepared.');
  });
  act('packet','click',async()=>{
    await checkExport();
    if (dates(pilot.start)[6] >= today()) throw Error('Prepare the review packet once the reporting week has ended in Abuja.');
    download('gudu-owner-review-'+pilot.start+'.json',makeReview(pilot)); notice('Anonymous packet prepared for owner review.');
  });
  act('restore','change',async()=>{
    try {
      if (!discard()) return;
      const incoming = checkPilot(await readJSON(el('restore'))), existing = await get(incoming.start);
      if (existing && JSON.stringify(existing.pilot) !== JSON.stringify(incoming))
        throw Error('This week already has a different saved copy. Restore on another trusted browser to compare the two.');
      if (!existing) await put(incoming,0);
      await open(incoming.start); notice('Restored the private workbook for '+incoming.start+'.');
    } finally { el('restore').value=''; }
  });
  act('reference','change',async()=>{
    try {
      const source = importWeek(await readJSON(el('reference')));
      if (source.start !== pilot.start) throw Error('Choose a phone diary with the same start date as this workbook.');
      reference = source; evidence(); notice('Reference diary loaded for this session. Check the case and date before using these entries.');
    } finally { el('reference').value=''; }
  });
  el('ref-case').addEventListener('change',evidence);
  window.addEventListener('beforeunload',e=>{if (dirty) { e.preventDefault(); e.returnValue=''; }});
}
start();
