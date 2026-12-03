import {displayDate} from './review-calendar.mjs';

const DIRECTORY = '/data/chart-editions/';
const revisionPattern = /^[0-9a-f]{20}$/;
const number = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 2});

function element(tag, label, parent) {
  const node = document.createElement(tag);
  if (label !== undefined) node.textContent = label;
  if (parent) parent.append(node);
  return node;
}

function anchor(parent, label, url) {
  const link = element('a', label, parent);
  link.href = url;
  return link;
}

async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Chart archive unavailable');
  return response.json();
}

export async function loadEdition(params) {
  const revision = params.has('edition') ? params.get('edition') : (await read(DIRECTORY + 'current.json')).revision;
  if (!revisionPattern.test(revision)) throw new Error('Unknown chart edition');
  const data = await read(DIRECTORY + revision + '.json');
  return {...data, revision, sourcesById: new Map(data.sources.map(s => [s.id, s]))};
}

export function chartPath(path, id, range, revision) {
  return path + '?' + new URLSearchParams({series: id, range, edition: revision}).toString();
}

export function chartSelection(edition, params, defaultRange) {
  const id = params.has('series') ? params.get('series') : edition.series[0]?.id;
  const series = edition.series.find(s => s.id === id);
  const range = params.get('range') ?? defaultRange;
  if (!series) return {error: 'The requested chart series could not be found.', range};
  if (!['recent', 'all'].includes(range)) return {error: 'The requested chart window could not be found.', series};
  return {series, range};
}

export function visiblePoints(series, range) {
  return range === 'all' ? series.points : series.points.slice(-8);
}

export function scaleMaximum(series) {
  if (series.unit === '%') return 100;
  const high = Math.max(1, ...series.points.filter(p => Number.isFinite(p.value)).map(p => p.value));
  const step = 10 ** Math.floor(Math.log10(high));
  return Math.ceil(high / step) * step;
}

function valueText(series, point, exact) {
  if (!Number.isFinite(point.value)) return point.status || 'No verified observation';
  if (series.id === 'metering') return point.value.toFixed(2);
  return exact ? String(point.value) : number.format(point.value);
}

export function chartCsv(edition, series, points) {
  const rows = [['series_id', 'series', 'definition', 'period', 'value', 'unit', 'status', 'source_title', 'source_publication', 'source_url', 'reviewed', 'chart_edition']];
  for (const point of points) {
    const source = edition.sourcesById.get(point.sourceId);
    rows.push([series.id, series.label, series.definition, point.period, point.value === null ? '' : valueText(series, point, true),
      series.unit, point.status || 'Published', source?.title, source?.date, source?.url,
      point.reviewedAt?.slice(0,10) || source?.accessed || edition.asOf, edition.revision]);
  }
  return rows.map(row => row.map(value => '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n') + '\r\n';
}

export function chartError(container, message, retry = false) {
  container.replaceChildren();
  const note = element('p', message + ' ', container);
  note.className = 'pl-note';
  anchor(note, 'Choose a chart in the data centre', '/data.html');
  if (retry) {
    note.append(' · ');
    anchor(note, 'Try this address again', location.href);
  }
}

function chartFigure(parent, series, points) {
  const figure = element('figure', undefined, parent);
  figure.className = 'national-chart';
  const maximum = scaleMaximum(series);
  element('figcaption', 'Scale from 0 to ' + number.format(maximum) + ' ' + series.unit, figure);
  const axisRow = element('div', undefined, figure);
  axisRow.className = 'national-chart-row';
  axisRow.setAttribute('aria-hidden', 'true');
  element('span', '', axisRow);
  const ticks = element('div', undefined, axisRow);
  ticks.className = 'national-chart-ticks';
  for (const mark of [0, maximum / 2, maximum]) element('span', number.format(mark), ticks);
  for (const point of points) {
    const row = element('div', undefined, figure);
    row.className = 'national-chart-row';
    element('span', displayDate(point.period), row);
    if (!Number.isFinite(point.value)) {
      const gap = element('span', valueText(series, point, false), row);
      gap.className = 'national-chart-gap';
      continue;
    }
    const track = element('span', undefined, row);
    track.className = 'national-chart-track';
    track.setAttribute('aria-hidden', 'true');
    const bar = element('i', undefined, track);
    bar.style.width = (100 * point.value / maximum) + '%';
    element('strong', valueText(series, point, false) + (series.unit === '%' ? '%' : ' ' + series.unit), row);
  }
}

function evidenceTable(parent, series, points, edition, opened) {
  const details = element('details', undefined, parent);
  details.open = opened;
  element('summary', 'Read the figures and their sources', details);
  const wrap = element('div', undefined, details);
  wrap.className = 'pl-tablebox';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', series.label + ' figures and sources');
  const table = element('table', undefined, wrap);
  table.className = 'pl-table';
  element('caption', series.label + ' · ' + series.unit, table);
  const header = element('tr', undefined, element('thead', undefined, table));
  ['Period', 'Value (' + series.unit + ')', 'Original source', 'Publication date'].forEach(label => {
    element('th', label, header).scope = 'col';
  });
  const body = element('tbody', undefined, table);
  for (const point of points) {
    const source = edition.sourcesById.get(point.sourceId);
    const row = element('tr', undefined, body);
    element('th', displayDate(point.period), row).scope = 'row';
    element('td', valueText(series, point, true), row);
    const sourceCell = element('td', undefined, row);
    if (source?.url?.startsWith('https://')) anchor(sourceCell, source.title, source.url);
    element('td', displayDate(source?.date) || 'Unspecified', row);
  }
}

export function renderChart(container, edition, series, range, standalone = false) {
  if (!document.getElementById('national-chart-styles')) {
    const css = element('link', undefined, document.head);
    css.id = 'national-chart-styles';
    css.rel = 'stylesheet';
    css.href = '/national-chart.css';
  }
  container.replaceChildren();
  const points = visiblePoints(series, range);
  if (standalone) {
    element('span', 'PowerLens Nigeria · Data centre', container).className = 'pl-cap';
    document.title = series.label + ' | PowerLens Nigeria';
  }
  element(standalone ? 'h1' : 'h2', series.label, container);
  element('p', series.definition, container);
  const coverage = (points.length ? displayDate(points[0].period) + ' to ' + displayDate(points.at(-1).period) + ' · ' : '') + points.length + ' periods · Unit ' + series.unit + ' · Edition reviewed ' + displayDate(edition.asOf);
  element('p', coverage, container).className = 'pl-source';
  const review = element('p', undefined, container);
  review.className = 'pl-source';
  review.dataset.reviewSeries = series.id;
  const lastObserved = series.points.findLast(point => Number.isFinite(point.value));
  review.dataset.reviewSource = lastObserved?.sourceId || series.sourceId;
  const lastSource = edition.sourcesById.get(review.dataset.reviewSource);
  review.dataset.reviewChecked = lastObserved?.reviewedAt?.slice(0,10) || lastSource?.accessed || edition.asOf;
  review.dataset.reviewDue = lastObserved?.reviewAfter || '';
  review.dataset.reviewSourceTitle = lastSource?.title || '';
  chartFigure(container, series, points);
  const originals = element('p', 'Sources · ', container);
  originals.className = 'pl-source';
  const ids = [...new Set(points.map(point => point.sourceId))];
  for (const [index, id] of ids.entries()) {
    const source = edition.sourcesById.get(id);
    if (index) originals.append(' / ');
    if (source?.url?.startsWith('https://')) anchor(originals, source.title, source.url);
  }
  evidenceTable(container, series, points, edition, standalone);
  const links = element('div', undefined, container);
  links.className = 'pl-tools';
  const route = chartPath('/chart.html', series.id, range, edition.revision);
  const share = anchor(links, standalone ? 'Explore this selection in the data centre' : 'Open shareable chart',
    standalone ? chartPath('/data.html', series.id, range, edition.revision) : route);
  share.className = 'pl-secondary';
  const csv = anchor(links, 'Download these ' + points.length + ' periods (CSV)', 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + chartCsv(edition, series, points)));
  csv.className = 'pl-secondary';
  csv.download = 'PowerLens-' + series.id + '-' + points[0]?.period + '-to-' + points.at(-1)?.period + '.csv';
  if (standalone) {
    const embed = element('details', undefined, container);
    element('summary', 'Embed this chart', embed);
    const iframe = document.createElement('iframe');
    iframe.title = series.label;
    iframe.setAttribute('width', '100%');
    iframe.setAttribute('height', '540');
    iframe.src = new URL(route, location.origin).href;
    element('code', iframe.outerHTML, embed);
    element('p', 'Embedding uses the access policy of the hosting site.', embed);
  }
}

function selectControl(container, label, choices, value) {
  const wrapper = element('label', label, container);
  const select = element('select', undefined, wrapper);
  select.setAttribute('aria-label', label);
  if (!choices.some(choice => choice[0] === value)) {
    const placeholder = element('option', 'Choose an option', select);
    placeholder.value = '';
    placeholder.disabled = true;
  }
  for (const [id, title] of choices) {
    const option = element('option', title, select);
    option.value = id;
  }
  select.value = choices.some(choice => choice[0] === value) ? value : '';
  return select;
}

export async function mountChartExplorer(controls, chart) {
  const params = new URLSearchParams(location.search);
  let edition;
  try {
    edition = await loadEdition(params);
  } catch {
    chartError(chart, 'This chart edition is unavailable.', true);
    return;
  }
  const initial = chartSelection(edition, params, 'recent');
  const box = element('div', undefined, controls);
  box.className = 'pl-controls';
  const seriesInput = selectControl(box, 'Historical series', edition.series.map(s => [s.id, s.label]), initial.series?.id);
  const rangeInput = selectControl(box, 'Display', [['recent', 'Latest 8 periods'], ['all', 'All periods']], initial.range);
  function update() {
    const url = new URL(location.href);
    url.searchParams.set('series', seriesInput.value);
    url.searchParams.set('range', rangeInput.value || 'recent');
    if (!rangeInput.value) rangeInput.value = 'recent';
    history.replaceState(null, '', url);
    const selected = chartSelection(edition, url.searchParams, 'recent');
    if (selected.error) chartError(chart, selected.error);
    else renderChart(chart, edition, selected.series, selected.range);
  }
  box.addEventListener('input', update);
  if (initial.error) chartError(chart, initial.error);
  else renderChart(chart, edition, initial.series, initial.range);
}
