// Theme preferences stay on the reader's device. Reader figures never enter storage.
(() => {
  const root = document.documentElement;
  if (location.pathname === '/chart.html' && window.self !== window.top) root.dataset.embedded='true';
  const themeKey = 'powerlens-reading-theme';
  const switches = [...document.querySelectorAll('[data-theme-switch]')];
  function applyTheme(theme) {
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f4f7fb' : '#07111f';
    switches.forEach(button => {
      button.textContent = theme === 'light' ? 'Dark theme' : 'Light theme';
      button.title = 'Switch to ' + button.textContent.toLowerCase();
      button.hidden = false;
    });
  }
  let preferred;
  try { preferred = localStorage.getItem(themeKey); } catch {}
  applyTheme(preferred === 'light' ? 'light' : 'dark');
  switches.forEach(button => button.addEventListener('click', () => {
    const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(theme);
    try { localStorage.setItem(themeKey, theme); } catch {}
  }));

  for (const button of document.querySelectorAll('[data-reader-module]')) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const target = document.getElementById(button.dataset.readerTarget);
      const status = button.parentElement.querySelector('[role=status]');
      button.disabled = true;
      status.textContent = 'Opening the interactive view…';
      try {
        if (target) {
          target.hidden = false;
          document.querySelectorAll('[data-reader-companion]').forEach(element => {
            if (element.dataset.readerCompanion === target.id) element.hidden = false;
          });
          for (const image of target.querySelectorAll('[data-reader-src]')) image.setAttribute('href',image.dataset.readerSrc);
        }
        await import(button.dataset.readerModule);
        if (button.dataset.readerModule === '/atlas.js' && document.querySelector('#share-finding')) {
          await import('/atlas-finding.mjs');
        }
        if (target) {
          const poster = document.querySelector('#atlas-reading .reader-map-poster');
          if (poster) poster.hidden = true;
          const satellite = document.getElementById('night-image-preview');
          if (satellite) satellite.hidden = true;
          const linked = document.getElementById(location.hash.slice(1));
          const inComparison = target.id === 'workspace' && document.querySelector('.atlas-compare-page');
          const requested = inComparison && linked && (target.contains(linked) || linked.closest('[data-reader-companion="workspace"]'));
          const destination = requested ? linked : target;
          if (destination.tabIndex < 0) destination.tabIndex = -1;
          destination.focus({preventScroll: true});
          destination.scrollIntoView({block: 'start'});
        }
        button.hidden = true;
        status.textContent = '';
      } catch {
        if (target) {
          target.hidden = true;
          document.querySelectorAll('[data-reader-companion]').forEach(element => {
            if (element.dataset.readerCompanion === target.id) element.hidden = true;
          });
        }
        status.textContent = 'The interactive view could not open. The text edition is available on this page.';
        button.disabled = false;
      }
    });
  }

  const offline = document.getElementById('reader-offline');
  if (offline && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/reader-offline-sw.js', {scope: location.pathname, updateViaCache: 'none'})
      .then(() => navigator.serviceWorker.ready)
      .then(() => {offline.textContent = 'Ready to reopen on this device without an internet connection.';})
      .catch(() => {offline.textContent = 'Offline access is unavailable in this browser session.';});
  }

  // Non-intrusive offline status strip for unstable mobile connections.
  if (root.dataset.embedded !== 'true' && typeof navigator !== 'undefined') {
    let offlineBar = null;
    const syncOnline = () => {
      if (navigator.onLine === false) {
        if (!offlineBar) {
          offlineBar = document.createElement('div');
          offlineBar.className = 'pl-offline-banner';
          offlineBar.setAttribute('role', 'status');
          const msg = document.createElement('span');
          msg.textContent = 'You’re offline — saved PowerLens calculators continue working on this device.';
          const link = document.createElement('a');
          link.href = '/tools.html';
          link.textContent = 'Open offline tools →';
          offlineBar.append(msg, link);
          const head = document.querySelector('.pl-head');
          if (head) head.after(offlineBar);
          else document.body.prepend(offlineBar);
        }
      } else if (offlineBar) {
        offlineBar.remove();
        offlineBar = null;
      }
    };
    window.addEventListener('offline', syncOnline);
    window.addEventListener('online', syncOnline);
    syncOnline();
  }

  // Show a compact 1-line "Pinned home feeder" switcher chip on consumer tools when a feeder is pinned.
  const toolHost = document.querySelector('main.reader-tool, main.receipt-tool, main.diary-tool, main.bill-tool, main.vault-tool, main:has(#mf-app)');
  if (toolHost && root.dataset.embedded !== 'true') {
    let pin = null;
    try { pin = JSON.parse(localStorage.getItem('powerlens-home-feeder-v1') || 'null'); } catch {}
    if (pin && pin.feeder && pin.supplier) {
      const bar = document.createElement('aside');
      bar.className = 'pl-pinned-bar';
      bar.setAttribute('aria-label', 'Pinned home feeder quick switcher');
      const meta = document.createElement('div');
      meta.className = 'pl-pinned-meta';
      const strong = document.createElement('strong');
      strong.textContent = 'Pinned feeder:';
      const detail = document.createElement('span');
      detail.textContent = [pin.feeder, pin.supplierLabel || pin.supplier, pin.stateLabel].filter(Boolean).join(' · ');
      meta.append(strong, detail);
      const actions = document.createElement('div');
      actions.className = 'pl-pinned-actions';
      const menu = document.createElement('details');
      menu.className = 'pl-pinned-menu';
      const summary = document.createElement('summary');
      summary.textContent = 'Switch tool';
      const linksWrap = document.createElement('div');
      linksWrap.className = 'pl-pinned-links';
      const quickTools = [
        ['Estimated bill', '/estimated-bill.html'],
        ['Supply diary', '/supply-diary.html'],
        ['Receipt check', '/receipt-check.html'],
        ['Disconnection', '/disconnection-check.html'],
        ['Meter trouble', '/meter-trouble.html'],
        ['Follow the Naira', '/money-flow.html?entity=' + encodeURIComponent(pin.supplier)],
      ];
      for (const [label, href] of quickTools) {
        const destPath = href.split('?')[0];
        if (destPath === location.pathname) continue;
        const a = document.createElement('a');
        a.href = href;
        a.textContent = label;
        linksWrap.append(a);
      }
      if (location.pathname !== '/feeder-finder.html') {
        const change = document.createElement('a');
        change.href = '/feeder-finder.html?feeder=' + encodeURIComponent(pin.id || '');
        change.textContent = 'Change feeder';
        linksWrap.append(change);
      }
      menu.append(summary, linksWrap);
      document.addEventListener('pointerdown', event => {
        if (menu.open && !menu.contains(event.target)) menu.open = false;
      });
      const unpin = document.createElement('button');
      unpin.type = 'button';
      unpin.className = 'pl-pinned-unpin';
      unpin.textContent = 'Unpin';
      unpin.addEventListener('click', () => {
        try { localStorage.removeItem('powerlens-home-feeder-v1'); } catch {}
        bar.remove();
      });
      actions.append(menu, unpin);
      bar.append(meta, actions);
      const anchor = toolHost.querySelector('.pl-breadcrumb');
      if (anchor) anchor.after(bar);
      else toolHost.prepend(bar);
    }
  }

  // Progressively decorate numbered tool step headings ("1. Pick your...") with crisp pill badges.
  for (const h2 of document.querySelectorAll('.reader-tool .reader-panel > h2')) {
    if (h2.querySelector('.reader-step-badge') || h2.childElementCount > 0) continue;
    const match = (h2.textContent || '').trim().match(/^(\d+)\.\s+(.+)$/);
    if (!match) continue;
    const num = match[1].padStart(2, '0');
    const badge = document.createElement('span');
    badge.className = 'reader-step-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = num;
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = 'Step ' + match[1] + ': ';
    h2.replaceChildren(badge, sr, document.createTextNode(match[2]));
  }

  // Global copy-button confirmation micro-feedback ("Copied ✓") when clipboard write updates status.
  document.addEventListener('click', event => {
    const btn = event.target instanceof Element ? event.target.closest('button[id*="copy"]') : null;
    if (!btn || btn.disabled || btn.dataset.copied === '1') return;
    const original = btn.textContent;
    window.setTimeout(() => {
      const scope = btn.closest('section, main') || document;
      const statusEl = scope.querySelector('[role="status"][aria-live], [id$="-status"]');
      if (statusEl && /copied/i.test(statusEl.textContent || '')) {
        btn.dataset.copied = '1';
        btn.textContent = 'Copied ✓';
        window.setTimeout(() => {
          delete btn.dataset.copied;
          btn.textContent = original;
        }, 1800);
      }
    }, 60);
  });

  // Add copy buttons inside framed editorial <pre><code> blocks (e.g. curl & MCP config snippets).
  for (const pre of document.querySelectorAll('.pl-story pre, main.pl-article pre')) {
    const codeEl = pre.querySelector('code');
    if (!codeEl || pre.parentElement?.classList.contains('pl-code-wrap')) continue;
    const wrap = document.createElement('div');
    wrap.className = 'pl-code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.append(pre);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pl-code-copy';
    btn.textContent = 'Copy';
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(codeEl.textContent || '');
        btn.dataset.copied = '1';
        btn.textContent = 'Copied ✓';
        window.setTimeout(() => {
          delete btn.dataset.copied;
          btn.textContent = 'Copy';
        }, 1800);
      } catch {
        btn.textContent = 'Select text';
        window.setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
      }
    });
    wrap.append(btn);
  }

  // Reading progress bar for long-form articles & subtle floating "Top ↑" button on tall pages.
  const isLongRead = Boolean(document.querySelector('main.pl-article, .pl-story'));
  let progressBar = null;
  if (isLongRead && root.dataset.embedded !== 'true') {
    progressBar = document.createElement('div');
    progressBar.className = 'pl-read-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    document.body.prepend(progressBar);
  }
  let topBtn = null;
  if (root.dataset.embedded !== 'true') {
    topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'pl-back-top';
    topBtn.textContent = 'Top ↑';
    topBtn.setAttribute('aria-label', 'Back to top');
    topBtn.addEventListener('click', () => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      window.scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'});
    });
    document.body.append(topBtn);
  }
  if (progressBar || topBtn) {
    let ticking = false;
    const syncScroll = () => {
      ticking = false;
      const y = window.scrollY || 0;
      if (progressBar) {
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progressBar.style.width = Math.min(100, Math.max(0, (y / docH) * 100)).toFixed(1) + '%';
      }
      if (topBtn) {
        topBtn.classList.toggle('is-visible', y > Math.max(600, window.innerHeight * 1.4));
      }
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; window.requestAnimationFrame(syncScroll); }
    }, {passive: true});
    syncScroll();
  }
})();
