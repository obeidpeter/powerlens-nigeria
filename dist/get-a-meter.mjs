import directory from './data/complaint-routes.mjs';
import {
  evaluateMapReimbursement, evaluateMeterPath, loadMeterTracker, mafTranches,
  saveMeterTracker, sources, storageKey, suggestedTariffRate,
} from './get-a-meter-model.mjs';
import {buildCalendarIcs, downloadCalendarIcs} from './calendar-ics.mjs';

const el = id => document.getElementById('meter-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

for (const [slug, place] of Object.entries(directory.states)) {
  el('state').add(new Option(place.name, slug));
}

const trancheBody = el('tranches');
for (const row of mafTranches) {
  const tr = node('tr');
  const th = node('th', row.tranche);
  th.scope = 'row';
  tr.append(th, node('td', '₦' + row.allocationBillion + ' billion'), node('td', row.focus), node('td', row.fee));
  trancheBody.append(tr);
}

function updateSuppliers(preferred = '') {
  const state = el('state').value;
  const place = directory.states[state];
  const select = el('supplier');
  select.replaceChildren(new Option(place ? 'Choose supplier on your bill' : 'Choose your state first', ''));
  select.disabled = !place;
  if (!place) return;
  for (const slug of place.suppliers) select.add(new Option(directory.suppliers[slug].label, slug));
  select.add(new Option('Another supplier on my bill', 'other'));
  if (preferred && (place.suppliers.includes(preferred) || preferred === 'other')) {
    select.value = preferred;
  } else if (place.suppliers.length === 1) {
    select.value = place.suppliers[0];
  }
}

let latest = null;
let latestReimb = null;

function persist() {
  try {
    saveMeterTracker(localStorage, {
      state: el('state').value,
      supplier: el('supplier').value,
      band: el('band').value,
      channel: el('channel').value,
      meterType: el('type').value,
      publishedPrice: el('published').value,
      quotedPrice: el('quoted').value,
      paymentDate: el('paid-date').value,
      holidayDays: Number(el('holidays').value) || 0,
      reimburse: {
        paidAmount: el('reimb-paid').value,
        tariffRate: el('reimb-rate').value,
        creditedNaira: el('reimb-naira').value,
        creditedUnits: el('reimb-units').value,
        monthsSinceInstall: el('reimb-months').value,
      },
    });
  } catch {}
}

function renderReimbursement() {
  el('reimb-error').textContent = '';
  const rateField = el('reimb-rate');
  if (!rateField.value.trim()) {
    const autoRate = suggestedTariffRate(el('supplier').value, el('band').value);
    if (autoRate !== null) rateField.placeholder = 'Auto NERC rate: ₦' + autoRate.toFixed(2) + '/kWh';
  }
  const paidRaw = el('reimb-paid').value.trim() || el('published').value.trim();
  if (!paidRaw) {
    latestReimb = null;
    el('reimb-output').hidden = true;
    return;
  }
  try {
    const autoRate = suggestedTariffRate(el('supplier').value, el('band').value);
    const res = evaluateMapReimbursement({
      paidAmount: paidRaw,
      tariffRate: rateField.value.trim() || (autoRate !== null ? String(autoRate) : ''),
      creditedNaira: el('reimb-naira').value,
      creditedUnits: el('reimb-units').value,
      monthsSinceInstall: el('reimb-months').value,
      supplier: el('supplier').value,
    });
    if (!res) {
      latestReimb = null;
      el('reimb-output').hidden = true;
      return;
    }
    latestReimb = res;
    el('reimb-bar').style.width = res.percentRecovered + '%';
    const box = el('reimb-metrics');
    box.replaceChildren();
    const add = (label, value) => {
      const div = node('div');
      div.append(node('dt', label), node('dd', value));
      box.append(div);
    };
    add('Reimbursed so far', '₦' + res.recoveredNaira.toLocaleString('en-NG', {minimumFractionDigits: 2}) + ' (' + res.percentRecovered + '%)');
    add('Remaining MAP balance', '₦' + res.remainingNaira.toLocaleString('en-NG', {minimumFractionDigits: 2}));
    if (res.expectedTotalUnits !== null) {
      add('Est. total credit units (at current rate)', res.expectedTotalUnits.toLocaleString('en-NG') + ' kWh');
      add('Est. remaining credit units', res.remainingUnits.toLocaleString('en-NG') + ' kWh');
    }
    const alertEl = el('reimb-alert');
    if (res.stalled) {
      alertEl.textContent = 'Alert: ' + res.monthsSinceInstall + ' months elapsed with ₦0.00 recorded in MAP energy credits. Request your distributor’s written amortisation schedule.';
      alertEl.hidden = false;
    } else if (res.completed) {
      alertEl.textContent = 'Your recorded energy credits match or exceed the upfront MAP price you entered.';
      alertEl.hidden = false;
    } else {
      alertEl.hidden = true;
    }
    el('reimb-question').textContent = res.followUpQuestion;
    el('reimb-output').hidden = false;
  } catch (err) {
    latestReimb = null;
    el('reimb-output').hidden = true;
    el('reimb-error').textContent = err.message;
  }
}

function render() {
  el('error').textContent = '';
  try {
    const res = evaluateMeterPath({
      state: el('state').value,
      supplier: el('supplier').value,
      band: el('band').value,
      channel: el('channel').value,
      meterType: el('type').value,
      publishedPrice: el('published').value,
      quotedPrice: el('quoted').value,
      paymentDate: el('paid-date').value,
      holidayDays: el('holidays').value,
    });
    latest = res;
    el('verdict').textContent = res.verdict;
    const findings = el('findings');
    findings.replaceChildren(...res.findings.map(item => node('li', item)));
    const actions = el('actions');
    actions.replaceChildren(...res.actions.map(item => node('li', item)));
    el('question').textContent = res.question;
    el('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent('*Metering Request / Check*\n\n' + res.question + '\n\nPrepared with PowerLens Nigeria');
    el('ics').hidden = !res.timeline;
    el('result').hidden = false;
  } catch (err) {
    latest = null;
    el('result').hidden = true;
    el('error').textContent = err.message;
  }
  renderReimbursement();
  persist();
}

el('state').addEventListener('change', () => { updateSuppliers(); render(); });
el('form').addEventListener('submit', event => { event.preventDefault(); render(); });
for (const key of ['supplier', 'band', 'channel', 'type', 'published', 'quoted', 'paid-date', 'holidays']) {
  el(key).addEventListener('change', render);
}
for (const key of ['reimb-paid', 'reimb-rate', 'reimb-naira', 'reimb-units', 'reimb-months']) {
  el(key).addEventListener('input', () => { renderReimbursement(); persist(); });
}

el('clear-saved').addEventListener('click', () => {
  try { localStorage.removeItem(storageKey); } catch {}
  el('form').reset();
  for (const key of ['reimb-paid', 'reimb-rate', 'reimb-naira', 'reimb-units', 'reimb-months']) el(key).value = '';
  updateSuppliers();
  render();
  el('copy-status').textContent = 'Cleared saved meter tracker from this browser.';
});

el('ics').addEventListener('click', () => {
  if (!latest?.timeline) return;
  const label = latest.supplierInfo ? latest.supplierInfo.label : 'Electricity distributor';
  const ics = buildCalendarIcs([{
    uid: 'map-10-day-' + latest.timeline.paymentDate,
    date: latest.timeline.dueDate,
    summary: 'MAP Meter 10-Working-Day Deadline (' + label + ')',
    description: 'Paid for MAP meter on ' + latest.timeline.paymentDate + '. Under NERC MAP Regulations, installation is due within 10 working days. Escalate via PowerLens complaint record if not installed.',
    url: location.origin + '/get-a-meter.html',
  }], {calendarName: 'PowerLens MAP Meter Deadlines'});
  downloadCalendarIcs(ics, 'powerlens-map-deadline-' + latest.timeline.dueDate + '.ics');
  el('copy-status').textContent = 'Downloaded .ics calendar reminder for ' + latest.timeline.dueDate + '.';
});

el('complaint').addEventListener('click', event => {
  if (!latest || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1', JSON.stringify({
      state: latest.state || 'fct',
      supplier: latest.supplier || '',
      issue: 'meter',
      question: latest.question,
    }));
  } catch {}
});

el('reimb-complaint').addEventListener('click', event => {
  if (!latestReimb || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1', JSON.stringify({
      state: el('state').value || 'fct',
      supplier: el('supplier').value || '',
      issue: 'meter',
      question: latestReimb.followUpQuestion,
    }));
  } catch {}
});

el('copy').addEventListener('click', async () => {
  if (!latest) return;
  try {
    await navigator.clipboard.writeText(latest.question);
    el('copy-status').textContent = 'Message copied.';
  } catch {
    el('copy-status').textContent = 'Copying is blocked here. Select the message above to copy it.';
  }
});

el('reimb-copy').addEventListener('click', async () => {
  if (!latestReimb) return;
  try {
    await navigator.clipboard.writeText(latestReimb.followUpQuestion);
    el('copy-status').textContent = 'MAP reimbursement follow-up copied.';
  } catch {
    el('copy-status').textContent = 'Copying is blocked here. Select the message above to copy it.';
  }
});

const srcBox = el('sources');
for (const item of Object.values(sources)) {
  const li = node('li');
  const a = node('a', item.label);
  a.href = item.url;
  li.append(a);
  srcBox.append(li);
}

// Restore saved tracker, or apply URL parameters / pinned Home Feeder.
const params = new URLSearchParams(location.search);
let saved = null;
try { saved = loadMeterTracker(localStorage); } catch {}
const paramState = params.get('state') || '';
const paramSupplier = params.get('supplier') || '';

if (paramState && Object.hasOwn(directory.states, paramState)) {
  el('state').value = paramState;
  updateSuppliers(paramSupplier);
} else if (saved) {
  if (saved.state && Object.hasOwn(directory.states, saved.state)) {
    el('state').value = saved.state;
    updateSuppliers(saved.supplier || '');
  }
  if (saved.band) el('band').value = saved.band;
  if (saved.channel) el('channel').value = saved.channel;
  if (saved.meterType) el('type').value = saved.meterType;
  if (saved.publishedPrice) el('published').value = saved.publishedPrice;
  if (saved.quotedPrice) el('quoted').value = saved.quotedPrice;
  if (saved.paymentDate) el('paid-date').value = saved.paymentDate;
  if (saved.holidayDays) el('holidays').value = String(saved.holidayDays);
  if (saved.reimburse) {
    el('reimb-paid').value = saved.reimburse.paidAmount || '';
    el('reimb-rate').value = saved.reimburse.tariffRate || '';
    el('reimb-naira').value = saved.reimburse.creditedNaira || '';
    el('reimb-units').value = saved.reimburse.creditedUnits || '';
    el('reimb-months').value = saved.reimburse.monthsSinceInstall || '';
  }
} else {
  try {
    const home = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null');
    if (home?.state && Object.hasOwn(directory.states, home.state)) {
      el('state').value = home.state;
      updateSuppliers(home.supplier || '');
    }
  } catch {}
}

el('app').hidden = false;
render();
