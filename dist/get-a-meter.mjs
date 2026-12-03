import directory from './data/complaint-routes.mjs';
import {evaluateMeterPath, mafTranches, sources} from './get-a-meter-model.mjs';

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

function updateSuppliers() {
  const state = el('state').value;
  const place = directory.states[state];
  const select = el('supplier');
  select.replaceChildren(new Option(place ? 'Choose supplier on your bill' : 'Choose your state first', ''));
  select.disabled = !place;
  if (!place) return;
  for (const slug of place.suppliers) select.add(new Option(directory.suppliers[slug].label, slug));
  select.add(new Option('Another supplier on my bill', 'other'));
  if (place.suppliers.length === 1) select.value = place.suppliers[0];
}

let latest = null;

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
    });
    latest = res;
    el('verdict').textContent = res.verdict;
    const findings = el('findings');
    findings.replaceChildren(...res.findings.map(item => node('li', item)));
    const actions = el('actions');
    actions.replaceChildren(...res.actions.map(item => node('li', item)));
    el('question').textContent = res.question;
    el('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent('*Metering Request / Check*\n\n' + res.question + '\n\nPrepared with PowerLens Nigeria');
    el('result').hidden = false;
  } catch (err) {
    latest = null;
    el('result').hidden = true;
    el('error').textContent = err.message;
  }
}

el('state').addEventListener('change', () => { updateSuppliers(); render(); });
el('form').addEventListener('submit', event => { event.preventDefault(); render(); });
for (const key of ['supplier', 'band', 'channel', 'type', 'published', 'quoted', 'paid-date']) {
  el(key).addEventListener('change', render);
}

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

el('copy').addEventListener('click', async () => {
  if (!latest) return;
  try {
    await navigator.clipboard.writeText(latest.question);
    el('copy-status').textContent = 'Message copied.';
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

el('app').hidden = false;
render();
