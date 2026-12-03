(() => {
  const control = document.getElementById('regulator-search');
  const input = document.getElementById('state-filter');
  if (!control || !input) return;
  const rows = Array.from(document.querySelectorAll('tr[data-place]'));
  const normalize = value => value.toLowerCase().trim().replace(/[-\s]+/g, ' ');
  function filter() {
    const term = normalize(input.value);
    let count = 0;
    for (const row of rows) {
      row.hidden = !normalize(row.dataset.place).includes(term);
      if (!row.hidden) count += 1;
    }
    document.getElementById('state-count').textContent = count + (count === 1 ? ' jurisdiction' : ' jurisdictions');
    document.getElementById('state-empty').hidden = count > 0;
  }
  control.hidden = false;
  input.addEventListener('input', filter);
  filter();
})();
