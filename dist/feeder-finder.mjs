import directory from './data/complaint-routes.mjs';
import {
  capMonth, clearHomeFeeder, consumedMonth, capsReviewed, energy, estimateBandCosts, feederDetails,
  findFeederById, loadHomeFeeder, saveHomeFeeder, searchFeeders, totalFeeders,
} from './feeder-finder-model.mjs';
import {allStateTariffOrders, tariffDistributors} from './tariff-model.mjs';
import {buildFactCardSvg, downloadPngCard, downloadSvgCard} from './fact-card.mjs';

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
let selectedRow = null;

function syncUrl(feederId = selectedId) {
  try {
    const url = new URL(location.href);
    url.search = '';
    if (el('state').value) url.searchParams.set('state', el('state').value);
    if (el('supplier').value) url.searchParams.set('supplier', el('supplier').value);
    if (el('query').value.trim()) url.searchParams.set('q', el('query').value.trim());
    if (feederId) url.searchParams.set('feeder', feederId);
    history.replaceState(null, '', url.toString());
  } catch {}
}

function renderHomeBanner() {
  const banner = el('home-banner');
  if (!banner) return;
  let pin = null;
  try { pin = loadHomeFeeder(localStorage); } catch {}
  banner.replaceChildren();
  if (!pin) {
    banner.hidden = true;
    return;
  }
  const copy = node('p');
  copy.append(
    node('strong', 'My Home Feeder: '),
    pin.feeder + ' (' + pin.supplierLabel + ' · ' + pin.unit + ' · ' + pin.stateLabel + ') — pre-fills Estimated Bill, Receipt Check, Supply Diary and meter tools automatically.'
  );
  const btns = node('div', undefined, 'ff-home-actions');
  const openBtn = node('button', 'Open feeder details', 'reader-primary');
  openBtn.type = 'button';
  openBtn.addEventListener('click', () => {
    const fresh = findFeederById(pin.id);
    if (fresh) renderDetail(fresh);
  });
  const unpinBtn = node('button', 'Unpin');
  unpinBtn.type = 'button';
  unpinBtn.addEventListener('click', () => {
    try { clearHomeFeeder(localStorage); } catch {}
    renderHomeBanner();
    if (selectedRow) renderDetail(selectedRow, {scroll: false});
  });
  btns.append(openBtn, unpinBtn);
  banner.append(copy, btns);
  banner.hidden = false;
}

function renderDetail(row, {scroll = true} = {}) {
  selectedId = row.id;
  selectedRow = row;
  syncUrl(row.id);
  const info = feederDetails(row);
  const box = el('detail');
  box.replaceChildren();

  let currentPin = null;
  try { currentPin = loadHomeFeeder(localStorage); } catch {}
  const isPinned = currentPin?.id === row.id;

  const header = node('div', undefined, 'ff-detail-head');
  const titleWrap = node('div');
  titleWrap.append(
    node('h2', row.feeder),
    node('p', row.supplierLabel + ' · Business unit: ' + row.unit + ' · Listed under ' + row.stateLabel)
  );
  const pinBar = node('div', undefined, 'ff-pin-bar');
  const pinBtn = node('button', isPinned ? 'Pinned as my home feeder' : 'Pin as my home feeder', 'ff-pin-btn');
  pinBtn.type = 'button';
  pinBtn.setAttribute('aria-pressed', String(isPinned));
  pinBtn.addEventListener('click', () => {
    try {
      if (isPinned) clearHomeFeeder(localStorage);
      else saveHomeFeeder(localStorage, row);
    } catch {}
    renderHomeBanner();
    renderDetail(row, {scroll: false});
  });
  const copyLinkBtn = node('button', 'Copy feeder link');
  copyLinkBtn.type = 'button';
  pinBar.append(pinBtn, copyLinkBtn);
  header.append(titleWrap, pinBar);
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

  // Primary next-step actions stay directly visible below the approved Band A–E tariff table.
  const primaryActions = node('div', undefined, 'reader-actions ff-actions');
  primaryActions.append(
    link('Check an estimated bill on this feeder', info.handoffs.estimatedBill, 'reader-primary'),
    link('Check a prepaid receipt', info.handoffs.receiptCheck, 'ff-action-link'),
    link('Log supply hours in this area', info.handoffs.supplyDiary, 'ff-action-link')
  );
  box.append(primaryActions);

  // Interactive Tariff Band "What-If" Budget & Bill-Shock Estimator (collapsed drawer until needed).
  if (info.bands.some(b => b.nercRate !== null)) {
    const calcDrawer = node('details', undefined, 'reader-advanced ff-drawer');
    calcDrawer.append(node('summary', 'What-if monthly bill & Band-migration estimator'));
    const calc = node('section', undefined, 'ff-budget-calc');
    calc.setAttribute('aria-label', 'Monthly tariff band cost and budget estimator');
    const controlsRow = node('div', undefined, 'ff-calc-controls');
    const modeLabel = node('label', 'Calculate by');
    const modeSel = document.createElement('select');
    modeSel.id = 'ff-calc-mode';
    modeSel.add(new Option('Monthly consumption (kWh)', 'kwh'));
    modeSel.add(new Option('Monthly budget (₦)', 'naira'));
    modeLabel.append(modeSel);

    const amtLabel = node('label', 'Monthly kWh');
    const amtInput = document.createElement('input');
    amtInput.id = 'ff-calc-amount';
    amtInput.type = 'number';
    amtInput.min = '1';
    amtInput.step = 'any';
    amtInput.value = String(row.caps[0] || 200);
    amtLabel.append(amtInput);

    const vatLabel = node('label', undefined, 'ff-calc-vat');
    const vatCb = document.createElement('input');
    vatCb.id = 'ff-calc-vat';
    vatCb.type = 'checkbox';
    vatCb.checked = true;
    vatLabel.append(vatCb, node('span', 'Include 7.5% VAT'));

    const capBtn = node('button', 'Use feeder cap (' + energy(row.caps[0]) + ')', 'ff-cap-shortcut');
    capBtn.type = 'button';
    capBtn.addEventListener('click', () => {
      modeSel.value = 'kwh';
      amtInput.value = String(row.caps[0]);
      renderCalc();
    });

    controlsRow.append(modeLabel, amtLabel, vatLabel, capBtn);
    const shockNote = node('p', '', 'ff-calc-shock');
    const calcOut = node('div', undefined, 'pl-report-table');

    function renderCalc() {
      const mode = modeSel.value;
      amtLabel.firstChild.textContent = mode === 'naira' ? 'Monthly budget (₦)' : 'Monthly kWh';
      const est = estimateBandCosts(info.bands, {mode, amount: amtInput.value, includeVat: vatCb.checked});
      if (!est) {
        shockNote.textContent = 'Enter a positive amount above to compare across Bands A–E.';
        calcOut.replaceChildren();
        return;
      }
      shockNote.textContent = est.shock ? est.shock.summary : '';
      const t = node('table');
      const thRow = node('tr');
      const headers = mode === 'naira'
        ? ['Band', 'Min hrs/day', 'Units bought (NERC rate)', ...(info.stateCompare ? ['Units (State order)'] : [])]
        : ['Band', 'Min hrs/day', 'Energy cost', ...(est.includeVat ? ['7.5% VAT', 'Est. monthly total'] : ['Est. monthly total']), ...(info.stateCompare ? ['State order total'] : [])];
      for (const h of headers) {
        const th = node('th', h);
        th.scope = 'col';
        thRow.append(th);
      }
      const headEl = node('thead');
      headEl.append(thRow);
      const bodyEl = node('tbody');
      const fmtN = v => v === null ? '—' : '₦' + v.toLocaleString('en-NG', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      for (const item of est.rows) {
        const tr = node('tr');
        const bTh = node('th', 'Band ' + item.band);
        bTh.scope = 'row';
        tr.append(bTh, node('td', item.minHours + ' hrs'));
        if (mode === 'naira') {
          tr.append(node('td', item.units !== null ? item.units.toLocaleString('en-NG') + ' kWh' : 'Not listed'));
          if (info.stateCompare) tr.append(node('td', item.stateUnits !== null ? item.stateUnits.toLocaleString('en-NG') + ' kWh' : '—'));
        } else {
          tr.append(node('td', fmtN(item.energyCost)));
          if (est.includeVat) tr.append(node('td', fmtN(item.vatCost)));
          tr.append(node('td', fmtN(item.totalCost)));
          if (info.stateCompare) tr.append(node('td', fmtN(item.stateTotalCost)));
        }
        bodyEl.append(tr);
      }
      t.append(headEl, bodyEl);
      calcOut.replaceChildren(t);
    }

    modeSel.addEventListener('change', () => {
      amtInput.value = modeSel.value === 'naira' ? '20000' : String(row.caps[0] || 200);
      renderCalc();
    });
    amtInput.addEventListener('input', renderCalc);
    vatCb.addEventListener('change', renderCalc);
    calc.append(controlsRow, shockNote, calcOut);
    renderCalc();
    calcDrawer.append(calc);
    box.append(calcDrawer);
  }

  const histDrawer = node('details', undefined, 'reader-advanced ff-drawer');
  histDrawer.append(node('summary', 'Monthly energy-cap timeline & change check'));
  const histSection = node('div', undefined, 'ff-history');
  if (info.historyDiffs.length > 1) {
    const hTableWrap = node('div', undefined, 'pl-report-table');
    const hTable = node('table');
    hTable.append(node('caption', 'Published monthly energy caps for ' + row.feeder));
    const hHead = node('thead');
    const hRow = node('tr');
    for (const col of ['Cap month', 'Energy consumed', 'Published cap', 'Month-over-month change']) {
      const th = node('th', col);
      th.scope = 'col';
      hRow.append(th);
    }
    hHead.append(hRow);
    const hBody = node('tbody');
    for (const h of info.historyDiffs) {
      const tr = node('tr');
      const th = node('th', h.month);
      th.scope = 'row';
      const deltaLabel = h.deltaKwh === null
        ? 'Baseline'
        : (h.deltaKwh > 0 ? '+' : '') + h.deltaKwh + ' kWh (' + (h.deltaPct > 0 ? '+' : '') + h.deltaPct.toFixed(1) + '%)' + (h.spike ? ' · Spike alert' : '');
      tr.append(th, node('td', h.consumed), node('td', h.caps.map(energy).join(' / ')), node('td', deltaLabel));
      hBody.append(tr);
    }
    hTable.append(hHead, hBody);
    hTableWrap.append(hTable);
    histSection.append(hTableWrap);
  } else {
    histSection.append(node('p', 'Current verified baseline: ' + capMonth + ' (covering electricity consumed in ' + consumedMonth + ') — ' + row.caps.map(energy).join(' / ') + '. Month-over-month cap deltas and spike alerts populate here automatically as additional NERC monthly cap PDFs are archived.', 'reader-note'));
  }
  histDrawer.append(histSection);
  box.append(histDrawer);

  const moreDrawer = node('details', undefined, 'reader-advanced ff-drawer');
  moreDrawer.append(node('summary', 'Share feeder fact card & more tools for this feeder'));

  const cardBar = node('div', undefined, 'fact-card-bar');
  const cardData = {
    eyebrow: 'POWERLENS NIGERIA · FEEDER CAP & TARIFF CARD',
    title: row.feeder,
    subtitle: row.supplierLabel + ' · ' + row.unit + ' · ' + row.stateLabel + ' · ' + (info.place ? info.place.regulator : 'NERC'),
    metrics: [
      {label: 'Unmetered Cap (' + consumedMonth + ')', value: row.caps.map(energy).join(' / '), note: 'NERC Cap PDF p.' + row.page},
      {label: 'Band A (20+ hrs/day)', value: info.bands[0]?.nercRate != null ? '₦' + info.bands[0].nercRate.toFixed(2) + '/kWh' : 'Check order', note: info.stateCompare ? 'State order: ₦' + info.stateCompare.stateRate.toFixed(2) : 'NERC MYTO'},
      {label: 'Band C (12+ hrs/day)', value: info.bands[2]?.nercRate != null ? '₦' + info.bands[2].nercRate.toFixed(2) + '/kWh' : 'Check order', note: 'Approved non-MD'},
    ],
    source: 'Source: NERC ' + capMonth + ' Monthly Energy Cap (' + (info.capFile?.code || row.supplier.toUpperCase()) + ', p.' + row.page + ') & MYTO Orders · Reviewed ' + capsReviewed,
  };
  const pngBtn = node('button', 'Download share card (PNG)');
  pngBtn.type = 'button';
  const svgBtn = node('button', 'Download share card (SVG)');
  svgBtn.type = 'button';
  const cardNote = node('p', 'Attributed 1200×630 card for WhatsApp or X (generated locally in your browser).', 'fact-card-note');
  const slug = row.feeder.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  svgBtn.addEventListener('click', () => {
    downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-feeder-' + slug + '.svg');
    cardNote.textContent = 'Downloaded SVG share card.';
  });
  pngBtn.addEventListener('click', async () => {
    try {
      await downloadPngCard(buildFactCardSvg(cardData), 'powerlens-feeder-' + slug + '.png');
      cardNote.textContent = 'Downloaded PNG share card.';
    } catch {
      downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-feeder-' + slug + '.svg');
      cardNote.textContent = 'PNG export unavailable in this browser; downloaded crisp SVG share card instead.';
    }
  });
  copyLinkBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      copyLinkBtn.textContent = 'Link copied ✓';
      window.setTimeout(() => { copyLinkBtn.textContent = 'Copy feeder link'; }, 1800);
      cardNote.textContent = 'Copied direct link to ' + row.feeder + '.';
    } catch {
      cardNote.textContent = 'Copy the browser address bar to share this feeder directly.';
    }
  });
  cardBar.append(pngBtn, svgBtn, cardNote);

  const moreActions = node('div', undefined, 'reader-actions ff-actions');
  moreActions.append(
    link('Check unlawful disconnection', info.handoffs.disconnectionCheck, 'ff-action-link'),
    link('Prepaid meter trouble check', info.handoffs.meterTrouble, 'ff-action-link'),
    link('Get a meter (MAP / MAF)', info.handoffs.getAMeter, 'ff-action-link'),
    link('Distributor tariffs & scorecard', info.handoffs.distributor, 'ff-action-link'),
    link('Regulator & complaint route', info.handoffs.regulator, 'ff-action-link')
  );
  if (info.capPageUrl) moreActions.append(link('Open NERC cap PDF (page ' + row.page + ')', info.capPageUrl, 'ff-action-link'));
  moreDrawer.append(cardBar, moreActions);
  box.append(moreDrawer);

  box.hidden = false;
  for (const btn of el('results').querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.id === selectedId));
  }
  if (scroll) box.scrollIntoView({block: 'nearest'});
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
    btn.addEventListener('click', () => { renderDetail(row); syncResetBtn(); });
    li.append(btn);
    list.append(li);
  }
}

function syncResetBtn() {
  const btn = el('reset');
  if (!btn) return;
  btn.hidden = !(el('state').value || el('supplier').value || el('query').value.trim() || selectedId);
}

el('state').addEventListener('change', () => { renderResults(); syncUrl(); syncResetBtn(); });
el('supplier').addEventListener('change', () => { renderResults(); syncUrl(); syncResetBtn(); });
el('query').addEventListener('input', () => { renderResults(); syncUrl(); syncResetBtn(); });
el('reset')?.addEventListener('click', () => {
  el('state').value = '';
  el('supplier').value = '';
  el('query').value = '';
  selectedId = '';
  el('detail').hidden = true;
  renderResults();
  syncUrl('');
  syncResetBtn();
  el('query').focus();
});

const params = new URLSearchParams(location.search);
if (params.get('state') && directory.states[params.get('state')]) el('state').value = params.get('state');
if (params.get('supplier')) el('supplier').value = params.get('supplier');
if (params.get('q')) el('query').value = params.get('q');

renderHomeBanner();
renderResults();

const deepFeeder = params.get('feeder');
if (deepFeeder) {
  const matched = findFeederById(deepFeeder);
  if (matched) renderDetail(matched, {scroll: false});
}
syncResetBtn();
el('app').hidden = false;
