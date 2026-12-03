import directory from './data/complaint-routes.mjs';
import {capMonth, consumedMonth, capsReviewed, energy, feederDetails, searchFeeders, totalFeeders} from './feeder-finder-model.mjs';
import {allStateTariffOrders, tariffDistributors} from './tariff-model.mjs';

const el = id => document.getElementById('ff-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

function link(label, href, className) {
  const a = node('a', label, className);
  a.href = href;
  return a;
}

for (const [slug, place] of Object.entries(directory.states)) {
  el('state').add(new Option(place.name, slug));
}
for (const row of tariffDistributors()) {
  el('supplier').add(new Option(row.label, row.key));
}

const stateOrders = allStateTariffOrders();
if (stateOrders.length) {
  const box = el('state-orders');
  for (const order of stateOrders) {
    const card = node('article', undefined, 'ff-state-card');
    const diff = order.federalBenchmarkBandA !== null
      ? ' (₦' + Math.abs(order.rates.A - order.federalBenchmarkBandA).toFixed(2) + '/kWh below NERC’s ₦' + order.federalBenchmarkBandA.toFixed(2) + '/kWh benchmark)'
      : '';
    card.append(
      node('h3', order.regulator + ' — ' + order.utility),
      node('p', 'Order ' + order.orderNumber + ' (effective ' + order.effective + '): Band A approved at ₦' + order.rates.A.toFixed(2) + '/kWh' + diff + '.'),
      node('p', order.notes, 'reader-note'),
      node('p')
    );
    card.lastChild.append(
      link('EERC regulatory portal', order.url), ' · ',
      link('NERC July 2025 multiple-tariff notice', order.nercNoticeUrl), ' · ',
      link('Check an Enugu prepaid receipt', '/receipt-check.html?state=' + order.state + '&supplier=' + order.parentDistributor)
    );
    box.append(card);
  }
}

el('intro-note').textContent = 'Search ' + totalFeeders().toLocaleString('en-NG') + ' feeders from NERC’s ' + capMonth + ' energy-cap tables (for electricity consumed in ' + consumedMonth + ', reviewed ' + capsReviewed + ').';

let selectedId = '';

function renderDetail(row) {
  selectedId = row.id;
  const info = feederDetails(row);
  const box = el('detail');
  box.replaceChildren();

  const header = node('div', undefined, 'ff-detail-head');
  header.append(
    node('h2', row.feeder),
    node('p', row.supplierLabel + ' · Business unit: ' + row.unit + ' · Listed under ' + row.stateLabel)
  );
  box.append(header);

  const summary = node('dl', undefined, 'ff-metrics');
  const addMetric = (term, val) => {
    const wrap = node('div');
    wrap.append(node('dt', term), node('dd', val));
    summary.append(wrap);
  };
  addMetric('Unmetered cap (' + consumedMonth + ')', row.caps.map(energy).join(' / '));
  addMetric('NERC cap table page', 'Page ' + row.page);
  addMetric('Regulator', info.place ? info.place.regulator : 'NERC');
  addMetric('Oversight status', info.place ? info.place.status : 'Federal');
  box.append(summary);

  const bandNote = node('p', info.feederAppendixNote, 'reader-note');
  if (info.feederAppendixUrl) {
    bandNote.append(' ', link('Open NERC feeder list (PDF)', info.feederAppendixUrl));
  }
  box.append(bandNote);

  if (info.stateCompare) {
    const cmp = info.stateCompare;
    const alert = node('div', undefined, 'ff-state-compare');
    alert.append(
      node('strong', 'State vs. federal Band A tariff (' + cmp.regulator + ')'),
      node('p', cmp.orderNumber + ' sets ' + cmp.utility + ' Band A at ₦' + cmp.stateRate.toFixed(2) + '/kWh, compared with NERC’s ₦' + cmp.federalRate.toFixed(2) + '/kWh benchmark (' + (cmp.difference < 0 ? '₦' + Math.abs(cmp.difference).toFixed(2) + '/kWh lower' : '₦' + cmp.difference.toFixed(2) + '/kWh higher') + '). ' + cmp.notes)
    );
    const links = node('p');
    links.append(link('State regulator portal', cmp.url), ' · ', link('NERC multiple-tariff notice', cmp.nercNoticeUrl));
    alert.append(links);
    box.append(alert);
  } else if (info.stateCoverage && info.stateCoverage.status === 'awaiting-primary-order') {
    box.append(node('p', info.stateCoverage.regulator + ' oversees electricity in ' + info.place.name + '. PowerLens has not yet transcribed a separate state tariff order for this state; verify whether your supplier applies a state order or NERC’s MYTO table.', 'reader-note'));
  }

  const tableWrap = node('div', undefined, 'pl-report-table');
  const table = node('table');
  table.append(node('caption', 'Approved ' + (info.tariff?.code || '') + ' non-MD rates by service band'));
  const thead = node('thead');
  const headRow = node('tr');
  for (const h of ['Band', 'Minimum hours/day', 'NERC order (₦/kWh)', ...(info.stateCompare ? ['State order (₦/kWh)'] : [])]) {
    const th = node('th', h);
    th.scope = 'col';
    headRow.append(th);
  }
  thead.append(headRow);
  const tbody = node('tbody');
  for (const item of info.bands) {
    const tr = node('tr');
    const th = node('th', 'Band ' + item.band);
    th.scope = 'row';
    tr.append(
      th,
      node('td', item.minHours + ' hrs'),
      node('td', item.nercRate !== null ? '₦' + item.nercRate.toFixed(2) : 'Not listed')
    );
    if (info.stateCompare) {
      tr.append(node('td', item.stateRate !== null ? '₦' + item.stateRate.toFixed(2) : 'Frozen / check order'));
    }
    tbody.append(tr);
  }
  table.append(thead, tbody);
  tableWrap.append(table);
  box.append(tableWrap);

  const actions = node('div', undefined, 'reader-actions ff-actions');
  actions.append(
    link('Check an estimated bill on this feeder', info.handoffs.estimatedBill, 'reader-primary'),
    link('Check a prepaid receipt', info.handoffs.receiptCheck, 'ff-action-link'),
    link('Log supply hours in this area', info.handoffs.supplyDiary, 'ff-action-link'),
    link('Distributor tariffs & scorecard', info.handoffs.distributor, 'ff-action-link'),
    link('Regulator & complaint route', info.handoffs.regulator, 'ff-action-link')
  );
  if (info.capPageUrl) actions.append(link('Open NERC cap PDF (page ' + row.page + ')', info.capPageUrl, 'ff-action-link'));
  box.append(actions);

  box.hidden = false;
  for (const btn of el('results').querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.id === selectedId));
  }
  box.scrollIntoView({block: 'nearest'});
}

function renderResults() {
  const state = el('state').value;
  const supplier = el('supplier').value;
  const query = el('query').value;
  const list = el('results');
  list.replaceChildren();
  if (!state && !supplier && !query.trim()) {
    el('count').textContent = 'Type part of your feeder, area or business unit name, or pick a state or distributor to browse.';
    return;
  }
  const found = searchFeeders({state, supplier, query}, 50);
  if (!found.total) {
    el('count').textContent = 'No matching feeder found in NERC’s ' + capMonth + ' tables. Check the spelling on your bill, or try fewer words.';
    return;
  }
  el('count').textContent = found.total > found.rows.length
    ? 'Showing ' + found.rows.length + ' of ' + found.total.toLocaleString('en-NG') + ' feeders. Add more letters to narrow the list.'
    : found.total + (found.total === 1 ? ' feeder matches.' : ' feeders match.');
  for (const row of found.rows) {
    const li = node('li');
    const btn = node('button', undefined, 'ff-result-btn');
    btn.type = 'button';
    btn.dataset.id = row.id;
    btn.setAttribute('aria-pressed', String(row.id === selectedId));
    btn.append(
      node('b', row.feeder),
      node('span', row.supplierLabel + ' · ' + row.unit + ' · ' + row.stateLabel),
      node('span', 'Cap: ' + row.caps.map(energy).join(' / '), 'ff-cap-pill')
    );
    btn.addEventListener('click', () => renderDetail(row));
    li.append(btn);
    list.append(li);
  }
}

el('state').addEventListener('change', renderResults);
el('supplier').addEventListener('change', renderResults);
el('query').addEventListener('input', renderResults);

const params = new URLSearchParams(location.search);
if (params.get('state') && directory.states[params.get('state')]) el('state').value = params.get('state');
if (params.get('supplier')) el('supplier').value = params.get('supplier');
if (params.get('q')) el('query').value = params.get('q');

renderResults();
el('app').hidden = false;
