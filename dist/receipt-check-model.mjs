import directory from './data/complaint-routes.mjs';
import {gapReason, orderNames, regulatorCaution, tariffPeriod} from './tariff-model.mjs';

// Approved end-user prices per kWh. Only extend coverage after reading the
// applicable non-maximum-demand rows and their printed period in the NERC order.
export const julyNonMdRates = Object.freeze({ A:209.50, B:63.35, C:51.79, D:33.95, E:33.95 });
const orderRoot = 'https://nerc.gov.ng/wp-content/uploads/';
const historical = {
  from:'2024-07-01', until:'2025-12-31', label:'December 2025 NERC order, historical Table 3',
  source:orderRoot+'2026/04/AEDC_MYTO_December_2025.pdf#page=7'
};
const july = {
  from:'2025-07-01', until:'2025-07-31', label:'July 2025 NERC order',
  source:orderRoot+'2025/08/AEDC_July_2025_059.pdf#page=4'
};
const january = {
  from:'2026-01-01', until:'2026-01-31', label:'January 2026 NERC order NERC/2025/143, Table 3',
  source:orderRoot+'2026/04/AEDC_MYTO_JAN_2026.pdf#page=7'
};
const may = {
  from:'2026-05-01', until:'2026-05-31', label:'May 2026 NERC order NERC/2026/039, Table 3',
  source:orderRoot+'2026/05/AEDC_MYTO_MAY_2026.pdf#page=7'
};
const september = {
  from:'2026-09-01', until:'2026-09-30', label:'September 2026 NERC order NERC/2026/088, Table 3',
  source:orderRoot+'2026/09/AEDC_HOLDCO_YSS_September_2026_088.pdf#page=7',
  rates:Object.freeze({...julyNonMdRates,E:32.88})
};
// The May and September historical columns agree for A–D. They differ for E
// and do not establish its change date. Use a contemporaneous row for E.
const uncontestedRates = Object.freeze({...julyNonMdRates,E:null});
const periods = [
  july, historical, january,
  {...may, from:'2026-02-01', until:'2026-04-30', rates:uncontestedRates,
    label:'May 2026 NERC order NERC/2026/039, historical Table 3'},
  may,
  {...september, from:'2026-06-01', until:'2026-08-31', rates:uncontestedRates,
    label:'September 2026 NERC order NERC/2026/088, historical Table 3'},
  september
];
export const verifiedCoverageEnd = september.until;
export function tariffReference(date) {
  if (!isDate(date)) return null;
  const order = periods.find(row => date >= row.from && date <= row.until);
  return order ? {...order,rates:order.rates ?? julyNonMdRates,code:'AEDC',verified:'2026-12-03',reviewer:'PowerLens AI source review'} : null;
}

// A published rate is offered only where the distributor's NERC tariff order names the state.
export function supportsReceiptOrder(state,supplier) {
  return orderNames(state,supplier);
}

// AEDC purchases inside the months read order by order keep those references.
// Every other month and distributor is read from the nationwide tariff tables.
export function receiptTariffReference(date,state,supplier) {
  if (!supportsReceiptOrder(state,supplier) || !isDate(date)) return null;
  return (supplier==='abuja' && tariffReference(date)) || tariffPeriod(supplier,date);
}

// Why a table that covers the date still gives no price for the band.
function openBand(reference,band) {
  return reference.gaps ? gapReason(reference,band) : 'The published historical tables disagree for Band '+band+' in this month';
}

export const example = Object.freeze({
  state:'fct', supplier:'abuja', mode:'order', date:'2025-07-15', band:'A', paid:'10000.00', units:'40.00',
  vat:'628.50', recovery:'991.50', other:'0.00', complete:'yes', tax:'separate', rate:''
});

const money = new Intl.NumberFormat('en-NG', {style:'currency',currency:'NGN',minimumFractionDigits:2,maximumFractionDigits:2});
const unitFmt = new Intl.NumberFormat('en-NG',{maximumFractionDigits:6});
export const naira = amount => money.format(amount);
export const kwh = value => unitFmt.format(value) + ' kWh';
export const price = value => '₦'+unitFmt.format(value)+'/kWh';

function numeric(raw, label, precision, optional = false) {
  const text = String(raw ?? '').trim();
  if (text === '' && optional) return null;
  const valid = new RegExp('^(?:\\d+|\\d{1,3}(?:,\\d{3})+)(?:\\.\\d{1,' + precision + '})?$');
  if (!valid.test(text)) throw new Error('Enter ' + label + ' as a non-negative number with up to ' + precision + ' decimal places.');
  const value = Number(text.replaceAll(',',''));
  if (value > 1e9) throw new Error('Check ' + label + '. This checker accepts values up to one billion.');
  return value;
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const stamp = new Date(value + 'T12:00:00Z');
  return Number.isFinite(stamp.getTime()) && stamp.toISOString().slice(0,10) === value;
}

export function checkReceipt(input) {
  const {state,supplier='',mode,date='',band,tax,complete} = input;
  if (!Object.hasOwn(directory.states,state)) throw new Error('Choose the state or FCT where the meter is installed.');
  const place=directory.states[state];
  if (supplier && supplier!=='other' && !place.suppliers.includes(supplier)) throw new Error('Choose the supplier printed on the receipt for this location.');
  if (!['order','manual','unknown'].includes(mode) || !['yes','unknown'].includes(complete)) {
    throw new Error('Choose how to check the rate and whether all deductions are known.');
  }
  if (date && !isDate(date)) throw new Error('Enter a valid receipt date.');
  const paid = numeric(input.paid,'the payment',2);
  const units = numeric(input.units,'the units credited',6);
  if (!paid) throw new Error('Enter the positive amount paid for this purchase.');
  let rate = null, basis = 'Rate unavailable', reference = null;
  if (mode === 'order') {
    if (!isDate(date)) throw new Error('Enter the purchase date to look up the matching order.');
    if (!Object.hasOwn(julyNonMdRates,band)) throw new Error('Select the non-maximum-demand band shown on the receipt.');
    reference = receiptTariffReference(date,state,supplier);
    if (reference) {
      rate = reference.rates[band];
      basis = rate === null ? openBand(reference,band) : reference.label + ', Band ' + band + ' non-MD';
    } else {
      basis = 'No verified rate in this checker for this location, supplier and purchase date';
    }
  } else if (mode === 'manual') {
    rate = numeric(input.rate,'the rate in naira per kWh',6);
    if (!rate) throw new Error('Enter a positive unit rate or choose “I do not know the rate”.');
    if (!['included','separate'].includes(tax)) throw new Error('Choose how the stated unit rate treats VAT.');
    basis = 'Rate entered from the receipt or confirmed by the supplier';
  }
  const vat = numeric(input.vat,'VAT',2,true);
  const recovery = numeric(input.recovery,'the recovery amount',2,true);
  const other = numeric(input.other,'other deductions',2,true);
  const taxIncluded = mode === 'manual' && tax === 'included';
  // Monetary totals stay in kobo until converting the result back to naira.
  const cents = n => Math.round((n ?? 0) * 100);
  const deductible = cents(recovery) + cents(other) + (taxIncluded ? 0 : cents(vat));
  if (cents(vat) + cents(recovery) + cents(other) > cents(paid)) throw new Error('The listed amounts exceed the payment. Check for duplicate deductions or an independently paid fee.');
  const remainder = (cents(paid) - deductible) / 100;
  const charged = rate === null ? null : rate * units;
  if (charged !== null && !Number.isSafeInteger(cents(charged))) throw new Error('The unit amount multiplied by the rate is too large to compare. Check the figures.');
  const gap = charged === null ? null : remainder - charged;
  const unitDecimals = String(input.units).trim().split('.')[1]?.length || 0;
  const tolerance = rate === null ? null : rate * .5 / 10**unitDecimals + .005;
  const deductionsKnown = complete === 'yes' && recovery !== null && other !== null && (taxIncluded || vat !== null);
  const status = rate === null ? 'unknown'
    : !deductionsKnown ? 'partial'
    : Math.abs(gap) <= tolerance + 1e-7 ? 'aligned' : 'difference';
  return {
    state, place:place.name, supplier, supplierName:directory.suppliers[supplier]?.label || '',
    date, mode, band, rate, basis, reference, caution:reference ? regulatorCaution(state,supplier) : '',
    paid, units, vat, recovery, other, taxIncluded,
    deductible:deductible/100, remainder, charged, gap, tolerance, status,
    complete:deductionsKnown, expected:rate===null?null:remainder/rate,
    implied:units===0?null:remainder/units
  };
}

export function receiptVerdict(r) {
  const code = r.reference?.code || 'your supplier';
  if (r.status === 'unknown' && r.reference) {
    const reason = r.reference.gaps ? gapReason(r.reference,r.band) : 'The published tables disagree for Band '+r.band+' in this month';
    return 'Cannot check the units at an approved rate. '+reason+'. Use the price printed on your receipt or ask '+code+' to confirm it.';
  }
  if (r.status === 'unknown') return r.mode === 'order'
    ? 'Cannot check the units. This location, supplier and date have no verified tariff here. Use the price printed on your receipt or ask your supplier to confirm it.'
    : 'Cannot check the units until you confirm the unit rate for this purchase.';
  if (r.status === 'partial') return 'Cannot check the units until all deductions, including any separately charged VAT, are accounted for.';
  const basis = r.mode === 'order' ? 'the approved '+code+' rate' : 'the rate you entered';
  if (r.status === 'aligned') return 'Units match '+basis+' within the precision printed on the receipt.';
  const difference = kwh(Math.abs(r.expected-r.units));
  return r.gap > 0 ? 'The credited units fall short by '+difference+' using '+basis+'.'
    : 'The receipt credits '+difference+' more than the amount would buy using '+basis+'. Ask your supplier to explain the difference.';
}

export function shareReceiptVerdict(r, origin, exampleLabel='') {
  const page = new URL('/receipt-check.html', origin);
  return (exampleLabel ? exampleLabel+' ' : '')+'PowerLens receipt check · '+r.place+'. '+receiptVerdict(r)+' '+page.href;
}

const deductionFields = [
  {key:'vat',label:'VAT',hint:'Look for VAT charged separately. If the vendor included VAT in a confirmed unit rate, use that rate with “VAT included”.'},
  {key:'recovery',label:'recovery',hint:'Ask for the amount retained for previous debt or preloaded units on this purchase.'},
  {key:'other',label:'other deductions',hint:'Ask for each other amount taken from the vend. Keep a fee paid on top of the vend outside this total.'}
];

export function receiptGuidance(r) {
  const items=[];
  if (r.rate===null) {
    if (r.mode==='order' && r.reference) {
      const reason = r.reference.gaps ? gapReason(r.reference,r.band) : 'The historical orders give conflicting Band '+r.band+' rates for this month';
      items.push(reason+'. Ask '+r.reference.code+' for the rate and VAT treatment that applied on '+r.date+'.');
    } else if (r.mode==='order') {
      items.push('This checker has no verified Band '+r.band+' table for '+r.date+' for this location and supplier. Look for the unit rate on that receipt or ask the supplier to confirm it.');
    } else {
      items.push('Look for the price per kWh and whether it includes VAT. A price inferred from the remaining payment cannot establish an approved tariff.');
    }
  }
  const missing=deductionFields.filter(f=>r[f.key]===null && !(f.key==='vat' && r.taxIncluded));
  items.push(...missing.map(f=>f.hint));
  if (missing.length) {
    items.push('Leave an unidentified line blank. Enter ₦0 only when the receipt or vendor confirms that no amount was taken.');
  } else if (!r.complete) {
    items.push('The deduction amounts are filled in. Confirm that the statement accounts for all amounts taken out, then select “Yes, all deductions are accounted for”.');
  }
  if (r.units===0 && r.remainder>0) {
    items.push('The receipt shows zero credited units and a positive remaining balance. Ask the vendor how that balance was allocated and whether a separate credit was issued.');
  }
  return items;
}

export function providerQuestion(r) {
  const when = r.date ? ' on '+r.date : '';
  const provider=r.supplierName ? ' from '+r.supplierName : '';
  const lines = ['I paid '+naira(r.paid)+when+' for a prepaid purchase'+provider+' in '+r.place+' and received '+kwh(r.units)+'.'];
  const deductions = deductionFields.filter(f=>!(f.key==='vat' && r.taxIncluded && r.vat===null)).map(f=>[f.label,r[f.key]]);
  const known = deductions.filter(([,value]) => value !== null);
  const missing = deductions.filter(([,value]) => value === null);
  if (known.length) lines.push('Amounts entered: '+known.map(([label,value]) => label+' '+naira(value)).join(', ')+'.');
  if (missing.length) lines.push('Amounts not identified: '+missing.map(([label]) => label).join(', ')+'.');
  if (!r.complete) lines.push('I may be missing part of the breakdown.');
  if (r.rate!==null) {
    lines.push('Using '+price(r.rate)+' ('+r.basis+'; '+(r.taxIncluded?'VAT included':'VAT treated separately')+'), '+kwh(r.units)+' comes to '+naira(r.charged)+'.');
    if (r.status==='difference' || r.status==='partial') {
      lines.push('The amount left after the deductions I entered is '+naira(r.remainder)+'.');
    }
  }
  if (r.mode==='order' && r.rate===null) {
    lines.push('My receipt is marked Band '+r.band+'. Please identify the applicable order and end-user rate for '+r.date+'.');
  }
  if (r.status==='difference') {
    lines.push(receiptVerdict(r));
    lines.push('Please explain the difference between the units calculated and the units credited on this purchase.');
  } else if(r.units===0 && r.remainder>0) {
    lines.push('Please explain where the remaining positive balance went when zero units were credited.');
  }
  if (r.caution) lines.push('Please also confirm which regulator’s tariff order you applied.');
  lines.push('Please confirm my tariff class, the unit rate and whether it includes VAT, and show how each deduction and the units credited were calculated.');
  return lines.join(' ');
}
