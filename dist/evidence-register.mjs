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
export function revisionLabel(revision) {
  if (!revision.recorded) return 'Register revision '+revision.number;
  const date = new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(revision.recorded+'T00:00:00Z'));
  return 'Register revision '+revision.number+' · '+date;
}

export function compareEditions(earlier, later) {
  const before = new Map(earlier.map(row=>[row.id,row]));
  const after = new Map(later.map(row=>[row.id,row]));
  const changes = [];
  for (const [id, row] of after) {
    const old = before.get(id);
    if (!old) { changes.push({id,kind:'added',after:row}); continue; }
    const fields = [...new Set([...Object.keys(old),...Object.keys(row)])]
      .filter(key=>key!=='id' && (old[key] ?? '') !== (row[key] ?? ''));
    if (fields.length) changes.push({id,kind:'changed',before:old,after:row,fields});
  }
  for (const [id,row] of before) if (!after.has(id)) changes.push({id,kind:'removed',before:row});
  return changes;
}

export function recordCitation(row, revision, titles, origin) {
  const value = row.value !== '' && row.value != null ? [row.value,row.unit].filter(Boolean).join(' ') : '';
  const sourceTitle = row.source_title || titles[documentURL(row.source_url)];
  const attribution = [...new Set([row.publisher,sourceTitle,row.locator].filter(Boolean))].join(', ');
  const url = path=>new URL(path,origin).href;
  const scope = [row.geography,row.period].filter(Boolean).join(' · ');
  const citation = [row.title, [value,scope].filter(Boolean).join(' · ')];
  const denominator = row.denominator || row.unit?.match(/^% of (.+)$/i)?.[1]
    || (row.unit==='%' && row.detail?.match(/\bout of (\d[\d,]* [^.]+)\.?$/i)?.[1]);
  if (value && denominator) citation.push('Denominator: '+denominator);
  else if (value && /%|percent/i.test(row.unit) && row.detail) citation.push('Measurement basis: '+row.detail);
  if (attribution) citation.push('Source: '+attribution);
  if (row.published) citation.push('Source date: '+row.published);
  if (row.source_url) citation.push(url(row.source_url));
  else citation.push('No original source recorded for this entry.');
  citation.push('PowerLens Nigeria, '+revisionLabel(revision),url(permalink({edition:revision.id,record:row.id})));
  return citation.filter(Boolean).join('\n');
}

function citationControl(text) {
  const wrap=element('div',undefined,'register-citation');
  const button=element('button','Copy citation');button.type='button';
  const status=element('span');status.setAttribute('role','status');
  const manual=element('textarea');manual.readOnly=true;manual.hidden=true;
  manual.setAttribute('aria-label','Citation text');manual.value=text;
  button.addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(text);
      manual.hidden=true;status.textContent='Citation copied.';
    } catch {
      manual.hidden=false;manual.focus();manual.select();
      status.textContent='Citation selected. Copy it using your device.';
    }
  });
  wrap.append(button,status,manual);
  return wrap;
}

function card(r, revision, archives, titles) {
  const edition=revision.id;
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
  result.append(nav,citationControl(recordCitation(r,revision,titles,location.origin)));
  return result;
}

const fieldNames = {title:'Claim', product:'Product', value:'Value', unit:'Unit', detail:'Evidence and scope',
  status:'Status', period:'Reporting period', geography:'Place covered', source_url:'Original source',
  source_title:'Source title', denominator:'Denominator', publisher:'Publisher', published:'Source date',
  reviewed:'Review date', locator:'Source location', parent:'Related record', view:'PowerLens page'};
function comparisonCard(change, earlier, later) {
  const node=element('article');
  const record=change.after || change.before;
  node.append(element('p',{added:'Added',changed:'Changed',removed:'Removed'}[change.kind],'record-meta'),element('h3',record.title));
  const links=element('div',undefined,'record-links');
  for (const [row,rev] of [[change.before,earlier],[change.after,later]]) {
    if (row) links.append(anchor(revisionLabel(rev),permalink({edition:rev.id,record:row.id})));
  }
  if (change.kind==='changed') {
    const values=element('dl');
    for (const field of change.fields) {
      values.append(element('dt',fieldNames[field] || field));
      for (const [name,row] of [['Before',change.before],['After',change.after]]) {
        const entry=element('dd');entry.append(element('strong',name+' '));
        const value=row[field]??'';
        if (field==='source_url' && value) entry.append(anchor(value,value));
        else entry.append(document.createTextNode(value===''?'Unrecorded':String(value)));
        values.append(entry);
      }
    }
    node.append(values);
  } else {
    const summary = [record.geography,record.period,record.status,[record.value,record.unit].filter(Boolean).join(' ')].filter(Boolean);
    node.append(element('p',summary.join(' · ')),element('p',record.detail));
  }
  node.append(links);
  return node;
}

function setupComparison(revisions, current, compareId, loadRows) {
  const box=document.querySelector('#register-comparison');
  const form=document.querySelector('#compare-form');
  const status=document.querySelector('#compare-status');
  const output=document.querySelector('#compare-results');
  const earlier=form.elements.compare, later=form.elements.edition;
  if (revisions.length<2) {box.hidden=true;return;}
  for (const rev of revisions.slice(1)) later.add(new Option(revisionLabel(rev),rev.id));
  const requested=revisions.find(r=>r.id===compareId);
  later.value=current.number===revisions[0].number ? revisions[1].id : current.id;
  function populateEarlier() {
    const end=revisions.find(r=>r.id===later.value);
    const choices=revisions.filter(r=>r.number<end.number);
    const keep=earlier.value;
    earlier.replaceChildren(...choices.map(r=>new Option(revisionLabel(r),r.id)));
    earlier.value=choices.some(r=>r.id===keep)?keep:choices.at(-1).id;
  }
  populateEarlier();later.addEventListener('change',populateEarlier);
  form.addEventListener('submit',()=>{
    for (const name of ['q','product']) {
      const value=document.querySelector('#filters').elements[name].value;
      if (value) {
        const field=document.createElement('input');field.type='hidden';field.name=name;field.value=value;
        form.append(field);
      }
    }
  });
  if (requested && requested.number<current.number) earlier.value=requested.id;
  form.hidden=false;
  if (!compareId) return;
  box.open=true;
  if (!requested || requested.number>=current.number) {
    status.textContent='Select two available revisions in chronological order.';return;
  }
  status.textContent='Loading both revisions…';
  Promise.all([loadRows(requested.id),loadRows(current.id)]).then(([a,b])=>{
    const changes=compareEditions(a,b);
    const count=kind=>changes.filter(c=>c.kind===kind).length;
    status.textContent=revisionLabel(requested)+' to '+revisionLabel(current)+'. '+count('added')+' added, '+count('removed')+' removed, '+count('changed')+' changed.';
    let shown=0;
    const more=element('button','Show more changes');more.type='button';
    function showNext() {
      const next=changes.slice(shown,shown+25);
      more.remove();
      for (const change of next) output.append(comparisonCard(change,requested,current));
      shown+=next.length;
      if (shown<changes.length) output.append(more);
    }
    more.addEventListener('click',showNext);
    showNext();
  }).catch(()=>{status.textContent='The comparison could not load. The edition CSV remains available below.';});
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
  const cache=new Map();
  function loadRows(id) {
    if (!cache.has(id)) cache.set(id,getJSON(editionRoot+id+'.json'));
    return cache.get(id);
  }
  const rows = await loadRows(current);
  const revisions=manifest.revisions || manifest.editions.map((id,index)=>({id,number:index+1,recorded:''}));
  const revision=revisions.find(r=>r.id===current);
  filters.edition.replaceChildren(...[...revisions].reverse().map(r=>new Option(revisionLabel(r)+(r.id===manifest.edition?' (current)':''),r.id)));
  setupComparison(revisions,revision,selection.compare,loadRows);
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
    output.replaceChildren(...slice.map(r=>card(r,revision,archiveIndex.sources,manifest.sourceTitles || {})));
    pages.hidden = matches.length <= pageSize;
    pages.querySelector('span').textContent = 'Page ' + page + ' of ' + last;
    pages.firstElementChild.disabled = page === 1;
    pages.lastElementChild.disabled = page === last;
    const params = Object.fromEntries(Object.entries({...query,edition:selection.edition,compare:selection.compare,page:page>1?page:null}).filter(([,v])=>v));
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
