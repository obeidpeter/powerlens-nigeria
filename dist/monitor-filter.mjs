export const monitorFields = ['q','kind','owner','stage','gap','money'];

function normalise(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

export function monitorFilterState(params, index) {
  const state = {q:(params.get('q') ?? params.get('query') ?? '').slice(0,180).trim()};
  for (const field of monitorFields.slice(1)) {
    const raw = (params.get(field) || '').slice(0,140);
    const options = new Set(index.flatMap(row => row[field] || []));
    state[field] = [...options].find(value => value.toLowerCase() === raw.toLowerCase()) || '';
  }
  return state;
}

export function monitorViewURL(base, state, keepHash = true) {
  const url = new URL(base);
  for (const key of ['query', ...monitorFields]) url.searchParams.delete(key);
  for (const field of monitorFields) if (state[field]) url.searchParams.set(field, state[field]);
  if (!keepHash) url.hash='';
  return url;
}

export function matchingMonitorIds(index, state) {
  const terms = normalise(state.q).split(/\s+/).filter(Boolean);
  return new Set(index.filter(row => {
    if ((state.kind && state.kind !== row.kind) || (state.owner && state.owner !== row.owner)) return false;
    for (const field of ['stage','gap','money']) if (state[field] && !row[field].includes(state[field])) return false;
    const haystack = normalise(row.text);
    return terms.every(term => haystack.includes(term));
  }).map(row => row.id));
}

export function monitorCount(count) {
  return count === 0 ? 'No matching records. Change the search or clear a filter.' : count + (count === 1 ? ' record' : ' records');
}
