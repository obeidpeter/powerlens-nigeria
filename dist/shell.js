(() => {
  let theme = document.querySelector('meta[name="theme-color"]');
  if (!theme) {
    theme = document.createElement('meta');
    theme.name = 'theme-color';
    theme.content = document.documentElement.dataset.theme === 'light' ? '#f4f7fb' : '#07111f';
    document.head.append(theme);
  }
  // Record last 5 visited pages (pathname + clean title only, zero query/PII) in sessionStorage for Quick-Jump.
  const recentKey = 'powerlens-recent-pages-v1';
  function loadRecent() {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(recentKey) || '[]');
      return Array.isArray(parsed) ? parsed.filter(r => r && r.url && r.label) : [];
    } catch { return []; }
  }
  try {
    const path = location.pathname;
    const cleanTitle = (document.title || '').replace(/\s*\|\s*PowerLens[^|]*$/i, '').trim();
    if (path && path !== '/' && path !== '/library.html' && cleanTitle) {
      const next = [{url: path, label: cleanTitle}, ...loadRecent().filter(r => r.url !== path)].slice(0, 6);
      sessionStorage.setItem(recentKey, JSON.stringify(next));
    }
  } catch {}

  // Unified Search / Quick-Jump trigger on header Search link + Ctrl+K / "/" palette.
  const searchLink = document.querySelector('.pl-utilities a[href="/library.html"]');
  if (searchLink) {
    searchLink.dataset.quickjumpTrigger = '1';
    if (!searchLink.querySelector('.pl-kbd')) {
      const kbd = document.createElement('kbd');
      kbd.className = 'pl-kbd';
      kbd.setAttribute('aria-hidden', 'true');
      kbd.textContent = '/';
      searchLink.title = 'Search or jump to any PowerLens page (press / or Ctrl+K)';
      searchLink.append(kbd);
    }
    if (typeof HTMLDialogElement !== 'undefined' && location.pathname !== '/library.html') {
      searchLink.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openQuickJump();
      });
    }
  }
  let paletteDialog = null;
  function quickJumpItems() {
    const items = [
      ['Atlas — state electricity map & profiles', '/atlas.html', 'Area', 'map access states nigeria atlas'],
      ['History — timeline, lessons & stories', '/history.html', 'Area', 'history timeline lessons stories how we got here'],
      ['Intelligence — market finance & published numbers', '/intelligence.html', 'Area', 'intelligence nerc numbers reports finance'],
      ['Solutions Lab — all 24+ electricity tools', '/tools.html', 'Area', 'solutions lab tools calculators offline guides'],
      ['Monitor — commitments, projects & reply log', '/monitor-ledger.html', 'Area', 'monitor promises tracker commitments delivery'],
      ['Media — documentary film & podcast', '/media.html', 'Area', 'media podcast film documentary'],
      ['Learn: 8 plain-language electricity lessons', '/learn.html', 'Learn', 'learn lessons basics grid tariffs bands meter solar'],
      ['Published numbers & 4 national indicators', '/check.html', 'Numbers', 'numbers indicators nerc statistics'],
      ['26-indicator Data Centre', '/data.html', 'Data', 'data centre indicators series charts csv'],
      ['Search full evidence library', '/library.html', 'Library', 'find sources figures search'],
      ['Follow the Naira: money & subsidy flows', '/money-flow.html', 'Tool', 'sankey subsidy nbet disco policy sandbox'],
      ['Find my feeder, cap and tariff', '/feeder-finder.html', 'Tool', 'band a feeder energy cap state tariff enugu'],
      ['Check an estimated bill', '/estimated-bill.html', 'Tool', 'unmetered cap crazy bill kwh'],
      ['Check your prepaid receipt', '/receipt-check.html', 'Tool', 'token units vending tariff'],
      ['Was my disconnection unlawful?', '/disconnection-check.html', 'Tool', 'cut light notice 10 days dispute 48 hours reconnection'],
      ['Prepaid meter trouble & debt check', '/meter-trouble.html', 'Tool', 'rejected token tamper lockout tenant debt sts rollover'],
      ['How to get a meter (MAP & MAF)', '/get-a-meter.html', 'Tool', 'free meter map maf 10 days reimbursement'],
      ['Supply hours diary (Band A–E)', '/supply-diary.html', 'Tool', 'outage log hours downgrade 90 percent'],
      ['Generator vs. solar household check', '/household-power.html', 'Tool', 'inverter borehole freezer ac petrol diesel tco'],
      ['Plan power for my shop', '/service-window.html', 'Tool', 'shift business generator solar'],
      ['Compare solar quotes', '/solar-quotes.html', 'Tool', 'battery inverter quote'],
      ['Split a shared-meter bill', '/shared-meter.html', 'Tool', 'compound tenants submeter'],
      ['Before you rent checklist', '/before-you-rent.html', 'Tool', 'flat landlord meter backup'],
      ['Calculate electricity cost per sale', '/cost-per-sale.html', 'Tool', 'trader shop unit cost'],
      ['Compare market power options', '/market-power-options.html', 'Tool', 'market grid diesel solar'],
      ['Prepare an electricity complaint', '/complaint-record.html', 'Tool', 'ccu forum nerc escalation petition'],
      ['My saved records (Local vault)', '/my-records.html', 'Tool', 'backup export restore json'],
      ['Find my electricity regulator', '/regulators.html', 'Tool', 'state commission nerc complaints'],
      ['National grid collapse ledger', '/grid-disturbances.html', 'Ledger', 'system collapse total partial disturbance'],
      ['State electricity market tracker', '/state-markets.html', 'Ledger', 'electricity act 2023 transfer commission eerc'],
      ['Right-of-reply tracker', '/right-of-reply.html', 'Ledger', 'institutions questions responses'],
      ['Compare states side by side', '/atlas-compare.html', 'Atlas', 'state pair comparison'],
      ['Electricity distributors & scorecards', '/distributors/', 'Atlas', 'compare discos metering collection losses'],
      ['Source register', '/evidence-register.html', 'Data', 'citations revisions sources'],
      ['Open JSON API & feeds', '/follow.html', 'Data', 'api openapi mcp rss atom'],
      ['Data dictionary & CSV downloads', '/data-dictionary.html', 'Data', 'csv json columns'],
    ];
    const discos = [
      ['Abuja DisCo (AEDC)', '/distributors/abuja.html', 'aedc fct abuja kogi nasarawa niger'],
      ['Benin DisCo (BEDC)', '/distributors/benin.html', 'bedc edo delta ondo ekiti'],
      ['Eko DisCo (EKEDC)', '/distributors/eko.html', 'ekedc lagos island lekki victoria'],
      ['Enugu DisCo (EEDC)', '/distributors/enugu.html', 'eedc enugu anambra abia ebonyi imo eerc'],
      ['Ibadan DisCo (IBEDC)', '/distributors/ibadan.html', 'ibedc oyo ogun osun kwara'],
      ['Ikeja Electric (IKEDC)', '/distributors/ikeja.html', 'ikedc lagos mainland ikeja'],
      ['Jos DisCo (JED)', '/distributors/jos.html', 'jed jedc plateau bauchi benue gombe'],
      ['Kaduna DisCo (KAEDCO)', '/distributors/kaduna.html', 'kaedco kaduna kebbi sokoto zamfara'],
      ['Kano DisCo (KEDCO)', '/distributors/kano.html', 'kedco kano jigawa katsina'],
      ['Port Harcourt DisCo (PHED)', '/distributors/port-harcourt.html', 'phed phedc rivers bayelsa akwa ibom cross river'],
      ['Yola DisCo (YEDC)', '/distributors/yola.html', 'yedc adamawa borno taraba yobe'],
    ];
    for (const [label, url, kw] of discos) items.push([label, url, 'DisCo', kw]);
    const states = [
      ['Abia','abia'],['Adamawa','adamawa'],['Akwa Ibom','akwa-ibom'],['Anambra','anambra'],['Bauchi','bauchi'],
      ['Bayelsa','bayelsa'],['Benue','benue'],['Borno','borno'],['Cross River','cross-river'],['Delta','delta'],
      ['Ebonyi','ebonyi'],['Edo','edo'],['Ekiti','ekiti'],['Enugu','enugu'],['FCT (Abuja)','fct'],
      ['Gombe','gombe'],['Imo','imo'],['Jigawa','jigawa'],['Kaduna','kaduna'],['Kano','kano'],
      ['Katsina','katsina'],['Kebbi','kebbi'],['Kogi','kogi'],['Kwara','kwara'],['Lagos','lagos'],
      ['Nasarawa','nasarawa'],['Niger','niger'],['Ogun','ogun'],['Ondo','ondo'],['Osun','osun'],
      ['Oyo','oyo'],['Plateau','plateau'],['Rivers','rivers'],['Sokoto','sokoto'],['Taraba','taraba'],
      ['Yobe','yobe'],['Zamfara','zamfara'],
    ];
    for (const [name, slug] of states) items.push([name + ' electricity profile', '/states/' + slug + '.html', 'State', name.toLowerCase() + ' state profile']);
    return items;
  }
  function openQuickJump() {
    if (!paletteDialog && typeof HTMLDialogElement !== 'undefined') {
      const items = quickJumpItems();
      const dlg = document.createElement('dialog');
      dlg.className = 'pl-quickjump';
      dlg.setAttribute('aria-label', 'Quick jump to PowerLens pages');
      const head = document.createElement('div');
      head.className = 'pl-quickjump-head';
      const input = document.createElement('input');
      input.type = 'search';
      input.placeholder = 'Jump to a tool, state, DisCo or ledger…';
      input.setAttribute('aria-label', 'Filter destinations');
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'pl-quickjump-close';
      closeBtn.textContent = 'Esc';
      closeBtn.addEventListener('click', () => dlg.close());
      head.append(input, closeBtn);
      const list = document.createElement('ul');
      list.className = 'pl-quickjump-list';
      list.setAttribute('role', 'listbox');
      const foot = document.createElement('div');
      foot.className = 'pl-quickjump-foot';
      const fullLink = document.createElement('a');
      fullLink.href = '/library.html';
      fullLink.textContent = 'Search full evidence library →';
      const hint = document.createElement('span');
      hint.textContent = '↑↓ select · Enter open';
      foot.append(fullLink, hint);
      dlg.append(head, list, foot);
      let activeIndex = 0;
      let shown = [];
      function renderList() {
        const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        list.replaceChildren();
        activeIndex = 0;
        const appendRow = (label, url, kind, idx) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = url;
          a.setAttribute('role', 'option');
          a.setAttribute('aria-selected', String(idx === 0));
          const span = document.createElement('span');
          span.textContent = label;
          const badge = document.createElement('span');
          badge.className = 'pl-quickjump-kind';
          badge.textContent = kind;
          a.append(span, badge);
          a.addEventListener('mouseenter', () => { activeIndex = idx; syncSelection(); });
          li.append(a);
          list.append(li);
        };
        let rowCount = 0;
        if (!terms.length) {
          const recent = loadRecent().filter(r => r.url !== location.pathname).slice(0, 5);
          if (recent.length) {
            const hdr = document.createElement('li');
            hdr.className = 'pl-quickjump-section';
            hdr.textContent = 'Recently visited';
            list.append(hdr);
            for (const r of recent) appendRow(r.label, r.url, 'Recent', rowCount++);
            const popHdr = document.createElement('li');
            popHdr.className = 'pl-quickjump-section';
            popHdr.textContent = 'Key destinations';
            list.append(popHdr);
          }
          shown = items.slice(0, Math.max(8, 12 - recent.length));
        } else {
          shown = items.filter(([label, , kind, kw]) => {
            const hay = (label + ' ' + kind + ' ' + kw).toLowerCase();
            return terms.every(t => hay.includes(t));
          }).slice(0, 12);
        }
        for (const [label, url, kind] of shown) appendRow(label, url, kind, rowCount++);
        const q = input.value.trim();
        fullLink.href = q ? '/library.html?q=' + encodeURIComponent(q) : '/library.html';
        fullLink.textContent = q ? 'Search full library for “' + q + '” →' : 'Search full evidence library →';
        if (!rowCount) {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = fullLink.href;
          a.setAttribute('aria-selected', 'true');
          a.textContent = fullLink.textContent;
          li.append(a);
          list.append(li);
        }
      }
      function syncSelection() {
        const anchors = list.querySelectorAll('a');
        anchors.forEach((a, idx) => a.setAttribute('aria-selected', String(idx === activeIndex)));
        anchors[activeIndex]?.scrollIntoView({block: 'nearest'});
      }
      input.addEventListener('input', renderList);
      input.addEventListener('keydown', event => {
        const anchors = list.querySelectorAll('a');
        if (!anchors.length) return;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          activeIndex = (activeIndex + 1) % anchors.length;
          syncSelection();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          activeIndex = (activeIndex - 1 + anchors.length) % anchors.length;
          syncSelection();
        } else if (event.key === 'Enter') {
          event.preventDefault();
          const chosen = anchors[activeIndex] || fullLink;
          dlg.close();
          location.href = chosen.href;
        }
      });
      dlg.addEventListener('click', event => { if (event.target === dlg) dlg.close(); });
      document.body.append(dlg);
      dlg._input = input;
      dlg._render = renderList;
      paletteDialog = dlg;
    }
    if (paletteDialog?.showModal) {
      paletteDialog._input.value = '';
      paletteDialog._render();
      if (!paletteDialog.open) paletteDialog.showModal();
      paletteDialog._input.focus();
    } else if (location.pathname !== '/library.html') {
      location.href = '/library.html';
    }
  }
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (paletteDialog?.open) paletteDialog.close();
      else openQuickJump();
      return;
    }
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
    const localSearch = ['#tools-search', '#ff-query', '#sm-search', '#disco-dir-filter', '#state-filter', '#reports-search', '#research-query', '#state-query', 'input[type="search"]']
      .map(sel => document.querySelector(sel))
      .find(el => el && !el.hidden && el.offsetParent !== null);
    event.preventDefault();
    if (localSearch) {
      localSearch.focus();
      localSearch.select?.();
    } else {
      openQuickJump();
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
