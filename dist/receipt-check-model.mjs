// NERC, July 2025 AEDC Supplementary Order, Table 2, p. 4.
// Preset coverage is restricted to the month and the five non-MD classes reviewed.
export const julyNonMdRates = Object.freeze({ A:209.50, B:63.35, C:51.79, D:33.95, E:33.95 });
// The December 2025 order, Table 2, reports these same non-MD rates
// for July 2024–December 2025. Never extend the retrospective period.
export function tariffReference(date) {
  if (!isDate(date)) return null;
  const month = date.slice(0, 7);
  if (month < '2024-07' || month > '2025-12') return null;
  return { rates: julyNonMdRates, label: month === '2025-07'
    ? 'July 2025 NERC order'
    : 'December 2025 NERC order, historical Table 2' };
}

export const example = Object.freeze({
  mode:'order', date:'2025-07-15', band:'A', paid:'10000.00', units:'40.00',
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
  const {mode, date = '', band, tax, complete} = input;
  if (!['order','manual','unknown'].includes(mode) || !['yes','unknown'].includes(complete)) {
    throw new Error('Choose how to check the rate and whether all deductions are known.');
  }
  if (date && !isDate(date)) throw new Error('Enter a valid receipt date.');
  const paid = numeric(input.paid,'the payment',2);
  const units = numeric(input.units,'the units credited',6);
  if (!paid) throw new Error('Enter the positive amount paid for this purchase.');
  let rate = null, basis = 'Rate unavailable';
  if (mode === 'order') {
    const reference = tariffReference(date);
    if (!reference) throw new Error('The verified table covers July 2024 through December 2025. For another date, enter the rate on your receipt or choose “I do not know the rate”.');
    if (!Object.hasOwn(reference.rates,band)) throw new Error('Select the non-maximum-demand band shown on the receipt.');
    rate = reference.rates[band];
    basis = reference.label + ', Band ' + band + ' non-MD';
  } else if (mode === 'manual') {
    rate = numeric(input.rate,'the rate in naira per kWh',6);
    if (!rate) throw new Error('Enter a positive unit rate or choose “I do not know the rate”.');
    if (!['included','separate'].includes(tax)) throw new Error('Choose how the stated unit rate treats VAT.');
    basis = 'Rate entered from the receipt or confirmed by AEDC';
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
    date, mode, band, rate, basis, paid, units, vat, recovery, other, taxIncluded,
    deductible:deductible/100, remainder, charged, gap, tolerance, status,
    complete:deductionsKnown, expected:rate===null?null:remainder/rate,
    implied:units===0?null:remainder/units
  };
}

export function providerQuestion(r) {
  const when = r.date ? ' on '+r.date : '';
  const lines = ['I paid '+naira(r.paid)+when+' for an AEDC prepaid purchase in Abuja and received '+kwh(r.units)+'.'];
  const deductions = [['VAT',r.vat],['recovery',r.recovery],['other deductions',r.other]];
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
  lines.push('Please confirm my tariff class, the unit rate and whether it includes VAT, and show how each deduction and the units credited were calculated.');
  return lines.join(' ');
}
