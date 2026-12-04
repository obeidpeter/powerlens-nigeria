(() => {
  const input = document.getElementById('state-filter');
  if (!input) return;
  const control = input.closest('.atlas-coverage-controls');
  const rows = Array.from(document.querySelectorAll('[data-place]'));
  const zones = document.querySelectorAll('[data-place-group]');
  const pillsWrap = document.getElementById('reg-scope-pills');
  const normalize = value => value.toLowerCase().trim().replace(/[-\s]+/g, ' ');
  let activeScope = 'all';

  if (pillsWrap && rows.some(r => r.dataset.scope)) {
    const counts = {all: rows.length, state: 0, transition: 0, federal: 0};
    for (const r of rows) if (Object.hasOwn(counts, r.dataset.scope)) counts[r.dataset.scope] += 1;
    const defs = [
      ['all', 'All (' + counts.all + ')'],
      ['state', 'State oversight (' + counts.state + ')'],
      ['transition', 'In transition (' + counts.transition + ')'],
      ['federal', 'Federal NERC (' + counts.federal + ')'],
    ];
    for (const [scope, label] of defs) {
      if (scope !== 'all' && counts[scope] === 0) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.scopeBtn = scope;
      btn.setAttribute('aria-pressed', String(scope === 'all'));
      btn.textContent = label;
      btn.addEventListener('click', () => {
        activeScope = scope;
        for (const b of pillsWrap.querySelectorAll('button')) {
          b.setAttribute('aria-pressed', String(b.dataset.scopeBtn === activeScope));
        }
        filter();
      });
      pillsWrap.append(btn);
    }
    pillsWrap.hidden = false;
  }

  function filter() {
    const term = normalize(input.value);
    let count = 0;
    for (const row of rows) {
      const textMatch = normalize(row.dataset.place).includes(term);
      const scopeMatch = activeScope === 'all' || row.dataset.scope === activeScope;
      row.hidden = !(textMatch && scopeMatch);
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
