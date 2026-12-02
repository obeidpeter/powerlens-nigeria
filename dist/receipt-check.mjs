import {checkReceipt, example, tariffReference, kwh, naira, price, providerQuestion} from './receipt-check-model.mjs';

const el = id => document.getElementById('receipt-'+id);
const form = el('form');
let exampleState = '';

function updateMode() {
  const mode = form.elements.mode.value;
  for (const [section,field,visible] of [
    ['order','band',mode==='order'], ['manual','rate',mode==='manual'], ['tax','tax',mode==='manual']
  ]) {
    el(section).hidden = !visible;
    form.elements[field].disabled = !visible;
    form.elements[field].required = visible;
  }
  form.elements.date.required = mode==='order';
  const band = form.elements.band.value;
  const reference = tariffReference(form.elements.date.value);
  el('rate-help').textContent = mode==='order'
    ? (reference ? reference.label+'. Choose the non-MD class printed on your receipt.' + (reference.rates[band] ? ' The verified table gives '+price(reference.rates[band])+'.' : '')
      : 'Enter a purchase date from July 2024 through December 2025 for a verified historical rate. For a later receipt use its printed rate or ask AEDC.')
    : mode==='manual'
      ? 'Use a price confirmed for the date and class of this purchase. If its VAT treatment is unclear, choose “I do not know the rate”.'
      : 'The date is optional when the rate is unknown. Enter the exact number of decimal places printed for the units.';
}

function clearResult(prompt) {
  el('values').hidden = true;
  el('question').textContent = '';
  el('lines').replaceChildren();
  el('empty').hidden = false;
  el('empty').textContent = prompt;
  el('status').textContent = '';
  el('share-status').textContent = '';
}

function row(label,value) {
  const div=document.createElement('div'), term=document.createElement('dt'), detail=document.createElement('dd');
  term.textContent=label; detail.textContent=value;
  div.append(term,detail);
  return div;
}

function render(r) {
  const recorded = amount => amount === null ? 'Not identified' : naira(amount);
  const rows = [
    row('Payment',naira(r.paid)),
    row(r.taxIncluded?'VAT already in unit rate':'VAT entered separately',recorded(r.vat)),
    row('Recovery entered',recorded(r.recovery)),
    row('Other deductions entered',recorded(r.other)),
    row(r.complete ? 'Left after separate deductions' : 'Left after known separate deductions',naira(r.remainder)),
    row('Units credited',kwh(r.units))
  ];
  if (r.rate!==null) {
    rows.push(row('Comparison rate',price(r.rate)), row('Units this amount would buy',kwh(r.expected)),
      row('Value of units credited',naira(r.charged)), row('Balance minus value of units',naira(r.gap)));
  } else if (r.implied!==null) {
    rows.push(row('Balance divided by credited units',price(r.implied)));
  }
  const status = {
    aligned:'The amounts agree within the precision of the units entered.',
    difference:'The entered amounts leave a difference to check with AEDC.',
    partial:'The balance is provisional because deduction lines may be missing.',
    unknown:'A confirmed unit rate is needed to check the credited units.'
  };
  let explanation = r.rate===null
    ? 'Dividing the remaining payment by the credited kWh gives an implied price for this transaction. Missing deductions can change it.'
    : 'Energy amount = payment less separate deductions. Expected kWh = energy amount ÷ unit rate. '+r.basis+'.';
  if (r.rate===null && r.units===0) explanation = 'The receipt shows zero credited units, so an implied unit price cannot be calculated. Ask how the payment was allocated.';
  if (r.rate!==null && r.complete) explanation += ' The rounding allowance is '+naira(r.tolerance)+' on either side, assuming the credited units were rounded to the last decimal place you entered.';
  if (r.gap!==null && r.status==='difference') explanation += r.gap>0 ? ' The remaining payment exceeds the value of the credited units.' : ' The value of the credited units exceeds the remaining payment.';
  el('result-status').textContent=(exampleState?exampleState+' ':'')+status[r.status];
  el('result-note').textContent=explanation;
  el('lines').replaceChildren(...rows);
  el('question').textContent=(exampleState?exampleState+' ':'')+providerQuestion(r);
  el('empty').hidden=true;
  el('values').hidden=false;
  el('share-status').textContent='';
}

function run() {
  try {
    const r=checkReceipt(Object.fromEntries(new FormData(form)));
    render(r);
    el('status').textContent = 'Receipt check complete.';
    el('results-title').focus();
  } catch(err) {
    clearResult('Review the entries and check the receipt again.');
    el('status').textContent=err.message;
  }
}

form.addEventListener('input',() => {
  if (exampleState) exampleState='Edited illustrative receipt.';
  clearResult('Check the receipt to update this breakdown.');
  updateMode();
});
form.addEventListener('submit',event => { event.preventDefault(); run(); });
el('example').addEventListener('click',() => {
  form.reset();
  for (const [key,value] of Object.entries(example)) form.elements[key].value=value;
  updateMode();
  exampleState='Illustrative receipt.';
  run();
});
el('clear').addEventListener('click',() => {
  form.reset(); exampleState=''; updateMode();
  clearResult('Enter the payment and units from one receipt, or try the example.');
  form.elements.paid.focus();
});
el('copy').addEventListener('click',async () => {
  const text=el('question').textContent;
  try {
    await navigator.clipboard.writeText(text);
    if (el('question').textContent===text) el('share-status').textContent='Question copied.';
  } catch {
    if (el('question').textContent!==text) return;
    const range=document.createRange();range.selectNodeContents(el('question'));
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    el('share-status').textContent='Question selected. Use your device’s Copy command or download the text.';
  }
});
el('download').addEventListener('click',() => {
  const text=el('question').textContent;
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([text+'\n'], {type:'text/plain;charset=utf-8'}));
  link.href=url;link.download='PowerLens-AEDC-receipt-question.txt';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  el('share-status').textContent='Question prepared for download.';
});
form.reset();
updateMode();
el('app').hidden=false;
