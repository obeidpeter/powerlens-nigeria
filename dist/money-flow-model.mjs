// Pure mathematical model, verified actuals flow builder, policy sandbox simulator,
// and zero-dependency SVG Sankey layout engine for "Follow the Naira".

const round2 = value => Math.round(Number(value) * 100) / 100;
const round1 = value => Math.round(Number(value) * 10) / 10;

export function formatNairaBn(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return 'Not reported';
  return '₦' + Number(value).toLocaleString('en-NG', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + 'bn';
}

export function formatGwh(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return 'Not reported';
  return Number(value).toLocaleString('en-NG', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' GWh';
}

export function formatPct(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return 'Not reported';
  return Number(value).toFixed(2) + '%';
}

export function findRecord(dataset, quarter, entity = 'all') {
  const q = quarter || dataset.latestQuarter;
  const e = entity || 'all';
  return dataset.records.find(r => r.quarter === q && r.entity_slug === e)
    || dataset.records.find(r => r.quarter === dataset.latestQuarter && r.entity_slug === 'all')
    || dataset.records[0];
}

export function previousQuarterRecord(dataset, quarter, entity = 'all') {
  const idx = dataset.quarters.findIndex(q => q.id === quarter);
  if (idx <= 0) return null;
  const prevQ = dataset.quarters[idx - 1].id;
  return dataset.records.find(r => r.quarter === prevQ && r.entity_slug === entity) || null;
}

// Compute the "For every ₦100 of electricity delivered" unit breakdown.
// Uses regulatory value when available (Q2 2025 onward); falls back cleanly to billed value in Q1 2025.
export function computePer100(record) {
  const hasRegVal = record.regulatory_value_ngn_billion !== null && record.regulatory_value_ngn_billion > 0;
  const base = hasRegVal ? record.regulatory_value_ngn_billion : record.total_billings_ngn_billion;
  const scale = value => value === null || !base ? 0 : round2((value / base) * 100);
  const unbilled = hasRegVal ? scale(record.unbilled_value_gap_ngn_billion) : 0;
  const uncollected = scale(record.uncollected_bills_gap_ngn_billion);
  const billed = hasRegVal ? scale(record.total_billings_ngn_billion) : 100;
  const collected = scale(record.revenue_collected_ngn_billion);
  const remitted = scale(record.market_remittance_ngn_billion);
  const retained = round2(Math.max(0, collected - remitted));
  return {
    basis: hasRegVal ? 'regulatory-value' : 'billed-value',
    basisLabel: hasRegVal
      ? 'For every ₦100 of electricity valued at the allowed tariff'
      : 'For every ₦100 billed to customers (Q1 2025 used energy-based billing efficiency)',
    start: 100,
    unbilled,
    billed,
    uncollected,
    collected,
    remitted,
    retained,
    totalLost: round2(unbilled + uncollected),
  };
}

export function resolveCitation(dataset, ref) {
  if (!ref) return null;
  if (typeof ref === 'string') return dataset?.citationTable?.[ref] || null;
  return ref;
}

export function recordSourceUrl(dataset, rec) {
  return rec?.source_url || dataset?.quarterSources?.[rec?.quarter]?.url || '';
}

export function recordBasisText(dataset, rec) {
  const key = rec?.regulatory_value_basis || '';
  return dataset?.basisTable?.[key] || key;
}

function citeText(dataset, ref) {
  const cit = resolveCitation(dataset, ref);
  if (!cit) return '';
  if (cit.locator) return cit.locator;
  return 'NERC ' + cit.report + ' Report, ' + cit.table + ', printed p. ' + cit.printedPage;
}

function citeUrl(dataset, ref, fallback) {
  const cit = resolveCitation(dataset, ref);
  return cit?.url || fallback || '';
}

// Build 6-quarter historical trend series for any entity (national or single DisCo).
export function buildQuarterTrend(dataset, entity = 'all') {
  const slug = entity || 'all';
  return dataset.quarters.map(q => {
    const rec = dataset.records.find(r => r.quarter === q.id && r.entity_slug === slug) || null;
    return {
      quarter: q.id,
      label: q.label,
      shortLabel: q.id.replace('20', ''),
      atccLossPct: rec?.atcc_loss_pct ?? null,
      atccTargetPct: rec?.atcc_loss_target_pct ?? null,
      revenueCollectedBn: rec?.revenue_collected_ngn_billion ?? null,
      remittancePct: rec?.market_remittance_performance_pct ?? null,
      meteringPct: rec?.metering_rate_pct ?? null,
    };
  });
}

// Zero-dependency SVG sparkline with clickable quarter points for the 6-quarter trend strip.
export function renderTrendSparklineSvg(points, {
  metric,
  activeQuarter = '',
  targetValue = null,
  tone = 'cash',
  label = 'Trend',
  unit = '',
  width = 240,
  height = 68,
} = {}) {
  const valid = points.map((p, idx) => ({p, idx, v: p[metric]})).filter(item => item.v !== null && item.v !== undefined && Number.isFinite(Number(item.v)));
  if (!valid.length) return '';
  const padX = 14;
  const padY = 12;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const values = valid.map(item => Number(item.v));
  if (targetValue !== null && Number.isFinite(Number(targetValue))) values.push(Number(targetValue));
  let minV = Math.min(...values);
  let maxV = Math.max(...values);
  if (maxV - minV < 1) { minV = Math.max(0, minV - 2); maxV += 2; }
  const margin = (maxV - minV) * 0.14;
  minV = Math.max(0, minV - margin);
  maxV += margin;

  const xAt = idx => points.length <= 1 ? padX : Math.round((padX + (usableW * idx) / (points.length - 1)) * 10) / 10;
  const yAt = val => Math.round((padY + usableH - ((Number(val) - minV) / (maxV - minV)) * usableH) * 10) / 10;

  const coords = valid.map(item => ({...item, x: xAt(item.idx), y: yAt(item.v)}));
  const poly = coords.map(c => `${c.x},${c.y}`).join(' ');
  const targetLine = targetValue !== null && Number.isFinite(Number(targetValue))
    ? `<line class="mf-spark-target" x1="${padX}" y1="${yAt(targetValue)}" x2="${width - padX}" y2="${yAt(targetValue)}" stroke-dasharray="3 3"/>`
    : '';
  const dots = coords.map(c => {
    const active = c.p.quarter === activeQuarter ? ' is-active' : '';
    const aria = `${label} in ${c.p.quarter}: ${Number(c.v).toFixed(1)}${unit}`;
    return `<g class="mf-spark-dot${active}" data-quarter="${escXml(c.p.quarter)}" tabindex="0" role="button" aria-label="${escXml(aria)}">`
      + `<circle cx="${c.x}" cy="${c.y}" r="${c.p.quarter === activeQuarter ? 5 : 3.5}"/>`
      + `<title>${escXml(aria)}</title></g>`;
  }).join('');

  return `<svg class="mf-spark mf-tone-${escXml(tone)}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(label + ' across six quarters')}">`
    + targetLine
    + `<polyline class="mf-spark-line" fill="none" points="${poly}"/>`
    + dots
    + `</svg>`;
}

// Build a verified actuals Sankey graph for a selected (quarter, entity, lens).
export function buildActualGraph(dataset, {quarter, entity = 'all', lens = 'naira'} = {}) {
  const rec = findRecord(dataset, quarter, entity);
  const prev = previousQuarterRecord(dataset, rec.quarter, rec.entity_slug);
  const c = rec.citations || {};
  const fallbackUrl = recordSourceUrl(dataset, rec);

  if (lens === 'energy') {
    const nodes = [];
    const flows = [];
    const hasGen = rec.energy_generated_gwh !== null && rec.transmission_loss_pct !== null;
    if (hasGen) {
      const txLossGwh = round2(rec.energy_generated_gwh * rec.transmission_loss_pct / 100);
      const otherOfftakeGwh = round2(Math.max(0, rec.energy_generated_gwh - txLossGwh - rec.energy_offtake_gwh));
      nodes.push(
        {
          id: 'grid_gen', col: 0, label: 'National grid generated', value: rec.energy_generated_gwh, unit: 'GWh', tone: 'value',
          detail: 'Total electrical energy generated by grid-connected power plants over the 91 days of ' + rec.quarterLabel + '.',
          citation: 'NERC ' + rec.quarter + ' Report (National Indicators)', sourceUrl: fallbackUrl,
        },
        {
          id: 'disco_in', col: 1, label: 'Received by 11 DisCos', value: rec.energy_offtake_gwh, unit: 'GWh', tone: 'billed',
          detail: 'Energy delivered at successor DisCo trading points (' + round1(rec.energy_offtake_gwh / rec.energy_generated_gwh * 100) + '% of national generation).',
          citation: citeText(dataset, c.energy), sourceUrl: citeUrl(dataset, c.energy, fallbackUrl),
        },
        {
          id: 'tx_loss', col: 1, label: 'Transmission loss (' + rec.transmission_loss_pct + '%)', value: txLossGwh, unit: 'GWh', tone: 'loss',
          detail: 'Energy lost or used at transmission stations relative to energy injected (NERC transmission loss factor: ' + rec.transmission_loss_pct + '%).',
          citation: 'NERC ' + rec.quarter + ' Report (Transmission loss factor)', sourceUrl: fallbackUrl,
        },
        {
          id: 'other_offtake', col: 1, label: 'Other offtakers & balance', value: otherOfftakeGwh, unit: 'GWh', tone: 'residual',
          detail: 'Non-DisCo bilateral/eligible customers, international exports (Benin, Niger, Togo) and station auxiliary balance outside successor DisCo trading points.',
          citation: 'Derived residual: Generated − Transmission loss − DisCo trading points', sourceUrl: fallbackUrl,
        },
        {
          id: 'energy_billed', col: 2, label: 'Energy billed to customers', value: rec.energy_billed_gwh, unit: 'GWh', tone: 'cash',
          detail: 'Energy stated on customer bills (' + formatPct(rec.energy_accounting_efficiency_pct) + ' of DisCo offtake). Includes estimated billing.',
          citation: citeText(dataset, c.energy), sourceUrl: citeUrl(dataset, c.energy, fallbackUrl),
        },
        {
          id: 'energy_unbilled', col: 2, label: 'Unbilled distribution gap', value: rec.energy_unbilled_gwh, unit: 'GWh', tone: 'loss',
          detail: 'Energy received by DisCos that did not appear on customer bills (technical distribution losses, unmetered consumption and energy theft).',
          citation: citeText(dataset, c.energy), sourceUrl: citeUrl(dataset, c.energy, fallbackUrl),
        }
      );
      flows.push(
        {id: 'f_gen_disco', from: 'grid_gen', to: 'disco_in', value: rec.energy_offtake_gwh, tone: 'billed', label: 'Delivered to 11 DisCos'},
        {id: 'f_gen_tx', from: 'grid_gen', to: 'tx_loss', value: txLossGwh, tone: 'loss', label: 'Transmission loss'},
        {id: 'f_gen_other', from: 'grid_gen', to: 'other_offtake', value: otherOfftakeGwh, tone: 'residual', label: 'Bilateral / export / other offtakers'},
        {id: 'f_disco_billed', from: 'disco_in', to: 'energy_billed', value: rec.energy_billed_gwh, tone: 'cash', label: 'Billed to customers'},
        {id: 'f_disco_unbilled', from: 'disco_in', to: 'energy_unbilled', value: rec.energy_unbilled_gwh, tone: 'loss', label: 'Unbilled distribution energy'}
      );
    } else {
      nodes.push(
        {
          id: 'disco_in', col: 0, label: 'Energy received at trading points', value: rec.energy_offtake_gwh, unit: 'GWh', tone: 'value',
          detail: 'Total grid electricity received by ' + rec.entity_name + ' in ' + rec.quarterLabel + '.',
          citation: citeText(dataset, c.energy), sourceUrl: citeUrl(dataset, c.energy, fallbackUrl),
        },
        {
          id: 'energy_billed', col: 1, label: 'Energy billed to customers', value: rec.energy_billed_gwh, unit: 'GWh', tone: 'cash',
          detail: formatPct(rec.energy_accounting_efficiency_pct) + ' of received energy appeared on customer bills (including estimated bills).',
          citation: citeText(dataset, c.energy), sourceUrl: citeUrl(dataset, c.energy, fallbackUrl),
        },
        {
          id: 'energy_unbilled', col: 1, label: 'Unbilled distribution energy', value: rec.energy_unbilled_gwh, unit: 'GWh', tone: 'loss',
          detail: 'Technical line losses, unmetered energy not billed, and bypass/theft across the distribution network.',
          citation: citeText(dataset, c.energy), sourceUrl: citeUrl(dataset, c.energy, fallbackUrl),
        }
      );
      flows.push(
        {id: 'f_disco_billed', from: 'disco_in', to: 'energy_billed', value: rec.energy_billed_gwh, tone: 'cash', label: 'Energy billed'},
        {id: 'f_disco_unbilled', from: 'disco_in', to: 'energy_unbilled', value: rec.energy_unbilled_gwh, tone: 'loss', label: 'Unbilled distribution loss'}
      );
    }
    return {
      mode: 'actuals',
      lens: 'energy',
      unit: 'GWh',
      record: rec,
      previous: prev,
      title: rec.entity_name + ' · Physical energy flow (' + rec.quarterLabel + ')',
      subtitle: hasGen
        ? 'From ' + formatGwh(rec.energy_generated_gwh) + ' national grid generation to ' + formatGwh(rec.energy_billed_gwh) + ' customer billing.'
        : formatGwh(rec.energy_offtake_gwh) + ' received at DisCo trading points → ' + formatGwh(rec.energy_billed_gwh) + ' billed (' + formatPct(rec.energy_accounting_efficiency_pct) + ').',
      nodes,
      flows,
      cautions: [],
    };
  }

  // Naira Money & Subsidy Waterfall (verified NERC actuals).
  const nodes = [];
  const flows = [];
  const cautions = [dataset.cautions.retainedNotProfit];
  const hasRegVal = rec.regulatory_value_ngn_billion !== null;
  const hasWholesaleSplit = rec.nbet_paid_ngn_billion !== null && rec.mo_paid_ngn_billion !== null && rec.federal_subsidy_obligation_ngn_billion !== null;

  if (!hasRegVal) {
    cautions.unshift(dataset.cautions.q1MethodBreak);
  }
  if (hasWholesaleSplit) {
    cautions.push(dataset.cautions.subsidyCashUnverified);
  }

  const colOffset = hasRegVal ? 1 : 0;

  if (hasRegVal) {
    nodes.push({
      id: 'reg_value', col: 0, label: 'Regulatory value of energy', value: rec.regulatory_value_ngn_billion, unit: '₦bn', tone: 'value',
      detail: recordBasisText(dataset, rec) + '. Distinct from wholesale supplier invoices.',
      citation: citeText(dataset, c.wholesaleDetail?.regulatory_value || c.billingEfficiency),
      sourceUrl: citeUrl(dataset, c.wholesaleDetail?.regulatory_value || c.billingEfficiency, fallbackUrl),
    });
  }

  nodes.push({
    id: 'billed', col: colOffset, label: 'Customer bills issued', value: rec.total_billings_ngn_billion, unit: '₦bn', tone: 'billed',
    detail: hasRegVal
      ? formatPct(rec.billing_efficiency_pct) + ' of the regulatory value of energy received was billed to customers.'
      : 'Total naira billed to customers in ' + rec.quarterLabel + '.',
    citation: citeText(dataset, c.billings), sourceUrl: citeUrl(dataset, c.billings, fallbackUrl),
  });

  if (hasRegVal && rec.unbilled_value_gap_ngn_billion > 0) {
    nodes.push({
      id: 'unbilled', col: colOffset, label: 'Unbilled value gap', value: rec.unbilled_value_gap_ngn_billion, unit: '₦bn', tone: 'loss',
      detail: 'Difference between regulatory value of energy received and bills issued (technical losses, unmetered consumption and energy theft).',
      citation: citeText(dataset, c.billingEfficiency), sourceUrl: citeUrl(dataset, c.billingEfficiency, fallbackUrl),
    });
    flows.push(
      {id: 'f_reg_billed', from: 'reg_value', to: 'billed', value: rec.total_billings_ngn_billion, tone: 'billed', label: 'Billed to customers'},
      {id: 'f_reg_unbilled', from: 'reg_value', to: 'unbilled', value: rec.unbilled_value_gap_ngn_billion, tone: 'loss', label: 'Unbilled value gap'}
    );
  } else if (hasRegVal) {
    flows.push({id: 'f_reg_billed', from: 'reg_value', to: 'billed', value: rec.total_billings_ngn_billion, tone: 'billed', label: 'Billed to customers'});
  }

  const collectedFlow = Math.min(rec.total_billings_ngn_billion, rec.revenue_collected_ngn_billion);
  const uncollectedGap = Math.max(0, rec.uncollected_bills_gap_ngn_billion || 0);

  nodes.push({
    id: 'collected', col: colOffset + 1, label: 'Customer cash collected', value: rec.revenue_collected_ngn_billion, unit: '₦bn', tone: 'cash',
    detail: 'Cash received from customers during ' + rec.quarterLabel + ' (' + formatPct(rec.collection_efficiency_pct) + ' collection efficiency; receipts can settle older balances).',
    citation: citeText(dataset, c.collections), sourceUrl: citeUrl(dataset, c.collections, fallbackUrl),
  });
  flows.push({id: 'f_billed_coll', from: 'billed', to: 'collected', value: collectedFlow, tone: 'cash', label: 'Cash collected from customers'});

  if (uncollectedGap > 0) {
    nodes.push({
      id: 'uncollected', col: colOffset + 1, label: 'Uncollected bills gap', value: uncollectedGap, unit: '₦bn', tone: 'loss',
      detail: 'Difference between bills issued and cash collected in the quarter (unpaid residential, commercial and MDA/government bills).',
      citation: citeText(dataset, c.collections), sourceUrl: citeUrl(dataset, c.collections, fallbackUrl),
    });
    flows.push({id: 'f_billed_uncoll', from: 'billed', to: 'uncollected', value: uncollectedGap, tone: 'loss', label: 'Uncollected bills'});
  }

  const lastCol = colOffset + 2;
  if (hasWholesaleSplit) {
    const totalGenFlow = round2(rec.nbet_paid_ngn_billion + rec.federal_subsidy_obligation_ngn_billion);
    const retained = Math.max(0, round2(rec.revenue_collected_ngn_billion - rec.nbet_paid_ngn_billion - rec.mo_paid_ngn_billion));
    // Parallel separate debtor: Federal tariff-shortfall obligation enters on its own track in Col 0 -> Gen Pool in Col 3.
    nodes.push(
      {
        id: 'fed_subsidy', col: 0, label: 'Federal tariff shortfall (separate debtor)', value: rec.federal_subsidy_obligation_ngn_billion, unit: '₦bn', tone: 'subsidy',
        detail: 'Federal government obligation assigned to NBET generation invoices because allowed retail tariffs are below cost-reflective levels. Actual federal cash payment for this quarter is UNVERIFIED in NERC’s report.',
        citation: citeText(dataset, c.wholesaleDetail?.subsidy_due), sourceUrl: citeUrl(dataset, c.wholesaleDetail?.subsidy_due, fallbackUrl),
      },
      {
        id: 'nbet_pool', col: lastCol, label: 'Generation (NBET: DisCo cash + Fed obligation)', value: totalGenFlow, unit: '₦bn', tone: 'upstream',
        detail: 'Combines ' + formatNairaBn(rec.nbet_paid_ngn_billion) + ' actually paid by DisCos against ' + formatNairaBn(rec.nbet_invoice_ngn_billion)
          + ' NBET invoices (₦' + round2(rec.nbet_invoice_ngn_billion - rec.nbet_paid_ngn_billion).toFixed(2) + 'bn unpaid by DisCos) plus '
          + formatNairaBn(rec.federal_subsidy_obligation_ngn_billion) + ' federal tariff-shortfall obligation (cash status unverified).',
        citation: citeText(dataset, c.wholesaleDetail?.nbet_paid), sourceUrl: citeUrl(dataset, c.wholesaleDetail?.nbet_paid, fallbackUrl),
      },
      {
        id: 'mo_paid', col: lastCol, label: 'Transmission & Market Operator', value: rec.mo_paid_ngn_billion, unit: '₦bn', tone: 'upstream',
        detail: 'Remitted by DisCos against ' + formatNairaBn(rec.mo_invoice_ngn_billion) + ' in Market Operator / transmission service invoices ('
          + formatNairaBn(round2(rec.mo_invoice_ngn_billion - rec.mo_paid_ngn_billion)) + ' unpaid).',
        citation: citeText(dataset, c.wholesaleDetail?.mo_paid), sourceUrl: citeUrl(dataset, c.wholesaleDetail?.mo_paid, fallbackUrl),
      },
      {
        id: 'retained', col: lastCol, label: 'Retained / escrow residual (not profit)', value: retained, unit: '₦bn', tone: 'residual',
        detail: dataset.cautions.retainedNotProfit,
        citation: 'Derived: Collected (' + formatNairaBn(rec.revenue_collected_ngn_billion) + ') − Upstream paid (' + formatNairaBn(rec.market_remittance_ngn_billion) + ')',
        sourceUrl: citeUrl(dataset, c.market, fallbackUrl),
      }
    );
    flows.push(
      {id: 'f_coll_nbet', from: 'collected', to: 'nbet_pool', value: rec.nbet_paid_ngn_billion, tone: 'upstream', label: 'DisCo cash paid to NBET (generation)'},
      {id: 'f_sub_nbet', from: 'fed_subsidy', to: 'nbet_pool', value: rec.federal_subsidy_obligation_ngn_billion, tone: 'subsidy', label: 'Federal tariff-shortfall obligation (unverified cash)'},
      {id: 'f_coll_mo', from: 'collected', to: 'mo_paid', value: rec.mo_paid_ngn_billion, tone: 'upstream', label: 'DisCo cash paid to Market Operator'},
      {id: 'f_coll_ret', from: 'collected', to: 'retained', value: retained, tone: 'residual', label: 'Retained / escrow waterfall (not profit)'}
    );
  } else {
    const rem = Math.min(rec.revenue_collected_ngn_billion, rec.market_remittance_ngn_billion);
    const retained = Math.max(0, round2(rec.revenue_collected_ngn_billion - rem));
    nodes.push(
      {
        id: 'upstream', col: lastCol, label: 'Paid to NBET & Market Operator', value: rec.market_remittance_ngn_billion, unit: '₦bn', tone: 'upstream',
        detail: formatPct(rec.market_remittance_performance_pct) + ' paid against ' + formatNairaBn(rec.market_invoice_ngn_billion)
          + ' in adjusted wholesale market invoices (' + formatNairaBn(rec.unpaid_market_invoice_ngn_billion) + ' unpaid).',
        citation: citeText(dataset, c.market), sourceUrl: citeUrl(dataset, c.market, fallbackUrl),
      },
      {
        id: 'retained', col: lastCol, label: 'Retained / escrow residual (not profit)', value: retained, unit: '₦bn', tone: 'residual',
        detail: dataset.cautions.retainedNotProfit,
        citation: 'Derived: Collected − Upstream remittance', sourceUrl: citeUrl(dataset, c.market, fallbackUrl),
      }
    );
    flows.push(
      {id: 'f_coll_up', from: 'collected', to: 'upstream', value: rem, tone: 'upstream', label: 'Upstream market remittance'},
      {id: 'f_coll_ret', from: 'collected', to: 'retained', value: retained, tone: 'residual', label: 'Retained / escrow residual'}
    );
  }

  return {
    mode: 'actuals',
    lens: 'naira',
    unit: '₦bn',
    record: rec,
    previous: prev,
    title: rec.entity_name + ' · Money & subsidy flow (' + rec.quarterLabel + ')',
    subtitle: hasRegVal
      ? formatNairaBn(rec.regulatory_value_ngn_billion) + ' regulatory value → ' + formatNairaBn(rec.revenue_collected_ngn_billion)
        + ' collected (' + formatPct(rec.atcc_loss_pct) + ' ATC&C loss vs. ' + formatPct(rec.atcc_loss_target_pct) + ' target).'
      : formatNairaBn(rec.total_billings_ngn_billion) + ' billed → ' + formatNairaBn(rec.revenue_collected_ngn_billion)
        + ' collected (' + formatPct(rec.collection_efficiency_pct) + ' collection efficiency).',
    nodes,
    flows,
    cautions,
  };
}

// =========================================================================
// WHAT-IF POLICY SANDBOX (Explicitly modelled on verified Q2 2026 baseline)
// =========================================================================

export const policyPresets = Object.freeze({
  baseline: {
    id: 'baseline',
    label: 'Q2 2026 Verified Baseline (No change)',
    summary: 'Exact verified NERC Q2 2026 national figures with zero policy changes.',
    levers: {meteringClosurePct: 0, extraBillingGainPp: 0, collectionTargetPct: 81.06, tariffShiftPct: 0},
  },
  'nerc-targets': {
    id: 'nerc-targets',
    label: 'Hit NERC Allowed Loss Target (16.92% ATC&C)',
    summary: 'Shows how much cash is unlocked purely by closing metering, billing and collection losses to NERC’s 16.92% target — with 0% tariff increase.',
    levers: {meteringClosurePct: 80, extraBillingGainPp: 5.5, collectionTargetPct: 91.5, tariffShiftPct: 0},
  },
  'metering-push': {
    id: 'metering-push',
    label: 'Full MAF/MAP Metering Rollout + 90% Collections',
    summary: 'Closes 100% of the 4.85M unmetered customer gap in Q2 2026 and lifts collections to 90% while keeping tariffs unchanged.',
    levers: {meteringClosurePct: 100, extraBillingGainPp: 2.0, collectionTargetPct: 90.0, tariffShiftPct: 0},
  },
  'state-cut-tension': {
    id: 'state-cut-tension',
    label: 'Enugu-Style Tariff Cut (−23.4%) Without Loss Reform',
    summary: 'Illustrates NERC’s July 2025 multiple-tariff notice: cutting retail tariffs by 23.4% (like Enugu EERC’s ₦160.40 vs ₦209.50 Band A order) lowers household bills, but widens the tariff shortfall unless federal/state budgets fund the gap or losses fall sharply.',
    levers: {meteringClosurePct: 0, extraBillingGainPp: 0, collectionTargetPct: 81.06, tariffShiftPct: -23.4},
  },
});

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function presetsForEntity(dataset, entity = 'all') {
  const slug = entity || 'all';
  if (slug === 'all') return policyPresets;
  const base = findRecord(dataset, dataset.latestQuarter, slug);
  const eko = findRecord(dataset, dataset.latestQuarter, 'eko');
  const unmetered = Math.max(0, (base.active_registered_customers || 0) - (base.metered_active_customers || 0));
  const targetAtcc = base.atcc_loss_target_pct || 20;
  // Estimate collection & billing levers needed to reach the DisCo's NERC allowed ATC&C target.
  const targetCombined = Math.max(0.5, 1 - targetAtcc / 100);
  const targetColl = round1(Math.min(96, Math.max(base.collection_efficiency_pct, Math.sqrt(targetCombined) * 100)));
  const neededBill = Math.min(97, (targetCombined / (targetColl / 100)) * 100);
  const meterUpliftFull = Math.max(0, (96 - base.billing_efficiency_pct) * 0.5);
  const extraForTarget = round1(Math.max(0, Math.min(18, neededBill - base.billing_efficiency_pct - meterUpliftFull * 0.8)));

  const list = {
    baseline: {
      id: 'baseline',
      label: base.entity_name + ' Q2 2026 Verified Baseline',
      summary: 'Exact verified NERC Q2 2026 actuals for ' + base.entity_name + ' (' + formatPct(base.atcc_loss_pct) + ' ATC&C loss, ' + formatPct(base.collection_efficiency_pct) + ' collections).',
      levers: {meteringClosurePct: 0, extraBillingGainPp: 0, collectionTargetPct: base.collection_efficiency_pct, tariffShiftPct: 0},
    },
    'nerc-targets': {
      id: 'nerc-targets',
      label: 'Hit NERC Allowed Target (' + formatPct(targetAtcc) + ' ATC&C)',
      summary: 'Models how much quarterly cash ' + base.entity_name + ' would unlock by closing its billing and collection gaps toward NERC’s ' + formatPct(targetAtcc) + ' allowed loss target — with 0% tariff increase.',
      levers: {meteringClosurePct: 80, extraBillingGainPp: extraForTarget, collectionTargetPct: targetColl, tariffShiftPct: 0},
    },
    'metering-push': {
      id: 'metering-push',
      label: 'Meter All ' + (unmetered ? (unmetered / 1000).toFixed(0) + 'k Unmetered' : 'Unmetered') + ' + 90% Collections',
      summary: 'Closes 100% of ' + base.entity_name + '’s unmetered gap (' + unmetered.toLocaleString('en-NG') + ' accounts) and lifts collections to ' + Math.max(90, base.collection_efficiency_pct).toFixed(1) + '% with tariffs unchanged.',
      levers: {meteringClosurePct: 100, extraBillingGainPp: 2.0, collectionTargetPct: Math.max(90, base.collection_efficiency_pct), tariffShiftPct: 0},
    },
  };

  if (slug !== 'eko' && eko && base.atcc_loss_pct > eko.atcc_loss_pct + 2) {
    const ekoColl = round1(Math.max(base.collection_efficiency_pct, eko.collection_efficiency_pct));
    const ekoBillNeeded = Math.max(base.billing_efficiency_pct, eko.billing_efficiency_pct);
    const ekoExtra = round1(Math.max(0, Math.min(18, ekoBillNeeded - base.billing_efficiency_pct - meterUpliftFull * 0.7)));
    list['match-eko'] = {
      id: 'match-eko',
      label: 'Match Eko DisCo Efficiency (' + formatPct(eko.atcc_loss_pct) + ' ATC&C)',
      summary: 'Benchmarks ' + base.entity_name + ' against Nigeria’s lowest-loss DisCo in Q2 2026 (Eko: ' + formatPct(eko.atcc_loss_pct) + ' ATC&C loss, ' + formatPct(eko.collection_efficiency_pct) + ' collections).',
      levers: {meteringClosurePct: 70, extraBillingGainPp: ekoExtra, collectionTargetPct: ekoColl, tariffShiftPct: 0},
    };
  } else {
    list['state-cut-tension'] = {
      id: 'state-cut-tension',
      label: 'Enugu-Style Tariff Cut (−23.4%) Stress Test',
      summary: 'Tests how a −23.4% retail tariff reduction impacts ' + base.entity_name + '’s quarterly cash collected and wholesale market invoice coverage if loss rates do not improve.',
      levers: {meteringClosurePct: 0, extraBillingGainPp: 0, collectionTargetPct: base.collection_efficiency_pct, tariffShiftPct: -23.4},
    };
  }
  return list;
}

export function simulatePolicy(dataset, rawLevers = {}, entity = 'all') {
  const slug = entity || 'all';
  const base = findRecord(dataset, dataset.latestQuarter, slug);
  const isNational = base.entity_slug === 'all';
  const baseUrl = recordSourceUrl(dataset, base);
  const meteringClosurePct = clamp(rawLevers.meteringClosurePct, 0, 100, 0);
  const extraBillingGainPp = clamp(rawLevers.extraBillingGainPp, 0, 18, 0);
  const collectionTargetPct = clamp(rawLevers.collectionTargetPct, 35, 97, base.collection_efficiency_pct);
  const tariffShiftPct = clamp(rawLevers.tariffShiftPct, -30, 40, 0);

  const activeCust = base.active_registered_customers || (isNational ? 12589486 : 1);
  const meteredCust = base.metered_active_customers || 0;
  const unmeteredBase = Math.max(0, activeCust - meteredCust);
  const newMetersInstalled = Math.round(unmeteredBase * (meteringClosurePct / 100));
  const newMeteringRatePct = round2(((meteredCust + newMetersInstalled) / activeCust) * 100);

  // Transparent modelling assumption: closing 100% of unmetered accounts recovers half the gap
  // between current billing efficiency and a 96% technical ceiling.
  const meteringBillingUplift = round2(Math.max(0, (96 - base.billing_efficiency_pct) * 0.5) * (meteringClosurePct / 100));
  const billingEfficiencyPct = round2(Math.min(97, base.billing_efficiency_pct + meteringBillingUplift + extraBillingGainPp));
  const collectionEfficiencyPct = round2(collectionTargetPct);
  const atccLossPct = round2((1 - (billingEfficiencyPct / 100) * (collectionEfficiencyPct / 100)) * 100);

  const atExactBaseline = meteringClosurePct === 0 && extraBillingGainPp === 0 && Math.abs(collectionTargetPct - base.collection_efficiency_pct) < 1e-6 && tariffShiftPct === 0;
  const regValueBn = atExactBaseline ? base.regulatory_value_ngn_billion : round2(base.regulatory_value_ngn_billion * (1 + tariffShiftPct / 100));
  const billedBn = atExactBaseline ? base.total_billings_ngn_billion : round2(regValueBn * (billingEfficiencyPct / 100));
  const unbilledBn = round2(Math.max(0, regValueBn - billedBn));
  const collectedBn = atExactBaseline ? base.revenue_collected_ngn_billion : round2(billedBn * (collectionEfficiencyPct / 100));
  const uncollectedBn = round2(Math.max(0, billedBn - collectedBn));

  const deltaCashCollectedBn = round2(collectedBn - base.revenue_collected_ngn_billion);
  const tariffDeltaOnBilledBn = round2((base.total_billings_ngn_billion * (tariffShiftPct / 100)) * (collectionEfficiencyPct / 100));

  // Illustrative 200 kWh/month household bill impact (blended & Band A reference).
  const impliedBlendedRate = round2((base.regulatory_value_ngn_billion * 1000) / base.energy_offtake_gwh); // ₦/kWh
  const base200KwhBlended = round2(impliedBlendedRate * 200);
  const new200KwhBlended = round2(base200KwhBlended * (1 + tariffShiftPct / 100));
  const bandARate = dataset.benchmarks?.nercFederalBandARate || 209.5;
  const newBandARate = round2(bandARate * (1 + tariffShiftPct / 100));
  const annualisedCashGainBn = round2(deltaCashCollectedBn * 4);

  const baseRemitRatio = base.revenue_collected_ngn_billion > 0
    ? base.market_remittance_ngn_billion / base.revenue_collected_ngn_billion
    : 0.65;

  if (isNational) {
    // National Q2 2026 baseline includes NERC's verified NBET/MO wholesale split and ₦321.26bn federal subsidy obligation.
    const totalGenCostBn = round2((base.nbet_invoice_ngn_billion || 326.46) + (base.federal_subsidy_obligation_ngn_billion || 321.26));
    const adjustedSubsidyObligationBn = round2(Math.max(0, (base.federal_subsidy_obligation_ngn_billion || 321.26) - tariffDeltaOnBilledBn));
    const discoNbetObligationBn = round2(Math.max(0, totalGenCostBn - adjustedSubsidyObligationBn));
    const moObligationBn = base.mo_invoice_ngn_billion || 83.92;
    const combinedWholesaleInvoiceBn = round2(discoNbetObligationBn + moObligationBn);

    const availableForUpstream = Math.min(collectedBn, Math.max(base.market_remittance_ngn_billion, round2(collectedBn * Math.min(0.85, baseRemitRatio + 0.08))));
    const simulatedRemittanceBn = round2(Math.min(combinedWholesaleInvoiceBn, Math.min(collectedBn, deltaCashCollectedBn >= 0 ? availableForUpstream : collectedBn * baseRemitRatio)));
    const nbetShare = combinedWholesaleInvoiceBn > 0 ? discoNbetObligationBn / combinedWholesaleInvoiceBn : 0.8;
    const nbetPaidBn = round2(simulatedRemittanceBn * nbetShare);
    const moPaidBn = round2(simulatedRemittanceBn - nbetPaidBn);
    const unpaidWholesaleBn = round2(Math.max(0, combinedWholesaleInvoiceBn - simulatedRemittanceBn));
    const retainedResidualBn = round2(Math.max(0, collectedBn - simulatedRemittanceBn));

    const subsidyDeltaBn = round2(adjustedSubsidyObligationBn - (base.federal_subsidy_obligation_ngn_billion || 321.26));
    const annualisedSubsidyDeltaBn = round2(subsidyDeltaBn * 4);

    const nodes = [
      {
        id: 'reg_value', col: 0, label: 'Modelled energy value', value: regValueBn, unit: '₦bn', tone: 'value',
        detail: 'Q2 2026 baseline (₦946.57bn) adjusted by ' + (tariffShiftPct > 0 ? '+' : '') + tariffShiftPct.toFixed(1) + '% retail tariff lever.',
        citation: 'Modelled scenario on Q2 2026 NERC baseline', sourceUrl: baseUrl,
      },
      ...(adjustedSubsidyObligationBn > 0 ? [{
        id: 'fed_subsidy', col: 0, label: 'Modelled tariff shortfall (public subsidy)', value: adjustedSubsidyObligationBn, unit: '₦bn', tone: 'subsidy',
        detail: 'Remaining public tariff-shortfall obligation after retail tariff shift (vs. ₦321.26bn Q2 2026 actual). Would require federal or state budget funding.',
        citation: 'Modelled from NERC Q2 2026 ₦647.72bn total generation invoice', sourceUrl: baseUrl,
      }] : []),
      {
        id: 'billed', col: 1, label: 'Modelled customer bills', value: billedBn, unit: '₦bn', tone: 'billed',
        detail: 'Billing efficiency: ' + formatPct(billingEfficiencyPct) + ' (baseline ' + formatPct(base.billing_efficiency_pct) + ', +' + meteringBillingUplift.toFixed(2) + ' pp from metering, +' + extraBillingGainPp.toFixed(1) + ' pp from loss reduction).',
        citation: 'Modelled billing stage', sourceUrl: baseUrl,
      },
      ...(unbilledBn > 0 ? [{
        id: 'unbilled', col: 1, label: 'Modelled unbilled gap', value: unbilledBn, unit: '₦bn', tone: 'loss',
        detail: 'Remaining unbilled value gap under this scenario (vs. ₦201.90bn Q2 2026 actual).',
        citation: 'Modelled unbilled loss', sourceUrl: baseUrl,
      }] : []),
      {
        id: 'collected', col: 2, label: 'Modelled cash collected', value: collectedBn, unit: '₦bn', tone: 'cash',
        detail: 'Collection efficiency: ' + formatPct(collectionEfficiencyPct) + ' → ' + (deltaCashCollectedBn >= 0 ? '+' : '') + formatNairaBn(deltaCashCollectedBn) + ' per quarter vs. Q2 2026 actual.',
        citation: 'Modelled collection stage', sourceUrl: baseUrl,
      },
      ...(uncollectedBn > 0 ? [{
        id: 'uncollected', col: 2, label: 'Modelled uncollected bills', value: uncollectedBn, unit: '₦bn', tone: 'loss',
        detail: 'Remaining unpaid customer bills under this scenario (vs. ₦141.03bn Q2 2026 actual).',
        citation: 'Modelled commercial loss', sourceUrl: baseUrl,
      }] : []),
      {
        id: 'nbet_pool', col: 3, label: 'Generation pool (NBET + subsidy)', value: round2(nbetPaidBn + adjustedSubsidyObligationBn), unit: '₦bn', tone: 'upstream',
        detail: 'DisCo cash paid to NBET (' + formatNairaBn(nbetPaidBn) + ') + modelled tariff shortfall (' + formatNairaBn(adjustedSubsidyObligationBn) + '). Unpaid DisCo wholesale invoice: ' + formatNairaBn(unpaidWholesaleBn) + '.',
        citation: 'Modelled upstream generation funding', sourceUrl: baseUrl,
      },
      {
        id: 'mo_paid', col: 3, label: 'Transmission & Market Operator', value: moPaidBn, unit: '₦bn', tone: 'upstream',
        detail: 'Modelled remittance toward ₦' + moObligationBn.toFixed(2) + 'bn Market Operator / transmission invoice.',
        citation: 'Modelled Market Operator payment', sourceUrl: baseUrl,
      },
      {
        id: 'retained', col: 3, label: 'Retained / escrow residual (not profit)', value: retainedResidualBn, unit: '₦bn', tone: 'residual',
        detail: dataset.cautions.retainedNotProfit,
        citation: 'Modelled downstream escrow balance', sourceUrl: baseUrl,
      },
    ];

    const flows = [
      {id: 'sf_reg_billed', from: 'reg_value', to: 'billed', value: billedBn, tone: 'billed', label: 'Modelled bills'},
      ...(unbilledBn > 0 ? [{id: 'sf_reg_unbilled', from: 'reg_value', to: 'unbilled', value: unbilledBn, tone: 'loss', label: 'Modelled unbilled gap'}] : []),
      {id: 'sf_billed_coll', from: 'billed', to: 'collected', value: collectedBn, tone: 'cash', label: 'Modelled cash collected'},
      ...(uncollectedBn > 0 ? [{id: 'sf_billed_uncoll', from: 'billed', to: 'uncollected', value: uncollectedBn, tone: 'loss', label: 'Modelled uncollected bills'}] : []),
      {id: 'sf_coll_nbet', from: 'collected', to: 'nbet_pool', value: nbetPaidBn, tone: 'upstream', label: 'Modelled DisCo NBET payment'},
      ...(adjustedSubsidyObligationBn > 0 ? [{id: 'sf_sub_nbet', from: 'fed_subsidy', to: 'nbet_pool', value: adjustedSubsidyObligationBn, tone: 'subsidy', label: 'Modelled public tariff shortfall'}] : []),
      {id: 'sf_coll_mo', from: 'collected', to: 'mo_paid', value: moPaidBn, tone: 'upstream', label: 'Modelled MO payment'},
      {id: 'sf_coll_ret', from: 'collected', to: 'retained', value: retainedResidualBn, tone: 'residual', label: 'Modelled escrow residual'},
    ];

    return {
      mode: 'sandbox',
      lens: 'naira',
      unit: '₦bn',
      entity: 'all',
      isNational: true,
      baseline: base,
      levers: {meteringClosurePct, extraBillingGainPp, collectionTargetPct, tariffShiftPct},
      metrics: {
        unmeteredBase,
        newMetersInstalled,
        newMeteringRatePct,
        billingEfficiencyPct,
        collectionEfficiencyPct,
        atccLossPct,
        atccGapVsTargetPp: round2(atccLossPct - base.atcc_loss_target_pct),
        regValueBn,
        billedBn,
        collectedBn,
        deltaCashCollectedBn,
        annualisedCashGainBn,
        adjustedSubsidyObligationBn,
        subsidyDeltaBn,
        annualisedSubsidyDeltaBn,
        tariffRevenueShiftBn: tariffDeltaOnBilledBn,
        simulatedRemittanceBn,
        remittancePerformancePct: combinedWholesaleInvoiceBn > 0 ? round2((simulatedRemittanceBn / combinedWholesaleInvoiceBn) * 100) : 0,
        unpaidWholesaleBn,
        retainedResidualBn,
        impliedBlendedRate,
        base200KwhBlended,
        new200KwhBlended,
        bandARate,
        newBandARate,
      },
      title: 'What-If Policy Sandbox · Modelled on Q2 2026 NERC Baseline',
      subtitle: 'ATC&C loss: ' + formatPct(base.atcc_loss_pct) + ' → ' + formatPct(atccLossPct)
        + ' · Cash collected: ' + (deltaCashCollectedBn >= 0 ? '+' : '') + formatNairaBn(deltaCashCollectedBn) + '/qtr'
        + ' · Public subsidy obligation: ' + formatNairaBn(adjustedSubsidyObligationBn) + '/qtr.',
      nodes,
      flows,
      cautions: [
        'MODELLED SCENARIO: Figures in this view are editable policy assumptions layered onto NERC’s verified Q2 2026 actuals, not official projections.',
        dataset.cautions.retainedNotProfit,
      ],
    };
  }

  // Per-DisCo Policy Sandbox (strictly zero-fabrication: no invented per-DisCo federal subsidy split).
  const combinedWholesaleInvoiceBn = base.market_invoice_ngn_billion || 0;
  const availableForUpstream = Math.min(collectedBn, Math.max(base.market_remittance_ngn_billion, round2(collectedBn * Math.min(0.85, baseRemitRatio + 0.08))));
  const simulatedRemittanceBn = atExactBaseline
    ? base.market_remittance_ngn_billion
    : round2(Math.min(combinedWholesaleInvoiceBn, Math.min(collectedBn, deltaCashCollectedBn >= 0 ? availableForUpstream : collectedBn * baseRemitRatio)));
  const unpaidWholesaleBn = round2(Math.max(0, combinedWholesaleInvoiceBn - simulatedRemittanceBn));
  const retainedResidualBn = round2(Math.max(0, collectedBn - simulatedRemittanceBn));
  const remittancePerformancePct = combinedWholesaleInvoiceBn > 0 ? round2((simulatedRemittanceBn / combinedWholesaleInvoiceBn) * 100) : 0;

  const nodes = [
    {
      id: 'reg_value', col: 0, label: 'Modelled energy value', value: regValueBn, unit: '₦bn', tone: 'value',
      detail: base.entity_name + ' Q2 2026 baseline (' + formatNairaBn(base.regulatory_value_ngn_billion) + ') adjusted by ' + (tariffShiftPct > 0 ? '+' : '') + tariffShiftPct.toFixed(1) + '% retail tariff lever.',
      citation: 'Modelled scenario on ' + base.entity_name + ' Q2 2026 actuals', sourceUrl: baseUrl,
    },
    {
      id: 'billed', col: 1, label: 'Modelled customer bills', value: billedBn, unit: '₦bn', tone: 'billed',
      detail: 'Billing efficiency: ' + formatPct(billingEfficiencyPct) + ' (baseline ' + formatPct(base.billing_efficiency_pct) + ', +' + meteringBillingUplift.toFixed(2) + ' pp from metering, +' + extraBillingGainPp.toFixed(1) + ' pp from loss reduction).',
      citation: 'Modelled billing stage', sourceUrl: baseUrl,
    },
    ...(unbilledBn > 0 ? [{
      id: 'unbilled', col: 1, label: 'Modelled unbilled gap', value: unbilledBn, unit: '₦bn', tone: 'loss',
      detail: 'Remaining unbilled value gap (vs. ' + formatNairaBn(base.unbilled_value_gap_ngn_billion) + ' Q2 2026 actual).',
      citation: 'Modelled unbilled loss', sourceUrl: baseUrl,
    }] : []),
    {
      id: 'collected', col: 2, label: 'Modelled cash collected', value: collectedBn, unit: '₦bn', tone: 'cash',
      detail: 'Collection efficiency: ' + formatPct(collectionEfficiencyPct) + ' → ' + (deltaCashCollectedBn >= 0 ? '+' : '') + formatNairaBn(deltaCashCollectedBn) + '/qtr vs. ' + formatNairaBn(base.revenue_collected_ngn_billion) + ' Q2 2026 actual.',
      citation: 'Modelled collection stage', sourceUrl: baseUrl,
    },
    ...(uncollectedBn > 0 ? [{
      id: 'uncollected', col: 2, label: 'Modelled uncollected bills', value: uncollectedBn, unit: '₦bn', tone: 'loss',
      detail: 'Remaining unpaid customer bills (vs. ' + formatNairaBn(base.uncollected_bills_gap_ngn_billion) + ' Q2 2026 actual).',
      citation: 'Modelled commercial loss', sourceUrl: baseUrl,
    }] : []),
    {
      id: 'upstream', col: 3, label: 'Modelled NBET & MO payment', value: simulatedRemittanceBn, unit: '₦bn', tone: 'upstream',
      detail: formatPct(remittancePerformancePct) + ' of ' + formatNairaBn(combinedWholesaleInvoiceBn) + ' Q2 2026 DisCo wholesale market invoice (' + formatNairaBn(unpaidWholesaleBn) + ' unpaid).',
      citation: 'Modelled DisCo upstream market remittance', sourceUrl: baseUrl,
    },
    {
      id: 'retained', col: 3, label: 'Retained / escrow residual (not profit)', value: retainedResidualBn, unit: '₦bn', tone: 'residual',
      detail: dataset.cautions.retainedNotProfit,
      citation: 'Modelled downstream escrow balance', sourceUrl: baseUrl,
    },
  ];

  const flows = [
    {id: 'sf_reg_billed', from: 'reg_value', to: 'billed', value: billedBn, tone: 'billed', label: 'Modelled bills'},
    ...(unbilledBn > 0 ? [{id: 'sf_reg_unbilled', from: 'reg_value', to: 'unbilled', value: unbilledBn, tone: 'loss', label: 'Modelled unbilled gap'}] : []),
    {id: 'sf_billed_coll', from: 'billed', to: 'collected', value: collectedBn, tone: 'cash', label: 'Modelled cash collected'},
    ...(uncollectedBn > 0 ? [{id: 'sf_billed_uncoll', from: 'billed', to: 'uncollected', value: uncollectedBn, tone: 'loss', label: 'Modelled uncollected bills'}] : []),
    {id: 'sf_coll_up', from: 'collected', to: 'upstream', value: simulatedRemittanceBn, tone: 'upstream', label: 'Modelled upstream market payment'},
    {id: 'sf_coll_ret', from: 'collected', to: 'retained', value: retainedResidualBn, tone: 'residual', label: 'Modelled escrow residual'},
  ];

  return {
    mode: 'sandbox',
    lens: 'naira',
    unit: '₦bn',
    entity: base.entity_slug,
    isNational: false,
    baseline: base,
    levers: {meteringClosurePct, extraBillingGainPp, collectionTargetPct, tariffShiftPct},
    metrics: {
      unmeteredBase,
      newMetersInstalled,
      newMeteringRatePct,
      billingEfficiencyPct,
      collectionEfficiencyPct,
      atccLossPct,
      atccGapVsTargetPp: round2(atccLossPct - base.atcc_loss_target_pct),
      regValueBn,
      billedBn,
      collectedBn,
      deltaCashCollectedBn,
      annualisedCashGainBn,
      adjustedSubsidyObligationBn: null,
      subsidyDeltaBn: null,
      annualisedSubsidyDeltaBn: null,
      tariffRevenueShiftBn: tariffDeltaOnBilledBn,
      simulatedRemittanceBn,
      remittancePerformancePct,
      unpaidWholesaleBn,
      retainedResidualBn,
      impliedBlendedRate,
      base200KwhBlended,
      new200KwhBlended,
      bandARate,
      newBandARate,
    },
    title: 'What-If Policy Sandbox · ' + base.entity_name + ' (Q2 2026 Baseline)',
    subtitle: 'ATC&C loss: ' + formatPct(base.atcc_loss_pct) + ' → ' + formatPct(atccLossPct)
      + ' · Cash collected: ' + (deltaCashCollectedBn >= 0 ? '+' : '') + formatNairaBn(deltaCashCollectedBn) + '/qtr'
      + ' · Wholesale invoice coverage: ' + formatPct(remittancePerformancePct) + '.',
    nodes,
    flows,
    cautions: [
      'MODELLED DISCO SCENARIO: Editable reform assumptions layered onto ' + base.entity_name + '’s verified NERC Q2 2026 actuals. NERC publishes federal tariff-shortfall obligations only at national level, so individual DisCo views omit federal subsidy allocation rather than estimating one.',
      dataset.cautions.retainedNotProfit,
    ],
  };
}

// =========================================================================
// PURE ZERO-DEPENDENCY SVG SANKEY LAYOUT ENGINE & MOBILE WATERFALL
// =========================================================================

function escXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function fmtVal(value, unit) {
  if (unit === 'GWh') return Number(value).toLocaleString('en-NG', {maximumFractionDigits: 1}) + ' GWh';
  return '₦' + Number(value).toLocaleString('en-NG', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + 'bn';
}

function stageHeadersFor(graph, numCols) {
  return graph.lens === 'energy'
    ? (numCols === 3 ? ['Generation', 'Transmission & offtake', 'Customer billing'] : ['DisCo offtake', 'Customer billing'])
    : (numCols === 4 ? ['Value & subsidy', 'Billing', 'Cash collections', 'Market & escrow'] : ['Billing', 'Cash collections', 'Market & escrow']);
}

// Two-pass vertical anti-collision solver so stacked thin nodes in the same column never overlap SVG labels.
function solveColumnLabelY(colNodes, minY, maxY, minGap = 42) {
  const ys = colNodes.map(n => Math.round(n.y + n.h / 2));
  for (let i = 0; i < ys.length; i++) {
    if (i === 0) ys[i] = Math.max(minY, ys[i]);
    else ys[i] = Math.max(ys[i], ys[i - 1] + minGap);
  }
  if (ys.length && ys[ys.length - 1] > maxY) {
    ys[ys.length - 1] = maxY;
    for (let i = ys.length - 2; i >= 0; i--) {
      ys[i] = Math.min(ys[i], ys[i + 1] - minGap);
    }
    if (ys[0] < minY) {
      const shift = minY - ys[0];
      for (let i = 0; i < ys.length; i++) ys[i] += shift;
    }
  }
  return ys;
}

export function renderSankeySvg(graph, {width = 980, height = 450, selectedId = ''} = {}) {
  const padX = 22;
  const padTop = 36;
  const padBottom = 26;
  const nodeW = 20;
  const nodeGap = 24;

  const cols = new Map();
  for (const node of graph.nodes) {
    if (!cols.has(node.col)) cols.set(node.col, []);
    cols.get(node.col).push(node);
  }
  const colKeys = [...cols.keys()].sort((a, b) => a - b);
  const numCols = Math.max(1, colKeys.length);
  const usableW = width - padX * 2 - nodeW;
  const usableH = height - padTop - padBottom;

  // Determine uniform vertical scale (px per unit) across all columns so widths remain honest.
  let pxPerUnit = Infinity;
  for (const key of colKeys) {
    const colNodes = cols.get(key);
    const totalVal = colNodes.reduce((s, n) => s + Math.max(0.01, n.value || 0), 0);
    const availH = Math.max(80, usableH - nodeGap * Math.max(0, colNodes.length - 1));
    pxPerUnit = Math.min(pxPerUnit, availH / totalVal);
  }
  if (!Number.isFinite(pxPerUnit) || pxPerUnit <= 0) pxPerUnit = 1;

  const placed = new Map();
  const placedByCol = new Map();
  colKeys.forEach((colKey, idx) => {
    const x = numCols === 1 ? padX : Math.round(padX + (usableW * idx) / (numCols - 1));
    const colNodes = cols.get(colKey);
    const rawHeights = colNodes.map(n => Math.max(10, Math.round(Math.max(0.01, n.value || 0) * pxPerUnit)));
    const sumH = rawHeights.reduce((a, b) => a + b, 0) + nodeGap * Math.max(0, colNodes.length - 1);
    let y = padTop + Math.max(0, Math.floor((usableH - sumH) / 2));
    const list = [];
    colNodes.forEach((node, i) => {
      const h = rawHeights[i];
      const item = {
        ...node,
        x,
        y,
        w: nodeW,
        h,
        outOffset: 0,
        inOffset: 0,
        colIndex: idx,
        isLastCol: idx === numCols - 1,
      };
      placed.set(node.id, item);
      list.push(item);
      y += h + nodeGap;
    });
    const labelYs = solveColumnLabelY(list, padTop + 16, height - padBottom - 16, 42);
    list.forEach((item, i) => { item.labelY = labelYs[i]; });
    placedByCol.set(colKey, list);
  });

  // Render smooth cubic-Bézier ribbons for each flow.
  const ribbonParts = [];
  for (const flow of graph.flows) {
    const src = placed.get(flow.from);
    const dst = placed.get(flow.to);
    if (!src || !dst || !(flow.value > 0)) continue;
    const thickness = Math.max(3, Math.round(flow.value * pxPerUnit));
    const srcThick = Math.min(thickness, Math.max(2, src.h - src.outOffset));
    const dstThick = Math.min(thickness, Math.max(2, dst.h - dst.inOffset));
    const x0 = src.x + src.w;
    const x1 = dst.x;
    const cx = Math.round((x0 + x1) / 2);
    const y0a = src.y + src.outOffset;
    const y0b = y0a + srcThick;
    const y1a = dst.y + dst.inOffset;
    const y1b = y1a + dstThick;
    src.outOffset += srcThick;
    dst.inOffset += dstThick;

    const d = `M ${x0} ${y0a} C ${cx} ${y0a}, ${cx} ${y1a}, ${x1} ${y1a} L ${x1} ${y1b} C ${cx} ${y1b}, ${cx} ${y0b}, ${x0} ${y0b} Z`;
    const active = selectedId === flow.id ? ' is-selected' : '';
    const aria = `${flow.label}: ${fmtVal(flow.value, graph.unit)} (${src.label} to ${dst.label})`;
    ribbonParts.push(
      `<g class="mf-flow mf-tone-${escXml(flow.tone)}${active}" data-flow-id="${escXml(flow.id)}" data-from="${escXml(flow.from)}" data-to="${escXml(flow.to)}" tabindex="0" role="button" aria-label="${escXml(aria)}">`
      + `<path d="${d}"/>`
      + `<title>${escXml(aria)}</title></g>`
    );
  }

  // Render nodes and collision-free labels (with subtle leader ticks if a thin node nudged its label).
  const nodeParts = [];
  for (const node of placed.values()) {
    const active = selectedId === node.id ? ' is-selected' : '';
    const labelX = node.isLastCol ? node.x - 10 : node.x + node.w + 10;
    const anchor = node.isLastCol ? 'end' : 'start';
    const barMidY = Math.round(node.y + node.h / 2);
    const midY = Math.round(node.labelY ?? barMidY);
    const valStr = fmtVal(node.value, node.unit || graph.unit);
    const aria = `${node.label}: ${valStr}`;
    const leader = Math.abs(midY - barMidY) > 10
      ? `<line class="mf-leader" x1="${node.isLastCol ? node.x : node.x + node.w}" y1="${barMidY}" x2="${node.isLastCol ? labelX + 4 : labelX - 4}" y2="${midY}"/>`
      : '';
    nodeParts.push(
      `<g class="mf-node mf-tone-${escXml(node.tone)}${active}" data-node-id="${escXml(node.id)}" tabindex="0" role="button" aria-label="${escXml(aria)}">`
      + `<rect x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}" rx="4"/>`
      + leader
      + `<text class="mf-node-label" x="${labelX}" y="${midY - 3}" text-anchor="${anchor}">${escXml(node.label)}</text>`
      + `<text class="mf-node-val" x="${labelX}" y="${midY + 15}" text-anchor="${anchor}">${escXml(valStr)}</text>`
      + `<title>${escXml(aria)}</title></g>`
    );
  }

  const stageHeaders = stageHeadersFor(graph, numCols);
  const headerParts = colKeys.map((_, idx) => {
    const x = numCols === 1 ? padX : Math.round(padX + (usableW * idx) / (numCols - 1));
    const anchor = idx === numCols - 1 ? 'end' : 'start';
    const tx = idx === numCols - 1 ? x + nodeW : x;
    return `<text class="mf-col-head" x="${tx}" y="18" text-anchor="${anchor}">${escXml(stageHeaders[idx] || '')}</text>`;
  });

  return `<svg class="mf-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(graph.title)}">`
    + `<desc>${escXml(graph.subtitle)}</desc>`
    + `<g class="mf-headers">${headerParts.join('')}</g>`
    + `<g class="mf-ribbons">${ribbonParts.join('')}</g>`
    + `<g class="mf-nodes">${nodeParts.join('')}</g>`
    + `</svg>`;
}

// Responsive zero-scroll stacked mobile waterfall for phones (<640px).
export function renderMobileWaterfallHtml(graph, {selectedId = ''} = {}) {
  const cols = new Map();
  let maxVal = 0;
  for (const node of graph.nodes) {
    if (!cols.has(node.col)) cols.set(node.col, []);
    cols.get(node.col).push(node);
    if ((node.value || 0) > maxVal) maxVal = node.value;
  }
  const colKeys = [...cols.keys()].sort((a, b) => a - b);
  const headers = stageHeadersFor(graph, colKeys.length);
  const stages = colKeys.map((colKey, idx) => {
    const list = cols.get(colKey);
    const colSum = list.reduce((s, n) => s + Math.max(0, n.value || 0), 0);
    const items = list.map(n => {
      const pct = maxVal > 0 ? Math.max(3, Math.round((Math.max(0, n.value || 0) / maxVal) * 100)) : 0;
      const share = colSum > 0 ? Math.round((Math.max(0, n.value || 0) / colSum) * 100) : 0;
      const valStr = fmtVal(n.value, n.unit || graph.unit);
      const active = selectedId === n.id ? ' is-selected' : '';
      return `<button type="button" class="mf-wf-item mf-tone-${escXml(n.tone)}${active}" data-node-id="${escXml(n.id)}" aria-pressed="${selectedId === n.id ? 'true' : 'false'}">`
        + `<span class="mf-wf-head"><strong>${escXml(n.label)}</strong><span>${escXml(valStr)}</span></span>`
        + `<span class="mf-wf-track" aria-hidden="true"><span class="mf-wf-bar" style="width:${pct}%"></span></span>`
        + `<span class="mf-wf-meta">${share}% of stage</span>`
        + `</button>`;
    }).join('');
    return `<div class="mf-wf-stage"><h3>Stage ${idx + 1}: ${escXml(headers[idx] || 'Flow')}</h3><div class="mf-wf-list">${items}</div></div>`;
  });
  return stages.join('');
}
