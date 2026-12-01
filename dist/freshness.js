(() => {
  if (window.powerLensReviewLoaded) return;
  window.powerLensReviewLoaded = true;
  const selector = '[data-review-series],[data-review-indicator],[data-review-record]';
  let data, started = false;
  const isoToday = () => new Date().toISOString().slice(0,10);
  async function getJSON(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error();
    return r.json();
  }
  function render() {
    const slots = Array.from(document.querySelectorAll(selector)).filter(n => !n.dataset.reviewRendered);
    if (!slots.length) return;
    if (!data) {
      if (started) return;
      started = true;
      Promise.all([getJSON('/data/global.json').catch(() => ({})), getJSON('/data/editorial.json').catch(() => null), import('/review-calendar.mjs')])
        .then(([edition, desk, module]) => {
          data = {edition, desk, note:module.reviewNote};
          render();
        }).catch(() => {
          for (const slot of document.querySelectorAll(selector)) {
            slot.dataset.reviewRendered = '1';
            slot.textContent = 'Review schedule temporarily unavailable.';
          }
        });
      return;
    }
    const {edition, desk, note} = data;
    for (const slot of slots) {
      const key = slot.dataset;
      const isSeries = 'reviewSeries' in key;
      const id = key.reviewSeries || key.reviewIndicator || key.reviewRecord;
      if (isSeries && key.reviewChecked) {
        key.reviewRendered = '1';
        slot.textContent = note({id, updated:key.reviewChecked,reviewAfter:key.reviewDue},
          {id:key.reviewSource,title:key.reviewSourceTitle},desk?.checks || [],isoToday());
        continue;
      }
      const rows = isSeries ? edition.series : ('reviewRecord' in key ? desk?.items : edition.indicators);
      const row = (rows || []).find(r => r.id === id);
      key.reviewRendered = '1';
      if (!row) {slot.textContent = 'Review details unavailable.'; continue;}
      const lastPoint = isSeries ? row.points.filter(p=>p.value != null).at(-1) : null;
      const source = (edition.sources || []).find(s => s.id === (lastPoint?.sourceId || row.sourceId));
      slot.textContent = note(row,source,desk?.checks || [],isoToday());
    }
  }
  function start() {
    const main = document.querySelector('main');
    if (!main) return;
    new MutationObserver(render).observe(main,{childList:true,subtree:true});
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
