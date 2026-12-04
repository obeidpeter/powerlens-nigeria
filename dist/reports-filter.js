(() => {
  const bar = document.getElementById('reports-filter-bar');
  const input = document.getElementById('reports-search');
  const status = document.getElementById('reports-count');
  const sections = Array.from(document.querySelectorAll('[data-report-group]'));
  if (!bar || !input || !sections.length) return;
  const total = sections.reduce((sum, sec) => sum + sec.querySelectorAll('li').length, 0);
  function filter() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const sec of sections) {
      const heading = (sec.querySelector('h2')?.textContent || '').toLowerCase();
      let secShown = 0;
      for (const li of sec.querySelectorAll('li')) {
        const hay = (li.textContent + ' ' + heading).toLowerCase();
        const match = terms.every(t => hay.includes(t));
        li.hidden = !match;
        if (match) { secShown += 1; shown += 1; }
      }
      sec.hidden = secShown === 0;
    }
    if (status) {
      status.textContent = terms.length
        ? (shown ? `Showing ${shown} of ${total} documents` : 'No matching research document. Try a shorter keyword.')
        : `${total} documents and studies`;
    }
  }
  bar.hidden = false;
  input.addEventListener('input', filter);
  filter();
})();
