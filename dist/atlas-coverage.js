const controls = document.querySelector('.atlas-coverage-controls');
if (controls) {
  const query = document.getElementById('coverage-query');
  const sample = document.getElementById('coverage-sample');
  const rows = [...document.querySelectorAll('#coverage-directory tbody tr')];
  const count = document.getElementById('coverage-count');
  const clear = document.getElementById('coverage-clear');
  function filterRows() {
    const search = query.value.trim().toLowerCase().replace(/[-\s]+/g, ' ');
    let visible = 0;
    for (const row of rows) {
      const place = row.dataset.place.startsWith('fct') ? 'fct abuja federal capital territory' : row.dataset.place;
      row.hidden = !place.includes(search) || Boolean(sample.value && row.dataset.sample !== sample.value);
      if (!row.hidden) visible++;
    }
    count.textContent = visible + ' of ' + rows.length + ' jurisdictions';
    document.getElementById('coverage-empty').hidden = visible > 0;
    clear.hidden = !search && !sample.value;
  }
  controls.hidden = false;
  query.addEventListener('input', filterRows);
  sample.addEventListener('change', filterRows);
  clear.addEventListener('click', () => {
    query.value = '';
    sample.value = '';
    filterRows();
    query.focus();
  });
  filterRows();
}

const disclosure = document.getElementById('coverage');
if (disclosure) {
  function showLinkedCoverage() {
    if (location.hash === '#coverage') disclosure.open = true;
  }
  showLinkedCoverage();
  window.addEventListener('hashchange', showLinkedCoverage);
  document.querySelector('a[href="#coverage"]').addEventListener('click', () => {
    disclosure.open = true;
  });
}
