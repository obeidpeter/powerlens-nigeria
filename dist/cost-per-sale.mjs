import {calculate, examples, money, readPlanner, resultLines, trades} from './cost-per-sale-model.mjs';

const el = id => document.getElementById('unit-' + id);
const fields = ['cost','output','lost','sold','missed','price'];
const imported = readPlanner(location.hash);
let currentSummary = '';
let lastBasis = 'recorded';
function resetResult() {
  el('result').hidden = true;
  el('copy-label').hidden = true;
  currentSummary = '';
  el('export-status').textContent = '';
  el('status').textContent = '';
}
function changeLabels() {
  const trade = el('trade').value, service = trade === 'barber';
  el('output-label').textContent = trades[trade].output;
  el('lost-title').textContent = trade === 'ice' ? 'Bags melted or otherwise lost before sale' : 'Units lost before sale';
  el('sold-title').textContent = trade === 'ice' ? 'Bags from this batch sold (optional)' : 'Units from this batch sold (optional)';
  el('lost-label').hidden = el('sold-label').hidden = service;
  el('lost').required = !service;
  el('lost').disabled = el('sold').disabled = service;
  el('output-note').textContent = service ? 'Include only paid services you completed. Missed appointments can be entered below.' :
    'Include only this batch. Enter zero if no units were lost. Sellable stock that is still on the shelf belongs in the batch total.';
  const basis = el('basis').value;
  el('cost').readOnly = basis === 'planner';
  el('cost-note').textContent = basis === 'planner' ?
    imported.note + ' The model includes annualised equipment, maintenance and energy or fuel. Enter your own output for this scenario.' :
    basis === 'example' ? 'These are illustrative figures. Adjust them to try another scenario.' :
    'Add grid charges, fuel used and other power costs attributable to this shift. Allocate multi-day fuel purchases or top-ups to the part used here.';
}
function resetFields(names) { for (const field of names) el(field).value = ''; }
function setExample() {
  const trade = el('trade').value, example = examples[trade];
  resetResult();
  el('basis').querySelector('[value="example"]').hidden = false;
  el('basis').value = lastBasis = 'example';
  for (const field of fields) el(field).value = example[field] ?? '';
  changeLabels();
  showResult();
  el('status').textContent = 'Illustrative example loaded. You can change its inputs.';
}
function showResult() {
  resetResult();
  const values = Object.fromEntries(fields.map(field => [field,el(field).value]));
  let r;
  try { r = calculate({...values,trade:el('trade').value,basis:el('basis').value}); }
  catch (error) { el('status').textContent = error.message; return false; }
  const lines = resultLines(r,imported?.note);
  const title = r.trade === 'barber' ? 'completed haircuts' : 'sellable ' + trades[r.trade].plural;
  const equation = r.perSellable === null ? money(r.cost) + ' spent, with no ' + title + ' to divide it across.' :
    money(r.cost) + ' ÷ ' + r.sellable.toLocaleString('en-NG') + ' ' + title + ' = ' + money(r.perSellable) + ' each';
  el('equation').textContent = equation;
  const list = el('lines');
  list.replaceChildren(...lines.map(({label,value}) => {
    const row = document.createElement('div'), term = document.createElement('dt'), detail = document.createElement('dd');
    term.textContent = label; detail.textContent = value; row.append(term,detail); return row;
  }));
  const salesNote = r.missedRevenue === null ?
    'Add a missed order count and selling price if you want to estimate turnover missed.' : 'Estimated missed turnover is potential revenue before expenses. The power cost above excludes it.';
  el('sales-note').textContent = salesNote;
  currentSummary = ['PowerLens Nigeria · Electricity cost per sale',trades[r.trade].business,equation,
    ...lines.map(({label,value}) => label + ': ' + value), salesNote,
    'Method: one shift or batch; wages, rent and materials excluded.', location.origin + '/cost-per-sale.html'].join('\n');
  el('result').hidden = false;
  return true;
}
el('form').addEventListener('input', resetResult);
el('form').addEventListener('invalid', e => { const panel = e.target.closest('details'); if (panel) panel.open = true; },true);
el('trade').addEventListener('change', () => {
  resetResult();
  resetFields(['output','lost','sold','missed','price']);
  if (el('basis').value === 'example') setExample();
  else changeLabels();
});
el('basis').addEventListener('change', () => {
  resetResult();
  const next = el('basis').value;
  if (next === 'example') { setExample(); return; }
  if (lastBasis === 'example') resetFields(fields);
  else if (lastBasis === 'planner') resetFields(['cost']);
  if (next === 'planner' && imported) el('cost').value = imported.cost;
  lastBasis = next;
  changeLabels();
});
el('example').addEventListener('click', setExample);
el('clear').addEventListener('click', () => {
  resetFields(fields); resetResult();
  el('basis').value = lastBasis = 'recorded'; changeLabels();
  el('status').textContent = 'Cleared the figures for this business.';
});
el('form').addEventListener('submit', e => {
  e.preventDefault();
  if (showResult()) {
    el('status').textContent = 'Calculation updated.';
    el('title').tabIndex = -1; el('title').focus();
  }
});
el('copy').addEventListener('click', async () => {
  const summary = currentSummary;
  if (!summary) return;
  try {
    await navigator.clipboard.writeText(summary);
    if (currentSummary === summary) el('export-status').textContent = 'Summary copied.';
  } catch {
    if (currentSummary !== summary) return;
    el('copy-text').value = summary;
    el('copy-label').hidden = false; el('copy-text').select();
    el('export-status').textContent = 'Use your browser’s copy command to copy the selected text.';
  }
});
el('download').addEventListener('click', () => {
  if (!currentSummary) return;
  const url = URL.createObjectURL(new Blob([currentSummary],{type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url; link.download = 'powerlens-cost-per-sale.txt';
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url),30000);
  el('export-status').textContent = 'Text summary prepared for download.';
});
if (imported) {
  el('trade').value = imported.trade;
  el('basis').querySelector('[value="planner"]').hidden = false;
  el('basis').value = lastBasis = 'planner';
  el('cost').value = imported.cost;
}
changeLabels();
el('app').hidden = false;
