'use strict';
let token = '',
  user = null,
  pane = 'compose',
  offset = 0;
const $ = s => document.querySelector(s),
  form = $('#record');
const node = (tag, text) => {
  const n = document.createElement(tag);
  n.textContent = text;
  return n
};
const msg = s => {
  $('#message').textContent = s
};
const options = (name, list) => {
  for (const text of list) {
    const o = node('option', text);
    o.value = text;
    form.elements[name].append(o)
  }
};
const types = {
  article: {},
  indicator: {
    value: null,
    unit: '%',
    definition: '',
    limitation: ''
  },
  state: {},
  layer: {
    technology: '',
    count: 0
  },
  tracker: {
    owner: '',
    status: 'Announced',
    deadline: 'Unspecified'
  },
  research: {},
  media: {
    format: 'audio',
    assetUrl: '',
    mime: 'audio/mpeg',
    bytes: 0,
    transcript: '',
    credits: '',
    durationSeconds: 0,
    category: '',
    chapters: [],
    guests: [],
    relatedUrls: []
  },
  sponsor: {
    placement: '',
    disclosure: '',
    endDate: ''
  },
  chart: {
    unit: '',
    definition: '',
    points: []
  }
};
options('kind', Object.keys(types));
options('scope', ['national', 'state', 'fct', 'lga', 'disco', 'plant', 'international', 'regional']);
options('classification', ['Verified official data', 'Independently corroborated information', 'Third-party estimate', 'Calculated estimate', 'Modelled scenario', 'Policy proposal', 'Data unavailable']);
form.elements.kind.addEventListener('change', () => {
  form.elements.data.value = JSON.stringify(types[form.elements.kind.value], null, 2)
});
async function api(path, {
  method = 'GET',
  json,
  body,
  headers = {}
} = {}) {
  const req = {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      ...headers
    },
    body
  };
  if (json !== undefined) {
    req.headers['Content-Type'] = 'application/json';
    req.body = JSON.stringify(json)
  }
  const res = await fetch('/api/' + path, req),
    r = await res.json();
  if (!res.ok) throw Error(r.error || 'Request failed.');
  return r;
}
const run = fn => async (...args) => {
  try {
    await fn(...args)
  } catch (e) {
    msg(e.message)
  }
};

function signout() {
  token = '';
  user = null;
  form.reset();
  $('#desk').hidden = true;
  $('#login').hidden = false;
  $('#login').reset();
  msg('');
  for (const id of ['#revisions', '#correction-list', '#audit-list', '#account-list', '#check-list']) $(id).replaceChildren();
}
$('#login').onsubmit = run(async e => {
  e.preventDefault();
  token = e.target.elements.token.value;
  e.target.reset();
  try {
    user = await api('me')
  } catch (er) {
    signout();
    throw er
  }
  $('#login').hidden = true;
  $('#desk').hidden = false;
  $('#identity').textContent = user.actor + ' · ' + user.role;
  document.querySelectorAll('[data-admin]').forEach(x => x.hidden = user.role !== 'admin');
  await show('compose');
  msg('Signed in.');
});
$('#logout').onclick = signout;
async function show(name) {
  pane = name;
  offset = 0;
  for (const s of document.querySelectorAll('.pane')) s.hidden = s.id !== name;
  await refresh();
}
async function refresh() {
  $('#paging').hidden = !['queue', 'corrections', 'monitor', 'audit', 'accounts'].includes(pane);
  if ($('#paging').hidden) return;
  let records, box;
  if (pane === 'queue') {
    const f = $('#filter'),
      q = new URLSearchParams({
        offset
      });
    if (f.elements.recordId.value) q.set('id', f.elements.recordId.value);
    if (f.elements.pending.checked) q.set('pending', '1');
    records = await api('revisions?' + q);
    box = $('#revisions');
    box.replaceChildren(...records.map(revisionCard));
  } else if (pane === 'corrections') {
    records = await api('corrections?offset=' + offset);
    box = $('#correction-list');
    box.replaceChildren(...records.map(correctionCard));
  } else {
    const [key, id] = ({
      monitor: ['checks', '#check-list'],
      audit: ['audit', '#audit-list'],
      accounts: ['accounts', '#account-list']
    })[pane];
    records = await api(key + '?offset=' + offset);
    box = $(id);
    box.replaceChildren(...records.map(r => node('pre', JSON.stringify(r, null, 2))));
  }
  if (!records.length) box.append(node('p', 'No entries in this view.'));
  $('#previous').disabled = offset === 0;
  $('#next').disabled = records.length < 50;
}

function button(text, fn) {
  const b = node('button', text);
  b.type = 'button';
  b.onclick = run(fn);
  return b
}

function revisionCard(r) {
  const a = node('article', '');
  a.append(node('h3', r.record.title), node('p', [r.record.id, 'revision ' + r.rev, 'base ' + r.base, r.result || 'awaiting review', 'author ' + r.author].join(' · ')));
  const details = node('details', '');
  details.append(node('summary', 'Inspect full submission and sources'), node('pre', JSON.stringify(r.record, null, 2)));
  a.append(details);
  if (r.note) a.append(node('p', 'Decision by ' + r.reviewer + ' · ' + r.note));
  a.append(button('Prepare a revised draft', async () => {
    for (const [k, v] of Object.entries(r.record)) {
      if (form.elements[k]) form.elements[k].value = k === 'data' ? JSON.stringify(v, null, 2) : v
    }
    form.elements.base.value = r.current;
    await show('compose');
    msg('Review all fields before submitting against revision ' + r.current + '.')
  }));
  if (r.result === 'approved' && r.rev !== r.current) a.append(button('Stage this historical version for review', async () => {
    const out = await api('restore', {
      method: 'POST',
      json: {
        revision: r.rev,
        base: r.current
      }
    });
    msg('Restoration queued as revision ' + out.revision);
    await refresh()
  }));
  if (!r.result && user.actor !== r.author && ['admin', 'editor'].includes(user.role)) {
    const reason = node('label', 'Review note');
    const field = node('textarea', '');
    reason.append(field);
    a.append(reason);
    for (const d of ['approved', 'rejected']) a.append(button(d === 'approved' ? 'Approve revision' : 'Return with note', async () => {
      await api('review', {
        method: 'POST',
        json: {
          revision: r.rev,
          decision: d,
          note: field.value
        }
      });
      await refresh();
      msg('Revision ' + r.rev + ' ' + d + '.')
    }));
  }
  return a;
}

function correctionCard(r) {
  const a = node('article', '');
  a.append(node('h3', r.request.page), node('pre', JSON.stringify(r.request, null, 2)));
  if (r.disposition) {
    a.append(node('p', r.disposition + ' · ' + r.reviewer));
    return a
  }
  if (!['editor', 'admin'].includes(user.role)) return a;
  const note = node('textarea', ''),
    rev = node('input', '');
  rev.type = 'number';
  rev.min = '1';
  for (const [lbl, ctrl] of [
      ['Disposition or reason', note],
      ['Approved correction revision, if changed', rev]
    ]) {
    const l = node('label', lbl);
    l.append(ctrl);
    a.append(l)
  }
  a.append(button('Close correction', async () => {
    await api('close-correction', {
      method: 'POST',
      json: {
        digest: r.digest,
        note: note.value,
        revision: rev.value ? Number(rev.value) : null
      }
    });
    await refresh();
    msg('Correction disposition recorded.')
  }));
  return a;
}
document.querySelectorAll('[data-pane]').forEach(b => b.onclick = run(() => show(b.dataset.pane)));
$('#filter').onsubmit = run(async e => {
  e.preventDefault();
  offset = 0;
  await refresh()
});
$('#previous').onclick = run(async () => {
  offset = Math.max(0, offset - 50);
  await refresh()
});
$('#next').onclick = run(async () => {
  offset += 50;
  await refresh()
});
$('#reset').onclick = () => {
  form.reset();
  form.elements.data.value = '{}'
};
form.onsubmit = run(async e => {
  e.preventDefault();
  const r = Object.fromEntries(new FormData(form)),
    base = Number(r.base);
  delete r.base;
  r.data = JSON.parse(r.data);
  const out = await api('drafts', {
    method: 'POST',
    json: {
      record: r,
      base
    }
  });
  msg((out.created ? 'Queued' : 'Already recorded') + ' as revision ' + out.revision + '.')
});
$('#import').onsubmit = run(async e => {
  e.preventDefault();
  const file = e.target.elements.file.files[0];
  const out = await api('import', {
    method: 'POST',
    body: file,
    headers: {
      'X-File-Name': 'dataset.' + file.name.split('.').pop()
    }
  });
  msg(out.queued + ' new revisions queued.');
  e.target.reset()
});
$('#upload').onsubmit = run(async e => {
  e.preventDefault();
  const file = e.target.elements.file.files[0];
  const out = await api('upload', {
    method: 'POST',
    body: file,
    headers: {
      'Content-Type': 'text/plain'
    }
  });
  $('#upload-id').textContent = 'Use this research record data: ' + JSON.stringify(out);
  msg('Report staged. It becomes downloadable after review and export.')
});
$('#correction').onsubmit = run(async e => {
  e.preventDefault();
  const file = e.target.elements.file.files[0];
  if (file.size > 12000) throw Error('Correction file is too large.');
  await api('corrections', {
    method: 'POST',
    json: JSON.parse(await file.text())
  });
  await refresh();
  msg('Correction received for review.')
});
