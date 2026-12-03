// Theme preferences stay on the reader's device. Reader figures never enter storage.
(() => {
  const root = document.documentElement;
  if (location.pathname === '/chart.html' && window.self !== window.top) root.dataset.embedded='true';
  const themeKey = 'powerlens-reading-theme';
  const switches = [...document.querySelectorAll('[data-theme-switch]')];
  function applyTheme(theme) {
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f6f9fc' : '#091321';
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
})();
