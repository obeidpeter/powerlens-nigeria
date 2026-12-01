/* Optional JavaScript interaction tests. jsdom 26+ is test-only. */
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const assert = require('node:assert/strict');
const {
  spawn,
  execFileSync
} = require('node:child_process');
const {
  once
} = require('node:events');
const {
  JSDOM
} = require('jsdom');
const dist = path.join(__dirname, '../dist');
async function desk() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'powerlens-desk-'));
  let processHandle;
  try {
    const db = path.join(tmp, 'test.sqlite'),
      python = process.env.PYTHON || 'python3';
    const manage = (...args) => execFileSync(python, ['manage.py', '--db', db, ...args], {
      cwd: __dirname
    });
    manage('init');
    for (const [alias, role] of [
        ['sample-author', 'researcher'],
        ['sample-editor', 'editor']
      ]) manage('issue', alias, role, '--token-file', path.join(tmp, alias + '.token'));
    processHandle = spawn(python, ['manage.py', '--db', db, 'serve', '--port', '0'], {
      cwd: __dirname
    });
    const message = (await once(processHandle.stdout, 'data'))[0].toString();
    const origin = message.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    const body = await (await fetch(origin)).text();
    const dom = new JSDOM(body, {
      url: origin,
      runScripts: 'outside-only'
    });
    const {
      window: w
    } = dom;
    w.fetch = (url, opts) => fetch(new URL(url, origin), opts);
    w.eval(fs.readFileSync(path.join(__dirname, 'admin/admin.js'), 'utf8'));
    const q = s => w.document.querySelector(s);
    async function sub(f) {
      await f.onsubmit({
        preventDefault() {},
        target: f
      })
    }
    async function login(id) {
      const f = q('#login');
      f.elements.token.value = fs.readFileSync(path.join(tmp, id + '.token'), 'utf8').trim();
      await sub(f);
      assert.equal(q('#desk').hidden, false)
    }
    await login('sample-author');
    const f = q('#record');
    for (const [k, v] of Object.entries({
        id: 'sample-article',
        title: 'Fixture article',
        summary: 'Sandbox only.',
        sourceTitle: 'Test evidence',
        sourceUrl: 'https://example.org/report',
        reportingPeriod: '2024',
        observedAt: '2024-01-01',
        reviewAfter: '2026-12-01',
        licence: 'Test fixture'
      })) f.elements[k].value = v;
    await sub(f);
    assert.match(q('#message').textContent, /Queued as revision/);
    q('#logout').onclick();
    assert.equal(q('#desk').hidden, true);
    await login('sample-editor');
    await q('[data-pane="queue"]').onclick();
    const card = q('#revisions article');
    assert.match(card.textContent, /Fixture article/);
    card.querySelector('textarea').value = 'Fixture checked against original.';
    await Array.from(card.querySelectorAll('button')).find(b => b.textContent === 'Approve revision').onclick();
    assert.match(q('#message').textContent, /approved/);
    q('#filter').elements.pending.checked = false;
    await sub(q('#filter'));
    assert.match(q('#revisions').textContent, /Decision by sample-editor/);
    dom.window.close();
  } finally {
    if (processHandle) {
      processHandle.kill();
      await once(processHandle, 'exit')
    }
    fs.rmSync(tmp, {
      recursive: true,
      force: true
    })
  }
}
const wait = () => new Promise(resolve => setTimeout(resolve, 0));
async function media() {
  const dom = new JSDOM('<section id="published-media"></section>', {
    url: 'https://example.org/media.html',
    runScripts: 'outside-only'
  });
  const w = dom.window;
  const fixture = {
    kind: 'media',
    id: 'fixture-episode',
    title: 'A metering question',
    summary: 'Test episode',
    sourceTitle: 'Fixture source',
    sourceUrl: 'https://example.org',
    reviewedAt: '2025-01-01T12:00:00Z',
    data: {
      format: 'youtube',
      youtubeId: 'abcdefghijk',
      category: 'Education',
      credits: 'Fixture producer',
      transcript: 'A meter measures energy.',
      guests: [],
      chapters: []
    }
  };
  w.fetch = async () => ({
    ok: true,
    json: async () => ({
      items: [fixture]
    })
  });
  w.eval(fs.readFileSync(path.join(dist, 'media-player.js'), 'utf8'));
  await wait();
  const q = s => w.document.querySelector(s);
  assert.match(q('section').textContent, /Read transcript/);
  assert.equal(q('iframe'), null);
  q('input').value = 'missing-word';
  q('input').oninput();
  assert.equal(q('article'), null);
  q('input').value = 'measures energy';
  q('input').oninput();
  assert.match(q('article').textContent, /A meter/);
  q('article button').onclick();
  assert.match(q('iframe').src, /youtube-nocookie\.com/);
  dom.window.close();
}
async function stale() {
    const dom = new JSDOM('<div data-editorial-kind="indicator"></div>', {
      url: 'https://example.org/data.html',
      runScripts: 'outside-only'
    });
    const w = dom.window;
    const item = {
      id: 'sample',
      kind: 'indicator',
      title: 'Availability fixture',
      summary: 'An observation',
      scope: 'national',
      area: 'Nigeria',
      sourceTitle: 'Fixture provider',
      sourceUrl: 'https://example.org',
      reportingPeriod: '2024',
      reviewedAt: '2025-01-01T12:00:00Z',
      reviewAfter: '2025-02-01',
      classification: 'Verified official data',
      revision: 1,
      data: {
        value: 12,
        unit: '%',
        definition: 'Fixture definition',
        limitation: 'Fixture caveat'
      }
    };
    w.fetch = async () => ({
      ok: true,
      json: async () => ({
        items: [item],
        checks: [{
          source: 'Fixture provider',
          ok: false
        }]
      })
    });
    w.eval(fs.readFileSync(path.join(dist, 'editorial-public.js'), 'utf8'));
    await wait();
    assert.match(w.document.body.textContent, /Latest source check failed/);
    assert.match(w.document.body.textContent, /12 %/);
    dom.window.close();
  }
  (async () => {
    await desk();
    await media();
    await stale();
    console.log('PASS: JS DOM + actual HTTP staff workflow; transcript search and embed consent; last approved value with failed-source warning.');
  })().catch(e => {
    console.error(e);
    process.exitCode = 1
  });
