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
    await readerUI(db, python, path.join(tmp,'sample-author.token'));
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
async function readerUI(db, python, token) {
  const site='https://example.org';
  const receiver=spawn(python,['manage.py','--db',db,'serve-receipts','--port','0',
    '--origin',site,'--token-file',token],{cwd:__dirname});
  const dom=new JSDOM(fs.readFileSync(path.join(dist,'corrections.html'),'utf8'),{
    url:site+'/corrections.html?'+new URLSearchParams({page:'/atlas.html',claim:'Fixture claim',source:'https://example.org/figures',period:'October 2026'}), runScripts:'outside-only'
  });
  const w=dom.window, q=selector=>w.document.querySelector(selector);
  async function until(condition) {
    for(let i=0; i<125; i++){
      if(condition()) return;
      await new Promise(r=>setTimeout(r,20));
    }
    assert.fail('Reader UI did not reach the expected state');
  }
  try {
    const address=(await once(receiver.stdout,'data'))[0].toString().match(/127\.0\.0\.1:\d+/)[0];
    let reachable=true;
    w.fetch=(route, options={})=> {
      if (!reachable && options.method==='POST') throw Error('Test connection loss');
      return fetch(new URL(route,'http://'+address),{...options, headers:{...options.headers,Origin:site}});
    };
    w.eval(fs.readFileSync(path.join(dist,'correction.js'),'utf8'));
    await until(()=>!q('#send-correction').hidden);
    const form=q('#suggest');
    assert.equal(form.elements.page.value,'/atlas.html');
    for(const [k,v] of Object.entries({claim:'Fixture claim',source:'https://example.org/figures',period:'October 2026'})) assert.equal(form.elements[k].value,v);
    form.elements.change.value='Replace fixture';
    const copy = () => form.dispatchEvent(new w.SubmitEvent('submit',{cancelable:true,submitter:q('#copy-correction')}));
    copy();
    await until(()=>!q('#prepared-note').hidden);
    assert.match(q('#readable-note').value,/Fixture claim/);
    assert.match(q('#readable-note').value,/October 2026/);
    assert.match(q('#readable-note').value,/Replace fixture/);
    assert.equal(w.document.activeElement,q('#readable-note'));
    let copied;
    Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async value=>{copied=value;}}});
    copy();
    await until(()=>q('#correction-status').textContent.includes('note copied'));
    assert.equal(copied,q('#readable-note').value);
    form.dispatchEvent(new w.Event('input'));
    assert(q('#prepared-note').hidden);
    assert.equal(q('#readable-note').value,'');
    function submit(){form.dispatchEvent(new w.SubmitEvent('submit',{cancelable:true,submitter:q('#send-correction')}));}
    reachable=false; submit();
    await until(()=>q('#correction-status').textContent.includes('Receipt unconfirmed'));
    assert.equal(q('#correction-status a'),null);
    reachable=true;submit();
    await until(()=>q('#correction-status a'));
    const link=new URL(q('#correction-status a').href);
    assert.match(link.hash,/receipt=[a-f0-9]{48}$/);
    w.location.hash=link.hash;
    await until(()=>q('#receipt-status').textContent.includes('Waiting for editorial review'));
  } finally {
    dom.window.close();
    receiver.kill();
    await once(receiver,'exit');
  }
}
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
    console.log('PASS: real HTTP staff and reader workflows, retry after unconfirmed receipt, status link, media and failed-source warning.');
  })().catch(e => {
    console.error(e);
    process.exitCode = 1
  });
