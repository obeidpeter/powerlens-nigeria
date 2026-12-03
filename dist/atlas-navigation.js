// Keep the lightweight directory and the opt-in map on the same selection.
(() => {
  const nav = document.querySelector('.atlas-view-nav');
  if (!nav) return;
  const more = nav.querySelector('.atlas-more');
  more.addEventListener('keydown', event => {
    if (event.key === 'Escape' && more.open) {
      more.open = false;
      more.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', event => {
    if (more.open && !more.contains(event.target)) more.open = false;
  });
  const get = id => document.getElementById(id);
  const start = get('comparison-start');
  const place = get('atlas-place-picker');
  const first = start && get('state');
  const second = start && get('pair-state');
  const choices = first || place;
  const names = new Map(Array.from(choices?.options || [], option => [option.value, option.textContent]));
  const quickResult = get('pair-quick-result');
  const access = new Map(Array.from(first?.options || [], option => [option.value, option.dataset.access]));
  const settings = ['layer', 'disco', 'year', 'view', 'rotation', 'lga', 'zoom', 'pan', 'finding'];

  function updateLinks(state, peer) {
    const source = new URL(location.href);
    const table = source.searchParams.get(start ? 'compare' : 'table');
    function destination(href, targetState, isProfile = false) {
      const target = new URL(href, source);
      const toComparison = target.pathname === '/atlas-compare.html';
      target.search = '';
      if (!isProfile) target.searchParams.set('state', targetState);
      for (const key of settings) {
        if (targetState !== state && (key === 'zoom' || key === 'pan')) continue;
        if (source.searchParams.has(key)) target.searchParams.set(key, source.searchParams.get(key));
      }
      const other = targetState === state ? peer : state;
      if (other && other !== targetState) target.searchParams.set(toComparison ? 'peer' : 'against', other);
      if (table) target.searchParams.set(toComparison ? 'compare' : 'table', table);
      return target.href;
    }
    for (const anchor of document.querySelectorAll('[data-atlas-link]')) {
      anchor.href = destination(anchor.href, anchor.dataset.atlasState || state);
    }
    if (start) {
      const reading = [state, peer].map(id => names.get(id) + ' · ' + access.get(id)).join('   |   ');
      if (quickResult && quickResult.textContent !== reading) quickResult.textContent = reading;
      const links = get('pair-profiles').querySelectorAll('a');
      for (const [i, id] of [state, peer].entries()) {
        const anchor = links[i];
        anchor.textContent = names.get(id) + ' profile';
        anchor.href = destination('/states/' + id + '.html', id, true);
      }
    }
  }

  // The full map emits its validated state after updating its URL. This also
  // updates map links that the evidence panel creates after a layer change.
  document.addEventListener('powerlens-atlas-links', ({detail}) => updateLinks(detail.state, detail.peer));
  const query = new URL(location.href).searchParams;
  if (start) {
    const table = (query.get('compare') || '').split(',').filter(id => names.has(id));
    let state = names.has(query.get('state')) ? query.get('state') : table[0] || 'lagos';
    const savedPeer = query.get('peer');
    let peer = names.has(savedPeer) && savedPeer !== state ? savedPeer :
      table.find(id => id !== state) || (state === 'bayelsa' ? 'lagos' : 'bayelsa');
    function showPair(changed) {
      first.value = state;
      for (const option of second.options) option.disabled = option.value === state;
      second.value = peer;
      if (changed) {
        const current = new URL(location.href);
        current.searchParams.set('state', state);
        current.searchParams.set('peer', peer);
        history.replaceState(null, '', current);
      }
      updateLinks(state, peer);
    }
    first.onchange = () => {
      if (first.value === peer) peer = state;
      state = first.value;
      showPair(true);
    };
    second.onchange = () => { peer = second.value; showPair(true); };
    showPair(false);
    first.disabled = false;
    second.disabled = false;
  } else if (place) {
    const state = names.has(query.get('state')) ? query.get('state') : 'fct';
    updateLinks(state, names.has(query.get('against')) ? query.get('against') : null);
    function markSection() {
      const inGuide = ['', '#atlas', '#local-guide', '#atlas-place-feature'].includes(location.hash);
      for (const key of ['guide', 'map']) {
        const anchor = nav.querySelector('[data-atlas-section="' + key + '"]');
        if ((key === 'guide') === inGuide) anchor.setAttribute('aria-current', 'location');
        else anchor.removeAttribute('aria-current');
      }
    }
    markSection();
    window.addEventListener('hashchange', markSection);
    // A reader choosing the map on this page has already requested the interactive view.
    nav.querySelector('[data-atlas-section="map"]').addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const button = document.querySelector('[data-reader-module="/atlas.js"]');
      if (button && !button.hidden && !button.disabled) button.click();
    });
  } else if (nav.dataset.profileState) {
    updateLinks(nav.dataset.profileState, query.get('against'));
  }
})();
