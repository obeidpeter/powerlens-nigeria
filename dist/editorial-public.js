'use strict';
(() => {
  const targets = Array.from(document.querySelectorAll('[data-editorial-kind]'));
  if (!targets.length) return;
  const node = (tag, text) => {
    const n = document.createElement(tag);
    n.textContent = text;
    return n
  };
  const anchor = (name, url, internal = false) => {
    const a = node('a', name);
    try {
      const u = new URL(url, location.origin);
      if (u.protocol === 'https:' || (internal && u.origin === location.origin)) a.href = u.href
    } catch {}
    a.rel = 'noopener noreferrer';
    return a;
  };
  const make = (r, checks) => {
    const d = r.data,
      wrap = node('article', '');
    wrap.className = 'editorial-record';
    wrap.id = 'record-' + r.id;
    const heading = node('h3', '');
    heading.append(anchor(r.title, '/editorial/' + r.id + '.html', true));
    wrap.append(heading, node('p', r.summary));
    if (r.kind === 'indicator') wrap.append(node('p', d.value === null ? 'Value unavailable' : new Intl.NumberFormat('en-NG', {
      maximumFractionDigits: 3
    }).format(d.value) + ' ' + d.unit), node('p', d.definition + ' ' + d.limitation));
    if (r.kind === 'chart') {
      const t = node('table', '');
      const cap = node('caption', d.definition + ' (' + d.unit + ')');
      t.append(cap);
      const tr = node('tr', '');
      for (const h of ['Reporting period', d.unit]) {
        const th = node('th', h);
        th.scope = 'col';
        tr.append(th)
      }
      const head = node('thead', '');
      head.append(tr);
      t.append(head);
      const body = node('tbody', '');
      for (const p of d.points) {
        const row = node('tr', '');
        row.append(node('td', p.period), node('td', String(p.value)));
        body.append(row)
      }
      t.append(body);
      wrap.append(t);
    }
    if (r.kind === 'layer') wrap.append(node('p', d.technology + ' · ' + d.count + ' facilities across ' + r.area));
    if (r.kind === 'tracker') wrap.append(node('p', [d.status, d.owner, 'Deadline: ' + d.deadline].join(' · ')));
    if (r.kind === 'sponsor') wrap.append(node('strong', 'Sponsored placement · ' + d.placement), node('p', d.disclosure));
    if (r.body)
      for (const p of r.body.split(/\n\s*\n/)) wrap.append(node('p', p));
    const today = new Date().toISOString().slice(0, 10);
    const failed = checks.some(c => c.source === r.sourceTitle && !c.ok);
    if (failed || today > r.reviewAfter) wrap.append(node('strong', failed ? 'Latest source check failed. Showing the last approved observation.' : 'Review overdue. Showing the last approved observation.'));
    const met = node('p', [r.area, r.reportingPeriod, r.classification, 'Reviewed ' + r.reviewedAt.slice(0, 10), 'Revision ' + r.revision].join(' · '));
    met.className = 'editorial-metadata';
    wrap.append(met, anchor(r.sourceTitle, r.sourceUrl));
    if (d.downloadPath) wrap.append(node('br', ''), anchor('Download approved report', d.downloadPath, true));
    if (d.fileUrl) wrap.append(node('br', ''), anchor('Open report at source', d.fileUrl));
    return wrap;
  };
  fetch('/data/editorial.json').then(r => {
    if (!r.ok) throw Error();
    return r.json()
  }).then(p => {
    for (const target of targets) {
      const kinds = target.dataset.editorialKind.split(',').map(s => s.trim());
      const area = target.dataset.area,
        today = new Date().toISOString().slice(0, 10);
      const rows = p.items.filter(r => kinds.includes(r.kind) && (!area || r.area === area) && (r.kind !== 'sponsor' || r.data.endDate >= today));
      if (rows.length) {
        if (target.dataset.editorialHeading) target.append(node('h2', target.dataset.editorialHeading));
        target.append(...rows.map(r => make(r, p.checks || [])))
      }
    }
  }).catch(() => {
    for (const target of targets) target.append(node('p', 'Editorial updates are temporarily unavailable.'))
  });
})();
