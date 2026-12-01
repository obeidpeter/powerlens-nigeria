(() => {
  const form = document.querySelector('#ledger-filters');
  if (!form) return;
  const records = [...document.querySelectorAll('.mon-record')];
  const status = document.getElementById('ledger-status');
  const fields = form.elements;
  function apply() {
    const query = fields.query.value.trim().toLocaleLowerCase();
    const terms = query.split(/\s+/).filter(Boolean);
    let count = 0;
    for (const record of records) {
      const haystack = [record.dataset.geo, record.dataset.owner, record.querySelector('h2').textContent].join(' ').toLocaleLowerCase();
      const match = (!fields.kind.value || record.dataset.kind === fields.kind.value)
          && (!fields.owner.value || record.dataset.owner === fields.owner.value)
          && (!fields.money.value || record.dataset.money.split('|').includes(fields.money.value))
          && terms.every(term => haystack.includes(term));
      record.hidden = !match;
      if (match) count++;
    }
    status.textContent = count + (count === 1 ? ' record' : ' records') + ' · Reviewed 1 December 2026';
    if (count === 0) status.textContent += '. Try a different place, project or institution.';
  }
  function revealTarget() {
    const target = document.getElementById(location.hash.slice(1));
    const record = target?.closest('.mon-record');
    if (!record) return;
    if (record.hidden) { form.reset(); apply(); }
    record.querySelector('details').open = true;
    if (target !== record) target.scrollIntoView();
  }
  form.hidden = false;
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', apply);
  form.addEventListener('reset', () => requestAnimationFrame(apply));
  window.addEventListener('hashchange', revealTarget);
  revealTarget();
})();
