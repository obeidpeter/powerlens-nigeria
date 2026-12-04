import {buildDualTrendSvg, compareTwoDiscos, lossGap, meteringPaceRows, sortDiscoRows} from './disco-compare-model.mjs';
import {buildFactCardSvg, downloadPngCard, downloadSvgCard} from './fact-card.mjs';

// Live state/name filter for the 11-DisCo directory cards above the scorecard table.
const dirBar = document.getElementById('disco-dir-bar');
const dirInput = document.getElementById('disco-dir-filter');
const dirCount = document.getElementById('disco-dir-count');
const dirCards = [...document.querySelectorAll('.disco-dir-card')];
if (dirBar && dirInput && dirCards.length) {
  dirBar.hidden = false;
  const syncDir = () => {
    const terms = dirInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const card of dirCards) {
      const hay = (card.dataset.discoTerms || card.textContent || '').toLowerCase();
      const show = terms.every(t => hay.includes(t));
      card.hidden = !show;
      if (show) visible += 1;
    }
    if (dirCount) {
      dirCount.textContent = terms.length
        ? (visible ? `Showing ${visible} of ${dirCards.length} distributors` : 'No matching distributor. Try a state name (e.g. Lagos, Edo, Plateau).')
        : '';
    }
  };
  dirInput.addEventListener('input', syncDir);
}

const section = document.getElementById('compare');
const table = section?.querySelector('table.score-compare');
if (section && table) {
  const theadRow = table.querySelector('thead tr');
  const tbody = table.querySelector('tbody');

  // Parse existing server-rendered rows without altering their verified NERC numbers.
  const allRows = [...tbody.querySelectorAll('tr')];
  const totalRow = allRows.find(tr => tr.classList.contains('score-total'));
  const companyTrs = allRows.filter(tr => !tr.classList.contains('score-total'));

  const readNum = td => {
    const m = (td?.textContent || '').match(/\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : null;
  };

  const attachMeter = (td, val, tone) => {
    if (!td || val === null || !Number.isFinite(val)) return;
    const clamped = Math.max(0, Math.min(100, val));
    const track = document.createElement('span');
    track.className = 'score-bar-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'score-bar-fill score-bar-' + tone;
    fill.style.width = clamped.toFixed(1) + '%';
    track.append(fill);
    td.append(track);
  };

  const records = companyTrs.map(tr => {
    const link = tr.querySelector('th a');
    const tds = [...tr.querySelectorAll('td')];
    const company = (link?.textContent || tr.querySelector('th')?.textContent || '').trim();
    const slug = (link?.getAttribute('href') || '').replace(/^\/distributors\/|\.html$/g, '');
    const metering = readNum(tds[0]);
    const collection = readNum(tds[1]);
    const loss = readNum(tds[4]);
    const target = readNum(tds[5]);
    const gap = lossGap(loss, target);
    attachMeter(tds[0], metering, metering >= 70 ? 'good' : 'mid');
    attachMeter(tds[1], collection, collection >= 80 ? 'good' : collection >= 65 ? 'mid' : 'warn');
    attachMeter(tds[4], loss, loss <= 28 ? 'good' : loss <= 45 ? 'mid' : 'warn');
    const gapTd = document.createElement('td');
    gapTd.textContent = gap === null ? '–' : (gap > 0 ? '+' : '') + gap.toFixed(2);
    if (gap !== null && gap >= 20) gapTd.className = 'score-gap-high';
    tr.append(gapTd);
    return {
      tr,
      slug,
      company,
      metering,
      collection,
      billed: readNum(tds[2]),
      remittance: readNum(tds[3]),
      loss,
      target,
      gap,
    };
  });

  if (totalRow) {
    const tds = [...totalRow.querySelectorAll('td')];
    const totalGap = lossGap(readNum(tds[4]), readNum(tds[5]));
    const gapTd = document.createElement('td');
    gapTd.textContent = totalGap === null ? '–' : (totalGap > 0 ? '+' : '') + totalGap.toFixed(2);
    totalRow.append(gapTd);
  }

  // Append Loss Gap column header & wire interactive sorting across all 8 columns.
  const gapTh = document.createElement('th');
  gapTh.scope = 'col';
  gapTh.textContent = 'Loss gap (pp)';
  theadRow.append(gapTh);

  const keys = ['company', 'metering', 'collection', 'billed', 'remittance', 'loss', 'target', 'gap'];
  let sortKey = 'company';
  let sortDir = 'asc';
  const ths = [...theadRow.querySelectorAll('th')];

  function applySort(key) {
    if (sortKey === key) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    else {
      sortKey = key;
      sortDir = key === 'company' ? 'asc' : (key === 'loss' || key === 'target' || key === 'gap' ? 'asc' : 'desc');
    }
    const sorted = sortDiscoRows(records, sortKey, sortDir);
    for (const item of sorted) tbody.append(item.tr);
    if (totalRow) tbody.append(totalRow);
    ths.forEach((th, idx) => {
      if (keys[idx] === sortKey) th.setAttribute('aria-sort', sortDir === 'asc' ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
  }

  ths.forEach((th, idx) => {
    const label = th.textContent;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'score-sort-btn';
    btn.textContent = label;
    btn.addEventListener('click', () => applySort(keys[idx]));
    th.replaceChildren(btn);
  });

  // Build head-to-head 2-DisCo comparator & shareable fact-card bar right below #compare.
  const panel = document.createElement('section');
  panel.id = 'compare-interactive';
  panel.className = 'disco-h2h';
  panel.setAttribute('aria-labelledby', 'disco-h2h-heading');

  const h2 = document.createElement('h2');
  h2.id = 'disco-h2h-heading';
  h2.textContent = 'Head-to-head distributor comparison';
  const intro = document.createElement('p');
  intro.textContent = 'Pick any two distribution companies to compare Q2 2026 NERC metering, collections, market remittance and ATC&C loss gaps side by side, or download an attributed share card.';

  const controls = document.createElement('div');
  controls.className = 'disco-h2h-controls';
  const mkSelect = (id, labelText) => {
    const wrap = document.createElement('label');
    wrap.textContent = labelText;
    const sel = document.createElement('select');
    sel.id = id;
    for (const rec of records) sel.add(new Option(rec.company, rec.slug));
    wrap.append(sel);
    return {wrap, sel};
  };
  const leftPick = mkSelect('disco-compare-a', 'First distributor');
  const rightPick = mkSelect('disco-compare-b', 'Second distributor');
  controls.append(leftPick.wrap, rightPick.wrap);

  const params = new URLSearchParams(location.search);
  const hadPairParams = params.has('a') || params.has('b');
  const bySlug = Object.fromEntries(records.map(r => [r.slug, r]));
  leftPick.sel.value = bySlug[params.get('a')] ? params.get('a') : 'abuja';
  rightPick.sel.value = bySlug[params.get('b')] ? params.get('b') : 'ikeja';

  const resultWrap = document.createElement('div');
  resultWrap.className = 'atlas-table-scroll';
  const trendWrap = document.createElement('div');
  trendWrap.className = 'disco-trend-grid-wrap';
  const cardBar = document.createElement('div');
  cardBar.className = 'fact-card-bar';

  let trendsData = null;
  try {
    const rawJson = document.getElementById('disco-trends-data')?.textContent;
    if (rawJson) trendsData = JSON.parse(rawJson);
  } catch {}

  function renderH2H(syncUrl = false) {
    const a = bySlug[leftPick.sel.value];
    const b = bySlug[rightPick.sel.value];
    const cmp = compareTwoDiscos(a, b);
    if (!cmp) return;

    if (syncUrl) {
      const url = new URL(location.href);
      url.searchParams.set('a', a.slug);
      url.searchParams.set('b', b.slug);
      history.replaceState(null, '', url.toString());
    }

    const tbl = document.createElement('table');
    tbl.className = 'atlas-register-table';
    const cap = document.createElement('caption');
    cap.textContent = a.company + ' vs. ' + b.company + ' (NERC Q2 2026)';
    tbl.append(cap);
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    for (const col of ['Metric (Apr–Jun 2026)', a.company, b.company, 'Difference']) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = col;
      hr.append(th);
    }
    thead.append(hr);
    const tb = document.createElement('tbody');
    for (const row of cmp.rows) {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = row.label;
      const tdA = document.createElement('td');
      tdA.textContent = row.leftValue !== null ? row.leftValue.toFixed(2) : '–';
      if (row.leader === a.slug) tdA.className = 'disco-h2h-lead';
      const tdB = document.createElement('td');
      tdB.textContent = row.rightValue !== null ? row.rightValue.toFixed(2) : '–';
      if (row.leader === b.slug) tdB.className = 'disco-h2h-lead';
      const tdDiff = document.createElement('td');
      tdDiff.textContent = row.diff === null ? '–' : (row.diff > 0 ? '+' : '') + row.diff.toFixed(2) + ' pp';
      tr.append(th, tdA, tdB, tdDiff);
      tb.append(tr);
    }
    tbl.append(thead, tb);
    resultWrap.replaceChildren(tbl);

    // 6-quarter trajectory overlay charts for the two selected DisCos.
    trendWrap.replaceChildren();
    if (trendsData?.discos?.[a.slug] && trendsData?.discos?.[b.slug]) {
      const da = trendsData.discos[a.slug].series;
      const db = trendsData.discos[b.slug].series;
      const qs = trendsData.quarters || [];
      const legend = document.createElement('p');
      legend.className = 'disco-trend-legend';
      const dotA = document.createElement('span');
      dotA.className = 'disco-legend-a';
      dotA.textContent = a.company;
      const dotB = document.createElement('span');
      dotB.className = 'disco-legend-b';
      dotB.textContent = b.company;
      legend.append('6-quarter trend (' + (qs[0] || '') + ' – ' + (qs.at(-1) || '') + '): ', dotA, ' vs. ', dotB);

      const charts = document.createElement('div');
      charts.className = 'disco-trend-cards';
      const specs = [
        ['metering', 'Customers with a meter (%)'],
        ['collection', 'Bills collected (%)'],
        ['loss', 'ATC&C loss (%) — lower is better'],
      ];
      for (const [metricKey, metricTitle] of specs) {
        const card = document.createElement('figure');
        card.className = 'disco-trend-card';
        const capEl = document.createElement('figcaption');
        capEl.textContent = metricTitle;
        const holder = document.createElement('div');
        holder.innerHTML = buildDualTrendSvg(qs, da[metricKey] || [], db[metricKey] || [], {
          labelA: a.company,
          labelB: b.company,
          metricLabel: metricTitle,
          unit: '%',
        });
        card.append(capEl, holder);
        charts.append(card);
      }
      trendWrap.append(legend, charts);
    }

    const cardData = {
      eyebrow: 'POWERLENS NIGERIA · DISCO SCORECARD COMPARISON (Q2 2026)',
      title: a.company + ' vs. ' + b.company,
      subtitle: 'NERC April–June 2026 quarterly metering, collection efficiency and ATC&C loss gap against NERC target',
      metrics: [
        {label: a.company + ' · Metered', value: a.metering.toFixed(2) + '%', note: 'Loss gap: +' + a.gap.toFixed(2) + ' pp'},
        {label: b.company + ' · Metered', value: b.metering.toFixed(2) + '%', note: 'Loss gap: +' + b.gap.toFixed(2) + ' pp'},
        {label: 'Collections (A vs B)', value: a.collection.toFixed(1) + '% / ' + b.collection.toFixed(1) + '%', note: 'Q2 2026 cash collected'},
      ],
      source: 'Source: NERC Second-Quarter 2026 Report (Apr–Jun 2026) · PowerLens Nigeria /distributors/',
    };
    const status = document.createElement('p');
    status.className = 'fact-card-note';
    status.textContent = 'Download an attributed comparison card or copy this shareable link.';
    const pngBtn = document.createElement('button');
    pngBtn.type = 'button';
    pngBtn.textContent = 'Download comparison card (PNG)';
    pngBtn.addEventListener('click', async () => {
      try {
        await downloadPngCard(buildFactCardSvg(cardData), 'powerlens-' + a.slug + '-vs-' + b.slug + '.png');
        status.textContent = 'Downloaded PNG comparison card.';
      } catch {
        downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-' + a.slug + '-vs-' + b.slug + '.svg');
        status.textContent = 'Downloaded SVG comparison card.';
      }
    });
    const svgBtn = document.createElement('button');
    svgBtn.type = 'button';
    svgBtn.textContent = 'Download comparison card (SVG)';
    svgBtn.addEventListener('click', () => {
      downloadSvgCard(buildFactCardSvg(cardData), 'powerlens-' + a.slug + '-vs-' + b.slug + '.svg');
      status.textContent = 'Downloaded SVG comparison card.';
    });
    const copyLinkBtn = document.createElement('button');
    copyLinkBtn.type = 'button';
    copyLinkBtn.textContent = 'Copy comparison link';
    copyLinkBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        status.textContent = 'Copied shareable comparison link.';
      } catch {
        status.textContent = 'Copy the address bar URL to share this comparison.';
      }
    });
    cardBar.replaceChildren(pngBtn, svgBtn, copyLinkBtn, status);
  }

  leftPick.sel.addEventListener('change', () => renderH2H(true));
  rightPick.sel.addEventListener('change', () => renderH2H(true));
  panel.append(h2, intro, controls, resultWrap, trendWrap, cardBar);
  section.insertAdjacentElement('afterend', panel);
  renderH2H(false);

  // Build Metering-Gap Pace & Customer Complaints / Forum Appeals explorer right below Head-to-Head.
  let pacePanel = null;
  if (trendsData?.discos) {
    const paceRows = meteringPaceRows(trendsData);
    pacePanel = document.createElement('section');
    pacePanel.id = 'disco-pace-panel';
    pacePanel.className = 'disco-h2h';
    pacePanel.setAttribute('aria-labelledby', 'disco-pace-heading');

    const ph2 = document.createElement('h2');
    ph2.id = 'disco-pace-heading';
    ph2.textContent = 'Metering-gap pace, complaints & NERC Forum appeals';
    const pIntro = document.createElement('p');
    pIntro.textContent = 'Unmetered active customers (Q2 2026), trailing 4-quarter metering run-rate (Q3 2025 – Q2 2026), customer complaints and NERC Forum appeal resolution. Click any column header to sort.';

    const pScroll = document.createElement('div');
    pScroll.className = 'atlas-table-scroll';
    const pTbl = document.createElement('table');
    pTbl.className = 'atlas-register-table';
    const pCap = document.createElement('caption');
    pCap.textContent = 'Distributor metering pace and complaints scorecard (NERC Q3 2025 – Q2 2026)';
    pTbl.append(pCap);

    const cols = [
      ['company', 'Company'],
      ['unmetered', 'Unmetered gap'],
      ['annualPace', 'Metered (last 4 qtrs)'],
      ['yearsToFull', 'Implied yrs at pace'],
      ['latestComplaints', 'Q2 complaints'],
      ['appealResolutionPct', 'Forum appeals resolved'],
    ];
    let pSortKey = 'yearsToFull';
    let pSortDir = 'desc';

    const pHead = document.createElement('thead');
    const pHr = document.createElement('tr');
    const pThs = [];
    const pBody = document.createElement('tbody');

    const fmtInt = v => v === null ? '–' : v.toLocaleString('en-NG');
    function renderPaceBody() {
      const sorted = sortDiscoRows(paceRows, pSortKey, pSortDir);
      pBody.replaceChildren();
      for (const r of sorted) {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        const a = document.createElement('a');
        a.href = '/distributors/' + r.slug + '.html#scorecard';
        a.textContent = r.company;
        th.append(a);
        const mkTd = (txt, cls) => {
          const td = document.createElement('td');
          td.textContent = txt;
          if (cls) td.className = cls;
          return td;
        };
        const appealsText = r.latestAppealsReceived !== null
          ? r.latestAppealsResolved + ' / ' + r.latestAppealsReceived + (r.appealResolutionPct !== null ? ' (' + r.appealResolutionPct.toFixed(0) + '%)' : '')
          : '–';
        tr.append(
          th,
          mkTd(fmtInt(r.unmetered)),
          mkTd(fmtInt(r.annualPace)),
          mkTd(r.yearsToFull !== null ? r.yearsToFull.toFixed(1) + ' yrs' : '–', r.yearsToFull !== null && r.yearsToFull >= 10 ? 'score-gap-high' : ''),
          mkTd(fmtInt(r.latestComplaints)),
          mkTd(appealsText)
        );
        pBody.append(tr);
      }
      pThs.forEach((th, idx) => {
        if (cols[idx][0] === pSortKey) th.setAttribute('aria-sort', pSortDir === 'asc' ? 'ascending' : 'descending');
        else th.removeAttribute('aria-sort');
      });
    }

    cols.forEach(([key, label]) => {
      const th = document.createElement('th');
      th.scope = 'col';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'score-sort-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        if (pSortKey === key) pSortDir = pSortDir === 'asc' ? 'desc' : 'asc';
        else {
          pSortKey = key;
          pSortDir = key === 'company' ? 'asc' : 'desc';
        }
        renderPaceBody();
      });
      th.append(btn);
      pThs.push(th);
      pHr.append(th);
    });
    pHead.append(pHr);
    pTbl.append(pHead, pBody);
    pScroll.append(pTbl);

    const caveat = document.createElement('p');
    caveat.className = 'atlas-meta';
    caveat.textContent = 'Notes: Implied years at recent pace is a linear illustration (Q2 2026 unmetered customers ÷ Q3 2025–Q2 2026 installations); actual rollout speeds change with MAF Tranches B–C and MAP uptake. NERC’s 2026 complaint counts exclude 16 states whose electricity regulation has transferred to state regulators.';

    pacePanel.append(ph2, pIntro, pScroll, caveat);
    panel.insertAdjacentElement('afterend', pacePanel);
    renderPaceBody();
  }

  // Group the three scorecard views behind an accessible segmented tab bar so only one view renders at a time.
  const tabDefs = [
    {id: 'disco-tab-all', label: 'All 11 DisCos (Q2 2026)', panel: section},
    {id: 'disco-tab-h2h', label: 'Compare 2 DisCos + 6Q trends', panel: panel},
    ...(pacePanel ? [{id: 'disco-tab-pace', label: 'Metering pace & complaints', panel: pacePanel}] : []),
  ];
  const tabBar = document.createElement('div');
  tabBar.className = 'disco-tabs';
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', 'Distributor scorecard views');
  const tabButtons = [];
  let activeTab = hadPairParams || location.hash === '#compare-interactive'
    ? 'disco-tab-h2h'
    : (location.hash === '#disco-pace-panel' && pacePanel ? 'disco-tab-pace' : 'disco-tab-all');

  function activateTab(tabId, focusTab = false) {
    activeTab = tabId;
    tabDefs.forEach((def, idx) => {
      const selected = def.id === activeTab;
      const btn = tabButtons[idx];
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
      def.panel.hidden = !selected;
      if (selected && focusTab) btn.focus();
    });
  }

  tabDefs.forEach((def, idx) => {
    def.panel.setAttribute('role', 'tabpanel');
    def.panel.setAttribute('aria-labelledby', def.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = def.id;
    btn.className = 'disco-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', def.panel.id);
    btn.textContent = def.label;
    btn.addEventListener('click', () => activateTab(def.id, false));
    btn.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        activateTab(tabDefs[(idx + 1) % tabDefs.length].id, true);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        activateTab(tabDefs[(idx - 1 + tabDefs.length) % tabDefs.length].id, true);
      }
    });
    tabButtons.push(btn);
    tabBar.append(btn);
  });
  section.insertAdjacentElement('beforebegin', tabBar);
  activateTab(activeTab, false);
}
