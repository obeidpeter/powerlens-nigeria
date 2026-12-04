// Zero-dependency RFC 5545 (.ics) calendar reminder generator for PowerLens Nigeria statutory deadlines.
// Produces all-day (VALUE=DATE) events with 09:00 local reminders so Android, iOS, Outlook and Google Calendar
// alert consumers without requiring accounts, push servers or PII.

function escIcs(text) {
  return String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldLine(line) {
  const parts = [];
  let rest = String(line);
  while (rest.length > 73) {
    parts.push(rest.slice(0, 73));
    rest = ' ' + rest.slice(73);
  }
  parts.push(rest);
  return parts.join('\r\n');
}

function nextIsoDay(isoDate) {
  const d = new Date(isoDate + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function compactDate(isoDate) {
  return String(isoDate).replaceAll('-', '');
}

function utcStamp(now = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return now.getUTCFullYear()
    + pad(now.getUTCMonth() + 1)
    + pad(now.getUTCDate()) + 'T'
    + pad(now.getUTCHours())
    + pad(now.getUTCMinutes())
    + pad(now.getUTCSeconds()) + 'Z';
}

export function buildCalendarIcs(events, {calendarName = 'PowerLens Nigeria Deadlines', now = new Date()} = {}) {
  const valid = (Array.isArray(events) ? events : []).filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.summary);
  if (!valid.length) throw new Error('At least one dated deadline is required to create a calendar reminder.');
  const stamp = utcStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PowerLens Nigeria//Statutory Deadlines//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:' + escIcs(calendarName),
  ];
  for (let i = 0; i < valid.length; i++) {
    const ev = valid[i];
    const uid = (ev.uid || ('powerlens-' + compactDate(ev.date) + '-' + (i + 1))).replace(/[^a-zA-Z0-9._-]/g, '-') + '@powerlens.ng';
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + uid,
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + compactDate(ev.date),
      'DTEND;VALUE=DATE:' + compactDate(nextIsoDay(ev.date)),
      'SUMMARY:' + escIcs(ev.summary),
      ...(ev.description ? ['DESCRIPTION:' + escIcs(ev.description)] : []),
      ...(ev.url ? ['URL:' + String(ev.url)] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:PT9H',
      'DESCRIPTION:' + escIcs(ev.summary),
      'END:VALARM',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function downloadCalendarIcs(icsText, filename = 'powerlens-deadlines.ics') {
  const blob = new Blob([icsText], {type: 'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
