import directory from './data/complaint-routes.mjs';
import {bandHours} from './service-bands.mjs';

// A reader's own record of when the light was on. It stays on the device until
// the reader copies, prints or downloads it.
export const storageKey = 'powerlens-supply-diary-v1';
export const format = 'powerlens-supply-diary-v1';
export const maxEntries = 6000;
export const states = Object.freeze({on:'Light on', off:'Light off', unknown:'Not recorded'});
const DAY = 1440;
const stampPattern = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

// Nigeria keeps West Africa Time (UTC+1) all year, so wall time needs no daylight rule.
export function lagosNow(now = new Date()) {
  return new Date(now.getTime() + 3600000).toISOString().slice(0,16);
}

function minuteOf(stamp) {
  if (typeof stamp !== 'string' || !stampPattern.test(stamp)) throw new Error('Enter a valid date and time.');
  const value = Date.parse(stamp + ':00Z');
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0,16) !== stamp) throw new Error('Enter a valid date and time.');
  return value / 60000;
}

function dayOf(date) {
  if (typeof date !== 'string' || !datePattern.test(date)) throw new Error('Enter a valid date.');
  const value = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0,10) !== date) throw new Error('Enter a valid date.');
  return value / 86400000;
}

const dateOfDay = day => new Date(day * 86400000).toISOString().slice(0,10);

export function newDiary() {
  return {format, band:'', state:'', supplier:'', entries:[]};
}

function checkEntry(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(raw.id)) {
    throw new Error('This diary contains an entry that cannot be read.');
  }
  if (raw.kind === 'total') {
    dayOf(raw.date);
    if (typeof raw.hours !== 'number' || !Number.isFinite(raw.hours) || raw.hours < 0 || raw.hours > 24) {
      throw new Error('Enter the hours of light for that day as a number from 0 to 24.');
    }
    return {id:raw.id, kind:'total', date:raw.date, hours:Math.round(raw.hours * 60) / 60};
  }
  if (!Object.hasOwn(states,raw.kind)) throw new Error('Choose whether the light was on or off.');
  minuteOf(raw.at);
  return {id:raw.id, kind:raw.kind, at:raw.at};
}

// Returns a clean copy or throws. Unknown fields are dropped so a backup cannot carry extra data.
export function checkDiary(raw) {
  if (!raw || raw.format !== format || !Array.isArray(raw.entries)) throw new Error('Choose a PowerLens supply diary backup.');
  if (raw.entries.length > maxEntries) throw new Error('This diary is too large to open. Use at most ' + maxEntries.toLocaleString('en-NG') + ' entries.');
  const diary = newDiary();
  for (const key of ['band','state','supplier']) {
    if (raw[key] !== undefined && (typeof raw[key] !== 'string' || raw[key].length > 50)) throw new Error('This diary could not be read.');
    diary[key] = raw[key] || '';
  }
  if (diary.band && !Object.hasOwn(bandHours,diary.band)) throw new Error('Choose a service band from A to E.');
  if (diary.state && !Object.hasOwn(directory.states,diary.state)) throw new Error('Choose a state in the directory.');
  const place = directory.states[diary.state];
  if (diary.supplier && !(place && (place.suppliers.includes(diary.supplier) || diary.supplier === 'other'))) {
    throw new Error('Choose the supplier on your bill for that place.');
  }
  const ids = new Set(), times = new Set(), dates = new Set();
  for (const item of raw.entries) {
    const entry = checkEntry(item);
    const slot = entry.kind === 'total' ? dates : times, key = entry.kind === 'total' ? entry.date : entry.at;
    if (ids.has(entry.id) || slot.has(key)) throw new Error('This diary contains two entries for the same moment or day.');
    ids.add(entry.id);
    slot.add(key);
    diary.entries.push(entry);
  }
  return diary;
}

export const changes = diary => diary.entries.filter(entry => entry.kind !== 'total').sort((a,b) => a.at.localeCompare(b.at));
export const totals = diary => diary.entries.filter(entry => entry.kind === 'total').sort((a,b) => a.date.localeCompare(b.date));

function nextId(diary) {
  const used = new Set(diary.entries.map(entry => entry.id));
  let n = diary.entries.length + 1;
  while (used.has('e' + n)) n++;
  return 'e' + n;
}

// A change says what the supply was from that minute until the next entry.
// Logging the same state again confirms that nothing changed in between.
export function addChange(diary, kind, at, now = lagosNow()) {
  if (!Object.hasOwn(states,kind)) throw new Error('Choose whether the light was on or off.');
  if (minuteOf(at) > minuteOf(now) + 1) throw new Error('That time is in the future. Enter a time that has passed.');
  const entries = diary.entries.filter(entry => entry.kind === 'total' || entry.at !== at);
  if (entries.length >= maxEntries) throw new Error('This diary is full. Download it, then delete older entries.');
  return checkDiary({...diary, entries:[...entries, {id:nextId(diary), kind, at}]});
}

// A day total entered from memory replaces the timeline for that date.
export function setTotal(diary, date, hours, now = lagosNow()) {
  if (dayOf(date) > dayOf(now.slice(0,10))) throw new Error('That day has not happened yet.');
  const value = typeof hours === 'number' ? hours : Number(String(hours).trim());
  if (String(hours).trim() === '' || !Number.isFinite(value) || value < 0 || value > 24) {
    throw new Error('Enter the hours of light for that day as a number from 0 to 24.');
  }
  const entries = diary.entries.filter(entry => entry.kind !== 'total' || entry.date !== date);
  if (entries.length >= maxEntries) throw new Error('This diary is full. Download it, then delete older entries.');
  return checkDiary({...diary, entries:[...entries, {id:nextId(diary), kind:'total', date, hours:value}]});
}

export function removeEntry(diary, id) {
  return {...diary, entries:diary.entries.filter(entry => entry.id !== id)};
}

export function currentState(diary) {
  const last = changes(diary).at(-1);
  return last ? {kind:last.kind, since:sinceOf(diary), confirmed:last.at} : null;
}

// The start of the run of entries that share the latest state.
function sinceOf(diary) {
  const list = changes(diary);
  let index = list.length - 1;
  while (index > 0 && list[index - 1].kind === list[index].kind) index--;
  return list[index].at;
}

// One row per calendar day the diary touches. Time before the first entry and
// after the latest one is not recorded, so it never counts as light or as an outage.
export function daySummaries(diary) {
  const list = changes(diary), days = new Map();
  const row = day => {
    if (!days.has(day)) days.set(day,{date:dateOfDay(day), on:0, off:0, basis:'timeline'});
    return days.get(day);
  };
  for (let i = 0; i < list.length; i++) {
    const start = minuteOf(list[i].at);
    row(Math.floor(start / DAY));
    if (i === list.length - 1) break;
    const end = minuteOf(list[i + 1].at), state = list[i].kind;
    for (let day = Math.floor(start / DAY); day * DAY < end; day++) {
      const minutes = Math.min(end,(day + 1) * DAY) - Math.max(start,day * DAY);
      const target = row(day);
      if (state !== 'unknown' && minutes > 0) target[state] += minutes;
    }
  }
  for (const entry of totals(diary)) {
    const minutes = Math.round(entry.hours * 60);
    days.set(dayOf(entry.date),{date:entry.date, on:minutes, off:DAY - minutes, basis:'total'});
  }
  return [...days.entries()].sort((a,b) => a[0] - b[0]).map(([,item]) => {
    const recorded = item.on + item.off;
    return {...item, recorded, unknown:DAY - recorded, complete:recorded === DAY, hours:item.on / 60};
  });
}

const mean = rows => rows.reduce((sum,row) => sum + row.hours,0) / rows.length;

// The reader's record set against the band minimum. Only fully recorded days are averaged.
export function review(diary) {
  const days = daySummaries(diary), complete = days.filter(day => day.complete);
  const minimum = bandHours[diary.band] ?? null;
  const result = {band:diary.band, minimum, days, counted:complete.length, week:null, months:[], below:null, run:null, status:'empty'};
  if (!days.length) return result;
  result.status = 'collecting';
  const months = new Map();
  for (const day of complete) {
    const key = day.date.slice(0,7);
    months.set(key,[...(months.get(key) || []), day]);
  }
  result.months = [...months.entries()].map(([month,rows]) => ({month, counted:rows.length, average:mean(rows)}));
  if (!complete.length) return result;
  const last = dayOf(complete.at(-1).date);
  const window = complete.filter(day => dayOf(day.date) > last - 7);
  const week = {from:window[0].date, until:dateOfDay(last), counted:window.length, average:mean(window)};
  result.week = week;
  if (minimum === null) return result;
  week.shortfall = Math.max(0,minimum - week.average);
  result.below = complete.filter(day => day.hours < minimum).length;
  // Runs count neighbouring calendar days only. A gap in the record ends a run.
  let longest = {length:0}, current = {length:0}, previous = null;
  for (const day of complete) {
    const index = dayOf(day.date);
    if (day.hours < minimum) {
      current = previous === index - 1 && current.length ? {length:current.length + 1, from:current.from, until:day.date} : {length:1, from:day.date, until:day.date};
      if (current.length > longest.length) longest = current;
    } else current = {length:0};
    previous = index;
  }
  result.run = {longest, current};
  result.status = week.counted < 3 ? 'collecting' : week.average < minimum ? 'short' : 'meets';
  return result;
}

export function hoursText(hours) {
  const minutes = Math.round(hours * 60), whole = Math.floor(minutes / 60), rest = minutes % 60;
  return rest ? whole + ' h ' + rest + ' min' : whole + ' h';
}

const longDate = new Intl.DateTimeFormat('en-GB',{day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
export const dateText = date => longDate.format(new Date(date + 'T00:00:00Z'));
const dayCount = n => n + (n === 1 ? ' day' : ' days');

export function verdict(result) {
  if (result.status === 'empty') return 'No entries yet. Record the next time the light comes on or goes off.';
  if (!result.week) return 'Keep recording. A day counts once the diary covers it from midnight to midnight.';
  const basis = 'Average over ' + dayCount(result.week.counted) + ' fully recorded, ' + dateText(result.week.from) + ' to ' + dateText(result.week.until) + ': ' + hoursText(result.week.average) + ' of light a day.';
  if (result.minimum === null) return basis + ' Choose your band to compare this with its minimum.';
  if (result.status === 'collecting') return basis + ' Band ' + result.band + ' commits at least ' + result.minimum + ' hours. Record at least three full days before relying on the average.';
  if (result.status === 'meets') return basis + ' That meets the ' + result.minimum + '-hour minimum for Band ' + result.band + '.';
  return basis + ' Band ' + result.band + ' commits at least ' + result.minimum + ' hours, so this record is ' + hoursText(result.week.shortfall) + ' a day short.';
}

function names(diary) {
  const place = directory.states[diary.state];
  const supplier = diary.supplier && diary.supplier !== 'other' ? directory.suppliers[diary.supplier]?.label : '';
  return {place:place?.name || '', supplier:supplier || ''};
}

// The message a reader can copy, print or send. It carries the figures and no account details.
export function recordText(diary, prepared = lagosNow().slice(0,10)) {
  const result = review(diary), {place,supplier} = names(diary);
  const lines = ['PowerLens Nigeria | Supply-hours record','Prepared ' + dateText(prepared),'',
    'Place: ' + (place || 'Not recorded'),'Supplier on bill: ' + (supplier || 'Not recorded'),
    'Service band on bill: ' + (diary.band ? 'Band ' + diary.band + ' (at least ' + result.minimum + ' hours a day)' : 'Not recorded'),'',verdict(result)];
  if (result.run?.longest.length > 1) {
    lines.push('Longest run below the minimum: ' + dayCount(result.run.longest.length) + ', ' + dateText(result.run.longest.from) + ' to ' + dateText(result.run.longest.until) + '.');
  }
  if (result.below !== null && result.counted) lines.push(dayCount(result.below) + ' of ' + result.counted + ' fully recorded were below the minimum.');
  lines.push('','Day by day');
  for (const day of result.days) {
    const note = day.basis === 'total' ? 'total entered from memory' : day.complete ? 'recorded all day' : hoursText(day.recorded / 60) + ' of the day recorded';
    lines.push(day.date + ' · ' + hoursText(day.hours) + ' of light · ' + note);
  }
  lines.push('','This is one customer’s record at one address. The distributor measures a feeder’s average over a month.');
  return lines.join('\n');
}

// The question handed to the complaint record. Returns '' until the record shows a shortfall.
export function complaintQuestion(diary) {
  const result = review(diary), {place,supplier} = names(diary);
  if (result.status !== 'short') return '';
  const lines = ['My bill places me on Band ' + result.band + (supplier ? ' with ' + supplier : '') + (place ? ' in ' + place : '') + '.',
    'My own record from ' + dateText(result.week.from) + ' to ' + dateText(result.week.until) + ' shows an average of ' + hoursText(result.week.average) +
      ' of supply a day over ' + dayCount(result.week.counted) + ', against the ' + result.minimum + ' hours committed for Band ' + result.band + '.'];
  if (result.run.longest.length > 1) {
    lines.push('Supply was below ' + result.minimum + ' hours on ' + result.run.longest.length + ' days in a row, ' + dateText(result.run.longest.from) + ' to ' + dateText(result.run.longest.until) + '.');
  }
  lines.push('Please confirm the feeder my account is on, the band it is billed at and the average daily hours of supply you recorded on that feeder for these dates. ' +
    'If the feeder did not meet its band, please tell me what adjustment applies to my account and when the band will be reviewed.');
  return lines.join(' ');
}

export function toCSV(diary) {
  const rows = [['date','hours_with_light','hours_without_light','hours_not_recorded','basis']];
  for (const day of daySummaries(diary)) {
    rows.push([day.date,(day.on / 60).toFixed(2),(day.off / 60).toFixed(2),(day.unknown / 60).toFixed(2),day.basis === 'total' ? 'day total entered' : 'timeline']);
  }
  return rows.map(row => row.join(',')).join('\n') + '\n';
}

export function exportDiary(diary) {
  return JSON.stringify(checkDiary(diary),null,1) + '\n';
}

export function importDiary(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Choose a PowerLens supply diary backup.'); }
  return checkDiary(data);
}

export function saveDiary(storage, diary) {
  storage.setItem(storageKey,JSON.stringify(checkDiary(diary)));
}

export function loadDiary(storage) {
  const raw = storage.getItem(storageKey);
  return raw === null ? newDiary() : checkDiary(JSON.parse(raw));
}

// A constructed fortnight for trying the diary. It is never saved.
export function exampleDiary() {
  let diary = {...newDiary(), band:'A', state:'fct', supplier:'abuja'};
  const pattern = [['05:10','13:40','18:20','23:30'],['04:30','12:10','17:45','23:50'],['06:00','11:30','19:10','23:15'],
    ['00:40','14:20','18:00','23:55'],['05:20','10:50','20:05','23:40'],['03:50','13:10','17:30','22:45'],['05:00','12:40','18:50','23:20']];
  const first = dayOf('2026-11-02');
  diary = checkDiary({...diary, entries:[{id:'x0', kind:'off', at:'2026-11-01T22:30'}]});
  let n = 1;
  for (let d = 0; d < 9; d++) {
    const date = dateOfDay(first + d);
    pattern[d % pattern.length].forEach((time,index) => {
      diary.entries.push({id:'x' + n++, kind:index % 2 ? 'off' : 'on', at:date + 'T' + time});
    });
  }
  return checkDiary(diary);
}

// Automatic Band A 7-consecutive-day downgrade trigger and Order NERC/2023/003 90% monthly compliance detector.
function daysInCalendarMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function complianceTriggers(result) {
  if (!result || result.minimum === null || !result.counted) {
    return {bandADowngrade: null, monthlyCompliance: [], anyTriggered: false};
  }
  let bandADowngrade = null;
  if (result.band === 'A' && result.run) {
    const longest = result.run.longest;
    const current = result.run.current;
    const triggered = longest.length >= 7;
    bandADowngrade = {
      triggered,
      longestDays: longest.length,
      currentDays: current.length,
      from: longest.from || '',
      until: longest.until || '',
      headline: triggered
        ? 'Band A 7-consecutive-day downgrade threshold reached (' + longest.length + ' straight days below 20 h)'
        : current.length > 0
          ? 'Band A shortfall watch: ' + current.length + ' of 7 consecutive days below 20 h'
          : 'No active Band A downgrade streak',
      detail: triggered
        ? 'Your diary records ' + longest.length + ' consecutive full days below 20 hours (' + dateText(longest.from) + ' to ' + dateText(longest.until)
          + '). Under NERC Band A service rules, a feeder failing to meet 20 hours/day for 7 consecutive days must be downgraded to the band matching its actual supply.'
        : current.length > 0
          ? 'Your current run below 20 hours is ' + current.length + ' consecutive day' + (current.length === 1 ? '' : 's') + '. Keep logging daily: 7 consecutive days below 20 hours triggers mandatory feeder downgrade under NERC Band A rules.'
          : 'Your latest full day met Band A’s 20-hour minimum.',
    };
  }

  const eligibleForCompensation = ['A', 'B', 'C', 'D'].includes(result.band);
  const monthlyCompliance = (result.months || []).map(row => {
    const totalDays = daysInCalendarMonth(row.month);
    const pctOfMinimum = Math.round((row.average / result.minimum) * 1000) / 10;
    const thresholdHours = Math.round(result.minimum * 0.9 * 100) / 100;
    const below90 = eligibleForCompensation && row.average < thresholdHours;
    return {
      month: row.month,
      counted: row.counted,
      daysInMonth: totalDays,
      average: row.average,
      minimum: result.minimum,
      thresholdHours,
      pctOfMinimum,
      below90,
      sufficient: row.counted >= 7,
      status: !eligibleForCompensation
        ? 'band-e'
        : below90
          ? (row.counted >= 7 ? 'below-90' : 'below-90-early')
          : 'meets-90',
    };
  });

  const anyTriggered = Boolean(bandADowngrade?.triggered || monthlyCompliance.some(m => m.below90 && m.sufficient));
  return {bandADowngrade, monthlyCompliance, anyTriggered};
}

export function triggerComplaintQuestion(diary) {
  const base = complaintQuestion(diary);
  if (!base) return '';
  const result = review(diary);
  const triggers = complianceTriggers(result);
  const extras = [];
  if (triggers.bandADowngrade?.triggered) {
    extras.push('Because my record shows ' + triggers.bandADowngrade.longestDays + ' consecutive days below 20 hours ('
      + dateText(triggers.bandADowngrade.from) + ' to ' + dateText(triggers.bandADowngrade.until)
      + '), please confirm whether this feeder has been reported to NERC and downgraded from Band A under NERC’s 7-consecutive-day Band A service rule.');
  }
  const breached = triggers.monthlyCompliance.filter(m => m.below90 && m.sufficient);
  if (breached.length) {
    const latest = breached.at(-1);
    extras.push('For ' + latest.month + ', my ' + latest.counted + '-day average of ' + hoursText(latest.average)
      + ' is ' + latest.pctOfMinimum.toFixed(1) + '% of Band ' + result.band + '’s ' + result.minimum
      + '-hour minimum (below the 90% threshold of ' + hoursText(latest.thresholdHours)
      + ' under Order NERC/2023/003). Please confirm what tariff compensation or credit adjustment applies.');
  }
  return extras.length ? base + ' ' + extras.join(' ') : base;
}
