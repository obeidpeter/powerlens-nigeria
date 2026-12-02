import {fieldSheet} from './ribbon-field-model.mjs';

const form = document.getElementById('ribbon-form');
const el = name => form.elements.namedItem(name);
const status = document.getElementById('ribbon-status');
const desk = document.getElementById('ribbon-private');
let role = el('role').value;
let permission = el('permission').value;

function gates() {
  const isDocument = role === 'document';
  el('permission').disabled = isDocument;
  el('notes').disabled = !isDocument && permission !== 'agreed';
  el('words').disabled = isDocument || permission !== 'agreed';
  el('wordsAgreed').disabled = el('words').disabled || !el('words').value.trim();
}
function clearContent() {
  el('notes').value = ''; el('words').value = ''; el('wordsAgreed').checked = false;
}
function read() {
  const values = Object.fromEntries(new FormData(form));
  values.wordsAgreed = el('wordsAgreed').checked && !el('wordsAgreed').disabled;
  return fieldSheet(values);
}
function prepare(action) {
  try {action(read());} catch (error) {status.textContent = error.message;}
}
el('role').addEventListener('change', () => {
  const eventRole = el('role').value;
  if (['code','site','from','until','notes','words','permission'].some(name => el(name).value)) {
    if (!window.confirm('Clear evidence and permission recorded for the previous source?')) {el('role').value = role;return;}
  }
  const visitDate = el('reviewDate').value;
  form.reset();
  el('reviewDate').value = visitDate;
  el('role').value = role = eventRole;
  el('permission').value = permission = '';
  clearContent();gates();status.textContent = '';
});
el('permission').addEventListener('change', () => {
  permission = el('permission').value;
  if (permission !== 'agreed') clearContent();
  gates();status.textContent = '';
});
el('words').addEventListener('input', () => {el('wordsAgreed').checked = false;gates();});
form.addEventListener('submit', event => {
  event.preventDefault();
  prepare(text => {
    const url = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = 'oloibiri-private-field-sheet.txt'; document.body.append(a); a.click();a.remove();setTimeout(() => URL.revokeObjectURL(url),30000);
    status.textContent = 'Private text file prepared.';
  });
});
function clearPaper() {
  document.getElementById('ribbon-paper')?.remove();
  document.body.classList.remove('ribbon-printing');
}
window.addEventListener('afterprint', clearPaper);
document.getElementById('ribbon-print').addEventListener('click', () => prepare(text => {
  clearPaper();
  const paper = document.createElement('pre');paper.id = 'ribbon-paper';paper.textContent = text;document.body.append(paper);
  document.body.classList.add('ribbon-printing');
  window.print();
  status.textContent = 'Field sheet prepared for printing.';
}));
gates();desk.hidden = false;
