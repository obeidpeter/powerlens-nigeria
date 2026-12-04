import directory from './data/complaint-routes.mjs';
import {capMonth, consumedMonth, capsReviewed, capFile, businessUnits, feederById, findFeeders, appliedSupplier, capCoverage, checkBill, verdict,
  sourceLine, complaintQuestion, summaryText, energy, naira, computeDisputeSchedule, disputeScheduleText, disputeComplaintQuestion} from './estimated-bill-model.mjs';

const id = key => document.getElementById('bill-' + key);
const shown = 40;
const longDate = value => new Intl.DateTimeFormat('en-GB',{day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(value + 'T00:00:00Z'));

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}
function link(label, href) {
  const node = element('a',label);
  node.href = href;
  return node;
}

let place = '';
let supplier = '';
let feeder = null;
let result = null;

const applied = () => appliedSupplier(place, supplier);
const capsText = row => row.caps.map(energy).join(' and ');

for (const [slug,state] of Object.entries(directory.states)) id('state').add(new Option(state.name,slug));
id('month').textContent = 'This check holds the caps NERC published in ' + capMonth + ' for electricity used in ' + consumedMonth + '.';
id('kwh-note').textContent = 'Enter the kWh the bill charges for ' + consumedMonth + ' alone. Leave out arrears and other charges.';

function supplierChoices() {
  const state = directory.states[place], select = id('supplier');
  select.replaceChildren(new Option(state ? 'Choose the supplier on your bill' : 'Choose your state first',''));
  select.disabled = !state;
  if (!state) return;
  for (const slug of state.suppliers) select.add(new Option(directory.suppliers[slug].label,slug));
  select.add(new Option('Another supplier on my bill','other'));
  if (state.suppliers.length === 1) supplier = state.suppliers[0];
  select.value = supplier;
}

function clearResult() {
  result = null;
  id('result').hidden = true;
  id('error').textContent = '';
}

function clearFeeder() {
  feeder = null;
  id('check').hidden = true;
  clearResult();
}

function renderPlace() {
  const coverage = capCoverage(place, supplier), box = id('coverage');
  box.replaceChildren(...coverage.lines.map(line => element('p',line)));
  if (coverage.links.length) {
    const links = element('p');
    coverage.links.forEach(([label,href],index) => links.append(index ? ' · ' : '', link(label,href)));
    box.append(links);
  }
  id('find').hidden = !coverage.search;
  const unit = id('unit');
  unit.replaceChildren(new Option('All business units',''));
  if (coverage.search) {
    for (const row of businessUnits(coverage.supplier)) unit.add(new Option(row.unit + ' · ' + row.state + ' · ' + row.feeders + (row.feeders === 1 ? ' feeder' : ' feeders'),row.id));
    const file = capFile(coverage.supplier);
    id('rate-note').replaceChildren('The rate is the price per kWh printed on the bill. Leave it blank to compare the energy alone. ',
      link('Approved ' + file.code + ' prices by band','/distributors/' + coverage.supplier + '.html#tariffs'));
  }
  id('query').value = '';
  renderMatches();
}

function chosenText(row) {
  return 'Feeder ' + row.feeder + ' · business unit ' + row.unit + ' · NERC lists it under ' + row.state + '. Cap for electricity used in ' + consumedMonth + ': '
    + capsText(row) + '.' + (row.caps.length > 1 ? ' NERC’s file lists this feeder more than once with different caps.' : '');
}

function choose(row) {
  feeder = row;
  clearResult();
  id('chosen').textContent = chosenText(row);
  id('check').hidden = false;
  for (const button of id('results').querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.feeder === row.id));
  id('check-heading').scrollIntoView({block:'start'});
  id('kwh').focus({preventScroll:true});
}

function renderMatches() {
  const list = id('results'), count = id('count'), unit = id('unit').value, query = id('query').value;
  list.replaceChildren();
  if (id('find').hidden) return;
  if (!unit && !query.trim()) {
    count.textContent = 'Type part of the feeder name, or choose a business unit to list its feeders.';
    return;
  }
  const found = findFeeders(applied(), {unit, query}, shown);
  if (!found.total) count.textContent = 'No feeder matches. Check the spelling against the bill, or try fewer letters.';
  else if (found.total > found.rows.length) count.textContent = 'Showing ' + found.rows.length + ' of ' + found.total + ' feeders. Type more of the name to narrow the list.';
  else count.textContent = found.total === 1 ? '1 feeder matches.' : found.total + ' feeders match.';
  for (const row of found.rows) {
    const item = element('li'), button = element('button');
    button.type = 'button';
    button.dataset.feeder = row.id;
    button.setAttribute('aria-pressed',String(feeder?.id === row.id && feeder.supplier === row.supplier));
    button.append(element('b',row.feeder), element('span',row.unit + ' · ' + row.state), element('span','Cap ' + capsText(row),'bill-cap'));
    button.addEventListener('click',() => choose(row));
    item.append(button);
    list.append(item);
  }
}

function bar(label, value, top, over) {
  const row = element('div'), track = element('span',undefined,'bill-track');
  const fill = element('span',undefined,over === undefined ? 'bill-fill bill-fill-cap' : 'bill-fill');
  fill.style.width = (Math.min(value, over ?? value) / top * 100).toFixed(2) + '%';
  track.append(fill);
  if (over !== undefined && value > over) {
    const extra = element('span',undefined,'bill-over');
    extra.style.width = ((value - over) / top * 100).toFixed(2) + '%';
    track.append(extra);
  }
  row.append(element('span',label,'bill-bar-label'), track, element('b',energy(value)));
  return row;
}

function renderBars() {
  const box = id('bars'), top = Math.max(result.billed, result.high);
  const rows = result.double ? [bar('Lowest cap',result.low,top), bar('Highest cap',result.high,top)] : [bar('Cap',result.low,top)];
  rows.push(bar('Your bill',result.billed,top,result.low));
  box.replaceChildren(...rows);
  if (result.most > 0) box.append(element('p','The hatched part of the bar is the energy above the ' + (result.double ? 'lowest cap' : 'cap') + '.','bill-key'));
  box.setAttribute('aria-label','Bars comparing the bill with the cap: ' + (result.double ? 'lowest cap ' + energy(result.low) + ', highest cap ' + energy(result.high) : 'cap ' + energy(result.low))
    + ', your bill ' + energy(result.billed) + '.');
}

function renderResult() {
  const outcome = verdict(result, feeder), source = sourceLine(feeder), question = complaintQuestion(result, feeder, place);
  id('verdict').textContent = outcome.headline;
  id('lines').replaceChildren(...outcome.lines.map(line => element('p',line)));
  renderBars();
  id('source').replaceChildren('Cap from ', link(source.label,source.url), '. Read on ' + longDate(capsReviewed) + '.');
  const text = summaryText(result, feeder, place);
  id('summary').textContent = text;
  id('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(text);
  const complaint = id('complaint');
  if (question) {
    complaint.removeAttribute('data-blank');
    id('complaint-note').textContent = 'The complaint record opens with a question built from this result. Edit it before you send it to your supplier.';
  } else {
    complaint.setAttribute('data-blank','');
    id('complaint-note').textContent = 'This check raises no question about the cap. The complaint record is there for any other problem with the bill.';
  }
  id('share-status').textContent = '';
  id('result').hidden = false;
  id('result-heading').focus();
}

id('state').addEventListener('change',() => {
  place = id('state').value;
  supplier = '';
  supplierChoices();
  clearFeeder();
  renderPlace();
});
id('supplier').addEventListener('change',() => {
  supplier = id('supplier').value;
  clearFeeder();
  renderPlace();
});
id('unit').addEventListener('change',renderMatches);
id('query').addEventListener('input',renderMatches);
id('change').addEventListener('click',() => {
  id('find-heading').scrollIntoView({block:'start'});
  id('query').focus({preventScroll:true});
});
for (const input of [id('kwh'),id('rate')]) input.addEventListener('input',clearResult);

id('form').addEventListener('submit',event => {
  event.preventDefault();
  try {
    result = checkBill({feeder, kwh:id('kwh').value, rate:id('rate').value});
    id('error').textContent = '';
    renderResult();
  } catch (error) {
    clearResult();
    id('error').textContent = error.message;
  }
});

id('complaint').addEventListener('click',event => {
  if (id('complaint').hasAttribute('data-blank') || !result) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1',JSON.stringify({question:complaintQuestion(result, feeder, place), state:place, supplier:applied(), issue:'billing'}));
  } catch {
    // The ordinary link still opens the blank complaint record.
  }
});
id('copy').addEventListener('click',async () => {
  const note = id('share-status');
  try {
    await navigator.clipboard.writeText(id('summary').textContent);
    note.textContent = 'Result copied.';
  } catch {
    id('summary').closest('details').open = true;
    const range = document.createRange();
    range.selectNodeContents(id('summary'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    note.textContent = 'Copying is blocked here. The text is selected below.';
  }
});
id('print').addEventListener('click',() => window.print());

const total = Object.keys(directory.suppliers).reduce((sum,key) => sum + (capFile(key)?.rows ?? 0),0);
const files = Object.keys(directory.suppliers).filter(key => capFile(key)).length;
id('about').replaceChildren(
  element('p','This check holds the ' + total.toLocaleString('en-NG') + ' rows NERC published in ' + capMonth + ' for ' + files + ' distribution companies. They cap the energy billed for electricity used in '
    + consumedMonth + '. For a bill that covers another month, open NERC’s file for that month.'),
  element('p','Each row gives a state, a business unit, a feeder and a cap in kWh. PowerLens read the files on ' + longDate(capsReviewed) + ' and keeps every row as printed.'));
const incoming = new URLSearchParams(location.search);
let initState = incoming.get('state') || '';
let initSupplier = incoming.get('supplier') || '';
let initFeeder = incoming.get('feeder') || '';
if (!initState) {
  try {
    const home = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null');
    if (home?.state && Object.hasOwn(directory.states, home.state)) {
      initState = home.state;
      initSupplier = home.supplier || '';
      initFeeder = home.feederId || '';
    }
  } catch {}
}
if (initState && Object.hasOwn(directory.states, initState)) {
  place = initState;
  id('state').value = place;
  supplierChoices();
  if (initSupplier && (directory.states[place].suppliers.includes(initSupplier) || initSupplier === 'other')) {
    supplier = initSupplier;
    id('supplier').value = supplier;
  }
  renderPlace();
  if (initFeeder) {
    const matched = feederById(applied(), initFeeder);
    if (matched) choose(matched);
  }
}

let multiSchedule = null;
const multiRowsBox = id('multi-rows');
function addMultiRow(defaultLabel = '') {
  if (!multiRowsBox || multiRowsBox.children.length >= 12) return;
  const idx = multiRowsBox.children.length + 1;
  const row = element('div', undefined, 'bill-multi-row');
  const mkField = (labelText, cls, placeholder, inputmode) => {
    const lbl = element('label', labelText);
    const inp = document.createElement('input');
    inp.className = cls;
    inp.placeholder = placeholder;
    if (inputmode) inp.inputMode = inputmode;
    lbl.append(inp);
    return lbl;
  };
  const labelField = mkField('Bill month', 'bm-label', 'e.g. Oct 2026');
  if (defaultLabel) labelField.querySelector('input').value = defaultLabel;
  const kwhField = mkField('Billed (kWh)', 'bm-kwh', 'e.g. 320', 'decimal');
  const capField = mkField('Cap (kWh)', 'bm-cap', feeder ? String(feeder.caps[0]) : 'e.g. 175', 'decimal');
  const removeBtn = element('button', 'Remove');
  removeBtn.type = 'button';
  removeBtn.addEventListener('click', () => {
    if (multiRowsBox.children.length > 1) row.remove();
  });
  row.append(labelField, kwhField, capField, removeBtn);
  multiRowsBox.append(row);
}
if (multiRowsBox) {
  addMultiRow('Month 1');
  addMultiRow('Month 2');
  addMultiRow('Month 3');
  id('multi-add')?.addEventListener('click', () => addMultiRow('Month ' + (multiRowsBox.children.length + 1)));
  id('multi-form')?.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const months = [...multiRowsBox.querySelectorAll('.bill-multi-row')].map(r => ({
        label: r.querySelector('.bm-label').value,
        billedKwh: r.querySelector('.bm-kwh').value,
        capKwh: r.querySelector('.bm-cap').value,
      }));
      const undisputedRaw = (id('multi-undisputed').value || '').split(',').map(s => s.trim()).filter(Boolean);
      const rateVal = id('multi-rate').value || id('rate').value;
      multiSchedule = computeDisputeSchedule({feeder, rate: rateVal, months, undisputedBills: undisputedRaw});
      id('multi-error').textContent = '';

      const summaryEl = id('multi-summary');
      summaryEl.replaceChildren();
      const addCard = (dt, dd) => {
        const box = element('div');
        box.append(element('dt', dt), element('dd', dd));
        summaryEl.append(box);
      };
      addCard('Total excess above cap', energy(multiSchedule.totalExcessKwh));
      addCard('Estimated overcharge', multiSchedule.totalExcessNaira !== null ? naira(multiSchedule.totalExcessNaira) : 'Enter rate/kWh');
      addCard('Overbilled months', multiSchedule.overMonths + ' of ' + multiSchedule.rows.length);
      addCard('Sec. 36 interim payment', multiSchedule.interimMonthlyPayment !== null
        ? naira(multiSchedule.interimMonthlyPayment) + '/month'
        : 'Add past undisputed bills');

      const tbody = id('multi-tbody');
      tbody.replaceChildren();
      for (const r of multiSchedule.rows) {
        const tr = element('tr');
        const th = element('th', r.label);
        th.scope = 'row';
        tr.append(
          th,
          element('td', energy(r.billedKwh)),
          element('td', energy(r.capKwh)),
          element('td', r.over ? energy(r.excessKwh) : '0 kWh (within cap)'),
          element('td', r.excessNaira !== null ? naira(r.excessNaira) : '—')
        );
        tbody.append(tr);
      }

      const txt = disputeScheduleText(multiSchedule, feeder, place);
      id('multi-text').textContent = txt;
      id('multi-whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(txt);
      id('multi-result').hidden = false;
    } catch (error) {
      multiSchedule = null;
      id('multi-result').hidden = true;
      id('multi-error').textContent = error.message;
    }
  });

  id('multi-copy')?.addEventListener('click', async () => {
    const text = id('multi-text').textContent;
    try {
      await navigator.clipboard.writeText(text);
      id('multi-status').textContent = 'Multi-month reconciliation copied.';
    } catch {
      id('multi-status').textContent = 'Copying is blocked here. Expand “View reconciliation text” to copy manually.';
    }
  });
  id('multi-print')?.addEventListener('click', () => window.print());
  id('multi-complaint')?.addEventListener('click', event => {
    if (!multiSchedule || !multiSchedule.overMonths || !place) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    try {
      sessionStorage.setItem('powerlens.complaint-draft.v1', JSON.stringify({
        question: disputeComplaintQuestion(multiSchedule, feeder, place),
        state: place,
        supplier: applied(),
        issue: 'billing',
      }));
    } catch {}
  });
}

id('app').hidden = false;
