import { chartError, chartSelection, loadEdition, renderChart } from './chart-view.mjs';

const container = document.querySelector('main');
const params = new URLSearchParams(location.search);
try {
  const edition = await loadEdition(params);
  const { series, range, error } = chartSelection(edition, params, 'all');
  if (error) chartError(container, error);
  else renderChart(container, edition, series, range, true);
} catch {
  chartError(container, 'This chart edition is unavailable.');
}
