import {buildFactCardSvg, downloadPngCard, downloadSvgCard} from './fact-card.mjs';

const box = document.getElementById('grid-fact-card');
if (box) {
  const cardData = {
    eyebrow: 'POWERLENS NIGERIA · NATIONAL GRID LEDGER',
    title: 'National Grid Collapse Ledger (2025–Q2 2026)',
    subtitle: 'Source-backed count of total and partial collapses from NERC quarterly and annual reports',
    metrics: [
      {label: 'Recorded (Q1 2025–Q2 2026)', value: box.dataset.total || '4', note: (box.dataset.full || '3') + ' total · ' + (box.dataset.partial || '1') + ' partial'},
      {label: 'Zero-Collapse Quarters', value: box.dataset.calm || '3 of 6', note: 'Including Q2 2026'},
      {label: 'Annual Benchmark', value: '9 → 2', note: '2024 vs. 2025 (NERC)'},
    ],
    source: 'Source: NERC Quarterly Reports (2025 Q1–2026 Q2) & 2025 Annual Report · Reviewed ' + (box.dataset.reviewed || '2026-12-03'),
  };
  const status = document.createElement('p');
  status.className = 'fact-card-note';
  status.textContent = 'Download an attributed 1200×630 summary card for WhatsApp or X.';

  const pngBtn = document.createElement('button');
  pngBtn.type = 'button';
  pngBtn.textContent = 'Download share card (PNG)';
  pngBtn.addEventListener('click', async () => {
    try {
      await downloadPngCard(buildFactCardSvg(cardData), 'powerlens-grid-ledger.png');
      status.textContent = 'Downloaded PNG share card.';
    } catch {
      downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-grid-ledger.svg');
      status.textContent = 'Downloaded SVG share card.';
    }
  });

  const svgBtn = document.createElement('button');
  svgBtn.type = 'button';
  svgBtn.textContent = 'Download share card (SVG)';
  svgBtn.addEventListener('click', () => {
    downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-grid-ledger.svg');
    status.textContent = 'Downloaded SVG share card.';
  });

  box.append(pngBtn, svgBtn, status);
  box.hidden = false;
}
