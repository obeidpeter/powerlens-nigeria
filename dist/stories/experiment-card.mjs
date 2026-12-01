import {scenarioQr} from './vendor/scenario-qr.mjs';

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const candidate = line ? line + ' ' + word : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawExperimentCard(canvas, snapshot) {
  const width = 820, inset = 44, inner = width - inset * 2;
  const column = (inner - 26) / 2, green = '#173e32', muted = '#44584b';
  const blocks = [];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Card drawing unavailable');
  let y = 36;

  function textBlock(value, x, top, maxWidth, font, leading, colour) {
    ctx.font = font;
    const lines = wrap(ctx, value, maxWidth);
    blocks.push(() => {
      ctx.font = font;
      ctx.fillStyle = colour;
      ctx.textBaseline = 'top';
      lines.forEach((line, index) => ctx.fillText(line, x, top + index * leading));
    });
    return top + lines.length * leading;
  }
  function rule(top) {
    blocks.push(() => {
      ctx.fillStyle = '#c6cdbf';
      ctx.fillRect(inset, top, inner, 2);
    });
  }

  y = textBlock('PowerLens Nigeria', inset, y, inner, 'bold 27px Inter, sans-serif', 32, green) + 12;
  y = textBlock(snapshot.section, inset, y, inner, '18px Inter, sans-serif', 25, muted) + 10;
  y = textBlock(snapshot.title, inset, y, inner, '43px Baskervville, Georgia, serif', 51, green) + 16;
  rule(y); y += 16;
  y = textBlock(snapshot.basis, inset, y, inner, 'bold 19px Inter, sans-serif', 25, '#81452c') + 5;
  y = textBlock(snapshot.headline, inset, y, inner, 'bold 27px Inter, sans-serif', 35, green) + 15;

  const pair = (entries, valueFont, valueLead) => {
    for (let i = 0; i < entries.length; i += 2) {
      const bottoms = entries.slice(i, i + 2).map(([label, value], side) => {
        const x = inset + side * (column + 26);
        const top = textBlock(label, x, y, column, '18px Inter, sans-serif', 25, muted);
        return textBlock(value, x, top + 2, column, valueFont, valueLead, green);
      });
      y = Math.max(...bottoms) + 15;
    }
  };
  pair(snapshot.metrics.slice(0, 2).map(m => [m.label, m.value]), 'bold 25px Inter, sans-serif', 30);
  rule(y); y += 18;
  y = textBlock('Selected settings', inset, y, inner, 'bold 23px Inter, sans-serif', 30, green) + 7;
  pair(snapshot.settings, 'bold 20px Inter, sans-serif', 27);
  rule(y); y += 20;

  const matrix = scenarioQr(snapshot.url);
  const pitch = Math.max(3, Math.floor(185 / (matrix.length + 8)));
  const qrWidth = (matrix.length + 8) * pitch;
  const qrTop = y;
  blocks.push(() => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(inset, qrTop, qrWidth, qrWidth);
    ctx.fillStyle = '#14251a';
    for (let row = 0; row < matrix.length; row++) {
      for (let col = 0; col < matrix.length; col++) {
        if (matrix[row][col]) ctx.fillRect(inset + (col + 4) * pitch, qrTop + (row + 4) * pitch, pitch, pitch);
      }
    }
  });
  const x = inset + qrWidth + 24, space = width - inset - x;
  let footer = textBlock('Scan to reopen this experiment', x, y + 16, space, 'bold 24px Inter, sans-serif', 31, green);
  footer = textBlock('The link restores these choices for readers with site access.', x, footer + 7, space, '20px Inter, sans-serif', 28, muted);
  canvas.width = width;
  canvas.height = Math.ceil(Math.max(qrTop + qrWidth, footer) + 36);
  ctx.fillStyle = '#faf8ef';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  blocks.forEach(draw => draw());
  return canvas;
}

export async function createExperimentCard(snapshot) {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = drawExperimentCard(document.createElement('canvas'), snapshot);
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image export unavailable')), 'image/png');
  });
}
