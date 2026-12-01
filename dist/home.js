(() => {
  const picker = document.getElementById('atlas-picker');
  if (!picker) return;
  const profile = document.getElementById('atlas-profile-link');
  const map = document.getElementById('atlas-map-link');
  const note = document.getElementById('atlas-quick-note');

  function showSelection() {
    const option = picker.selectedOptions[0];
    const slug = encodeURIComponent(picker.value);
    profile.href = slug ? '/states/' + slug + '.html' : '/states/';
    profile.hidden = !slug;
    document.getElementById('atlas-link').href = profile.href;
    map.href = slug ? '/atlas.html?state=' + slug : '/atlas.html';
    document.getElementById('atlas-map-cover').href = map.href;
    note.hidden = !slug;
    if (!slug) note.textContent = '';
    else if (option.dataset.sample === 'partial') note.textContent = 'Survey sample covers seven LGAs. See the profile for coverage.';
    else if (option.dataset.access) note.textContent = option.dataset.access + '% of household members had access · NBS/UNICEF, 2021';
    else note.textContent = 'A comparable access figure is unavailable for this state.';
  }
  picker.hidden = false;
  picker.addEventListener('change', showSelection);
  showSelection();
})();
(async()=>{
 try{
 const [national, charts] = await Promise.all([fetch('/data/global.json'), fetch('/data/chart-editions/current.json')]);
 if (!national.ok || !charts.ok) return;
 const [data, release] = await Promise.all([national.json(), charts.json()]);
 const current=[...data.tracker].filter(t=>/^\d{4}-\d{2}-\d{2}$/.test(t.latest)).sort((a,b)=>b.latest.localeCompare(a.latest))[0];
 if(current){document.getElementById('latest-period').textContent='Reform tracker · '+current.latest;const link=document.getElementById('latest-title');link.textContent=current.title;const item=current.id||current.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');link.href='/tracker.html?item='+encodeURIComponent(item);link.closest('article').querySelector('p').textContent=current.status+'. '+current.summary;}
 for (const card of document.querySelectorAll('.pl-stat')) {
  const id = card.querySelector('[data-review-indicator]')?.dataset.reviewIndicator;
  const record = data.indicators.find(item => item.id === id);
  const source = data.sources.find(item => item.id === record?.sourceId);
  if (!source || !Number.isFinite(record.value)) continue;
  const unit = card.querySelector('small');
  const prefix = id === 'collections' ? '₦' : '';
  const value = record.value.toLocaleString('en-NG', {maximumFractionDigits:2});
  card.querySelector('strong').firstChild.textContent = prefix + value + (unit.textContent === '%' ? '' : ' ');
  const publisher = source.organisation?.endsWith('(NERC)') ? 'NERC' : source.organisation;
  const link = card.querySelector('.pl-indicator-source');
  link.textContent = [publisher, record.period].filter(Boolean).join(' · ');
  if (/^https?:\/\//.test(source.url)) link.href = source.url;
  const trend = release.homeTrends?.[id];
  const matched = trend && ['value','period','sourceId','unit','geography'].every(key => trend[key] === record[key]);
  const note = card.querySelector('.pl-indicator-trend');
  note.querySelector('span').textContent = matched ? trend.comparison : 'Previous comparable figure unavailable.';
  let trendLink = note.querySelector('a');
  const label = card.querySelector('b').textContent;
  if (matched && trend.series && /^[0-9a-f]{20}$/.test(release.revision)) {
    if (!trendLink) { trendLink = document.createElement('a'); note.append(' ', trendLink); }
    trendLink.href = '/chart.html?' + new URLSearchParams({series:trend.series,range:'recent',edition:release.revision});
    trendLink.textContent = 'View trend';
    trendLink.setAttribute('aria-label','View trend for '+label);
  } else trendLink?.remove();
  card.querySelector('.pl-correct-figure').href = '/corrections.html?' + new URLSearchParams({
    page:'/#'+card.id, claim:label+': '+card.querySelector('strong').textContent+' · '+record.period,
    period:record.period, source:source.url
  });
 }
 }catch{/* The reviewed HTML snapshot remains available. */}
})();

(() => {
  const button = document.getElementById('gudu-switch');
  const image = document.getElementById('gudu-shop');
  const result = document.getElementById('gudu-result');
  if (!button || !image || !result) return;

  const fullScene = document.querySelector('.pl-hero a[href="/stories/gudu.html"]');
  const steps = [
    {button: 'Press the switch', text: 'The shopkeeper reaches for the light switch.'},
    {button: 'Try charged backup', text: 'The switch is on. The chandelier stays dark because grid supply is interrupted in this example.'},
    {button: 'Replay the switch', text: 'The lighting shop’s battery powers its chandelier. The tailor next door still has no grid supply and the workshop lamp stays dark.'},
  ];
  let step = 0;
  button.hidden = false;
  button.addEventListener('click', () => {
    step = (step + 1) % steps.length;
    const lit = step === 2;
    image.src = lit ? '/assets/gudu-on.webp' : '/assets/gudu-off.webp';
    image.alt = lit
      ? 'A glowing chandelier in the lighting shop powered by its own solar battery. The tailor next door has an unlit workshop lamp.'
      : 'An illustrated Gudu lighting shop with its brass chandelier unlit beside a tailor’s workshop.';
    button.textContent = steps[step].button;
    result.textContent = steps[step].text;
    if (fullScene) fullScene.href = '/stories/gudu.html' + (step ? '?press=1' : '') + (lit ? '&change=battery' : '');
  });
})();
