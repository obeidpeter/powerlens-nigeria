// Case codes and local wall times keep participant names and locations out of exports.
export const cases = ['A', 'B', 'C'];
export const labels = {
  grid_off: 'Grid went off', grid_on: 'Grid returned', backup_on: 'Backup started',
  backup_off: 'Backup stopped', work_paused: 'Work paused', work_resumed: 'Work resumed',
  sale_delayed: 'Sale delayed', sale_completed: 'Delayed sale completed', sale_abandoned: 'Sale abandoned',
  spending: 'Backup spending'
};
const format = 'powerlens-gudu-week-v1';
const dayspan = 86400000;
function dayNumber(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Choose a valid start date.');
  const time = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== date) throw Error('Choose a valid date.');
  return time;
}
export function dates(start) {
  const first = dayNumber(start);
  return Array.from({length:7}, (_,i)=>new Date(first+i*dayspan).toISOString().slice(0,10));
}
export function lagosTime(now = new Date()) {
  return new Date(now.getTime()+3600000).toISOString().slice(0,16);
}
export function newWeek(start) {
  dates(start);
  return {format,start,entries:[],voices:{}};
}
export function ordered(entries) {
  return [...entries].sort((a,b)=>a.at.localeCompare(b.at));
}
const keysFor = kind => kind === 'spending' ? ['amount','basis'] :
  kind === 'sale_completed' || kind === 'sale_abandoned' ? ['ref'] : [];
function validEntry(e, daySet) {
  if (!e || typeof e !== 'object' || !cases.includes(e.case) || !Object.hasOwn(labels,e.kind) ||
    typeof e.id !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(e.id) ||
    typeof e.at !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(e.at) ||
    !daySet.has(e.at.slice(0,10))) throw Error('Each entry needs a case and a time inside its seven-day week.');
  if (Object.keys(e).some(k=>!['id','at','case','kind',...keysFor(e.kind)].includes(k))) throw Error('An entry contains unsupported fields.');
  if (e.kind === 'spending' && (!Number.isFinite(e.amount) || e.amount <= 0 || e.amount > 100000000 || !['receipt','estimate'].includes(e.basis))) throw Error('Enter a positive backup cost and select receipt or estimate.');
  if (e.kind === 'sale_completed' && !e.ref) throw Error('Select the delayed sale being completed.');
  if (e.ref !== undefined && (typeof e.ref !== 'string' || !e.ref.length)) throw Error('Choose a valid delayed sale.');
  return Object.fromEntries(['id','at','case','kind',...keysFor(e.kind)].filter(k=>e[k] !== undefined).map(k=>[k,e[k]]));
}
export function validatedEntries(entries,start) {
  if (!Array.isArray(entries) || entries.length > 3500) throw Error('Use a diary with at most 3,500 entries.');
  const daySet=new Set(dates(start)), ids=new Set(), pending=new Map();
  const checked=ordered(entries.map(e=>validEntry(e,daySet)));
  for (const e of checked) {
    if (ids.has(e.id)) throw Error('This diary contains duplicate entry IDs.');
    ids.add(e.id);
    if (e.kind === 'sale_delayed') pending.set(e.id,e.case);
    if (e.ref) {
      if (pending.get(e.ref)!==e.case) throw Error('The selected delayed sale has already been resolved or is outside this case and time.');
      pending.delete(e.ref);
    }
  }
  return checked;
}
export function exportWeek(week) {
  return {format,start:week.start,entries:validatedEntries(week.entries,week.start)};
}
export function importWeek(data) {
  if (!data || data.format!==format || Object.keys(data).some(k=>!['format','start','entries'].includes(k))) throw Error('Choose a PowerLens Gudu diary JSON export.');
  return {...newWeek(data.start),entries:validatedEntries(data.entries,data.start)};
}
export function mergeEntries(week, additions) {
  const all=new Map(week.entries.map(e=>[e.id,e]));
  for (const e of additions) {
    const old=all.get(e.id);
    if (old && JSON.stringify(old)!==JSON.stringify(e)) throw Error('An imported entry conflicts with an existing entry. Your current week was kept.');
    if (!old) all.set(e.id,e);
  }
  return {...week,entries:validatedEntries([...all.values()],week.start)};
}
export function openSales(entries,caseId,at) {
  const open=new Map();
  for (const e of ordered(entries.filter(e=>e.case===caseId && e.at<=at))) {
    if (e.kind==='sale_delayed') open.set(e.id,e);
    if (e.ref) open.delete(e.ref);
  }
  const closed=new Set(entries.filter(e=>e.ref).map(e=>e.ref));
  return [...open.values()].filter(e=>!closed.has(e.id));
}
export function daySummary(entries) {
  let outageMinutes=0, began=null, spans=0;
  let completed=0,abandoned=0,spending=0;
  for (const e of ordered(entries)) {
    const minute=Number(e.at.slice(11,13))*60+Number(e.at.slice(14));
    if (e.kind==='grid_off' && began===null) began=minute;
    if (e.kind==='grid_on' && began!==null) { outageMinutes+=minute-began; spans++; began=null; }
    if (e.kind==='sale_completed') completed++;
    if (e.kind==='sale_abandoned') abandoned++;
    if (e.kind==='spending') spending+=e.amount;
  }
  return {outageMinutes,spans,incomplete:began!==null,completed,abandoned,spending};
}
// Constructed examples for learning the diary. They never enter device records or exports.
export function exampleWeek() {
  const w=newWeek('2026-02-02');
  for (const [d,date] of dates(w.start).entries()) {
    for (const [i,code] of cases.entries()) {
      const id='example-'+code+d;
      if ((d+i)%4===3) continue;
      const hour=String(9+i).padStart(2,'0');
      const push=(kind,time,extras={})=>w.entries.push({id:id+'-'+kind.replaceAll('_','-'),case:code,kind,at:date+'T'+time,...extras});
      push('grid_off',hour+':10'); push('work_paused',hour+':15'); push('sale_delayed',hour+':20');
      if (i!==1) { push('backup_on',hour+':35'); push('work_resumed',hour+':40'); }
      push('grid_on',String(13+(d%3)).padStart(2,'0')+':05');
      if (i!==1) push('backup_off','16:00'); else push('work_resumed','16:00');
      push((d+i)%3?'sale_completed':'sale_abandoned','16:30',{ref:id+'-sale-delayed'});
      if (i===0 && d%2===0) push('spending','17:00',{amount:3200+d*100,basis:'estimate'});
    }
  }
  return w;
}

// This is a separate, editor-published manifest. Private JSON backups cannot opt into it.
export function readFieldReport(data) {
  if (data?.format!=='powerlens-gudu-fieldweek-v1') throw Error('Unrecognised fieldwork edition.');
  if (data.status==='awaiting-fieldwork') return null;
  if (data.status!=='published' || data.reviewed!==true || !Array.isArray(data.cases) || !data.cases.length ||
      data.cases.length>cases.length) throw Error('Fieldwork approval is incomplete.');
  const w=newWeek(data.start), approvedCases=[];
  for(const item of data.cases) {
    if (!cases.includes(item.code) || approvedCases.includes(item.code) || item.consentToPublishEntries!==true ||
       !Array.isArray(item.entries) || !item.entries.length || item.entries.some(e=>e.case!==item.code)) throw Error('A fieldwork case lacks approved diary entries.');
    approvedCases.push(item.code);
    w.entries.push(...item.entries);
    if (item.audio) {
      const {src,text,consentToPublishAudio}=item.audio;
      if(consentToPublishAudio!==true || typeof src!=='string' ||
        !/^\/media\/gudu\/[a-zA-Z0-9_-]+\.(?:mp3|m4a|ogg|wav)$/.test(src) ||
        typeof text!=='string' || !text.trim() || text.length>5000) throw Error('A published sound account needs consent, an audio file and a transcript.');
      w.voices[item.code]={src,text:text.trim()};
    }
  }
  return {...w,entries:validatedEntries(w.entries,w.start),approvedCases};
}
