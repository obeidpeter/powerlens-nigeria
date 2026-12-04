const editionRoot = '/data/evidence-editions/';
const pageSize = 10;
const clean = text => String(text ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
export function documentURL(value) { return String(value || '').split('#')[0]; }
function searchableText(row) {
  return clean([row.title,row.detail,row.period,row.status,row.value,row.unit,row.geography,row.publisher,row.parent,row.locator].join(' '));
}
export function matchRecords(records, query, index) {
  const words = clean(query.q || '').trim().split(/\s+/).filter(Boolean);
  return records.filter(r => {
    if (query.record && r.id !== query.record) return false;
    if (query.product && r.product !== query.product) return false;
    if (query.source && documentURL(r.source_url) !== query.source) return false;
    if (!words.length) return true;
    const haystack = index ? index.get(r) : searchableText(r);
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

const bondRecordId='monitor-federal-legacy-power-debt-settlement-federal-legacy-power-debt-settlement-m2';
const htmlText=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function selectFeaturedChange(changes, recordId) {
  if (recordId) return changes.find(c=>c.id===recordId);
  return changes.find(c=>c.id===bondRecordId) || changes.find(c=>c.kind==='changed') || changes[0];
}
function shownValue(row) {
  if (row.value==='' || row.value==null) return row.status || 'Unrecorded';
  if (/^NGN\b/.test(row.unit) && /^\d+$/.test(row.value)) {
    const amount=BigInt(row.value);
    if (amount>=1000000000n) {
      const fraction=String(amount%1000000000n).padStart(9,'0').replace(/0+$/,'');
      return '₦'+(amount/1000000000n).toLocaleString('en-NG')+(fraction?'.'+fraction:'')+' billion';
    }
    return '₦'+amount.toLocaleString('en-NG');
  }
  return [row.value,row.unit].filter(Boolean).join(' ');
}
function sourceName(row,titles) {
  if (row.id===bondRecordId && row.publisher==='Nigerian Exchange Limited' && /weekly/i.test(row.locator)) return 'NGX weekly report';
  if (row.id===bondRecordId && row.publisher==='State House, Abuja') return 'Earlier State House citation';
  return row.source_title || titles[documentURL(row.source_url)] || row.publisher || row.locator || 'Original source';
}
function featureSheet(row,revision,side,titles) {
  const date=revision.recorded ? new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(revision.recorded+'T00:00:00Z')) : 'Register revision '+revision.number;
  const label=side==='earlier'?'Earlier edition':'Later edition';
  const badge=row ? '<a class="register-edition-tag" href="'+htmlText(permalink({edition:revision.id,record:row.id}))+'">'+label+' · revision '+htmlText(revision.number)+'</a>'
    : '<span class="register-edition-tag">'+label+' · revision '+htmlText(revision.number)+'</span>';
  const opening='<section aria-label="'+label+'" class="register-sheet register-sheet-'+side+'"><h2>'+htmlText(date)+'</h2>'+badge;
  if (!row) return opening+'<p class="register-absent">This edition has no entry for the record.</p></section>';
  const title=sourceName(row,titles);
  const labelValue=row.value==='' || row.value==null?'Evidence status':/^NGN\b/.test(row.unit)?'Reported amount':'Reported figure';
  const source=row.source_url?'<a class="register-sheet-source" href="'+htmlText(row.source_url)+'">'+htmlText(title)+'</a>':'Original source unrecorded';
  const context=[row.period,row.locator && row.locator!==title && row.locator].filter(Boolean).join(' · ');
  const denominator=recordDenominator(row);
  return opening+'<dl><div><dt>'+labelValue+'</dt><dd class="register-sheet-value">'+htmlText(shownValue(row))+'</dd>'
    +(denominator?'<dd class="register-sheet-context">Denominator: '+htmlText(denominator)+'</dd>':'')
    +'</div><div><dt>Source</dt><dd>'+source+'</dd>'+(context?'<dd class="register-sheet-context">'+htmlText(context)+'</dd>':'')+'</div></dl></section>';
}
export function featureMarkup(change, earlier, later, titles={}) {
  if (!change) return '<header class="register-feature-head"><p class="register-eyebrow">PowerLens Research</p><h1 id="register-title">Source register</h1></header>';
  const active=change.after || change.before;
  const title=change.id===bondRecordId?'Series 2 power bond':active.title;
  let summary=change.kind==='added'?'This entry first appears in the later edition.':'The later edition omits this entry.';
  if (change.kind==='changed') {
    const sameValue=change.before.value!=='' && change.before.value===change.after.value && change.before.unit===change.after.unit;
    if (sameValue && change.fields.includes('source_url')) summary=/^NGN\b/.test(active.unit)?'The citation changed. Both editions report the same amount.':'The citation changed. Both editions report the same figure.';
    else if (change.fields.includes('value') || change.fields.includes('unit')) summary='The reported figure changed between editions.';
    else summary='The record was revised. See the individual field changes below.';
  }
  const rev=change.after?later:earlier;
  return '<header class="register-feature-head"><p class="register-eyebrow">'+htmlText(title)+'</p><h1 id="register-title">What changed in the evidence?</h1></header><div class="register-sheets">'
    +featureSheet(change.before,earlier,'earlier',titles)+featureSheet(change.after,later,'later',titles)
    +'</div><div class="register-feature-foot"><p>'+htmlText(summary)+'</p><div class="register-feature-citation" data-citation-edition="'+htmlText(rev.id)+'" data-citation-record="'+htmlText(active.id)+'"></div></div>';
}

function recordDenominator(row) {
  return row.denominator || row.unit?.match(/^% of (.+)$/i)?.[1]
    || (row.unit==='%' && row.detail?.match(/\bout of (\d[\d,]* [^.]+)\.?$/i)?.[1]) || '';
}

export function recordCitation(row, revision, titles, origin) {
  const value = row.value !== '' && row.value != null ? [row.value,row.unit].filter(Boolean).join(' ') : '';
  const sourceTitle = row.source_title || titles[documentURL(row.source_url)];
  const attribution = [...new Set([row.publisher,sourceTitle,row.locator].filter(Boolean))].join(', ');
  const url = path=>new URL(path,origin).href;
  const scope = [row.geography,row.period].filter(Boolean).join(' · ');
  const citation = [row.title, [value,scope].filter(Boolean).join(' · ')];
  const denominator = recordDenominator(row);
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

function activateFeatureCitation(feature, row, revision, titles) {
  const holder=feature.querySelector('.register-feature-citation');
  if (!holder || holder.dataset.citationRecord!==row.id || holder.dataset.citationEdition!==revision.id) return;
  const control=citationControl(recordCitation(row,revision,titles,location.origin));
  const button=control.querySelector('button');
  button.setAttribute('aria-label','Copy citation for '+row.title+', '+revisionLabel(revision));
  holder.replaceChildren(control);
}

function setupComparison(revisions, current, compareId, loadRows, titles, recordId) {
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
    const selected=selectFeaturedChange(changes,recordId);
    const feature=document.querySelector('#register-feature');
    feature.innerHTML=featureMarkup(selected,requested,current,titles);
    if (selected) activateFeatureCitation(feature,selected.after || selected.before,selected.after?current:requested,titles);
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
  const selection = Object.fromEntries(new URLSearchParams(location.search));
  const feature=document.querySelector('#register-feature');
  const defaultFeature=feature.innerHTML;
  const genericFeature=()=>{feature.innerHTML=featureMarkup(null);};
  if (['edition','compare','record','product','q','source','page'].some(k=>selection[k])) genericFeature();
  const [manifest, archiveIndex] = await Promise.all([
    getJSON(editionRoot + 'current.json'),
    getJSON('/data/source-archives/index.json').catch(() => ({sources:{}}))
  ]);
  const editions = new Set(manifest.editions);
  if (selection.edition && !editions.has(selection.edition)) {
    total.textContent = 'That edition is unavailable.';
    total.append(' ',anchor('Open the current register','/evidence-register.html'));
    output.replaceChildren();
    document.querySelector('#register-csv').textContent='Download current edition (CSV)';
    return;
  }
  const current = selection.edition || manifest.edition;
  const cache=new Map();
  function loadRows(id) {
    if (!cache.has(id)) cache.set(id,getJSON(editionRoot+id+'.json'));
    return cache.get(id);
  }
  const rows = await loadRows(current);
  const searchIndex = new Map(rows.map(row => [row, searchableText(row)]));
  document.getElementById('register-search-label').textContent = 'Search the ' + rows.length.toLocaleString('en-NG') + ' records';
  document.getElementById('register-options').open = Boolean(selection.product || (selection.edition && current!==manifest.edition));
  const revisions=manifest.revisions || manifest.editions.map((id,index)=>({id,number:index+1,recorded:''}));
  const revision=revisions.find(r=>r.id===current);
  filters.edition.replaceChildren(...[...revisions].reverse().map(r=>new Option(revisionLabel(r)+(r.id===manifest.edition?' (current)':''),r.id)));
  const titles=manifest.sourceTitles || {};
  function bindDefaultFeature() {
    const defaultControl=feature.querySelector('.register-feature-citation');
    if (!defaultControl) return;
    const sourceRevision=revisions.find(r=>r.id===defaultControl.dataset.citationEdition);
    if (sourceRevision) loadRows(sourceRevision.id).then(sourceRows=>{
      const row=sourceRows.find(r=>r.id===defaultControl.dataset.citationRecord);
      if (row) activateFeatureCitation(feature,row,sourceRevision,titles);
    }).catch(()=>{});
  }
  bindDefaultFeature();
  setupComparison(revisions,revision,selection.compare,loadRows,titles,selection.record);
  [...new Set(rows.map(r=>r.product))].sort().forEach(p=>filters.product.add(new Option(p,p)));
  filters.edition.value = current;
  filters.product.value = selection.product || '';
  filters.q.value = selection.q || '';
  document.querySelector('#register-csv').href = editionRoot + current + '.csv';
  let page = Math.max(1, Number.parseInt(selection.page,10) || 1);
  function render() {
    const query = {q:filters.q.value,product:filters.product.value,source:selection.source,record:selection.record};
    const optSummary = document.querySelector('#register-options > summary');
    if (optSummary) {
      const optActive = (filters.product.value ? 1 : 0) + (current !== manifest.edition ? 1 : 0);
      optSummary.querySelector('.pl-filter-badge')?.remove();
      if (optActive > 0) optSummary.append(element('span', optActive + ' active', 'pl-filter-badge'));
    }
    const matches = matchRecords(rows,query,searchIndex);
    const last = Math.max(1,Math.ceil(matches.length / pageSize));
    page = Math.min(page,last);
    const slice = matches.slice((page-1)*pageSize,page*pageSize);
    total.textContent = matches.length ? 'Showing ' + ((page-1)*pageSize+1) + '–' + ((page-1)*pageSize+slice.length) + ' of ' + matches.length + ' records.' : 'No matching records. Try fewer words or browse this edition.';
    if (!matches.length || selection.record || selection.source) total.append(' ',anchor('Browse the edition',permalink({edition:current})));
    output.replaceChildren(...slice.map(r=>card(r,revision,archiveIndex.sources,manifest.sourceTitles || {})));
    pages.hidden = matches.length <= pageSize;
    pages.querySelector('span').textContent = 'Page ' + page + ' of ' + last;
    pages.firstElementChild.disabled = page === 1;
    pages.lastElementChild.disabled = page === last;
    const params = Object.fromEntries(Object.entries({...query,edition:selection.edition,compare:selection.compare,page:page>1?page:null}).filter(([,v])=>v));
    const qs = new URLSearchParams(params).toString();
    history.replaceState(null,'',location.pathname+(qs?'?'+qs:''));
  }
  function refilter() {
    delete selection.record; delete selection.source;
    if (!selection.compare && (filters.q.value || filters.product.value)) genericFeature();
    else if (!selection.compare && current===manifest.edition) {
      feature.innerHTML=defaultFeature;bindDefaultFeature();
    }
    page=1; render();
  }
  filters.addEventListener('submit',event=>{
    event.preventDefault();
    refilter();
    total.focus();
    total.scrollIntoView({block:'start'});
  });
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
  render();
  filters.hidden=false;
  document.getElementById('register-text-entry').hidden=true;
}
export function deferRegisterSearch(connection, params) {
  const reduced = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
  return Boolean(reduced) && !['edition','compare','record','product','q','source','page'].some(key => params.has(key));
}

async function openRegister(focusSearch = false) {
  try {
    await start();
    if (focusSearch) document.querySelector('#filters input[type="search"]').focus();
  } catch {
    const note = document.querySelector('#result-count');
    note.textContent = 'Interactive search could not load. Browse the current edition below or download its CSV. ';
    note.append(anchor('Try loading the page again', location.href));
  }
}
if (typeof document !== 'undefined') {
  if (deferRegisterSearch(navigator.connection, new URLSearchParams(location.search))) {
    const browse = document.querySelector('#register-text-entry');
    const button = element('button', 'Load search and edition comparisons', 'pl-secondary');
    button.type = 'button';
    browse.after(button);
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.textContent = 'Loading search…';
      await openRegister(true);
      button.remove();
    }, {once:true});
  } else {
    openRegister();
  }
}
