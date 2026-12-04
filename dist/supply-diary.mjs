import directory from './data/complaint-routes.mjs';
import {bandHours} from './service-bands.mjs';
import {storageKey, states, newDiary, addChange, setTotal, removeEntry, currentState, changes, totals, review, verdict, hoursText, dateText,
  recordText, complaintQuestion, triggerComplaintQuestion, complianceTriggers, toCSV, exportDiary, importDiary, saveDiary, loadDiary, exampleDiary, lagosNow} from './supply-diary-model.mjs';
import {serviceRules} from './supply-rules.mjs';
import {buildFactCardSvg, downloadPngCard, downloadSvgCard} from './fact-card.mjs';

const id = key => document.getElementById('diary-' + key);
const status = message => {id('status').textContent = message;};
const shareStatus = message => {id('share-status').textContent = message;};
const dayLabel = new Intl.DateTimeFormat('en-GB',{weekday:'short', day:'numeric', month:'short', timeZone:'UTC'});
const stampText = stamp => dayLabel.format(new Date(stamp.slice(0,10) + 'T00:00:00Z')) + ', ' + stamp.slice(11);
const shown = 14;

let diary = newDiary();
let example = null;
let unreadable = false;
let saving = true;
let showAll = false;

try {
  diary = loadDiary(localStorage);
} catch (error) {
  // A storage failure and a damaged copy need different warnings.
  try {
    unreadable = localStorage.getItem(storageKey) !== null;
  } catch { saving = false; }
  if (!unreadable) saving = false;
}

const active = () => example || diary;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function commit(update, done) {
  if (example) return;
  if (unreadable && !window.confirm('The diary saved on this phone cannot be read. Start a new diary and replace it?')) return;
  try {
    let base = diary;
    // Another tab may have added entries since this one loaded.
    if (saving && !unreadable) { try { base = loadDiary(localStorage); } catch { base = diary; } }
    diary = update(base);
    unreadable = false;
    if (saving) {
      try { saveDiary(localStorage,diary); } catch { saving = false; }
    }
    render();
    status(done + (saving ? '' : ' This browser is not saving the diary. Download a backup before you close the tab.'));
  } catch (error) {
    status(error.message);
  }
}

for (const [band,hours] of Object.entries(bandHours)) id('band').add(new Option('Band ' + band + ' · at least ' + hours + ' hours a day',band));
for (const [slug,place] of Object.entries(directory.states)) id('state').add(new Option(place.name,slug));

function supplierChoices(current) {
  const place = directory.states[current.state], select = id('supplier');
  select.replaceChildren(new Option(place ? 'Choose the supplier on your bill' : 'Choose your state first',''));
  select.disabled = !place || Boolean(example);
  if (!place) return;
  for (const slug of place.suppliers) select.add(new Option(directory.suppliers[slug].label,slug));
  select.add(new Option('Another supplier on my bill','other'));
  select.value = current.supplier;
}

function renderNow(current) {
  const state = currentState(current), line = id('now');
  if (!state) {
    line.textContent = 'No entries yet. Tap a button the next time the light changes, or now to start the record.';
    return;
  }
  const idle = (Date.parse(lagosNow() + ':00Z') - Date.parse(state.confirmed + ':00Z')) / 3600000;
  let text = state.kind === 'unknown' ? 'Not recorded since ' + stampText(state.since) + '.'
    : 'The light has been ' + (state.kind === 'on' ? 'ON' : 'OFF') + ' since ' + stampText(state.since) + '.';
  if (state.confirmed !== state.since) text += ' Last confirmed ' + stampText(state.confirmed) + '.';
  if (!example && idle >= 12) text += ' Nothing recorded for ' + Math.floor(idle) + ' hours. If the light changed, add the time below. If not, confirm it now.';
  line.textContent = text;
}

function figure(label, value, note) {
  const box = element('div');
  box.append(element('dt',label),element('dd',value));
  if (note) box.append(element('dd',note,'diary-figure-note'));
  return box;
}

function dayNote(day, result, today) {
  const memory = day.basis === 'total' ? ' · total from memory' : '';
  if (!day.complete) return (day.date === today ? 'Today so far · ' : 'Part recorded · ') + hoursText(day.recorded / 60) + ' of 24 h';
  if (result.minimum === null) return 'Full day' + memory;
  return (day.hours < result.minimum ? 'Below the ' + result.minimum + '-hour minimum' : 'Meets the minimum') + memory;
}

function renderDays(result) {
  const today = lagosNow().slice(0,10), body = id('days');
  const rows = [...result.days].reverse(), visible = showAll ? rows : rows.slice(0,shown);
  body.replaceChildren();
  for (const day of visible) {
    const row = element('tr'), head = element('th',dayLabel.format(new Date(day.date + 'T00:00:00Z')));
    head.scope = 'row';
    const cell = element('td'), meter = element('span',undefined,'diary-meter'), fill = element('span');
    meter.style.setProperty('--recorded',(day.recorded / 14.4).toFixed(2) + '%');
    fill.style.width = (day.on / 14.4).toFixed(2) + '%';
    meter.append(fill);
    meter.setAttribute('aria-hidden','true');
    const below = day.complete && result.minimum !== null && day.hours < result.minimum;
    cell.append(meter,element('b',hoursText(day.hours)));
    row.append(head,cell,element('td',dayNote(day,result,today),below ? 'diary-below' : ''));
    row.title = dateText(day.date) + ': ' + hoursText(day.hours) + ' with light, ' + hoursText(day.off / 60) + ' without' +
      (day.unknown ? ', ' + hoursText(day.unknown / 60) + ' not recorded' : '') + '.';
    body.append(row);
  }
  id('chart').hidden = !rows.length;
  id('more').hidden = showAll || rows.length <= shown;
  id('more').textContent = 'Show all ' + rows.length + ' days';
  const table = body.closest('table');
  if (result.minimum === null) {
    table.style.removeProperty('--minimum');
    id('scale-min').textContent = '';
  } else {
    table.style.setProperty('--minimum',(100 * result.minimum / 24).toFixed(3) + '%');
    id('scale-min').textContent = result.minimum + ' h';
  }
  id('days-caption').textContent = 'Hours of light each day' + (result.minimum === null ? '' : '. The line marks the Band ' + result.band + ' minimum of ' + result.minimum + ' hours');
  id('chart-note').textContent = 'Each bar shows the hours with light out of the hours recorded that day. A shorter track means part of the day was not recorded.';
}

function renderFigures(result) {
  const box = id('figures');
  box.replaceChildren();
  box.hidden = !result.week;
  if (!result.week) return;
  box.append(figure('Average, latest 7 days recorded',hoursText(result.week.average) + ' a day','from ' + result.week.counted + (result.week.counted === 1 ? ' full day' : ' full days')));
  if (result.minimum === null) return;
  box.append(figure('Band ' + result.band + ' minimum',result.minimum + ' h a day'),
    figure('Short by',result.week.shortfall > 0 ? hoursText(result.week.shortfall) + ' a day' : 'Nothing'),
    figure('Days below the minimum',result.below + ' of ' + result.counted,result.run.longest.length > 1 ? 'longest run ' + result.run.longest.length + ' days' : ''));
}

function link(label, url) {
  const anchor = element('a',label);
  anchor.href = url;
  return anchor;
}

function renderRules(current) {
  const box = id('rules-body'), rules = serviceRules(current);
  const sourced = item => {
    const line = element('p',item.text);
    if (item.source) line.append(' ',link(item.source.label,item.source.url));
    return line;
  };
  box.replaceChildren(...rules.paragraphs.map(sourced));
  if (rules.points.length) {
    const list = element('ul');
    for (const point of rules.points) list.append(element('li',point));
    box.append(list);
  }
  box.append(...rules.after.map(sourced));
  if (rules.links.length) {
    const sources = element('p',undefined,'pl-source');
    rules.links.forEach(([label,url],index) => sources.append(index ? ' · ' : '',link(label,url)));
    box.append(sources);
  }
  if (rules.checked) box.append(element('p','Rules checked ' + dateText(rules.checked) + '.','reader-note'));
}

function renderEntries(current) {
  const list = id('entries'), all = [...changes(current).map(entry => [entry.at,entry]),...totals(current).map(entry => [entry.date + 'T24:00',entry])]
    .sort((a,b) => b[0].localeCompare(a[0]));
  list.replaceChildren();
  id('entries-empty').hidden = all.length > 0;
  for (const [,entry] of all.slice(0,400)) {
    const text = entry.kind === 'total' ? dateText(entry.date) + ' · day total ' + hoursText(entry.hours) : stampText(entry.at) + ' · ' + states[entry.kind];
    const row = element('li',text + ' ');
    if (!example) {
      const remove = element('button','Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label','Remove entry: ' + text);
      remove.addEventListener('click',() => commit(base => removeEntry(base,entry.id),'Entry removed.'));
      row.append(remove);
    }
    list.append(row);
  }
  if (all.length > 400) list.append(element('li','Older entries are in the backup file.'));
}

function renderTriggers(result) {
  const box = id('triggers');
  if (!box) return;
  const info = complianceTriggers(result);
  box.replaceChildren();
  if (!info.bandADowngrade && !info.monthlyCompliance.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  if (info.bandADowngrade) {
    const card = element('div', undefined, 'diary-trigger-card' + (info.bandADowngrade.triggered ? ' diary-trigger-alert' : ''));
    card.append(
      element('strong', info.bandADowngrade.headline),
      element('p', info.bandADowngrade.detail)
    );
    box.append(card);
  }
  if (info.monthlyCompliance.length) {
    const wrap = element('div', undefined, 'diary-trigger-card');
    wrap.append(element('strong', 'Order NERC/2023/003 monthly 90% threshold check'));
    for (const m of info.monthlyCompliance) {
      const row = element('div', undefined, 'diary-month-bar');
      const pct = Math.min(100, Math.max(0, m.pctOfMinimum));
      const track = element('div', undefined, 'diary-month-track');
      const fill = element('span', undefined, m.below90 ? 'diary-month-fill diary-month-low' : 'diary-month-fill');
      fill.style.width = pct.toFixed(1) + '%';
      const marker = element('span', undefined, 'diary-month-90');
      marker.title = '90% threshold';
      track.append(fill, marker);
      const summary = m.month + ' (' + m.counted + '/' + m.daysInMonth + ' full days): '
        + hoursText(m.average) + '/day (' + m.pctOfMinimum.toFixed(1) + '% of ' + m.minimum + ' h minimum)'
        + (m.status === 'below-90' ? ' — below 90% compensation threshold (' + hoursText(m.thresholdHours) + ')'
          : m.status === 'below-90-early' ? ' — currently below 90%; keep logging full days'
          : m.status === 'band-e' ? ' — Band E is outside NERC/2023/003 Bands A–D compensation'
          : ' — meets 90% threshold');
      row.append(element('p', summary), track);
      wrap.append(row);
    }
    box.append(wrap);
  }
}

function renderShare(current, result) {
  const summary = recordText(current), question = triggerComplaintQuestion(current);
  id('summary').textContent = summary;
  const short = 'PowerLens supply diary. ' + verdict(result) + ' ' + location.origin + '/supply-diary.html';
  id('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(short);
  const complaint = id('complaint'), note = id('complaint-note');
  const ready = Boolean(question) && Boolean(current.state) && !example;
  // The example cannot be sent on; a diary with no question yet still opens the blank complaint record.
  if (example) complaint.setAttribute('aria-disabled','true'); else complaint.removeAttribute('aria-disabled');
  complaint.toggleAttribute('data-blank',!ready && !example);
  if (ready) note.textContent = 'The complaint record opens with a question built from your figures. You can edit it there.';
  else if (example) note.textContent = 'The example cannot be sent to a complaint record.';
  else if (question) note.textContent = 'Choose your state above so the complaint record can show the right route.';
  else note.textContent = 'The complaint record opens blank until your diary shows at least three full days below your band’s minimum on average.';

  const hpLink = id('household');
  if (hpLink) {
    const hpParams = new URLSearchParams();
    if (result.week && result.week.counted > 0) {
      const avg = Math.max(0, Math.min(22, Math.round(result.week.average)));
      hpParams.set('hours', String(avg));
      hpLink.textContent = 'Test generator vs. solar at ' + result.week.average.toFixed(1) + ' h/day';
    } else {
      hpLink.textContent = 'Test generator vs. solar from these hours';
    }
    if (current.state) hpParams.set('state', current.state);
    hpLink.href = '/household-power.html' + (hpParams.toString() ? '?' + hpParams.toString() : '');
  }

  const cardBar = id('card-bar');
  if (cardBar) {
    cardBar.replaceChildren();
    if (result.week && result.week.counted > 0) {
      const placeLabel = directory.states[current.state]?.name || 'Nigeria';
      const supLabel = current.supplier && directory.suppliers[current.supplier] ? directory.suppliers[current.supplier].label : '';
      const cardData = {
        eyebrow: example ? 'POWERLENS NIGERIA · ILLUSTRATIVE EXAMPLE FORTNIGHT' : 'POWERLENS NIGERIA · SELF-LOGGED SUPPLY DIARY',
        title: (result.band ? 'Band ' + result.band + ' Supply Log' : 'Daily Electricity Supply Log') + ' — ' + placeLabel,
        subtitle: [supLabel, result.week.counted + ' full ' + (result.week.counted === 1 ? 'day' : 'days') + ' recorded locally (zero PII)'].filter(Boolean).join(' · '),
        metrics: [
          {label: '7-Day Average', value: hoursText(result.week.average) + '/day', note: result.minimum !== null ? 'Band ' + result.band + ' target: ' + result.minimum + ' h/day' : 'Self-logged hours'},
          {label: 'Daily Shortfall', value: result.minimum !== null ? (result.week.shortfall > 0 ? '-' + hoursText(result.week.shortfall) : 'On target') : 'Pick band', note: result.minimum !== null && result.run.longest.length > 1 ? 'Longest run below: ' + result.run.longest.length + ' days' : 'Latest 7-day window'},
          {label: 'Days Below Minimum', value: result.minimum !== null ? result.below + ' of ' + result.counted : String(result.counted) + ' full days', note: 'NERC Band rules'},
        ],
        source: 'Source: Self-logged on PowerLens Supply Diary (/supply-diary.html) · NERC Service Band & Order NERC/2023/003 thresholds',
      };
      const pngBtn = element('button', 'Download share card (PNG)');
      pngBtn.type = 'button';
      pngBtn.addEventListener('click', async () => {
        try {
          await downloadPngCard(buildFactCardSvg(cardData), 'powerlens-supply-diary.png');
          shareStatus('Downloaded PNG supply-diary share card.');
        } catch {
          downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-supply-diary.svg');
          shareStatus('Downloaded SVG supply-diary share card.');
        }
      });
      const svgBtn = element('button', 'Download share card (SVG)');
      svgBtn.type = 'button';
      svgBtn.addEventListener('click', () => {
        downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-supply-diary.svg');
        shareStatus('Downloaded SVG supply-diary share card.');
      });
      cardBar.append(pngBtn, svgBtn);
      cardBar.hidden = false;
    } else {
      cardBar.hidden = true;
    }
  }
}

function render() {
  const current = active(), result = review(current);
  id('example-note').hidden = !example;
  for (const key of ['on','off']) id(key).disabled = Boolean(example);
  for (const form of [id('change-form'),id('total-form')]) for (const control of form.elements) control.disabled = Boolean(example);
  for (const key of ['band','state']) { id(key).value = current[key]; id(key).disabled = Boolean(example); }
  for (const key of ['backup','delete','restore']) id(key).disabled = Boolean(example);
  supplierChoices(current);
  const state = currentState(current);
  id('on').textContent = state?.kind === 'on' ? 'Still on · confirm now' : 'Light is on now';
  id('off').textContent = state?.kind === 'off' ? 'Still off · confirm now' : 'Light is off now';
  renderNow(current);
  id('verdict').textContent = verdict(result);
  renderFigures(result);
  renderTriggers(result);
  renderDays(result);
  renderRules(current);
  renderEntries(current);
  renderShare(current,result);
  const hasEntries = current.entries.length > 0 || Boolean(example);
  const useSec = id('use-section');
  if (useSec) useSec.hidden = !hasEntries;
  const rulesSec = id('rules');
  if (rulesSec) rulesSec.hidden = !hasEntries && !current.state && !current.band;
  id('example').hidden = Boolean(example);
}

function record(kind) {
  const at = lagosNow();
  const before = currentState(diary)?.kind;
  commit(base => addChange(base,kind,at),before === kind ? 'Confirmed: still ' + kind + ' at ' + at.slice(11) + '.' : 'Recorded: light ' + kind + ' at ' + at.slice(11) + '.');
}
id('on').addEventListener('click',() => record('on'));
id('off').addEventListener('click',() => record('off'));

id('change-form').addEventListener('submit',event => {
  event.preventDefault();
  const date = id('change-date').value, time = id('change-time').value, kind = id('change-kind').value;
  commit(base => addChange(base,kind,date + 'T' + time.slice(0,5)),'Added ' + states[kind].toLowerCase() + ' from ' + time.slice(0,5) + ' on ' + (date ? dateText(date) : 'that date') + '.');
});
id('total-form').addEventListener('submit',event => {
  event.preventDefault();
  const date = id('total-date').value, hours = id('total-hours').value;
  commit(base => setTotal(base,date,hours),'Saved ' + hours + ' hours for ' + (date ? dateText(date) : 'that date') + '.');
});

for (const key of ['band','state','supplier']) {
  id(key).addEventListener('change',() => {
    const value = id(key).value;
    commit(base => ({...base, [key]:value, ...(key === 'state' ? {supplier:''} : {})}),'');
  });
}

id('example').addEventListener('click',() => {
  example = exampleDiary();
  showAll = false;
  render();
  status('');
  id('result-heading').focus();
});
id('example-close').addEventListener('click',() => {
  example = null;
  render();
  id('record-heading').scrollIntoView({block:'start'});
});
id('more').addEventListener('click',() => { showAll = true; render(); });

id('complaint').addEventListener('click',event => {
  const current = active(), question = triggerComplaintQuestion(current);
  if (id('complaint').hasAttribute('aria-disabled')) { event.preventDefault(); return; }
  if (id('complaint').hasAttribute('data-blank')) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1',JSON.stringify({question, state:current.state, supplier:current.supplier, issue:'band'}));
  } catch {
    // The ordinary link still opens the blank complaint record.
  }
});

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text],{type})), anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
id('copy').addEventListener('click',async () => {
  const text = id('summary').textContent;
  try {
    await navigator.clipboard.writeText(text);
    shareStatus('Summary copied.');
  } catch {
    id('summary').closest('details').open = true;
    const range = document.createRange();
    range.selectNodeContents(id('summary'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    shareStatus('Summary selected. Use your phone’s Copy command.');
  }
});
id('print').addEventListener('click',() => {
  id('summary').closest('details').open = true;
  window.print();
});
id('csv').addEventListener('click',() => {
  download('powerlens-supply-days-' + lagosNow().slice(0,10) + '.csv',toCSV(active()),'text/csv;charset=utf-8');
  shareStatus('Day totals downloaded.');
});
id('backup').addEventListener('click',() => {
  download('powerlens-supply-diary-' + lagosNow().slice(0,10) + '.json',exportDiary(diary),'application/json');
  shareStatus('Backup downloaded.');
});
id('restore').addEventListener('change',async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 2000000) throw new Error('That file is too large to be a diary backup.');
    const restored = importDiary(await file.text());
    if (diary.entries.length && !window.confirm('Replace the diary on this phone with the ' + restored.entries.length + ' entries in this backup?')) return;
    unreadable = false;
    commit(() => restored,'Backup restored: ' + restored.entries.length + ' entries.');
  } catch (error) {
    status(error.message);
  }
});
id('delete').addEventListener('click',() => {
  if (!window.confirm('Delete every entry in the diary on this phone? This cannot be undone.')) return;
  try { localStorage.removeItem(storageKey); } catch { /* Nothing was saved. */ }
  diary = newDiary();
  unreadable = false;
  render();
  status('Diary deleted from this phone.');
});

window.addEventListener('storage',event => {
  if (event.key !== storageKey && event.key !== null) return;
  try {
    diary = loadDiary(localStorage);
    unreadable = false;
    if (!example) render();
  } catch { /* Keep what this tab shows until the reader acts. */ }
});

const today = lagosNow();
for (const key of ['change-date','total-date']) { id(key).value = today.slice(0,10); id(key).max = today.slice(0,10); }
id('change-time').value = today.slice(11);
const diaryParams = new URLSearchParams(location.search);
let preState = diaryParams.get('state') || '';
let preSupplier = diaryParams.get('supplier') || '';
if (!preState && !diary.state) {
  try {
    const home = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null');
    if (home?.state && Object.hasOwn(directory.states, home.state)) {
      preState = home.state;
      preSupplier = home.supplier || '';
    }
  } catch {}
}
if (!diary.state && preState && Object.hasOwn(directory.states, preState)) {
  const validSupplier = preSupplier && (directory.states[preState].suppliers.includes(preSupplier) || preSupplier === 'other') ? preSupplier : '';
  diary = {...diary, state: preState, supplier: validSupplier};
}
render();
if (unreadable) status('The diary saved on this phone could not be read. Recording a new entry will ask before replacing it.');
else if (!saving) status('This browser is not saving the diary. You can still record in this tab and download a backup.');
id('app').hidden = false;
