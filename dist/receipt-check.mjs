import {checkReceipt, example, receiptTariffReference, supportsReceiptOrder, kwh, naira, price, providerQuestion, receiptGuidance, receiptVerdict, shareReceiptVerdict} from './receipt-check-model.mjs';

import directory from './data/complaint-routes.mjs';
import {federalVsStateComparison, tariffDistributors} from './tariff-model.mjs';

const priced = new Map(tariffDistributors().map(row => [row.key,row]));

const el = id => document.getElementById('receipt-'+id);
const form = el('form');
let exampleState = '';
let latestResult = null;

for (const [slug,place] of Object.entries(directory.states)) {
  form.elements.state.add(new Option(place.name,slug));
}
let supplierState;
function setSupplierChoices(state,selected='') {
  const place=directory.states[state];
  const select=form.elements.supplier;
  select.replaceChildren(new Option(place ? 'Choose supplier if known' : 'Choose the meter location first',''));
  select.disabled=!place;
  if (place) {
    for (const slug of place.suppliers) {
      const label = slug==='abuja' ? 'Abuja Electricity Distribution Plc (AEDC)'
        : directory.suppliers[slug].label + (priced.has(slug) ? ' ('+priced.get(slug).code+')' : '');
      select.add(new Option(label,slug));
    }
    select.add(new Option('Another supplier on my receipt','other'));
  }
  select.value=selected;
  supplierState=state;
}
function updateMode() {
  const state=form.elements.state.value;
  if (state!==supplierState) setSupplierChoices(state);
  const supplier=form.elements.supplier.value;
  const eligible=supportsReceiptOrder(state,supplier);
  el('order-option').disabled=!eligible;
  if (!eligible && form.elements.mode.value==='order') form.elements.mode.value='unknown';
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
  const reference = receiptTariffReference(form.elements.date.value,state,supplier);
  let help = 'The date is optional when the rate is unknown. Enter the exact number of decimal places printed for the units.';
  if (mode === 'manual') {
    help = 'Use a price confirmed for the date and class of this purchase. If its VAT treatment is unclear, choose “I do not know the rate”.';
  } else if (mode === 'order') {
    help = 'Enter the purchase date and choose the non-maximum-demand band printed on your receipt.';
    if (form.elements.date.value && (!reference || (band && !Number.isFinite(reference.rates[band])))) {
      help = 'There is no verified rate here for this date'+(band ? ' and Band '+band : '')+'. Use the rate confirmed for this purchase, or choose “I do not know the rate”.';
    } else if (reference && band) {
      help = reference.label+' gives '+price(reference.rates[band])+' for Band '+band+' non-MD.';
    }
  }
  if (!eligible) {
    const scope = !state || !supplier
      ? 'Choose the meter location and the supplier to see whether a published NERC rate covers them.'
      : priced.has(supplier)
        ? 'NERC’s tariff order for '+priced.get(supplier).code+' does not name '+directory.states[state].name+'. Choose your confirmed price or continue without a rate.'
        : 'This location and supplier have no tariff table in the checker. Choose your confirmed price or continue without a rate.';
    help = scope + ' ' + help;
  }
  const stateCmp = state ? federalVsStateComparison(state, 'A') : null;
  if (stateCmp) {
    help += ' State regulator note (' + stateCmp.regulator + '): ' + stateCmp.orderNumber + ' set ' + stateCmp.utility
      + ' Band A at ₦' + stateCmp.stateRate.toFixed(2) + '/kWh vs. NERC’s ₦' + stateCmp.federalRate.toFixed(2)
      + '/kWh benchmark. Enter the exact rate printed on your receipt in “Price on my receipt” if your bill uses the state order.';
  }
  el('rate-help').textContent = help;
}

function clearResult(prompt) {
  latestResult = null;
  el('values').hidden = true;
  el('whatsapp').removeAttribute('href');
  el('source').hidden = true;
  el('source').removeAttribute('href');
  el('caution').hidden = true;
  el('caution').textContent = '';
  el('question').textContent = '';
  el('lines').replaceChildren();
  el('guidance').hidden = true;
  el('guidance-list').replaceChildren();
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
    row('Meter location',r.place), row('Supplier',r.supplierName || (r.supplier==='other' ? 'Another supplier on the receipt' : 'Not identified')),
    row('Payment',naira(r.paid)),
    row(r.taxIncluded?'VAT already in unit rate':'VAT entered separately',recorded(r.vat)),
    row('Recovery entered',recorded(r.recovery)),
    row('Other deductions entered',recorded(r.other)),
    row(r.complete ? 'Left after separate deductions' : 'Left after known separate deductions',naira(r.remainder)),
    row('Units credited',kwh(r.units))
  ];
  if (r.rate!==null) {
    rows.push(row('Comparison rate',price(r.rate)), row(r.complete?'Units this amount would buy':'Provisional units from known deductions',kwh(r.expected)),
      row('Value of units credited',naira(r.charged)), row(r.complete?'Balance minus value of units':'Provisional balance minus value of units',naira(r.gap)));
  } else if (r.implied!==null) {
    rows.push(row('Balance divided by credited units',price(r.implied)));
  }
  let explanation = r.rate===null
    ? 'Dividing the remaining payment by the credited kWh gives an implied price for this transaction. Missing deductions can change it.'
    : 'Energy amount = payment less separate deductions. Expected kWh = energy amount ÷ unit rate. '+r.basis+'.';
  if (r.rate===null && r.units===0) explanation = 'The receipt shows zero credited units, so an implied unit price cannot be calculated. Ask how the payment was allocated.';
  if (r.rate!==null && r.complete) explanation += ' The rounding allowance is '+naira(r.tolerance)+' on either side, assuming the credited units were rounded to the last decimal place you entered.';
  if (r.gap!==null && r.status==='difference') explanation += r.gap>0 ? ' The remaining payment exceeds the value of the credited units.' : ' The value of the credited units exceeds the remaining payment.';
  latestResult=r;
  el('result-status').textContent=(exampleState?exampleState+' ':'')+receiptVerdict(r);
  const citation=el('source');
  citation.hidden=!r.reference || !Number.isFinite(r.rate);
  if (!citation.hidden) {
    citation.href=r.reference.source;
    citation.textContent = r.reference.label+' · period '+r.reference.from+' to '+r.reference.until+
      ' · verified '+r.reference.verified+' by '+r.reference.reviewer;
  } else { citation.removeAttribute('href'); citation.textContent=''; }
  el('caution').textContent=r.caution;
  el('caution').hidden=!r.caution;
  el('result-note').textContent=explanation;
  const guidance=receiptGuidance(r);
  el('guidance-list').replaceChildren(...guidance.map(text=>{
    const li=document.createElement('li');
    li.textContent=text;
    return li;
  }));
  el('guidance').hidden=guidance.length===0;
  el('rate-actions').hidden=r.rate!==null || r.mode!=='order';
  el('lines').replaceChildren(...rows);
  el('route').href='/regulators.html#'+r.state;
  el('route').textContent=r.place+' complaint and regulator route';
  el('question').textContent=(exampleState?exampleState+' ':'')+providerQuestion(r);
  el('empty').hidden=true;
  el('values').hidden=false;
  const whatsapp=new URL('https://wa.me/');
  whatsapp.searchParams.set('text',shareReceiptVerdict(r,location.origin,exampleState));
  el('whatsapp').href=whatsapp.href;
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

function changed() {
  if (exampleState) exampleState='Edited fictional receipt.';
  clearResult('Check the receipt to update this breakdown.');
  updateMode();
}
form.addEventListener('input',changed);
form.addEventListener('change',changed);
form.addEventListener('submit',event => { event.preventDefault(); run(); });
function useExample() {
  form.reset();
  setSupplierChoices(example.state,example.supplier);
  for (const [key,value] of Object.entries(example)) form.elements[key].value=value;
  updateMode();
  exampleState='Fictional worked receipt.';
  run();
}
el('example').addEventListener('click',useExample);
const paperLinks = Array.from(el('demo').querySelectorAll('[data-receipt-line]'));
function selectReceiptLine(activeLink) {
  for (const link of paperLinks) {
    const active = link === activeLink;
    document.getElementById(link.hash.slice(1)).hidden = !active;
    if (active) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
}
for (const link of paperLinks) {
  link.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    selectReceiptLine(link);
  });
}
selectReceiptLine(paperLinks.find(link => link.hash === location.hash) || paperLinks.find(link => link.hasAttribute('data-receipt-default')));
el('start').addEventListener('click',event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  el('checker').scrollIntoView({block:'start'});
  form.elements.state.focus({preventScroll:true});
});
function changeRateMode(mode) {
  form.elements.mode.value=mode;
  if (exampleState) exampleState='Edited fictional receipt.';
  clearResult('Check the receipt to update this breakdown.');
  updateMode();
  if (mode==='manual') {
    form.elements.rate.focus();
  } else {
    form.requestSubmit();
  }
}
el('use-manual').addEventListener('click',()=>changeRateMode('manual'));
el('use-unknown').addEventListener('click',()=>changeRateMode('unknown'));
el('complaint').addEventListener('click',event=>{
  if (!latestResult || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const question=el('question').textContent.trim();
  if (!question) return;
  try {
    sessionStorage.setItem('powerlens.complaint-draft.v1',JSON.stringify({question,state:latestResult.state,supplier:latestResult.supplier}));
  } catch {
    // The ordinary link still opens the blank local complaint record.
  }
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
  link.href=url;link.download='PowerLens-receipt-question.txt';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  el('share-status').textContent='Question prepared for download.';
});
el('print').addEventListener('click',() => { if (latestResult) window.print(); });
form.reset();
const receiptParams = new URLSearchParams(location.search);
let preState = receiptParams.get('state') || '';
let preSupplier = receiptParams.get('supplier') || '';
if (!preState) {
  try {
    const home = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null');
    if (home?.state && Object.hasOwn(directory.states, home.state)) {
      preState = home.state;
      preSupplier = home.supplier || '';
    }
  } catch {}
}
if (preState && Object.hasOwn(directory.states, preState)) {
  form.elements.state.value = preState;
  setSupplierChoices(preState, preSupplier);
}
updateMode();
el('app').hidden=false;
