// Saves every offline tool to this phone and offers the home-screen install.
// Each tool keeps its own small cache, managed by /reader-offline-sw.js.
export const savedKey = 'powerlens-offline-tools-v1';

// Resolves once the worker for one tool page controls its scope, or rejects if it cannot install.
export function settled(registration) {
  if (registration.active && !registration.installing) return Promise.resolve(registration);
  const worker = registration.installing || registration.waiting;
  if (!worker) return Promise.resolve(registration);
  return new Promise((resolve,reject) => {
    const check = () => {
      if (worker.state === 'activated') resolve(registration);
      else if (worker.state === 'redundant') reject(new Error('Offline copy unavailable'));
    };
    worker.addEventListener('statechange',check);
    check();
  });
}

// One tool at a time keeps a slow connection usable while the copies download.
export async function saveTools(container, pages, progress = () => {}) {
  let saved = 0;
  for (const [index,page] of pages.entries()) {
    progress(index,pages.length);
    try {
      await settled(await container.register('/reader-offline-sw.js',{scope:page, updateViaCache:'none'}));
      saved++;
    } catch {
      // Report the count at the end. A later try picks up the tools that failed.
    }
  }
  return saved;
}

// The count is of pages: the tools and this directory.
export function resultText(saved, total) {
  if (saved === total) return 'The tools are saved on this phone. They now open without a connection.';
  if (!saved) return 'The tools could not be saved. Check your connection and try again.';
  return saved + ' of ' + total + ' pages saved. Check your connection and try again for the rest.';
}

function mount(box) {
  const id = key => document.getElementById('tools-' + key);
  const pages = box.dataset.offlinePages.split(' ').filter(Boolean);
  const status = message => {id('phone-status').textContent = message;};
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const today = new Date().toISOString().slice(0,10);
  let remembered = null;
  try { remembered = localStorage.getItem(savedKey); } catch { /* Saving still works without the note. */ }

  async function keep(quiet) {
    id('keep').disabled = true;
    const saved = await saveTools(navigator.serviceWorker,pages,(index,total) => {
      if (!quiet) status('Saving ' + (index + 1) + ' of ' + total + '…');
    });
    id('keep').disabled = false;
    if (saved === pages.length) {
      try { localStorage.setItem(savedKey,today); } catch { /* The copies are saved either way. */ }
      id('keep').textContent = 'Refresh the saved tools';
    }
    if (!quiet || saved !== pages.length) status(resultText(saved,pages.length));
    return saved;
  }
  id('keep').addEventListener('click',() => keep(false));

  let prompt = null;
  window.addEventListener('beforeinstallprompt',event => {
    event.preventDefault();
    prompt = event;
    id('install').hidden = false;
  });
  id('install').addEventListener('click',async () => {
    if (!prompt) return;
    const offer = prompt;
    prompt = null;
    id('install').hidden = true;
    offer.prompt();
    try { await offer.userChoice; } catch { /* The browser closed the prompt. */ }
  });
  window.addEventListener('appinstalled',() => {
    id('install').hidden = true;
    status('PowerLens is on your home screen. Saving the tools for offline use…');
    keep(true).then(saved => status(resultText(saved,pages.length)));
  });

  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  id('ios').hidden = !apple || standalone;
  box.hidden = false;
  if (remembered !== null) {
    id('keep').textContent = 'Refresh the saved tools';
    status('The tools are saved on this phone for offline use.');
    // Once a day, while connected, pick up a new edition and any tool added since the last visit.
    if (remembered !== today && navigator.onLine !== false) keep(true);
  } else if (standalone && navigator.onLine !== false) {
    keep(true).then(saved => status(resultText(saved,pages.length)));
  }
}

// Pure filter matcher for the 24-tool directory search bar.
export function matchesToolQuery(cardText, query) {
  const words = String(query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = String(cardText || '').toLowerCase();
  return words.every(word => hay.includes(word));
}

function mountFilter() {
  const bar = document.getElementById('tools-filter-bar');
  const input = document.getElementById('tools-search');
  const clearBtn = document.getElementById('tools-search-clear');
  const countEl = document.getElementById('tools-match-count');
  const groups = [...document.querySelectorAll('[data-tool-group]')];
  if (!bar || !input || !groups.length) return;

  const cards = [...document.querySelectorAll('[data-tool-group] .reader-task-grid > article')];
  function apply() {
    const q = input.value;
    let shown = 0;
    for (const card of cards) {
      const ok = matchesToolQuery(card.textContent, q);
      card.hidden = !ok;
      if (ok) shown++;
    }
    for (const sec of groups) {
      const anyVisible = [...sec.querySelectorAll('.reader-task-grid > article')].some(c => !c.hidden);
      sec.hidden = !anyVisible;
      if (sec.tagName === 'DETAILS') {
        sec.open = Boolean(q.trim()) && anyVisible;
      }
    }
    clearBtn.hidden = !q.trim();
    countEl.textContent = q.trim()
      ? 'Showing ' + shown + ' of ' + cards.length + ' tools matching “' + q.trim() + '”.'
      : 'Browse all ' + cards.length + ' electricity tools or filter by keyword.';
  }
  for (const jumpLink of document.querySelectorAll('.tools-jump-pills a[href^="#"]')) {
    jumpLink.addEventListener('click', () => {
      const target = document.getElementById(jumpLink.getAttribute('href').slice(1));
      if (target && target.tagName === 'DETAILS') target.open = true;
    });
  }
  input.addEventListener('input', apply);
  clearBtn.addEventListener('click', () => { input.value = ''; apply(); input.focus(); });
  bar.hidden = false;
  apply();
}

const box = typeof document === 'undefined' ? null : document.getElementById('tools-phone');
if (box && 'serviceWorker' in navigator) mount(box);
if (typeof document !== 'undefined') mountFilter();
