export const sheetHeader = 'POWERLENS NIGERIA · SIX MONTHS AFTER THE RIBBON\nOloibiri solar mini-grid, Ogbia LGA, Bayelsa';
export const prompts = [
  'Access — active accounts on a dated register, divided into homes, businesses and public facilities. Date of first service to the clinic.',
  'Service — start/end date, hours observed, hours of usable supply, overnight interruptions. Check an operator log and a willing user’s account for the same interval.',
  'Price — receipt date, customer class, naira paid, kWh credited, separate fees and any clinic subsidy. Remove account, meter and personal details.',
  'Repairs — date and time reported, date and time service returned, ticket or redacted log reference. Avoid customer names and exact addresses.'
];
const roles = {operator:'Operator record',user:'Willing user',document:'Public document'};
const permissionLabels = {agreed:'Private note-taking agreed',declined:'Declined or withdrew'};
function dateValue(text) {
  if (!text) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw Error('Use a complete date.');
  const value = new Date(text + 'T12:00:00Z');
  if (!Number.isFinite(value.getTime()) || value.toISOString().slice(0,10) !== text) throw Error('Use a valid calendar date.');
  return text;
}
export function fieldSheet(record = {}) {
  const {role='operator', code='', site='', reviewDate='', from='', until='', permission='', notes='', words='', wordsAgreed=false} = record;
  if (!Object.hasOwn(roles,role)) throw Error('Select a valid source type.');
  const checkedDates=[reviewDate,from,until].map(dateValue);
  if (from && until && from > until) throw Error('The evidence period ends before it begins.');
  const privateSource = role !== 'document';
  if ((code && !/^[\p{L}\p{N} _.-]{1,32}$/u.test(code)) || notes.length > 5000 || words.length > 800) throw Error('Use a short case code and keep notes within the field limits.');
  if (permission && !Object.hasOwn(permissionLabels,permission)) throw Error('Select a valid permission.');
  if (privateSource && (notes.trim() || words.trim()) && permission !== 'agreed') throw Error('Obtain permission for private notes before recording interview evidence.');
  if (words.trim() && (role === 'document' || !wordsAgreed)) throw Error('Confirm permission for the exact anonymous words, or leave the quotation blank.');
  const blank = '________________________';
  return [
    sheetHeader, 'Private field worksheet · owner review required for publication', '',
    'Source: '+roles[role], 'Case code: '+(code.trim() || blank), 'Site or facility type: '+(site || blank),
    'Visit/review date: '+(checkedDates[0] || blank), 'Evidence period: '+(checkedDates[1] || blank)+' to '+(checkedDates[2] || blank), '',
    'Launch reference: 2 June 2020 public announcement. Six-month checkpoint: 2 December 2020. An REA programme update also gives 13 April 2020; request the signed handover.',
    '', 'What to check', ...prompts, '',
    'Permission to take private interview notes: '+(privateSource ? (permissionLabels[permission] || blank) : 'Public document'),
    'Observations and redacted evidence references:',notes.trim() || blank,'',
    'Exact wording cleared for anonymous publication:', wordsAgreed && words.trim() ? words.trim() : blank,'',
    'Owner review: verify dates, source and scope; seek operator response; recheck permission for each quote before publishing.'
  ].join('\n');
}
