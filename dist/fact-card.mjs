// Pure client-side generator for 1200x630 shareable PowerLens Nigeria fact cards (SVG & PNG).
// Zero external dependencies; embeds primary source attribution and CC BY 4.0 credit.

function escXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function wrapLines(text, maxChars = 56, maxLines = 3) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) line = word;
    else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
    else {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

export function buildFactCardSvg({
  eyebrow = 'POWERLENS NIGERIA · VERIFIED DATA',
  title = '',
  subtitle = '',
  metrics = [],
  source = 'Source: NERC primary records · PowerLens Nigeria (CC BY 4.0)',
  edition = 'Public edition 28',
} = {}) {
  const titleLines = wrapLines(title, 34, 2);
  const subLines = wrapLines(subtitle, 66, 2);
  const safeMetrics = (metrics || []).slice(0, 4);

  const titleSvg = titleLines.map((line, i) =>
    `<text x="64" y="${152 + i * 54}" fill="#edf5ff" font-size="44" font-weight="700" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(line)}</text>`
  ).join('\n');

  const subStart = 152 + titleLines.length * 54 + 6;
  const subSvg = subLines.map((line, i) =>
    `<text x="64" y="${subStart + i * 30}" fill="#b3c7dc" font-size="22" font-weight="400" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(line)}</text>`
  ).join('\n');

  const cardY = 310;
  const gap = 20;
  const count = Math.max(1, safeMetrics.length);
  const cardW = Math.floor((1072 - gap * (count - 1)) / count);
  const cardsSvg = safeMetrics.map((m, i) => {
    const x = 64 + i * (cardW + gap);
    const labelLines = wrapLines(m.label || '', Math.max(14, Math.floor(cardW / 12)), 2);
    const valText = String(m.value ?? '');
    const valSize = valText.length > 18 ? 24 : valText.length > 12 ? 30 : 36;
    const noteLine = m.note ? wrapLines(m.note, Math.max(16, Math.floor(cardW / 11)), 1)[0] : '';
    return `
      <rect x="${x}" y="${cardY}" width="${cardW}" height="176" rx="14" fill="#101f30" stroke="#2c445c" stroke-width="2"/>
      ${labelLines.map((l, j) => `<text x="${x + 22}" y="${cardY + 38 + j * 22}" fill="#9ab3cc" font-size="17" font-weight="600" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(l)}</text>`).join('')}
      <text x="${x + 22}" y="${cardY + 114}" fill="#50e6f2" font-size="${valSize}" font-weight="700" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(valText)}</text>
      ${noteLine ? `<text x="${x + 22}" y="${cardY + 150}" fill="#c6d8ea" font-size="16" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(noteLine)}</text>` : ''}
    `;
  }).join('\n');

  const sourceLines = wrapLines(source, 86, 2);
  const sourceSvg = sourceLines.map((l, i) =>
    `<text x="64" y="${546 + i * 24}" fill="#9ab3cc" font-size="17" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(l)}</text>`
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="${escXml(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#07111f"/>
      <stop offset="100%" stop-color="#0f2338"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="0" y="0" width="1200" height="10" fill="#50e6f2"/>
  <text x="64" y="84" fill="#50e6f2" font-size="19" font-weight="700" letter-spacing="1.6" font-family="system-ui,-apple-system,Segoe UI,sans-serif">${escXml(eyebrow.toUpperCase())}</text>
  ${titleSvg}
  ${subSvg}
  ${cardsSvg}
  <line x1="64" y1="514" x2="1136" y2="514" stroke="#243a50" stroke-width="1.5"/>
  ${sourceSvg}
  <text x="1136" y="596" text-anchor="end" fill="#edf5ff" font-size="18" font-weight="700" font-family="system-ui,-apple-system,Segoe UI,sans-serif">PowerLens Nigeria · ${escXml(edition)} · CC BY 4.0</text>
</svg>`;
}

export function downloadSvgCard(svgText, filename = 'powerlens-fact-card.svg') {
  const blob = new Blob([svgText], {type: 'image/svg+xml;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadPngCard(svgText, filename = 'powerlens-fact-card.png') {
  const blob = new Blob([svgText], {type: 'image/svg+xml;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Could not rasterize PNG card in this browser.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 1200, 630);
    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas PNG export unavailable.')), 'image/png');
    });
    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
