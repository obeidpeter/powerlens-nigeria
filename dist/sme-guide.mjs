import {defaults, evaluate} from './model-engine.mjs';

const naira = n => '₦' + new Intl.NumberFormat('en-NG', {maximumFractionDigits: 0}).format(Math.abs(n));
const decimal = n => new Intl.NumberFormat('en-NG', {maximumFractionDigits: 2}).format(n);
const initial = defaults('sme');
const asInput = n => Number.isFinite(n) ? String(Number(n.toPrecision(14))) : '';

export function guideValues(v) {
  const opened = Number(v.hours);
  const off = opened * Number(v.out) / 100;
  const expense = Number(v.days) * off * Number(v.base) / 100 * Number(v.load) * Number(v.old);
  return {hours: asInput(opened), outage: asInput(off), receipts: asInput(expense), high: String(v.margin)};
}

export function guideToModel(raw, current) {
  const fields = Object.fromEntries(Object.entries(raw).map(([k,v]) => [k,Number(v)]));
  const {hours, outage, receipts, low, high} = fields;
  if (['hours','outage','receipts','low','high'].some(key =>
    raw[key] == null || String(raw[key]).trim() === '' || !Number.isFinite(fields[key]))) {
    return {error: 'Complete each estimate. Enter zero where it applies.'};
  }
  if (hours < 0.1 || hours > 24 || outage < 0 || outage > hours) {
    return {error: 'Trading time must be between 0.1 and 24 hours per day. Outage hours must fit within trading hours.'};
  }
  if (receipts < 0) return {error: 'Monthly backup fuel or electricity spending must be zero or greater.'};
  if (low < 0 || high < low || high > 1e10) {
    return {error: 'Enter a low contribution of zero or more, and a high contribution at least as large, up to ₦10 billion per hour.'};
  }
  const backupKwh = Number(current.days) * outage * Number(current.base) / 100 * Number(current.load);
  if (receipts > 0 && !(backupKwh > 0)) {
    return {error: 'Receipts need some backup energy use. Check your outage hours, existing backup coverage and operating load, or enter zero spending.'};
  }
  const rate = backupKwh > 0 ? receipts / backupKwh : Number(current.old);
  if (!Number.isFinite(rate) || rate > 100000) {
    return {error: 'The implied backup price exceeds the model’s ₦100,000/kWh limit. Check the receipts, load and share of outage hours served.'};
  }
  return {changes: {hours, out: outage / hours * 100, old: rate, margin: high}, low};
}

export function sensitivity(v, low) {
  const a = evaluate('sme', {...v, margin: Number(low)});
  const b = evaluate('sme', v);
  if (a.errors.length || b.errors.length) return null;
  const output = (r, label) => r.results.find(x => x.label === label).value;
  return {
    lowContributionPerHour: Number(low), highContributionPerHour: v.margin,
    lowAnnualEconomicSaving: output(a,'Annual economic saving'),
    highAnnualEconomicSaving: output(b,'Annual economic saving'),
    lowAnnualTradingContributionRecovered: output(a,'Trading contribution recovered'),
    highAnnualTradingContributionRecovered: output(b,'Trading contribution recovered'),
    annualRunningCashBefore: output(b,'Current energy and backup cash expense'),
    annualRunningCashAfter: output(b,'Upgrade energy and backup cash expense'),
    annualEquipmentCost: output(b,'Annualised upgrade equipment cost'),
  };
}

export function createSmeGuide({el, inputs, query, onChange}) {
  const section = el('section',{class:'plm-guide','aria-labelledby':'sme-guide-title'});
  const title = el('h2',{id:'sme-guide-title'},'Start with a trading day');
  const explanation = el('p',{},'The starting figures are examples. Use a typical day, one month of backup receipts and a range for lost trading income.');
  const form = el('form',{class:'plm-fieldgrid',novalidate:''});
  form.addEventListener('submit', e => e.preventDefault());
  const helpers = {
    hours: ['Open for business','Hours per trading day',0.1,24],
    outage: ['Grid power unavailable','Hours within that trading day',0,24],
    receipts: ['Monthly backup spending','₦ spent on backup fuel or electricity. Enter maintenance separately below.',0],
    low: ['Low lost contribution','₦ per unserved hour. Use sales lost less costs avoided.',0,1e10],
    high: ['High lost contribution','₦ per unserved hour. Use the same figure twice for a single estimate.',0,1e10],
  };
  const fields = {};
  for (const [key,[label,help,min,max]] of Object.entries(helpers)) {
    const name = 'sme-guide-'+key;
    const wrap = el('div',{class:'plm-field'});
    const input = el('input',{id:name,type:'number',step:'any',min,required:'',inputmode:'decimal','aria-describedby':name+'-help'});
    if (max !== undefined) input.max = String(max);
    wrap.append(el('label',{for:name},label),input,el('small',{id:name+'-help'},help));
    form.append(wrap);
    fields[key] = input;
  }
  const basis = el('p',{class:'plm-footnote'});
  const assumptionLink = el('button',{type:'button',class:'plm-tool'},'Review all assumptions');
  assumptionLink.addEventListener('click',() => {
    const details = document.getElementById('sme-advanced');
    details.open = true;
    details.querySelector('summary').focus();
    details.scrollIntoView({block:'start'});
  });
  section.append(title,explanation,form,basis,assumptionLink);
  const current = () => Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,input.value]));
  const entered = () => Object.fromEntries(Object.entries(fields).map(([k,input])=>[k,input.value]));
  let error = '';
  function syncAdvanced() {
    error = '';
    const v = current();
    for (const [key,value] of Object.entries(guideValues(v))) fields[key].value = value;
    if (fields.low.value === '' || Number(fields.low.value) < 0 || Number(fields.low.value) > Number(v.margin)) {
      error = 'The low contribution must be between zero and the high estimate.';
    }
  }
  fields.low.value = query.has('marginLow') ? query.get('marginLow') : '0';
  syncAdvanced();
  form.addEventListener('input',() => {
    const update = guideToModel(entered(), current());
    error = update.error || '';
    if (!error) {
      for (const [key,value] of Object.entries(update.changes)) inputs[key].value = String(value);
    }
    onChange();
  });

  function showResult(result, metrics) {
    const v = result.values, range = sensitivity(v,fields.low.value);
    const defaultValues = Number(fields.low.value) === 0 && Object.keys(initial).every(k=>v[k]===initial[k]);
    metrics.append(el('p',{class:'sme-kind'},defaultValues?'Illustrative starting example':'Your scenario · check the remaining example assumptions'));
    metrics.append(el('h2',{},'Annual effect of upgrading backup power'));
    const cards = el('div',{class:'sme-results-grid'});
    const card = (label,value,why,kind = 'sme-result') => {
      const item = el('div',{class:kind});
      item.append(el('h3',{},label),el('strong',{},value),el('p',{},why));
      cards.append(item);
    };
    function bounds(lo,hi,fmt) {return lo === hi ? fmt(lo) : fmt(Math.min(lo,hi))+' to '+fmt(Math.max(lo,hi));}
    const gainOrLoss = n => n === 0 ? '₦0' : naira(n)+(n>0?' gain':' loss');
    const cashChange = range.annualRunningCashAfter-range.annualRunningCashBefore;
    card('Total economic gain or loss',bounds(range.lowAnnualEconomicSaving,range.highAnnualEconomicSaving,gainOrLoss),
      'Recovered trading contribution less extra running cash expense and annualised equipment cost.', 'sme-result sme-result-total');
    card('Running cash expense',cashChange===0?'No change':naira(cashChange)+(cashChange>0?' more':' less'),
      naira(range.annualRunningCashBefore)+' before the upgrade and '+naira(range.annualRunningCashAfter)+' after. Includes grid power, backup energy and overheads.');
    card('Trading contribution recovered',bounds(range.lowAnnualTradingContributionRecovered,range.highAnnualTradingContributionRecovered,gainOrLoss),
      'Value of the change in unserved trading hours at your two hourly estimates.');
    card('Equipment cost per year',naira(range.annualEquipmentCost),
      'Annual equivalent of an upfront '+naira(v.upgrade)+' over '+v.life+' years at '+decimal(v.interest)+'%.');
    metrics.append(cards);
    basis.textContent = 'Calculation assumes '+decimal(v.days)+' trading days/month at '+decimal(v.load)+' kW. Backup covers '+decimal(v.base)+'% of outage hours now and '+decimal(v.future)+'% after the upgrade. Receipts imply '+naira(v.old)+'/kWh for existing backup. The upgrade uses '+naira(v.improved)+'/kWh. Annual fixed overheads are '+naira(v.fixed)+' now and '+naira(v.newfixed)+' after the upgrade.';
  }
  return {
    section, showResult, syncAdvanced, extraError:()=>error,
    invalidate(){basis.textContent='Adjust the entries above or review the full assumptions to recalculate.';},
    reset(){fields.low.value='0';syncAdvanced();},
    scenario:v=>sensitivity(v,fields.low.value),
    shareParams(params){if (Number(fields.low.value)!==0) params.set('marginLow',fields.low.value);},
  };
}
