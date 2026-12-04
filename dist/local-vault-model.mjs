// Unified client-side backup & restore vault for all PowerLens localStorage records.
// Everything stays strictly on the user's device; unknown keys are ignored on import.

export const vaultFormat = 'powerlens-local-vault-v1';

export const vaultSlots = Object.freeze([
  {key: 'powerlens.complaint-records.v2', label: 'Electricity complaint cases (v2)', toolHref: '/complaint-record.html'},
  {key: 'powerlens.complaint-record.v1', label: 'Latest complaint record (v1)', toolHref: '/complaint-record.html'},
  {key: 'powerlens-supply-diary-v1', label: 'Supply-hours diary', toolHref: '/supply-diary.html'},
  {key: 'powerlens-receipt-log-v1', label: 'Saved prepaid receipt log', toolHref: '/receipt-check.html'},
  {key: 'powerlens-shared-meter-v1', label: 'Shared-meter compound setup', toolHref: '/shared-meter.html'},
  {key: 'powerlens-home-feeder-v1', label: 'Pinned home feeder', toolHref: '/feeder-finder.html'},
  {key: 'powerlens-meter-tracker-v1', label: 'MAP meter countdown & reimbursement tracker', toolHref: '/get-a-meter.html'},
  {key: 'powerlens-household-power-v1', label: 'Household generator vs. solar plan', toolHref: '/household-power.html'},
  {key: 'powerlens-rent-checklist-v1', label: 'Before-you-rent property comparison', toolHref: '/before-you-rent.html'},
  {key: 'powerlens-market-reference-v1', label: 'Market power reference settings', toolHref: '/market-power-options.html'},
  {key: 'powerlens-guide-language', label: 'Plain-language guide preference', toolHref: '/tools.html'},
  {key: 'powerlens-pidgin-guide-open', label: 'Guide open/closed state', toolHref: '/tools.html'},
]);

const allowedKeys = new Set(vaultSlots.map(slot => slot.key));

function describeSlot(key, raw) {
  if (raw === null || raw === undefined) return 'Empty';
  try {
    if (key === 'powerlens.complaint-records.v2') {
      const parsed = JSON.parse(raw);
      const n = Array.isArray(parsed?.cases) ? parsed.cases.length : 0;
      return n + (n === 1 ? ' saved complaint case' : ' saved complaint cases');
    }
    if (key === 'powerlens.complaint-record.v1') {
      const parsed = JSON.parse(raw);
      const entries = Array.isArray(parsed?.entries) ? parsed.entries.length : 0;
      return '1 active case (' + entries + (entries === 1 ? ' log entry)' : ' log entries)');
    }
    if (key === 'powerlens-supply-diary-v1') {
      const parsed = JSON.parse(raw);
      const n = Array.isArray(parsed?.entries) ? parsed.entries.length : 0;
      return n + (n === 1 ? ' diary entry' : ' diary entries') + (parsed?.band ? ' · Band ' + parsed.band : '');
    }
    if (key === 'powerlens-receipt-log-v1') {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : [];
      return list.length + (list.length === 1 ? ' saved prepaid receipt' : ' saved prepaid receipts');
    }
    if (key === 'powerlens-shared-meter-v1') {
      const parsed = JSON.parse(raw);
      const n = Array.isArray(parsed?.households) ? parsed.households.length : Number(parsed?.count) || 0;
      return n + ' households' + (parsed?.until ? ' · period ending ' + parsed.until : '');
    }
    if (key === 'powerlens-home-feeder-v1') {
      const parsed = JSON.parse(raw);
      return parsed?.feeder ? parsed.feeder + (parsed.supplierLabel ? ' · ' + parsed.supplierLabel : '') : 'Saved home feeder';
    }
    if (key === 'powerlens-meter-tracker-v1') {
      const parsed = JSON.parse(raw);
      return parsed?.paymentDate ? 'MAP paid ' + parsed.paymentDate + (parsed.band ? ' · Band ' + parsed.band : '') : 'Saved MAP/MAF meter check';
    }
    if (key === 'powerlens-household-power-v1') {
      const parsed = JSON.parse(raw);
      const active = Array.isArray(parsed?.appliances) ? parsed.appliances.filter(a => Number(a.count) > 0).length : 0;
      return active + ' active appliance row' + (active === 1 ? '' : 's') + (parsed?.assumptions?.state ? ' · ' + parsed.assumptions.state : '');
    }
    if (key === 'powerlens-rent-checklist-v1') {
      return 'Saved two-property viewing checklist';
    }
    if (key === 'powerlens-market-reference-v1') {
      return 'Saved market option settings';
    }
    if (key === 'powerlens-guide-language') {
      const names = {pcm: 'Nigerian Pidgin', ha: 'Hausa', yo: 'Yorùbá', ig: 'Igbo'};
      return 'Language: ' + (names[raw] || raw);
    }
    if (key === 'powerlens-pidgin-guide-open') {
      return raw === '1' ? 'Expanded by default' : 'Collapsed by default';
    }
  } catch {
    return 'Unreadable saved value (' + raw.length + ' bytes)';
  }
  return 'Saved (' + raw.length + ' bytes)';
}

export function inspectVault(storage) {
  const items = [];
  let savedCount = 0;
  let totalBytes = 0;
  for (const slot of vaultSlots) {
    const raw = storage.getItem(slot.key);
    const present = raw !== null;
    if (present) {
      savedCount++;
      totalBytes += raw.length;
    }
    items.push({
      ...slot,
      present,
      bytes: present ? raw.length : 0,
      summary: describeSlot(slot.key, raw),
    });
  }
  return {items, savedCount, totalBytes};
}

export function exportVault(storage, exportedAt = new Date().toISOString()) {
  const records = {};
  for (const slot of vaultSlots) {
    const raw = storage.getItem(slot.key);
    if (raw !== null) records[slot.key] = raw;
  }
  return JSON.stringify({
    format: vaultFormat,
    exportedAt,
    keysCount: Object.keys(records).length,
    records,
  }, null, 2) + '\n';
}

export function parseVault(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Choose a valid PowerLens local vault JSON backup file.'); }
  if (!data || data.format !== vaultFormat || !data.records || typeof data.records !== 'object' || Array.isArray(data.records)) {
    throw new Error('This file is not a PowerLens local vault backup (powerlens-local-vault-v1).');
  }
  const clean = {};
  for (const [key, value] of Object.entries(data.records)) {
    if (!allowedKeys.has(key)) continue;
    if (typeof value !== 'string' || value.length > 2000000) {
      throw new Error('The backup contains an invalid or oversized value for ' + key + '.');
    }
    clean[key] = value;
  }
  return {
    format: vaultFormat,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    records: clean,
    keysCount: Object.keys(clean).length,
  };
}

export function restoreVault(storage, text, {overwrite = true} = {}) {
  const parsed = parseVault(text);
  let restored = 0;
  let skipped = 0;
  for (const [key, value] of Object.entries(parsed.records)) {
    if (!overwrite && storage.getItem(key) !== null) {
      skipped++;
      continue;
    }
    storage.setItem(key, value);
    restored++;
  }
  return {restored, skipped, exportedAt: parsed.exportedAt};
}

export function clearVault(storage) {
  let removed = 0;
  for (const slot of vaultSlots) {
    if (storage.getItem(slot.key) !== null) {
      storage.removeItem(slot.key);
      removed++;
    }
  }
  return removed;
}
