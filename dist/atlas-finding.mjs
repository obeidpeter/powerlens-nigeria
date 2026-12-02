const measures = {
  member: {
    title: 'People with household electricity',
    definition: 'Share of household members living in a household with electricity.',
    note: 'Household access does not measure daily hours of supply.'
  },
  grid: {
    title: 'Households on the grid',
    definition: 'Share of all households reporting an interconnected grid connection.',
    note: 'A grid connection can coexist with long outages.'
  },
  offgrid: {
    title: 'Households with off-grid electricity',
    definition: 'Share of all households reporting the survey’s off-grid electricity category.',
    note: 'Each household was counted in one electricity category.'
  },
  pilot: {
    title: 'Dwellings connected to the grid',
    definition: 'Share of surveyed dwellings with a national grid connection.',
    note: 'The residential energy survey covered nine selected states.'
  },
  receipt: {
    title: 'Connected homes receiving power',
    definition: 'Share of connected households receiving any electricity in the previous 30 days.',
    note: 'Even a brief period of supply could qualify in the nine-state survey.'
  },
  billing: {
    title: 'Homes on estimated billing',
    definition: 'Share of supplied households reporting estimated billing.',
    note: 'The nine-state survey asked households about billing.'
  }
};

function periodLabel(period) {
  if (!period.includes(' to ')) return period;
  const date = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  return period.split(' to ').map(value => date.format(new Date(value + 'T00:00:00Z'))).join(' – ');
}

export function makeFinding({states, layers, sources}, id, origin) {
  const measure = measures[id];
  const layer = layers[id];
  const source = sources.get(layer.source);
  const period = periodLabel(source.period);
  const rows = states.map(state => {
    const value = state[layer.key];
    let coverage = null;
    if (source.id === 'mics' && state.partial) coverage = 'Partial sample';
    else if (!Number.isFinite(value)) {
      coverage = source.id === 'pilot' && state.pilot_grid_pct === null ? 'Outside sample' : 'Unavailable';
    }
    return {
      id:state.id, name:state.name, value:coverage ? null : value,
      label:coverage || value.toFixed(1) + '%', coverage
    };
  });
  const partial = rows.some(row => row.coverage === 'Partial sample');
  const comparable = rows.every(row => row.value !== null);
  const gap = comparable ? Math.abs(rows[0].value - rows[1].value).toFixed(1) : null;
  const gapSentence = gap === null ? '' : gap === '0.0'
    ? 'Both states have the same published estimate.'
    : 'The estimates differ by ' + gap + ' percentage points.';
  const note = partial ? 'Borno’s 2021 survey covered seven LGAs. A statewide estimate is unavailable.' : measure.note;
  const observations = rows.map(row => {
    if (row.coverage === 'Outside sample') return row.name + ' was outside the survey sample';
    if (row.coverage === 'Partial sample') return row.name + ' had partial coverage';
    if (row.coverage === 'Unavailable') return row.name + ' has no published estimate for this measure';
    return row.name + ' recorded ' + row.label;
  });
  const paragraph = [period + ' survey. ' + measure.definition, observations.join(' and ') + '.', gapSentence, note].filter(Boolean).join(' ');
  const url = new URL('/atlas-compare.html', origin);
  url.searchParams.set('state', rows[0].id);
  url.searchParams.set('peer', rows[1].id);
  if (id !== 'member') url.searchParams.set('finding', id);
  url.hash = 'share-finding';
  const text = paragraph + ' Source · ' + source.organisation + ', ' + source.title + '. ' + source.url + ' State comparison · ' + url.href;
  return {measure, period, source, rows, gapSentence, note, paragraph, text};
}

function line(ctx, x, y, endX, endY, color) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Break long publisher URLs as well as prose so the citation remains inside the image.
function wrap(ctx, text, width) {
  const lines = [];
  let current = '';
  for (const word of text.split(' ')) {
    const candidate = current ? current + ' ' + word : word;
    if (ctx.measureText(candidate).width <= width) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = '';
    for (const char of word) {
      if (current && ctx.measureText(current + char).width > width) {
        lines.push(current);
        current = '';
      }
      current += char;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function drawCard(ctx, finding) {
  const {measure, period, rows, gapSentence, note, source} = finding;
  const ink = '#eff8ff', muted = '#b8cadd', aqua = '#65f2ee', amber = '#ffc895';
  const sans = 'Inter, Arial, sans-serif', display = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  const margin = 64, right = 1016, width = right - margin;
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1080);
  gradient.addColorStop(0, '#142c3d');
  gradient.addColorStop(.58, '#0c1b2a');
  gradient.addColorStop(1, '#091420');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = aqua;
  ctx.fillRect(0, 0, 1080, 9);
  for (let x = 780; x <= 1080; x += 38) line(ctx, x, 9, x, 200, '#183443');
  for (let y = 34; y <= 200; y += 38) line(ctx, 780, y, 1080, y, '#183443');

  function style(size, weight, family, color) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }
  function paragraph(text, y, leading) {
    for (const row of wrap(ctx, text, width)) {
      ctx.fillText(row, margin, y);
      y += leading;
    }
    return y;
  }
  style(32, 700, display, aqua);
  ctx.fillText('POWERLENS NIGERIA  /  STATE ATLAS', margin, 49);
  style(30, 500, sans, muted);
  ctx.fillText('Survey period  ·  ' + period, margin, 110);
  style(72, 700, display, ink);
  const titleEnd = paragraph(measure.title, 164, 74);
  style(34, 400, sans, muted);
  const definitionEnd = paragraph(measure.definition, titleEnd + 15, 41);
  const firstY = Math.max(347, definitionEnd + 32);

  rows.forEach((row, index) => {
    const y = firstY + index * 113;
    const accent = index ? amber : aqua;
    line(ctx, margin, y, right, y, '#486174');
    ctx.fillStyle = accent;
    ctx.fillRect(margin, y + 29, 7, 48);
    style(41, 700, display, ink);
    ctx.fillText(row.name, margin + 22, y + 28, 590);
    style(row.coverage ? 41 : 59, 700, display, accent);
    ctx.textAlign = 'right';
    ctx.fillText(row.label, right, y + (row.coverage ? 29 : 18), 317);
  });
  line(ctx, margin, firstY + 226, right, firstY + 226, '#486174');
  let cursor = firstY + 253;
  if (gapSentence) {
    style(37, 700, display, ink);
    cursor = paragraph(gapSentence, cursor, 41) + 7;
  }
  style(32, 400, sans, muted);
  cursor = paragraph(note, cursor, 38);
  const sourceY = Math.max(835, cursor + 18);
  line(ctx, margin, sourceY, right, sourceY, '#486174');
  style(29, 700, display, aqua);
  ctx.fillText('ORIGINAL SOURCE  /  ' + source.organisation, margin, sourceY + 19);
  style(27, 500, sans, ink);
  const sourceEnd = paragraph(source.title, sourceY + 62, 32);
  style(22, 400, sans, muted);
  paragraph(source.url, sourceEnd + 9, 27);
}

function mountFinding(section) {
  const get = id => document.getElementById(id);
  const select = get('finding-indicator'), paragraph = get('finding-paragraph'), source = get('finding-source');
  const download = get('finding-download'), copy = get('finding-copy'), fallback = get('finding-fallback');
  const canvas = get('finding-card'), status = get('finding-status');
  const ctx = canvas.getContext('2d');
  let pair, finding;

  function render() {
    finding = makeFinding(pair, select.value, location.origin);
    paragraph.textContent = finding.paragraph;
    source.href = finding.source.url;
    source.textContent = 'Read the original survey · ' + finding.source.organisation;
    source.hidden = false;
    fallback.hidden = true;
    status.textContent = '';
    if (ctx) {
      drawCard(ctx, finding);
      canvas.setAttribute('aria-label', finding.paragraph + ' Source · ' + finding.source.title + '.');
      get('finding-image').hidden = false;
    }
    download.disabled = !ctx || typeof canvas.toBlob !== 'function';
    copy.disabled = false;
  }
  section.addEventListener('atlas-pair', event => {
    pair = event.detail;
    if (select.disabled) {
      select.replaceChildren();
      for (const id of Object.keys(measures)) {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = measures[id].title + ' · ' + pair.layers[id].period;
        select.append(option);
      }
      const saved = new URL(location.href).searchParams.get('finding');
      select.value = Object.hasOwn(measures, saved) ? saved : 'member';
      select.disabled = false;
    }
    render();
  });
  select.addEventListener('change', render);
  if (document.fonts) {
    Promise.all([document.fonts.load('700 72px "Barlow Condensed"'), document.fonts.load('500 34px Inter')])
      .then(() => { if (ctx && finding) drawCard(ctx, finding); }).catch(() => {});
  }
  copy.addEventListener('click', async () => {
    const snapshot = finding;
    try {
      await navigator.clipboard.writeText(snapshot.text);
      if (snapshot === finding) status.textContent = 'Paragraph and source links copied.';
    } catch {
      if (snapshot !== finding) return;
      fallback.value = snapshot.text;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      status.textContent = 'Select Copy in your browser to copy the highlighted text.';
    }
  });
  download.addEventListener('click', () => {
    const snapshot = finding;
    const filename = ['powerlens', ...snapshot.rows.map(row => row.id), select.value].join('-') + '.png';
    canvas.toBlob(blob => {
      if (!blob) {
        if (snapshot === finding) status.textContent = 'Image export is unavailable. You can still copy the sourced paragraph.';
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      if (snapshot === finding) status.textContent = 'Your square PNG is ready to save.';
    }, 'image/png');
  });
}

if (typeof document !== 'undefined') {
  const section = document.getElementById('share-finding');
  if (section) mountFinding(section);
}
