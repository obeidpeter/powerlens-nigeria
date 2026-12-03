const editionRoot = '/data/evidence-editions/';
const pageSize = 10;
const clean = text => String(text ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
export function documentURL(value) { return String(value || '').split('#')[0]; }
export function matchRecords(records, query) {
  const words = clean(query.q || '').trim().split(/\s+/).filter(Boolean);
  return records.filter(r => {
    if (query.record && r.id !== query.record) return false;
    if (query.product && r.product !== query.product) return false;
    if (query.source && documentURL(r.source_url) !== query.source) return false;
    const haystack = clean([r.title,r.detail,r.period,r.status,r.value,r.unit,r.geography,r.publisher,r.parent,r.locator].join(' '));
    return words.every(word => haystack.includes(word));
  });
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function anchor(text, href) {
  const el = element('a', text);
  el.href = href;
  return el;
}
function permalink(params) { return '/evidence-register.html?' + new URLSearchParams(params); }
function card(r, edition, archives) {
  const result = element('article');
  result.append(element('p', [r.product,r.status].filter(Boolean).join(' · '), 'record-meta'));
  result.append(element('h2', r.value !== '' ? r.title + ' · ' + [r.value,r.unit].filter(Boolean).join(' ') : r.title));
  result.append(element('p', [r.geography,r.period].filter(Boolean).join(' · '),'record-meta'), element('p',r.detail));
  const attribution = [r.publisher, r.locator, r.published && 'Published ' + r.published, r.reviewed && 'Reviewed ' + r.reviewed];
  result.append(element('p', attribution.filter(Boolean).join(' · '),'record-meta'));
  const nav = element('div',undefined,'record-links');
  if (r.source_url) nav.append(anchor('Open source',r.source_url));
  const copy = archives[documentURL(r.source_url)];
  if (copy?.archive_status === 'reachable') {
    const pageFragment = r.source_url.match(/#page=\d+$/)?.[0] || '';
    const target = copy.url.endsWith('.pdf') ? copy.url + pageFragment : copy.url;
    nav.append(anchor(copy.label + (copy.capture_date ? ' · ' + copy.capture_date : ''),target));
  } else if (r.source_url) nav.append(anchor('Archive availability','/source-archive-coverage.html'));
  nav.append(anchor('Read in PowerLens',r.view),anchor('Link to this record',permalink({edition,record:r.id})));
  if (r.source_url) nav.append(anchor('Other uses of this document',permalink({edition,source:documentURL(r.source_url)})));
  const page = permalink({edition,record:r.id});
  const correction = new URLSearchParams({page,claim:r.title + (r.value ? ' · ' + r.value + ' ' + r.unit : ''),period:r.period});
  if (r.source_url && r.source_url.startsWith('https://')) correction.set('source',r.source_url);
  nav.append(anchor('Suggest a correction','/corrections.html?' + correction.toString()));
  result.append(nav);
  return result;
}
async function getJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Register unavailable');
  return response.json();
}
async function start() {
  const filters = document.querySelector('#filters'), output = document.querySelector('#records');
  const total = document.querySelector('#result-count'), pages = document.querySelector('#pages');
  const [manifest, archiveIndex] = await Promise.all([
    getJSON(editionRoot + 'current.json'),
    getJSON('/data/source-archives/index.json').catch(() => ({sources:{}}))
  ]);
  const editions = new Set(manifest.editions);
  const selection = Object.fromEntries(new URLSearchParams(location.search));
  if (selection.edition && !editions.has(selection.edition)) {
    total.textContent = 'That edition is unavailable.';
    total.append(' ',anchor('Open the current register','/evidence-register.html'));
    return;
  }
  const current = selection.edition || manifest.edition;
  const rows = await getJSON(editionRoot + current + '.json');
  manifest.editions.filter(id=>id!==manifest.edition).forEach(id=>filters.edition.add(new Option(id,id)));
  [...new Set(rows.map(r=>r.product))].sort().forEach(p=>filters.product.add(new Option(p,p)));
  filters.edition.value = current;
  filters.product.value = selection.product || '';
  filters.q.value = selection.q || '';
  document.querySelector('#register-csv').href = editionRoot + current + '.csv';
  let page = Math.max(1, Number.parseInt(selection.page,10) || 1);
  function render() {
    const query = {q:filters.q.value,product:filters.product.value,source:selection.source,record:selection.record};
    const matches = matchRecords(rows,query);
    const last = Math.max(1,Math.ceil(matches.length / pageSize));
    page = Math.min(page,last);
    const slice = matches.slice((page-1)*pageSize,page*pageSize);
    total.textContent = matches.length ? 'Showing ' + ((page-1)*pageSize+1) + '–' + ((page-1)*pageSize+slice.length) + ' of ' + matches.length + ' records.' : 'No records match these filters.';
    if (selection.record || selection.source) total.append(' ',anchor('Browse the edition',permalink({edition:current})));
    output.replaceChildren(...slice.map(r=>card(r,current,archiveIndex.sources)));
    pages.hidden = matches.length <= pageSize;
    pages.querySelector('span').textContent = 'Page ' + page + ' of ' + last;
    pages.firstElementChild.disabled = page === 1;
    pages.lastElementChild.disabled = page === last;
    const params = Object.fromEntries(Object.entries({...query,edition:selection.edition,page:page>1?page:null}).filter(([,v])=>v));
    const qs = new URLSearchParams(params).toString();
    history.replaceState(null,'',location.pathname+(qs?'?'+qs:''));
  }
  function refilter() { delete selection.record; delete selection.source; page=1; render(); }
  filters.addEventListener('submit',e=>{e.preventDefault();refilter()});
  filters.q.addEventListener('input',refilter);
  filters.product.addEventListener('change',refilter);
  filters.edition.addEventListener('change',()=>{
    const state = {edition:filters.edition.value};
    if (filters.q.value) state.q=filters.q.value;
    if (filters.product.value) state.product=filters.product.value;
    location.assign(permalink(state));
  });
  filters.addEventListener('reset',e=>{e.preventDefault();filters.q.value='';filters.product.value='';refilter()});
  pages.addEventListener('click',e=>{
    const step = Number(e.target.closest('button')?.dataset.step);
    if (!step) return;
    page+=step; render(); total.tabIndex=-1; total.focus();
  });
  filters.hidden=false;
  render();
}
if (typeof document !== 'undefined') start().catch(()=>{
  document.querySelector('#result-count').textContent='The register could not load. Download the CSV to read the records.';
});
