import { chartError, chartSelection, loadEdition, renderChart } from './chart-view.mjs';

const container = document.querySelector('main');
const params = new URLSearchParams(location.search);
function showFallback(message, retry = false) {
  const notice = document.createElement('div');
  container.prepend(notice);
  chartError(notice, message + ' The tables below show the current published edition.', retry);
}

try {
  const edition = await loadEdition(params);
  const { series, range, error } = chartSelection(edition, params, 'all');
  if (error) showFallback(error);
  else renderChart(container, edition, series, range, true);
} catch {
  showFallback('The requested chart could not load.', true);
}
