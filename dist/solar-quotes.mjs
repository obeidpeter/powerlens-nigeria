import {compareQuote, eveningTarget, formatNumber as fmt, illustrativeQuotes, readHouseholdTarget} from './solar-quotes-model.mjs';
import {readSolarShift} from './service-window-model.mjs';
import {clock} from './market-model.mjs';

const get = id => document.getElementById(id);
const letters = ['A', 'B'];
const inputs = get('quote-inputs');
const form = get('quote-form');
const output = get('quote-output');
let current, isExample = false, sampleEdited = false;
const start = get('target-from'), end = get('target-until'), load = get('target-load'), fullDay = get('target-full-day');
const plannerShift = readSolarShift(location.hash);
const householdTarget = plannerShift ? null : readHouseholdTarget(location.hash);
const importedShift = plannerShift || householdTarget;
let previousEnd = end.value;
if (importedShift) {
  start.value = clock(importedShift.from);
  end.value = clock(importedShift.until);
  load.value = String(importedShift.load);
  fullDay.checked = importedShift.fullDay;
  previousEnd = importedShift.fullDay ? clock((importedShift.from + 4) % 24) : end.value;
} else if (new URLSearchParams(location.hash.slice(1)).has('shift') || new URLSearchParams(location.hash.slice(1)).has('household')) {
  get('quote-import').textContent = 'This planner link is incomplete. Enter your hours and running load below.';
  get('quote-import').hidden = false;
}
function usingPlannerInputs() {
  return importedShift && start.value === clock(importedShift.from) && end.value === clock(importedShift.until) &&
    Number(load.value) === importedShift.load && fullDay.checked === importedShift.fullDay;
}
function plannerSummary() {
  if (!importedShift) return '';
  if (householdTarget) {
    const note = usingPlannerInputs()
      ? 'Peak simultaneous load ' + fmt(householdTarget.peakLoad) + ' kW · ' + householdTarget.hours + ' h off-grid backup · ' + fmt(householdTarget.energy) + ' kWh/day target.'
      : 'Using the edited hours and a constant running load.';
    return 'From Household Power check · ' + note;
  }
  const equipment = plannerShift.equipment.map(item => item.label + ' (' + fmt(item.kw) + ' kW)').join(', ');
  const sourceNote = plannerShift.profile
    ? 'The comparison uses the imported hour-by-hour schedule. Peak load is '+fmt(plannerShift.load)+' kW.'
    : 'Hours and running load are filled in below.';
  return 'From the working-hours planner · ' + equipment + '. ' +
    (usingPlannerInputs() ? sourceNote : 'Using the edited hours and a constant running load.');
}
function updateShift() {
  end.disabled = fullDay.checked;
  if (fullDay.checked) end.value = start.value;
  if (importedShift) {
    get('quote-import').textContent = plannerSummary();
    get('quote-import').hidden = false;
  }
  get('target-load-label').textContent = usingPlannerInputs() && importedShift.profile ? 'Imported peak load (kW)' : 'Running load (kW)';
}
updateShift();

const definitions = [
  ['pv', 'Total panel capacity (kWp)'], ['price', 'Installed price (₦)'],
  ['inverter', 'Continuous inverter output (kW)'], ['kva', 'Continuous backup apparent output (kVA)'],
  ['capacity', 'Quoted battery energy (kWh)']
];

function numberField(letter, id, caption, max = 1e12) {
  return '<label data-field="' + id + '">' + caption + '<input id="q' + letter + '-' + id + '" type="number" min="0" max="' + max + '" step="any"></label>';
}
for (const letter of letters) {
  const group = document.createElement('fieldset');
  group.className = 'quote-input';
  group.innerHTML = '<legend>Quote ' + letter + '</legend><div class="quote-numbers">' +
    definitions.map(([id, caption]) => numberField(letter, id, caption)).join('') +
    '<label>Battery figure describes<select id="q' + letter + '-basis"><option value="unknown">Unspecified</option><option value="ac">Usable AC energy at loads</option><option value="dc">Usable DC battery energy</option><option value="nominal">Nominal DC battery energy</option></select></label>' +
    numberField(letter, 'usable', 'Usable share of nominal energy (%)', 100) +
    numberField(letter, 'efficiency', 'One-way DC-to-AC efficiency (%)', 100) + '</div>' +
    '<p class="hint">Enter continuous backup ratings only. Omit any surge ratings. Leave kW blank when the installer gives only kVA.</p>' +
    '<label>Warranty terms and exclusions<textarea maxlength="550" id="q' + letter + '-warranty" placeholder="Panels, battery, inverter, workmanship and claims"></textarea></label>';
  inputs.append(group);
}
function control(letter, key) { return get('q' + letter + '-' + key); }
function revealBasis(letter) {
  const mode = control(letter, 'basis').value;
  for (const [key, show] of [['usable', mode === 'nominal'], ['efficiency', ['nominal','dc'].includes(mode)]]) {
    control(letter,key).closest('label').hidden = !show;
    control(letter,key).disabled = !show;
  }
}
for (const letter of letters) revealBasis(letter);

const keys = [...definitions.map(d => d[0]), 'basis', 'usable', 'efficiency', 'warranty'];
function values(letter) { return Object.fromEntries(keys.map(key => [key, control(letter,key).value])); }
function hasQuotedValues() {
  return letters.some(l => keys.some(k => k !== 'basis' ? control(l,k).value.trim() !== '' : control(l,k).value !== 'unknown'));
}
function put(letter, raw) {
  for (const k of keys) control(letter,k).value = raw[k] ?? (k === 'basis' ? 'unknown' : '');
  revealBasis(letter);
}
function stale() {
  if (current) get('quote-status').textContent = 'Entries changed. Compare again to refresh the figures and questions.';
  else get('quote-status').textContent = '';
  get('quote-copy-status').textContent = '';
  current = null;
  output.hidden = true;
}
form.addEventListener('input', e => {
  if (e.target === fullDay) {
    if (fullDay.checked) previousEnd = end.value;
    else end.value = previousEnd;
  }
  if ([start,end,load,fullDay].includes(e.target)) updateShift();
  for (const l of letters) if (e.target === control(l, 'basis')) revealBasis(l);
  if (isExample && inputs.contains(e.target)) sampleEdited = true;
  stale();
});
function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}
function coverageText(result, target) {
  if (result.coveredHours === null) return 'Coverage unknown. Ask for ' + result.missing.join(', ') + '.';
  if (target.profile) {
    const limits = {power:'The scheduled load then exceeds the quoted output.',energy:'The battery then runs short.',complete:'The model covers the full schedule.'};
    return fmt(result.coveredHours)+' of '+fmt(target.duration)+' hours continuously from the start of the shift. '+limits[result.coverageLimit];
  }
  const reason = result.powerPass === false ? 'Continuous output is below the combined running load.' :
    result.delivered === 0 ? 'There is no usable battery energy at the appliances.' :
    result.coveredHours < target.duration ? 'The usable battery energy runs out before the shift ends.' : 'The model covers the whole shift.';
  return fmt(result.coveredHours) + ' of ' + fmt(target.duration) + ' hours · ' + reason;
}
function quoteResult(letter, result, target) {
  const card = element('article');
  card.className = 'quote-result';
  card.append(element('h3', 'Quote ' + letter));
  const coverage = element('p', coverageText(result, target));
  coverage.className = 'quote-coverage';
  card.append(coverage);
  if (result.coveredHours !== null) {
    const bar = element('progress');
    bar.max = target.duration; bar.value = result.coveredHours;
    bar.setAttribute('aria-label', 'Estimated shift hours covered by quote ' + letter);
    bar.setAttribute('aria-valuetext', fmt(result.coveredHours) + ' of ' + fmt(target.duration) + ' hours');
    card.append(bar);
  }
  const details = element('dl');
  function row(label, value) { details.append(element('dt',label), element('dd',value)); }
  const mark = (actual, pass, unit) => actual === null ? 'Insufficient information' :
    fmt(actual) + ' ' + unit + (pass ? ' · meets this target' : ' · below this target');
  const powerResult = result.excludedByKva
    ? fmt(result.kva) + ' kVA continuous limits real output to at most ' + fmt(result.kva) + ' kW · below this target'
    : mark(result.inverter,result.powerPass,'kW');
  row('Continuous power needed · ' + fmt(target.kw) + ' kW', powerResult);
  row('Stored energy needed · ' + fmt(target.energy) + ' kWh AC', mark(result.delivered,result.energyPass,'kWh AC'));
  if (result.delivered !== null && !target.profile) {
    row('Energy-only duration at this load', fmt(result.delivered / target.kw) + ' h · assumes the system can deliver the load');
  }
  if (result.capacity !== null) {
    const basis = {unknown:'basis unspecified',ac:'usable AC',dc:'usable DC',nominal:'nominal DC'}[result.basis];
    const parts = [fmt(result.capacity) + ' kWh ' + basis];
    if (result.usable !== null) parts.push(fmt(result.usable) + '% usable');
    if (result.efficiency !== null) parts.push(fmt(result.efficiency) + '% one-way efficiency');
    row('Battery figures entered', parts.join(' · '));
  }
  row('Panel capacity', result.pv === null ? 'Unspecified' : fmt(result.pv) + ' kWp');
  if (result.kva !== null) row('Continuous backup apparent output', fmt(result.kva) + ' kVA');
  row('Installed price', result.price === null ? 'Unspecified' : '₦' + fmt(result.price));
  row('Warranty wording entered', result.warranty || 'Unspecified');
  const questions = element('ol');
  for (const question of result.questions) questions.append(element('li', question));
  card.append(details, element('h4','Three questions for installer ' + letter), questions);
  return card;
}
function compare(focus = true) {
  current = null; output.hidden = true;
  if (!hasQuotedValues()) { get('quote-status').textContent = 'Enter figures from a quote or try the illustrative pair.'; return; }
  try {
    const target = eveningTarget({from:start.value,until:end.value,load:load.value,fullDay:fullDay.checked,
      profile:usingPlannerInputs() ? importedShift.profile ?? null : null});
    const results = letters.map(l => {
      try { return compareQuote(values(l), target); }
      catch (e) { throw Error('Quote ' + l + '. ' + e.message); }
    });
    const loadText = target.profile ? ' hours with a peak of ' : ' hours at ';
    const summary = target.label + ' · ' + fmt(target.duration) + loadText + fmt(target.kw) + ' kW · ' + fmt(target.energy) + ' kWh needed.';
    const exampleLabel = isExample ? (sampleEdited ? 'Adapted from illustrative figures. ' : 'Illustrative pair. ') : '';
    current = {summary, target, results, exampleLabel, planner:plannerSummary()};
    get('quote-target').textContent = exampleLabel + summary;
    get('quote-results').replaceChildren(...letters.map((l,i) => quoteResult(l,results[i],target)));
    get('quote-status').textContent = isExample ? 'Illustrative equipment figures and prices. Replace them with the written terms of your quotes.' : 'Comparison ready.';
    output.hidden = false;
    if (focus) get('quote-results-title').focus();
  } catch (e) { get('quote-status').textContent = e.message; }
}
form.addEventListener('submit', e => { e.preventDefault(); compare(); });
get('quote-example').addEventListener('click', () => {
  if (hasQuotedValues() && (!isExample || sampleEdited) && !window.confirm('Replace the two quote entries with illustrative figures?')) return;
  letters.forEach((l,i) => put(l, illustrativeQuotes[i]));
  isExample = true; sampleEdited = false;
  compare();
});
get('quote-clear').addEventListener('click', () => {
  if (!hasQuotedValues() || !window.confirm('Clear both quote entries and keep your working hours?')) return;
  letters.forEach(l => put(l, {}));
  stale(); isExample = false; sampleEdited = false; get('quote-status').textContent = 'Both quote entries cleared.';
});
function questionText() {
  if (!current) return '';
  return ['PowerLens Nigeria · Solar quote questions', current.exampleLabel + current.summary, current.planner,
    (current.target.profile ? 'Uses the planned load for each hour.' : 'Uses a constant running load.')+' Battery starts full. Assumes adequate discharge power and no recharging during the shift.',
    ...current.results.map((result,i) => ['Installer ' + letters[i], coverageText(result,current.target), ...result.questions.map((q,j) => (j+1) + '. ' + q)].join('\n'))].filter(Boolean).join('\n\n');
}
get('quote-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(questionText()); get('quote-copy-status').textContent = 'Installer questions copied.'; }
  catch { get('quote-copy-status').textContent = 'Copy is unavailable here. Download the questions or select the text in the comparison.'; }
});
get('quote-download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([questionText()+'\n'],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a'); a.href=url; a.download='powerlens-solar-quote-questions.txt';
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),30000);
  get('quote-copy-status').textContent='Installer questions prepared for download.';
});
get('quote-print').addEventListener('click', () => window.print());
get('quote-app').hidden = false;
