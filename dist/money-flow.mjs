import dataset from './data/money-flow.mjs';
import {
  buildActualGraph, computePer100, findRecord, formatGwh, formatNairaBn, formatPct,
  policyPresets, renderSankeySvg, simulatePolicy,
} from './money-flow-model.mjs';
import {buildFactCardSvg, downloadPngCard, downloadSvgCard} from './fact-card.mjs';

const el = id => document.getElementById('mf-' + id);

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}

const state = {
  mode: 'actuals', // 'actuals' | 'sandbox'
  quarter: dataset.latestQuarter,
  entity: 'all',
  lens: 'naira', // 'naira' | 'energy'
  preset: 'baseline',
  levers: {...policyPresets.baseline.levers},
  selectedId: '',
};

// Populate controls from verified dataset.
const quarterSelect = el('quarter');
for (const q of dataset.quarters) {
  quarterSelect.add(new Option(q.id + ' (' + q.label + ')', q.id));
}
const entitySelect = el('entity');
for (const ent of dataset.entities) {
  entitySelect.add(new Option(ent.name, ent.slug));
}

const quickEntities = [
  ['all', 'All 11 DisCos'],
  ['eko', 'Eko (21.0% loss)'],
  ['ikeja', 'Ikeja (25.1%)'],
  ['abuja', 'Abuja (32.3%)'],
  ['kano', 'Kano (60.4%)'],
  ['kaduna', 'Kaduna (67.7% loss)'],
];
const chipBar = el('chips');
const chipButtons = [];
for (const [slug, label] of quickEntities) {
  const btn = node('button', label, 'mf-chip');
  btn.type = 'button';
  btn.dataset.slug = slug;
  btn.addEventListener('click', () => {
    state.entity = slug;
    state.selectedId = '';
    render();
  });
  chipButtons.push(btn);
  chipBar.append(btn);
}

const presetBar = el('presets');
const presetButtons = [];
for (const p of Object.values(policyPresets)) {
  const btn = node('button', p.label, 'mf-preset-btn');
  btn.type = 'button';
  btn.dataset.preset = p.id;
  btn.addEventListener('click', () => {
    state.preset = p.id;
    state.levers = {...p.levers};
    state.selectedId = '';
    syncSliders();
    render();
  });
  presetButtons.push(btn);
  presetBar.append(btn);
}

function syncSliders() {
  el('s-meter').value = String(state.levers.meteringClosurePct);
  el('s-billing').value = String(state.levers.extraBillingGainPp);
  el('s-collect').value = String(state.levers.collectionTargetPct);
  el('s-tariff').value = String(state.levers.tariffShiftPct);
  el('out-meter').textContent = state.levers.meteringClosurePct + '% of gap';
  el('out-billing').textContent = '+' + Number(state.levers.extraBillingGainPp).toFixed(1) + ' pp';
  el('out-collect').textContent = Number(state.levers.collectionTargetPct).toFixed(1) + '%';
  const t = Number(state.levers.tariffShiftPct);
  el('out-tariff').textContent = (t > 0 ? '+' : '') + t.toFixed(1) + '%';
}

function syncUrl() {
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('mode', state.mode);
  if (state.mode === 'actuals') {
    url.searchParams.set('quarter', state.quarter);
    url.searchParams.set('entity', state.entity);
    url.searchParams.set('lens', state.lens);
  } else {
    if (state.preset) url.searchParams.set('preset', state.preset);
    url.searchParams.set('meter', String(state.levers.meteringClosurePct));
    url.searchParams.set('billing', String(state.levers.extraBillingGainPp));
    url.searchParams.set('collect', String(state.levers.collectionTargetPct));
    url.searchParams.set('tariff', String(state.levers.tariffShiftPct));
  }
  try { history.replaceState(null, '', url.toString()); } catch {}
}

function readUrl() {
  const p = new URLSearchParams(location.search);
  if (p.get('mode') === 'sandbox') state.mode = 'sandbox';
  if (p.get('quarter') && dataset.quarters.some(q => q.id === p.get('quarter'))) state.quarter = p.get('quarter');
  if (p.get('entity') && dataset.entities.some(e => e.slug === p.get('entity'))) state.entity = p.get('entity');
  if (p.get('lens') === 'energy') state.lens = 'energy';
  const preset = p.get('preset');
  if (preset && Object.hasOwn(policyPresets, preset)) {
    state.preset = preset;
    state.levers = {...policyPresets[preset].levers};
  }
  if (p.has('meter')) state.levers.meteringClosurePct = Number(p.get('meter'));
  if (p.has('billing')) state.levers.extraBillingGainPp = Number(p.get('billing'));
  if (p.has('collect')) state.levers.collectionTargetPct = Number(p.get('collect'));
  if (p.has('tariff')) state.levers.tariffShiftPct = Number(p.get('tariff'));
}

function addKpi(container, label, value, note) {
  const box = node('div', undefined, 'mf-kpi');
  box.append(node('dt', label), node('dd', value));
  if (note) box.append(node('small', note));
  container.append(box);
}

function renderInspector(graph) {
  const box = el('inspector');
  box.replaceChildren();
  const byNode = new Map(graph.nodes.map(n => [n.id, n]));
  const pickedNode = byNode.get(state.selectedId);
  const pickedFlow = graph.flows.find(f => f.id === state.selectedId);

  if (pickedNode) {
    box.append(
      node('h3', pickedNode.label + ' — ' + (pickedNode.unit === 'GWh' ? formatGwh(pickedNode.value) : formatNairaBn(pickedNode.value))),
      node('p', pickedNode.detail)
    );
    const meta = node('p', pickedNode.citation || '', 'mf-inspector-meta');
    if (pickedNode.sourceUrl) {
      meta.append(' · ');
      const a = node('a', 'Open cited NERC report');
      a.href = pickedNode.sourceUrl;
      meta.append(a);
    }
    box.append(meta);
    return;
  }
  if (pickedFlow) {
    const src = byNode.get(pickedFlow.from);
    const dst = byNode.get(pickedFlow.to);
    const pctOfSrc = src && src.value > 0 ? ((pickedFlow.value / src.value) * 100).toFixed(1) + '% of ' + src.label : '';
    box.append(
      node('h3', pickedFlow.label + ' — ' + (graph.unit === 'GWh' ? formatGwh(pickedFlow.value) : formatNairaBn(pickedFlow.value))),
      node('p', 'Flows from ' + (src?.label || pickedFlow.from) + ' to ' + (dst?.label || pickedFlow.to) + (pctOfSrc ? ' (' + pctOfSrc + ').' : '.')),
      node('p', dst?.detail || src?.detail || '', 'mf-inspector-meta')
    );
    if (dst?.sourceUrl || src?.sourceUrl) {
      const p = node('p', (dst?.citation || src?.citation || '') + ' · ', 'mf-inspector-meta');
      const a = node('a', 'Open cited NERC report');
      a.href = dst?.sourceUrl || src?.sourceUrl;
      p.append(a);
      box.append(p);
    }
    return;
  }
  box.append(
    node('h3', 'Inspect any stream or stage'),
    node('p', 'Click or press Enter on any bar or connecting flow in the diagram above to read its exact formula, accounting caveat, and direct NERC report page.')
  );
}

function renderPer100(record) {
  const sec = el('per100-section');
  const data = computePer100(record);
  el('per100-heading').textContent = data.basisLabel;
  const track = el('per100-track');
  track.replaceChildren();
  const segments = [
    {label: 'Paid upstream (NBET & MO)', value: data.remitted, color: 'var(--mf-upstream)'},
    {label: 'Retained / escrow residual (not profit)', value: data.retained, color: 'var(--mf-residual)'},
    {label: 'Uncollected bills gap', value: data.uncollected, color: 'var(--mf-loss)'},
    ...(data.unbilled > 0 ? [{label: 'Unbilled value gap', value: data.unbilled, color: '#ea580c'}] : []),
  ];
  for (const seg of segments) {
    const span = node('span', undefined, 'mf-per100-seg');
    span.style.width = Math.max(0, seg.value).toFixed(2) + '%';
    span.style.background = seg.color;
    span.title = seg.label + ': ₦' + seg.value.toFixed(2);
    track.append(span);
  }
  const list = el('per100-list');
  list.replaceChildren();
  for (const seg of segments) {
    const li = node('li');
    li.append(node('span', seg.label), node('strong', '₦' + seg.value.toFixed(2)));
    list.append(li);
  }
  sec.hidden = false;
}

function renderTable(graph) {
  const tbody = el('table-body');
  tbody.replaceChildren();
  for (const item of graph.nodes) {
    const tr = node('tr');
    const th = node('th', item.label);
    th.scope = 'row';
    const valCell = node('td', item.unit === 'GWh' ? formatGwh(item.value) : formatNairaBn(item.value));
    const noteCell = node('td', item.detail);
    const srcCell = node('td');
    if (item.sourceUrl) {
      const a = node('a', item.citation || 'NERC report');
      a.href = item.sourceUrl;
      srcCell.append(a);
    } else {
      srcCell.textContent = item.citation || '—';
    }
    tr.append(th, valCell, noteCell, srcCell);
    tbody.append(tr);
  }
}

let activeGraph = null;

function render() {
  const isSandbox = state.mode === 'sandbox';
  el('tab-actuals').setAttribute('aria-pressed', String(!isSandbox));
  el('tab-sandbox').setAttribute('aria-pressed', String(isSandbox));
  el('actuals-controls').hidden = isSandbox;
  el('sandbox-controls').hidden = !isSandbox;
  el('sandbox-banner').hidden = !isSandbox;

  quarterSelect.value = state.quarter;
  entitySelect.value = state.entity;
  el('lens').value = state.lens;
  const qIdx = dataset.quarters.findIndex(q => q.id === state.quarter);
  el('q-prev').disabled = qIdx <= 0;
  el('q-next').disabled = qIdx < 0 || qIdx >= dataset.quarters.length - 1;

  for (const btn of chipButtons) btn.setAttribute('aria-pressed', String(btn.dataset.slug === state.entity));
  for (const btn of presetButtons) btn.setAttribute('aria-pressed', String(btn.dataset.preset === state.preset));

  const kpis = el('kpis');
  kpis.replaceChildren();

  let graph;
  if (!isSandbox) {
    graph = buildActualGraph(dataset, {quarter: state.quarter, entity: state.entity, lens: state.lens});
    const r = graph.record;
    const prev = graph.previous;
    const deltaText = (cur, old, suffix = '') => {
      if (cur === null || old === null || old === undefined) return '';
      const d = cur - old;
      return (d >= 0 ? '+' : '') + d.toFixed(2) + suffix + ' vs. ' + prev.quarter;
    };
    if (state.lens === 'energy') {
      addKpi(kpis, 'Energy received at trading points', formatGwh(r.energy_offtake_gwh), deltaText(r.energy_offtake_gwh, prev?.energy_offtake_gwh, ' GWh'));
      addKpi(kpis, 'Energy billed to customers', formatGwh(r.energy_billed_gwh), formatPct(r.energy_accounting_efficiency_pct) + ' of offtake');
      addKpi(kpis, 'Unbilled distribution energy', formatGwh(r.energy_unbilled_gwh), 'Technical loss + unmetered + theft');
      addKpi(kpis, 'Customers with a meter', formatPct(r.metering_rate_pct), r.active_registered_customers ? r.metered_active_customers.toLocaleString('en-NG') + ' of ' + r.active_registered_customers.toLocaleString('en-NG') : 'Reported from Q2 2025');
      el('per100-section').hidden = true;
    } else {
      addKpi(kpis, 'Customer cash collected', formatNairaBn(r.revenue_collected_ngn_billion), deltaText(r.revenue_collected_ngn_billion, prev?.revenue_collected_ngn_billion, 'bn') || formatPct(r.collection_efficiency_pct) + ' collected');
      addKpi(kpis, 'ATC&C loss vs. NERC target', formatPct(r.atcc_loss_pct), 'Target ' + formatPct(r.atcc_loss_target_pct) + ' (+' + (r.atcc_loss_gap_pp ?? 0).toFixed(2) + ' pp gap)');
      addKpi(kpis, 'Upstream remittance', formatNairaBn(r.market_remittance_ngn_billion), formatPct(r.market_remittance_performance_pct) + ' of ' + formatNairaBn(r.market_invoice_ngn_billion) + ' invoice');
      if (r.federal_subsidy_obligation_ngn_billion !== null) {
        addKpi(kpis, 'Federal tariff shortfall', formatNairaBn(r.federal_subsidy_obligation_ngn_billion), 'Separate debtor · cash settlement unverified');
      } else {
        addKpi(kpis, 'Excess loss above NERC target', r.excess_loss_above_target_ngn_billion !== null ? formatNairaBn(r.excess_loss_above_target_ngn_billion) : 'Q1 2025 energy basis', 'Calculated against ' + formatPct(r.atcc_loss_target_pct) + ' target');
      }
      renderPer100(r);
    }
  } else {
    graph = simulatePolicy(dataset, state.levers);
    const m = graph.metrics;
    const base = graph.baseline;
    addKpi(kpis, 'Modelled ATC&C loss', formatPct(m.atccLossPct), 'Baseline: ' + formatPct(base.atcc_loss_pct) + ' · Target: ' + formatPct(base.atcc_loss_target_pct));
    addKpi(kpis, 'Quarterly cash impact', (m.deltaCashCollectedBn >= 0 ? '+' : '') + formatNairaBn(m.deltaCashCollectedBn), 'Annualised run-rate: ' + (m.annualisedCashGainBn >= 0 ? '+' : '') + formatNairaBn(m.annualisedCashGainBn) + '/yr');
    addKpi(kpis, 'Modelled public subsidy', formatNairaBn(m.adjustedSubsidyObligationBn), (m.subsidyDeltaBn >= 0 ? '+' : '') + formatNairaBn(m.subsidyDeltaBn) + '/qtr vs. ₦321.26bn actual');
    addKpi(kpis, 'Illustrative 200 kWh/mo bill', '₦' + m.new200KwhBlended.toLocaleString('en-NG', {maximumFractionDigits: 0}), 'Band A ref: ₦' + m.newBandARate.toFixed(2) + '/kWh · Metered: ' + formatPct(m.newMeteringRatePct));
    el('per100-section').hidden = true;
    const presetInfo = policyPresets[state.preset];
    el('preset-summary').textContent = presetInfo ? presetInfo.summary : 'Custom scenario: adjust any lever below to compare against NERC’s verified Q2 2026 baseline.';
  }

  activeGraph = graph;
  el('stage-title').textContent = graph.title;
  el('stage-sub').textContent = graph.subtitle;

  const wrap = el('svg-wrap');
  wrap.innerHTML = renderSankeySvg(graph, {selectedId: state.selectedId});
  for (const elem of wrap.querySelectorAll('[data-node-id], [data-flow-id]')) {
    const select = () => {
      state.selectedId = elem.dataset.nodeId || elem.dataset.flowId || '';
      renderInspector(graph);
      for (const other of wrap.querySelectorAll('.is-selected')) other.classList.remove('is-selected');
      elem.classList.add('is-selected');
    };
    elem.addEventListener('click', select);
    elem.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); }
    });
  }

  renderInspector(graph);
  renderTable(graph);

  const cautionList = el('cautions');
  cautionList.replaceChildren();
  for (const text of graph.cautions) cautionList.append(node('li', text));

  syncUrl();
}

function buildCurrentCard() {
  if (!activeGraph) return '';
  if (activeGraph.mode === 'sandbox') {
    const m = activeGraph.metrics;
    return buildFactCardSvg({
      eyebrow: 'POWERLENS NIGERIA · MODELLED POLICY SCENARIO (Q2 2026 BASELINE)',
      title: 'Follow the Naira: What-If Reform Scenario',
      subtitle: 'Modelled on NERC Q2 2026 actuals (editable assumptions — not an official forecast)',
      metrics: [
        {label: 'Modelled ATC&C Loss', value: formatPct(m.atccLossPct), note: 'vs. 36.23% Q2 2026 actual'},
        {label: 'Quarterly Cash Delta', value: (m.deltaCashCollectedBn >= 0 ? '+' : '') + formatNairaBn(m.deltaCashCollectedBn), note: 'Annualised ' + (m.annualisedCashGainBn >= 0 ? '+' : '') + formatNairaBn(m.annualisedCashGainBn)},
        {label: 'Public Subsidy Need', value: formatNairaBn(m.adjustedSubsidyObligationBn), note: 'vs. ₦321.26bn Q2 actual'},
      ],
      source: 'Baseline: NERC Second-Quarter 2026 Report · Modelled interactively on PowerLens Nigeria /money-flow.html',
      edition: 'Public edition 29',
    });
  }
  const r = activeGraph.record;
  return buildFactCardSvg({
    eyebrow: 'POWERLENS NIGERIA · FOLLOW THE NAIRA (' + r.quarter + ')',
    title: r.entity_name + ' (' + r.quarterLabel + ')',
    subtitle: activeGraph.subtitle,
    metrics: [
      {label: 'Cash Collected', value: formatNairaBn(r.revenue_collected_ngn_billion), note: formatPct(r.collection_efficiency_pct) + ' of ' + formatNairaBn(r.total_billings_ngn_billion)},
      {label: 'ATC&C Loss', value: formatPct(r.atcc_loss_pct), note: 'Target ' + formatPct(r.atcc_loss_target_pct)},
      {label: r.federal_subsidy_obligation_ngn_billion !== null ? 'Federal Tariff Shortfall' : 'Upstream Remitted',
        value: r.federal_subsidy_obligation_ngn_billion !== null ? formatNairaBn(r.federal_subsidy_obligation_ngn_billion) : formatNairaBn(r.market_remittance_ngn_billion),
        note: r.federal_subsidy_obligation_ngn_billion !== null ? 'Separate debtor (cash unverified)' : formatPct(r.market_remittance_performance_pct) + ' of invoice'},
    ],
    source: 'Source: NERC ' + r.source_report + ' Report · Reviewed ' + r.reviewed + ' · PowerLens Nigeria /money-flow.html',
    edition: 'Public edition 29',
  });
}

el('tab-actuals').addEventListener('click', () => { state.mode = 'actuals'; state.selectedId = ''; render(); });
el('tab-sandbox').addEventListener('click', () => { state.mode = 'sandbox'; state.selectedId = ''; render(); });
quarterSelect.addEventListener('change', () => { state.quarter = quarterSelect.value; state.selectedId = ''; render(); });
entitySelect.addEventListener('change', () => { state.entity = entitySelect.value; state.selectedId = ''; render(); });
el('lens').addEventListener('change', () => { state.lens = el('lens').value; state.selectedId = ''; render(); });
el('q-prev').addEventListener('click', () => {
  const idx = dataset.quarters.findIndex(q => q.id === state.quarter);
  if (idx > 0) { state.quarter = dataset.quarters[idx - 1].id; state.selectedId = ''; render(); }
});
el('q-next').addEventListener('click', () => {
  const idx = dataset.quarters.findIndex(q => q.id === state.quarter);
  if (idx >= 0 && idx < dataset.quarters.length - 1) { state.quarter = dataset.quarters[idx + 1].id; state.selectedId = ''; render(); }
});

for (const [id, key] of [['s-meter', 'meteringClosurePct'], ['s-billing', 'extraBillingGainPp'], ['s-collect', 'collectionTargetPct'], ['s-tariff', 'tariffShiftPct']]) {
  el(id).addEventListener('input', () => {
    state.preset = '';
    state.levers[key] = Number(el(id).value);
    syncSliders();
    render();
  });
}

el('card-png').addEventListener('click', async () => {
  const slug = state.mode === 'sandbox' ? 'sandbox' : (state.entity + '-' + state.quarter.toLowerCase());
  try {
    await downloadPngCard(buildCurrentCard(), 'powerlens-money-flow-' + slug + '.png');
    el('card-status').textContent = 'Downloaded PNG share card.';
  } catch {
    downloadSvgCard(buildCurrentCard(), 'powerlens-money-flow-' + slug + '.svg');
    el('card-status').textContent = 'Downloaded crisp SVG share card.';
  }
});
el('card-svg').addEventListener('click', () => {
  const slug = state.mode === 'sandbox' ? 'sandbox' : (state.entity + '-' + state.quarter.toLowerCase());
  downloadSvgCard(buildCurrentCard(), 'powerlens-money-flow-' + slug + '.svg');
  el('card-status').textContent = 'Downloaded SVG share card.';
});
el('copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    el('card-status').textContent = 'Copied shareable view link.';
  } catch {
    el('card-status').textContent = 'Copy the browser address bar to share this exact view.';
  }
});

readUrl();
syncSliders();
render();
el('app').hidden = false;
