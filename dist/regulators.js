(() => {
  const input = document.getElementById('state-filter');
  if (!input) return;
  const control = input.closest('.atlas-coverage-controls');
  const rows = Array.from(document.querySelectorAll('[data-place]'));
  const zones = document.querySelectorAll('[data-place-group]');
  const normalize = value => value.toLowerCase().trim().replace(/[-\s]+/g, ' ');
  function filter() {
    const term = normalize(input.value);
    let count = 0;
    for (const row of rows) {
      row.hidden = !normalize(row.dataset.place).includes(term);
      if (!row.hidden) count += 1;
    }
    for (const zone of zones) zone.hidden = !zone.querySelector('[data-place]:not([hidden])');
    const noun = zones.length ? 'profile' : 'jurisdiction';
    document.getElementById('state-count').textContent = count + ' ' + noun + (count === 1 ? '' : 's');
    document.getElementById('state-empty').hidden = count > 0;
  }
  control.hidden = false;
  input.addEventListener('input', filter);
  filter();
})();
