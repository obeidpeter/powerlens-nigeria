const readerCollection = 'Electricity evidence';
const projectCollection = 'Project materials';
export const pageSize = 12;
const preferredTypes = new Set(['State profile', 'Calculator', 'Lesson', 'Commitment']);
const normalise = (value) => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const unique = (items) => [...new Set(items.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));

// A distributor's territory can cross state lines. Keep that filter distinct from host-state records.
export function geographicAreas(scope, stateNames, title='') {
  if (!scope) return ['Unspecified'];
  const area = normalise(scope);
  if ((/\b(disco|discos|aedc)\b/.test(area) || area === 'aba ring fenced area') && !area.startsWith('nigeria')) return ['Nigeria','Distribution service areas'];
  const states = stateNames.filter(name => (' ' + area + ' ').includes(' ' + normalise(name) + ' '));
  if (/\b(fct|abuja)\b/.test(area) && !states.includes('Federal Capital Territory')) states.push('Federal Capital Territory');
  const everywhere = /(?:all|36) states and fct|37 (?:nigerian )?jurisdictions/.test(area);
  if (everywhere) return ['Nigeria'];
  if (states.length) return ['Nigeria', ...states];
  if (/\b(nigeria|nigerian|nerc|federation|states|jurisdictions)\b/.test(area)) return ['Nigeria'];
  if (area === 'philippines or india as named') return ['International', ...['Philippines','India'].filter(country=>normalise(title).includes(normalise(country)))];
  for (const country of ['Australia','Bangladesh','Ghana','India','Kenya','Morocco','Philippines','Rwanda','Vietnam','United States']) {
    if (area.startsWith(normalise(country))) return ['International', country];
  }
  if (area.startsWith('us background')) return ['International', 'United States'];
  if (/\b(international|global)\b/.test(area)) return ['International'];
  if (area === 'general') return ['General'];
  return ['Other documented areas'];
}

export function prepareRecords(records) {
  const states = unique(records.filter(item => item.type === 'State profile').map(item => item.geography));
  return records.map(item => {
    const title = normalise(item.title);
    const aliases = (item.aliases || []).map(normalise);
    const haystack = normalise([item.title, ...aliases, item.description, item.topic, item.organisation,
      item.geography, item.type, item.period, item.date].filter(Boolean).join(' '));
    return {...item, titleKey:title, aliasKeys:aliases, haystack, areas:geographicAreas(item.geography,states,item.title),
      year:String(item.date || '').match(/(?:19|20)\d{2}/)?.[0] || ''};
  });
}

function relevance(record, query, words) {
  if (!query) return 1;
  if (record.titleKey === query || record.aliasKeys.includes(query)) return 500;
  if (!words.every(word => record.haystack.includes(word))) return 0;
  let score = preferredTypes.has(record.type) ? 5 : 0;
  if (record.titleKey.includes(query)) score += 65;
  if (record.aliasKeys.some(term => term.includes(query))) score += 40;
  for (const word of words) if (record.titleKey.includes(word)) score += 8;
  return 1 + score;
}

export function findRecords(records, filters = {}) {
  const query = normalise(filters.q);
  const terms = query ? query.split(' ') : [];
  const collection = filters.collection ?? readerCollection;
  return records.filter(row =>
    (!collection || row.collection === collection) &&
    (!filters.topic || row.topic === filters.topic) &&
    (!filters.publisher || row.organisation === filters.publisher) &&
    (!filters.year || row.year === filters.year) &&
    (!filters.area || row.areas.includes(filters.area)) &&
    (!filters.type || row.type === filters.type)
  ).map(item => ({item, score:relevance(item, query, terms)}))
   .filter(hit => hit.score > 0)
   .sort((a,b) => b.score-a.score)
   .map(hit => hit.item);
}

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function makeCard(record) {
  const card = element('article','','pl-entry');
  const heading = element('h3');
  const link = element('a',record.title);
  link.href = /^(?:https?:\/\/|\/(?!\/))/.test(record.url) ? record.url : '/reports/';
  heading.append(link);
  card.append(element('span',[record.type,record.topic].filter(Boolean).join(' · '),'pl-cap'),heading);
  if (record.description) card.append(element('p',record.description));
  const dateLabel = record.type === 'Source publication' ? 'Publication' : 'Edition';
  const metadata = [record.organisation, record.date && (dateLabel+' '+record.date),
    record.period && ('Reporting period: '+record.period), record.geography && ('Coverage: '+record.geography)];
  card.append(element('p',metadata.filter(Boolean).join(' · '),'pl-source'));
  return card;
}

async function mount() {
  const controls = document.getElementById('controls');
  const results = document.getElementById('results');
  try {
    const response = await fetch('/data/catalogue.json');
    if (!response.ok) throw Error('Catalogue unavailable');
    const records = prepareRecords((await response.json()).records);
    const address = new URL(location.href);
    const fields = {};
    const form = element('form','','library-form');
    const searchRow = element('div','','library-searchrow');
    const searchLabel = element('label','Find evidence or a tool');
    const search = element('input');
    search.type = 'search'; search.name = 'q'; search.placeholder = 'Try Abuja, grid collapse or SME calculator';
    search.value = address.searchParams.get('q') || '';
    searchLabel.append(search); searchRow.append(searchLabel); fields.q = search;
    const reset = element('button','Reset','pl-secondary');
    reset.type = 'button'; searchRow.append(reset); form.append(searchRow);
    const details = element('details','','library-filters'); const summary = element('summary','Filter results');
    details.append(summary);
    const more = element('div','','pl-controls'); details.append(more); form.append(details);
    const choices = [
      ['collection','Collection',null,[readerCollection,projectCollection,'All collections']],
      ['topic','Topic','All topics',unique(records.map(r=>r.topic))],
      ['publisher','Publisher','All publishers',unique(records.map(r=>r.organisation))],
      ['year','Publication or edition year','All years',unique(records.map(r=>r.year)).reverse()],
      ['area','Geographic area','All areas',unique(records.flatMap(r=>r.areas))],
      ['type','Record type','All types',unique(records.map(r=>r.type))]
    ];
    for (const [name,title,all,values] of choices) {
      const label = element('label',title); const select = element('select');
      select.name = name;
      if (all) select.add(new Option(all,''));
      for (const value of values) select.add(new Option(value,value));
      const initial=address.searchParams.get(name);
      if (initial && Array.from(select.options).some(opt => opt.value === initial)) select.value=initial;
      fields[name] = select; label.append(select); more.append(label);
    }
    if (choices.some(([name])=>address.searchParams.has(name))) details.open=true;
    controls.replaceChildren(form);
    const status = element('p','','pl-count');
    status.setAttribute('role','status');status.tabIndex=-1;
    const grid = element('div','','pl-grid');
    const pages = element('nav','','library-pages'); pages.setAttribute('aria-label','Catalogue pages');
    results.replaceChildren(status,grid,pages);
    let page = Math.max(1,Number.parseInt(address.searchParams.get('page'),10)||1);

    function refresh(moveFocus=false) {
      const filters = Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value]));
      if (filters.collection === 'All collections') filters.collection='';
      const matches = findRecords(records,filters);
      const pageCount = Math.max(1,Math.ceil(matches.length/pageSize));
      page = Math.min(page,pageCount);
      const start = (page-1)*pageSize;
      status.textContent = matches.length
        ? (start+1)+'–'+Math.min(start+pageSize,matches.length)+' of '+matches.length+' records · '+fields.collection.value
        : 'No matching records. Try another term or reset the filters.';
      grid.replaceChildren(...matches.slice(start,start+pageSize).map(makeCard));
      pages.replaceChildren();
      if (pageCount>1) {
        for (const [title,step] of [['Previous',-1],['Next',1]]) {
          if (step===1) pages.append(element('span','Page '+page+' of '+pageCount));
          const button=element('button',title,'pl-secondary');
          button.type='button'; button.disabled=page+step<1 || page+step>pageCount;
          button.addEventListener('click',()=>{page+=step;refresh(true);}); pages.append(button);
        }
      }
      const next=new URL(location.href);
      for (const [key,field] of Object.entries(fields)) {
        if (field.value && !(key==='collection' && field.value===readerCollection)) next.searchParams.set(key,field.value);
        else next.searchParams.delete(key);
      }
      if (page>1) next.searchParams.set('page',String(page)); else next.searchParams.delete('page');
      if (location.href!==next.href) history.replaceState(null,'',next.href);
      if (moveFocus) { status.focus();status.scrollIntoView({block:'start'}); }
    }
    form.addEventListener('input',()=>{page=1;refresh();});
    form.addEventListener('submit',e=>{e.preventDefault();page=1;refresh(true);});
    reset.addEventListener('click',()=>{for(const input of Object.values(fields)) input.value='';
      fields.collection.value=readerCollection;page=1;refresh();search.focus();});
    refresh();
  } catch {
    const link=element('a','Open the research editions');link.href='/reports/';
    results.replaceChildren(element('p','The catalogue could not be loaded.'),link);
  } finally {
    results.setAttribute('aria-busy','false');
  }
}
if (typeof document!=='undefined' && document.body.dataset.page==='library') mount();
