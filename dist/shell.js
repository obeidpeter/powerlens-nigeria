(() => {
  let theme = document.querySelector('meta[name="theme-color"]');
  if (!theme) {
    theme = document.createElement('meta');
    theme.name = 'theme-color';
    theme.content = document.documentElement.dataset.theme === 'light' ? '#f4f7fb' : '#07111f';
    document.head.append(theme);
  }
  // Subtle "/" keyboard shortcut hint on desktop header search link + quick-search handler.
  const searchLink = document.querySelector('.pl-utilities a[href="/library.html"]');
  if (searchLink && !searchLink.querySelector('.pl-kbd')) {
    const kbd = document.createElement('kbd');
    kbd.className = 'pl-kbd';
    kbd.setAttribute('aria-hidden', 'true');
    kbd.textContent = '/';
    searchLink.title = 'Search PowerLens (press /)';
    searchLink.append(kbd);
  }
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
    const localSearch = ['#tools-search', '#ff-query', '#sm-search', '#research-query', '#state-query', 'input[type="search"]']
      .map(sel => document.querySelector(sel))
      .find(el => el && !el.hidden && el.offsetParent !== null);
    event.preventDefault();
    if (localSearch) {
      localSearch.focus();
      localSearch.select?.();
    } else if (location.pathname !== '/library.html') {
      location.href = '/library.html';
    }
  });
  const menu = document.querySelector('.pl-mobile-nav');
  if (menu) {
    document.addEventListener('pointerdown', event => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener('focusout', event => {
      if (menu.open && event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
  }
  // Most articles have no review widget. Data and charts can mount one after load.
  const needsReview = document.querySelector('[data-review-indicator],[data-review-series],[data-review-record]')
    || document.body.dataset.page === 'data' || location.pathname === '/chart.html';
  if (needsReview && !document.querySelector('script[src="/freshness.js"]')) {
    const script = document.createElement('script');
    script.src = '/freshness.js';
    document.head.append(script);
  }
  // Keep public evidence identifiers in the correction draft. Personal calculator inputs
  // and free-text library searches stay out of the referral URL.
  if (location.pathname !== '/corrections.html') {
    const keys = ['state', 'layer', 'disco', 'series', 'range', 'edition', 'item', 'lesson', 'model'];
    function setCorrectionContext(link) {
      if (!link || !(link.getAttribute('href') === '/corrections.html' || link.hasAttribute('data-page-correction'))) return;
      link.setAttribute('data-page-correction','');
      const from = new URL(location.href);
      const ref = new URL(from.pathname, location.origin);
      for (const key of from.pathname === '/atlas-compare.html' ? [] : keys) {
        const value = from.searchParams.get(key);
        if (value && /^[A-Za-z0-9_-]{1,80}$/.test(value)) ref.searchParams.set(key,value);
      }
      if (from.pathname === '/atlas-compare.html') {
        // These controls contain only the 36 published states and the FCT.
        for (const [key,id] of [['state','state'],['peer','pair-state']]) {
          const selected = document.getElementById(id)?.selectedOptions?.[0];
          if (selected && /^[a-z-]+$/.test(selected.value)) ref.searchParams.set(key, selected.value);
        }
      }
      if (/^#[A-Za-z][\w-]{0,79}$/.test(from.hash) && document.getElementById(from.hash.slice(1))) ref.hash = from.hash;
      const page = ref.pathname + ref.search + ref.hash;
      link.href = '/corrections.html?' + new URLSearchParams({page:page.length <= 320 ? page : ref.pathname});
    }
    document.querySelectorAll('a[href="/corrections.html"],a[data-page-correction]').forEach(setCorrectionContext);
    for (const action of ['focusin', 'pointerdown', 'click']) {
      document.addEventListener(action, event => setCorrectionContext(event.target.closest?.('a')));
    }
  }
})();
