import directory from './data/complaint-routes.mjs';
import {assessDisconnection, disconnectionChecks} from './disconnection-check-model.mjs';

const el = id => document.getElementById('dc-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

for (const [slug, place] of Object.entries(directory.states)) {
  el('state').add(new Option(place.name, slug));
}

const checklist = el('checklist');
for (const item of disconnectionChecks) {
  const li = node('li');
  const label = node('label', undefined, 'dc-check-item');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.id = 'dc-flag-' + item.id;
  cb.dataset.flag = item.id;
  const copy = node('span');
  copy.append(node('strong', item.label), node('small', 'NERC Customer Protection Regulations 2023 — ' + item.section));
  label.append(cb, copy);
  li.append(label);
  checklist.append(li);
}

function updateSuppliers() {
  const state = el('state').value;
  const place = directory.states[state];
  const select = el('supplier');
  select.replaceChildren(new Option(place ? 'Choose the supplier on your bill' : 'Choose your state first', ''));
  select.disabled = !place;
  if (!place) return;
  for (const slug of place.suppliers) select.add(new Option(directory.suppliers[slug].label, slug));
  select.add(new Option('Another supplier on my bill', 'other'));
  if (place.suppliers.length === 1) select.value = place.suppliers[0];
}

let latest = null;

function renderResult(res) {
  latest = res;
  const verdictEl = el('verdict');
  verdictEl.textContent = res.headline;
  verdictEl.dataset.state = res.status;

  const stateNoteEl = el('state-note');
  stateNoteEl.textContent = res.stateNote;
  stateNoteEl.hidden = !res.stateNote;

  const vList = el('violations');
  vList.replaceChildren();
  if (res.violations.length) {
    el('violations-heading').hidden = false;
    vList.hidden = false;
    for (const v of res.violations) {
      const li = node('li');
      li.append(node('strong', v.title + ': '), v.detail);
      vList.append(li);
    }
  } else {
    el('violations-heading').hidden = true;
    vList.hidden = true;
  }

  const aList = el('actions');
  aList.replaceChildren();
  for (const step of res.actions) aList.append(node('li', step));

  el('question').textContent = res.question;
  el('whatsapp').href = res.whatsappUrl;

  const sList = el('sources');
  sList.replaceChildren();
  for (const src of res.sources) {
    const li = node('li');
    const a = node('a', src.label);
    a.href = src.url;
    li.append(a);
    sList.append(li);
  }

  el('result').hidden = false;
  el('result-heading').focus();
}

el('state').addEventListener('change', updateSuppliers);

el('form').addEventListener('submit', event => {
  event.preventDefault();
  const flags = {};
  for (const cb of checklist.querySelectorAll('input[type="checkbox"]')) {
    flags[cb.dataset.flag] = cb.checked;
  }
  const res = assessDisconnection({
    state: el('state').value,
    supplier: el('supplier').value,
    dueDate: el('due-date').value,
    noticeDate: el('notice-date').value,
    disconnectionDate: el('disc-date').value,
    paymentDate: el('pay-date').value,
    flags,
  });
  renderResult(res);
});

el('complaint').addEventListener('click', event => {
  if (!latest || !latest.state) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1', JSON.stringify({
      state: latest.state,
      supplier: latest.supplier,
      issue: 'supply',
      origin: 'disconnection',
      question: latest.question,
    }));
  } catch {}
});

el('copy').addEventListener('click', async () => {
  if (!latest) return;
  try {
    await navigator.clipboard.writeText(latest.whatsapp);
    el('copy-status').textContent = 'Message copied for WhatsApp or email.';
  } catch {
    el('copy-status').textContent = 'Copying is blocked here. Copy from the written question above or use “Send on WhatsApp”.';
  }
});

el('reset')?.addEventListener('click', () => {
  for (const box of checklist.querySelectorAll('input[type="checkbox"]')) box.checked = false;
  for (const field of ['due-date', 'notice-date', 'disc-date', 'pay-date']) el(field).value = '';
  el('result').hidden = true;
  el('copy-status').textContent = '';
  latest = null;
  el('state').focus();
});

const incoming = new URLSearchParams(location.search);
let initState = incoming.get('state') || '';
let initSupplier = incoming.get('supplier') || '';
if (!initState) {
  try {
    const home = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null');
    if (home?.state && Object.hasOwn(directory.states, home.state)) {
      initState = home.state;
      initSupplier = home.supplier || '';
    }
  } catch {}
}
if (initState && Object.hasOwn(directory.states, initState)) {
  el('state').value = initState;
  updateSuppliers();
  if (initSupplier) el('supplier').value = initSupplier;
}
el('app').hidden = false;
