// The local guide works without loading the cartographic data or map controls.
(() => {
  const el = id => document.getElementById(id);
  const feature = el('atlas-place-feature');
  if (!feature) return;
  const picker = el('atlas-place-picker');
  const services = el('atlas-place-services');
  const initialPanel = document.createDocumentFragment();
  for (const item of services.childNodes) initialPanel.append(item.cloneNode(true));
  const known = new Set(Array.from(picker.options, option=>option.value));
  const url = new URL(location.href);
  if (url.searchParams.has('peer') || url.searchParams.has('compare') ||
      ['#compare','#comparison-table','#pair-heading','#pair-access','#pair-survey','#pair-projects','#pair-table'].includes(url.hash)) {
    url.pathname='/atlas-compare.html';
    location.replace(url.href);
    return;
  }
  const saveData = navigator.connection?.saveData === true || window.matchMedia?.('(prefers-reduced-data: reduce)').matches;
  let active = null;
  function show(id) {
    if (!known.has(id) || active === id) return;
    active = id;
    picker.value = id;
    services.replaceChildren((id === 'fct' ? initialPanel : el('atlas-service-'+id).content).cloneNode(true));
    const visual = el('atlas-place-visual');
    const skyline = el('atlas-place-skyline');
    const caption = el('atlas-place-caption');
    if (id === 'fct' && !saveData) {
      feature.dataset.picture = 'illustration';
      visual.replaceChildren(el('atlas-terrain-picture').content.cloneNode(true));
      skyline.replaceChildren(el('atlas-skyline-picture').content.cloneNode(true));
      caption.textContent = 'AI illustration · Abuja terrain';
    } else {
      feature.dataset.picture = 'locator';
      skyline.replaceChildren();
      const label = picker.selectedOptions[0].textContent;
      const image = document.createElement('img');
      image.src = '/data/atlas-locator.svg#'+id;
      image.width = 660;
      image.height = 520;
      image.alt = label + ' highlighted within Nigeria’s administrative boundaries';
      visual.replaceChildren(image);
      caption.textContent = label + ' · Administrative locator';
    }
    const current = new URL(location.href);
    const comparison = new URL('/atlas-compare.html', current);
    comparison.searchParams.set('state',id);
    for (const key of ['layer','disco','year','view','rotation','lga','zoom','pan']) {
      if (current.searchParams.has(key)) comparison.searchParams.set(key,current.searchParams.get(key));
    }
    const peer = current.searchParams.get('against');
    if (known.has(peer) && peer !== id) comparison.searchParams.set('peer',peer);
    if (current.searchParams.has('table')) comparison.searchParams.set('compare',current.searchParams.get('table'));
    el('atlas-feature-compare').href = comparison.href;
  }
  picker.addEventListener('change',()=>{
    const id = picker.value;
    const state = el('state');
    if (state && typeof state.onchange === 'function') {
      state.value = id;
      state.dispatchEvent(new Event('change',{bubbles:true}));
      return;
    }
    const current = new URL(location.href);
    if (current.searchParams.get('against') === id) current.searchParams.set('against',active);
    current.searchParams.set('state',id);
    history.replaceState(null,'',current);
    show(id);
  });
  document.addEventListener('powerlens-atlas-place',event=>show(event.detail));
  const selected = url.searchParams.get('state');
  show(known.has(selected) ? selected : 'fct');
  el('atlas-place-control').hidden = false;
})();
