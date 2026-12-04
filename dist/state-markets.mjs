import {buildFactCardSvg, downloadPngCard, downloadSvgCard} from './fact-card.mjs';

const controls = document.getElementById('sm-controls');
const filterEl = document.getElementById('sm-filter');
const searchEl = document.getElementById('sm-search');
const countEl = document.getElementById('sm-count');
const tbody = document.getElementById('sm-tbody');

if (controls && tbody) {
  const rows = [...tbody.querySelectorAll('tr')];
  function apply() {
    const mode = filterEl.value;
    const words = searchEl.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const tr of rows) {
      const stage = tr.dataset.stage;
      const missing = tr.dataset.missingContact === '1';
      const hay = tr.dataset.search || '';
      const stageOk = mode === 'all'
        || (mode === 'state' && (stage === 'state' || stage === 'tariff'))
        || (mode === 'transition' && stage === 'transition')
        || (mode === 'tariff' && stage === 'tariff')
        || (mode === 'missing-contact' && missing)
        || (mode === 'federal' && stage === 'federal');
      const queryOk = !words.length || words.every(w => hay.includes(w));
      const visible = stageOk && queryOk;
      tr.hidden = !visible;
      if (visible) shown++;
    }
    countEl.textContent = 'Showing ' + shown + ' of ' + rows.length + ' jurisdictions.';
  }
  filterEl.addEventListener('change', apply);
  searchEl.addEventListener('input', apply);
  controls.hidden = false;
  apply();
}

const cardBox = document.getElementById('sm-fact-card');
if (cardBox) {
  const cardData = {
    eyebrow: 'POWERLENS NIGERIA · ELECTRICITY ACT 2023 TRACKER',
    title: 'State Electricity Market Decentralisation',
    subtitle: 'Verified post-Electricity Act 2023 transfer milestones across Nigeria’s 36 states and the FCT',
    metrics: [
      {label: 'State Oversight Confirmed', value: cardBox.dataset.confirmed || '16', note: '+ ' + (cardBox.dataset.transition || '1') + ' transfer in effect'},
      {label: 'Sub-DisCos Licensed', value: cardBox.dataset.subdiscos || '15 states', note: 'NERC 2025 Annual Report'},
      {label: 'State Tariff Orders', value: cardBox.dataset.tariffs || '1 verified', note: 'Enugu EERC Band A'},
    ],
    source: 'Source: NERC Transfer Orders, SERC Directory & 2025 Annual Report · Reviewed ' + (cardBox.dataset.reviewed || '2026-12-03'),
  };
  const status = document.createElement('p');
  status.className = 'fact-card-note';
  status.textContent = 'Download an attributed 1200×630 summary card for WhatsApp or X.';
  const pngBtn = document.createElement('button');
  pngBtn.type = 'button';
  pngBtn.textContent = 'Download share card (PNG)';
  pngBtn.addEventListener('click', async () => {
    try {
      await downloadPngCard(buildFactCardSvg(cardData), 'powerlens-state-markets.png');
      status.textContent = 'Downloaded PNG share card.';
    } catch {
      downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-state-markets.svg');
      status.textContent = 'Downloaded SVG share card.';
    }
  });
  const svgBtn = document.createElement('button');
  svgBtn.type = 'button';
  svgBtn.textContent = 'Download share card (SVG)';
  svgBtn.addEventListener('click', () => {
    downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-state-markets.svg');
    status.textContent = 'Downloaded SVG share card.';
  });
  cardBox.append(pngBtn, svgBtn, status);
  cardBox.hidden = false;
}
