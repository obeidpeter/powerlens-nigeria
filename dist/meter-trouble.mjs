import directory from './data/complaint-routes.mjs';
import {diagnoseMeterTrouble, troubleScenarios} from './meter-trouble-model.mjs';

const el = id => document.getElementById('mt-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

for (const [slug, place] of Object.entries(directory.states)) {
  el('state').add(new Option(place.name, slug));
}

const list = el('scenarios');
for (const item of Object.values(troubleScenarios)) {
  const li = node('li');
  const label = node('label', undefined, 'mt-option');
  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'mt-scenario';
  radio.value = item.id;
  const copy = node('span');
  copy.append(node('strong', item.label), node('small', item.category));
  label.append(radio, copy);
  li.append(label);
  list.append(li);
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

function render(res) {
  latest = res;
  el('verdict').textContent = res.headline;
  el('summary').textContent = res.summary;
  const wait = el('wait');
  wait.textContent = res.waitNotice;
  wait.hidden = !res.waitNotice;

  const stateNote = el('state-note');
  stateNote.textContent = res.stateNote;
  stateNote.hidden = !res.stateNote;

  const steps = el('checks');
  steps.replaceChildren();
  for (const step of res.checks) steps.append(node('li', step));

  el('safeguard').textContent = res.safeguard;
  el('question').textContent = res.question;
  el('whatsapp').href = res.whatsappUrl;

  const rel = el('related');
  rel.textContent = res.relatedLink.label;
  rel.href = res.relatedLink.href;

  const srcList = el('sources');
  srcList.replaceChildren();
  for (const src of res.sources) {
    const li = node('li');
    const a = node('a', src.label);
    a.href = src.url;
    li.append(a);
    srcList.append(li);
  }
  el('result').hidden = false;
  el('result-heading').focus();
}

el('state').addEventListener('change', updateSuppliers);

el('form').addEventListener('submit', event => {
  event.preventDefault();
  const chosen = list.querySelector('input[name="mt-scenario"]:checked')?.value || '';
  try {
    const res = diagnoseMeterTrouble({
      scenario: chosen,
      state: el('state').value,
      supplier: el('supplier').value,
      daysWaiting: el('days').value,
    });
    el('error').textContent = '';
    render(res);
  } catch (error) {
    el('error').textContent = error.message;
  }
});

el('complaint').addEventListener('click', event => {
  if (!latest || !latest.state) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1', JSON.stringify({
      state: latest.state,
      supplier: latest.supplier,
      issue: latest.issue,
      origin: 'trouble',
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
