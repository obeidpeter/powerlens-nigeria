// Annual economic gain = hours recovered × contribution per hour − extra annual cost.
const money = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 0});
const number = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 2});
export const naira = value => '₦' + money.format(Math.abs(value));
export const decimal = value => number.format(value);
export const gainOrLoss = value => value === 0 ? '₦0' : naira(value) + (value > 0 ? ' gain' : ' loss');
export const bounds = (a, b, format) => a === b ? format(a) : format(Math.min(a,b)) + ' to ' + format(Math.max(a,b));

export function breakEvenExplanation(range) {
  const hours = range.annualTradingHoursRecovered;
  const cost = range.annualRunningCashAfter - range.annualRunningCashBefore + range.annualEquipmentCost;
  if (hours === 0) {
    if (cost > 0) return 'Trading hours stay the same and the upgrade costs about ' + naira(cost) + ' more per year. There are no recovered hours to cover that cost.';
    if (cost < 0) return 'Trading hours stay the same. The upgrade saves about ' + naira(cost) + ' per year after its equipment cost.';
    return 'The two options break even at any hourly contribution because trading hours and annual costs stay the same.';
  }
  if (hours > 0 && cost <= 0) return 'The upgrade covers its annual costs even if the recovered trading hours contribute ₦0.';
  if (hours < 0 && cost >= 0) {
    return cost === 0 ? 'The upgrade loses trading hours. It breaks even only if those lost hours contribute ₦0.'
      : 'The upgrade costs more and loses trading hours. It cannot break even at a non-negative trading contribution.';
  }
  const rate = cost / hours;
  if (!Number.isFinite(rate)) return hours > 0
    ? 'The required value per recovered hour exceeds the calculator’s supported contribution range.'
    : 'Annual cost savings cover the lost hours across the calculator’s supported contribution range.';
  const threshold = rate >= 1 ? naira(rate) : '₦' + rate.toLocaleString('en-NG', {maximumSignificantDigits: 2});
  if (hours < 0) return 'The upgrade loses trading hours. Its annual cost saving covers the lost trade up to about ' + threshold + ' per lost hour.';
  return 'The upgrade breaks even at about ' + threshold + ' per recovered trading hour in sales less costs avoided.';
}

export function scenarioSummary(v, range, kind, url) {
  const hours = range.annualTradingHoursRecovered;
  return {
    title: 'PowerLens Nigeria · Business backup power summary',
    kind,
    result: 'Estimated annual outcome is ' + bounds(range.lowAnnualEconomicSaving, range.highAnnualEconomicSaving, gainOrLoss) + '.',
    breakEven: breakEvenExplanation(range),
    outcomes: [
      hours === 0 ? 'Both options serve the same number of trading hours.' : 'The upgrade serves ' + decimal(Math.abs(hours)) + (hours < 0 ? ' fewer' : ' extra') + ' trading hours per year.',
      'Annual energy and running costs are ' + naira(range.annualRunningCashBefore) + ' now and ' + naira(range.annualRunningCashAfter) + ' after the upgrade.',
      'The annualised equipment cost is ' + naira(range.annualEquipmentCost) + '.',
    ],
    assumptions: [
      'The business trades ' + decimal(v.days) + ' days/month for ' + decimal(v.hours) + ' hours/day at ' + decimal(v.load) + ' kW average load. Grid outages cover ' + decimal(v.out) + '% of trading hours.',
      'Each unserved hour costs ' + bounds(range.lowContributionPerHour, range.highContributionPerHour, n => '₦' + decimal(n)) + ' in sales lost less costs avoided.',
      'Grid energy costs ₦' + decimal(v.grid) + '/kWh. Existing backup covers ' + decimal(v.base) + '% of outage hours at ₦' + decimal(v.old) + '/kWh. Upgraded backup covers ' + decimal(v.future) + '% at ₦' + decimal(v.improved) + '/kWh.',
      'The upgrade costs ' + naira(v.upgrade) + ' upfront, ' + decimal(v.life) + '-year life and ' + decimal(v.interest) + '% annual discount rate. Fixed annual overheads are ' + naira(v.fixed) + ' now and ' + naira(v.newfixed) + ' after the upgrade.',
    ],
    url,
  };
}

export function createSummaryPreview(el) {
  const preview = el('details', {class:'plm-method sme-summary'});
  const toggle = el('summary', {}, 'Preview, print or share your summary');
  const sheet = el('article', {class:'sme-summary-sheet','aria-label':'Business backup power summary'});
  const actions = el('div', {class:'plm-actions'});
  const print = el('button', {type:'button',class:'plm-tool'}, 'Print or save PDF');
  const copy = el('button', {type:'button',class:'plm-tool'}, 'Copy summary text');
  const whatsapp = el('a', {class:'plm-tool',target:'_blank',rel:'noopener noreferrer'}, 'Open in WhatsApp');
  const status = el('p', {class:'plm-polite','aria-live':'polite'});
  const fallback = el('textarea', {readonly:'','aria-label':'Summary text to copy',rows:'6',hidden:''});
  actions.append(print, copy, whatsapp);
  preview.append(toggle, sheet, actions, status, fallback);
  let text = '';
  print.addEventListener('click', () => {
    document.body.classList.add('sme-print-summary');
    const finish = () => document.body.classList.remove('sme-print-summary');
    window.addEventListener('afterprint', finish, {once:true});
    try {
      window.print();
    } catch {
      finish();
      window.removeEventListener('afterprint', finish);
      status.textContent = 'Printing is unavailable here. Use Copy summary text.';
    }
  });
  copy.addEventListener('click', async () => {
    const requested = text;
    try {
      await navigator.clipboard.writeText(requested);
      if (requested === text) status.textContent = 'Summary copied.';
    } catch {
      if (requested !== text) return;
      fallback.hidden = false;
      fallback.value = text;
      fallback.focus();
      fallback.select();
      status.textContent = 'Select and copy the summary text.';
    }
  });
  function update(data) {
    const results = el('ul');
    data.outcomes.forEach(line => results.append(el('li', {}, line)));
    const assumptions = el('ul');
    data.assumptions.forEach(line => assumptions.append(el('li', {}, line)));
    const link = el('a', {href:data.url,class:'sme-reopen'}, 'Reopen these assumptions');
    sheet.replaceChildren(el('p',{class:'sme-sheet-kind'},data.kind), el('h2',{},data.title),
      el('p',{class:'sme-sheet-result'},data.result), el('p',{},data.breakEven),
      results, el('h3',{},'Assumptions'), assumptions, link);
    text = [data.title, data.kind, '', data.result, data.breakEven, ...data.outcomes,
      '', 'Assumptions', ...data.assumptions, '', 'Reopen these assumptions', data.url].join('\n');
    whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(text);
    status.textContent = '';
    fallback.value = ''; fallback.hidden = true;
    preview.hidden = false;
  }
  function invalidate() {
    preview.hidden = true;
    sheet.replaceChildren();
    fallback.value = ''; fallback.hidden = true;
    text = ''; whatsapp.removeAttribute('href');
  }
  return {preview, update, invalidate};
}
