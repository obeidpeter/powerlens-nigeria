// Unified feeder finder combining NERC monthly energy caps, approved distributor tariffs,
// state-regulator tariff orders (Electricity Act 2023) and complaint routing.
import caps from './data/energy-caps.mjs';
import directory from './data/complaint-routes.mjs';
import {bandHours} from './service-bands.mjs';
import {capFile, capMonth, consumedMonth, capsReviewed, energy} from './estimated-bill-model.mjs';
import {currentTariff, federalVsStateComparison, serviceTerms, stateTariffCoverage, tariffBands} from './tariff-model.mjs';

export {capMonth, consumedMonth, capsReviewed, energy};

const squash = text => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const printedState = value => value === 'FCT' ? 'FCT' : value.toLowerCase().replace(/(^|[\s-])[a-z]/g, l => l.toUpperCase());
const stateKey = printed => String(printed).toLowerCase().replaceAll(' ', '-');

export function totalFeeders() {
  return Object.values(caps.files).reduce((sum, file) => sum + file.groups.reduce((n, [, , list]) => n + list.length, 0), 0);
}

// Search feeders across all 11 distributors, optionally filtered by state slug and/or distributor slug.
export function searchFeeders({state = '', supplier = '', query = ''} = {}, limit = 50) {
  const words = squash(query).split(' ').filter(Boolean);
  const suppliers = supplier && Object.hasOwn(caps.files, supplier)
    ? [supplier]
    : state && directory.states[state]
      ? directory.states[state].suppliers.filter(key => Object.hasOwn(caps.files, key))
      : Object.keys(caps.files);
  const matches = [];
  for (const key of suppliers) {
    const file = caps.files[key];
    const info = directory.suppliers[key];
    file.groups.forEach(([rawState, unit, feeders], groupIndex) => {
      const slug = stateKey(rawState);
      if (state && slug !== state) return;
      feeders.forEach(([feeder, page, ...values], itemIndex) => {
        if (words.length) {
          const hay = squash(feeder + ' ' + unit + ' ' + rawState + ' ' + info.label);
          const joined = hay.replaceAll(' ', '');
          if (!words.every(word => hay.includes(word) || joined.includes(word))) return;
        }
        const sortedCaps = [...new Set(values)].sort((a, b) => a - b);
        matches.push({
          id: key + ':' + groupIndex + ':' + itemIndex,
          feederId: groupIndex + ':' + itemIndex,
          supplier: key,
          supplierLabel: info.label,
          state: slug,
          stateLabel: printedState(rawState),
          unit,
          feeder,
          page,
          caps: sortedCaps,
          listings: values.length,
        });
      });
    });
  }
  return {total: matches.length, rows: matches.slice(0, limit)};
}

// Build complete context for a chosen feeder: cap, multi-month history if present,
// NERC band prices, state regulator comparison, and direct handoff links to PowerLens tools.
export function feederDetails(row) {
  const place = directory.states[row.state];
  const file = capFile(row.supplier);
  const tariff = currentTariff(row.supplier);
  const terms = serviceTerms(row.supplier);
  const stateCompare = federalVsStateComparison(row.state, 'A');
  const stateCoverage = stateTariffCoverage(row.state);

  const history = [];
  if (Array.isArray(caps.history)) {
    const key = [row.supplier, row.unit, row.feeder].join('|');
    for (const past of caps.history) {
      if (past.caps && Object.hasOwn(past.caps, key)) {
        history.push({month: past.month, consumed: past.consumed, caps: past.caps[key]});
      }
    }
  }
  history.push({month: caps.month, consumed: caps.consumed, caps: row.caps});

  const bands = tariffBands.map(band => ({
    band,
    minHours: bandHours[band],
    nercRate: tariff?.rates?.[band] ?? null,
    stateRate: stateCompare && band === 'A' ? stateCompare.stateRate : null,
  }));

  const billParams = new URLSearchParams({state: row.state, supplier: row.supplier, feeder: row.feederId});
  const placeParams = new URLSearchParams({state: row.state, supplier: row.supplier});

  return {
    feeder: row,
    place,
    capFile: file,
    capPageUrl: file ? file.url + '#page=' + row.page : '',
    history,
    historyDiffs: computeCapHistoryDiffs(history),
    tariff,
    bands,
    feederAppendixUrl: terms?.feedersPage ? terms.url + '#page=' + terms.feedersPage : '',
    feederAppendixNote: terms?.feedersPage
      ? 'Check your feeder’s official Service Band (A–E) in ' + terms.label + ' (feeder list starts on page ' + terms.feedersPage + ').'
      : (terms?.note || 'Ask your distributor to confirm your feeder’s Service Band in writing.'),
    stateCompare,
    stateCoverage,
    handoffs: {
      estimatedBill: '/estimated-bill.html?' + billParams.toString(),
      receiptCheck: '/receipt-check.html?' + placeParams.toString(),
      supplyDiary: '/supply-diary.html?' + placeParams.toString(),
      regulator: '/regulators.html#' + row.state,
      distributor: '/distributors/' + row.supplier + '.html#tariffs',
    },
  };
}

// Compute month-over-month cap deltas & spike flags when multi-month history is available.
export function computeCapHistoryDiffs(history = []) {
  const rows = [];
  for (let i = 0; i < history.length; i++) {
    const item = history[i];
    const currentVal = Array.isArray(item.caps) && item.caps.length ? item.caps[0] : null;
    const prevVal = i > 0 && Array.isArray(history[i - 1].caps) && history[i - 1].caps.length ? history[i - 1].caps[0] : null;
    const deltaKwh = currentVal !== null && prevVal !== null ? currentVal - prevVal : null;
    const deltaPct = deltaKwh !== null && prevVal > 0 ? Math.round((deltaKwh / prevVal) * 1000) / 10 : null;
    const spike = deltaPct !== null && Math.abs(deltaPct) >= 20;
    rows.push({
      month: item.month,
      consumed: item.consumed,
      caps: item.caps || [],
      deltaKwh,
      deltaPct,
      spike,
    });
  }
  return rows;
}
