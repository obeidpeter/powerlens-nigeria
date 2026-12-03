import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import {resultText, saveTools, settled} from '../dist/tools-install.mjs';

const dist = new URL('../dist/', import.meta.url);
const read = file => readFileSync(new URL(file, dist), 'utf8');
const published = path => existsSync(new URL(path.replace(/^\//, ''), dist));
const offline = {};
vm.runInNewContext(read('data/reading/offline-tools.js'), {self: offline});

function pngSize(file) {
  const bytes = readFileSync(new URL(file.replace(/^\//, ''), dist));
  assert.equal(bytes.subarray(1, 4).toString('latin1'), 'PNG', file + ' is a PNG file');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

test('the app manifest opens the tools offline and every icon and shortcut it names is published', () => {
  const app = JSON.parse(read('app.webmanifest'));
  assert.equal(app.display, 'standalone');
  assert.equal(app.scope, '/');
  assert.equal(app.start_url, '/tools.html');
  assert.ok(Object.hasOwn(offline.POWERLENS_OFFLINE_TOOLS, app.start_url), 'the start page has an offline copy');
  for (const icon of app.icons.filter(item => item.type === 'image/png')) {
    const [width, height] = pngSize(icon.src);
    assert.equal(icon.sizes, width + 'x' + height, icon.src);
  }
  assert.ok(app.icons.some(icon => icon.sizes === '192x192') && app.icons.some(icon => icon.sizes === '512x512' && icon.purpose !== 'maskable'));
  assert.ok(app.icons.some(icon => icon.purpose === 'maskable'));
  assert.deepEqual(pngSize('/assets/app/apple-touch-icon.png'), [180, 180]);
  for (const shortcut of app.shortcuts) {
    assert.ok(Object.hasOwn(offline.POWERLENS_OFFLINE_TOOLS, shortcut.url), shortcut.url + ' opens offline');
    assert.ok(shortcut.name.length <= 30, shortcut.name);
  }
});

test('the tools page offers to save exactly the tools that have an offline copy', () => {
  const page = read('tools.html');
  const listed = page.match(/<section id="tools-phone"[^>]*\bhidden\b[^>]*data-offline-pages="([^"]+)"/)?.[1].split(' ');
  assert.deepEqual(listed, Object.keys(offline.POWERLENS_OFFLINE_TOOLS).sort());
  assert.match(page, /<script type="module" src="\/tools-install\.mjs"><\/script>/);
  for (const id of ['tools-keep', 'tools-install', 'tools-ios', 'tools-phone-status']) assert.ok(page.includes('id="' + id + '"'), id);
  const marked = [...page.matchAll(/<article><h3><a href="([^"]+)">[^<]*<\/a><\/h3><p>[^<]*<\/p><p class="reader-offline-note">/g)].map(match => match[1]);
  assert.deepEqual(marked.sort(), listed.filter(path => path !== '/tools.html'));
});

test('every public page links the app manifest and the home-screen icon', () => {
  const pages = readdirSync(dist, {recursive: true}).filter(name => name.endsWith('.html') && !name.startsWith('server'));
  assert.ok(pages.length > 100);
  for (const name of pages) {
    const html = read(name);
    if (!/<main\b/.test(html)) continue;
    assert.equal(html.split('<link rel="manifest" href="/app.webmanifest">').length, 2, name);
    assert.ok(html.includes('<link rel="apple-touch-icon" href="/assets/app/apple-touch-icon.png">'), name);
  }
  assert.ok(published('/app.webmanifest'));
});

function fakeWorker(state) {
  const listeners = [];
  return {state, addEventListener: (_, fn) => listeners.push(fn), move(next) { this.state = next; listeners.forEach(fn => fn()); }};
}

test('saving waits for each offline copy and reports the ones that failed', async () => {
  const installing = fakeWorker('installing'), failing = fakeWorker('installing');
  const calls = [], steps = [];
  const container = {async register(script, options) {
    calls.push([script, options.scope]);
    if (options.scope === '/a.html') return {active: {state: 'activated'}};
    if (options.scope === '/b.html') { queueMicrotask(() => installing.move('activated')); return {installing}; }
    if (options.scope === '/c.html') { queueMicrotask(() => failing.move('redundant')); return {installing: failing}; }
    throw new Error('blocked');
  }};
  const saved = await saveTools(container, ['/a.html', '/b.html', '/c.html', '/d.html'], (index, total) => steps.push(index + '/' + total));
  assert.equal(saved, 2);
  assert.deepEqual(calls, [['/reader-offline-sw.js', '/a.html'], ['/reader-offline-sw.js', '/b.html'], ['/reader-offline-sw.js', '/c.html'], ['/reader-offline-sw.js', '/d.html']]);
  assert.deepEqual(steps, ['0/4', '1/4', '2/4', '3/4']);
  await assert.rejects(settled({installing: fakeWorker('redundant')}));
  assert.equal((await settled({waiting: fakeWorker('activated')})).waiting.state, 'activated');
});

test('the status line says plainly whether the tools were saved', () => {
  assert.match(resultText(11, 11), /^The tools are saved on this phone\./);
  assert.match(resultText(0, 11), /could not be saved/);
  assert.match(resultText(4, 11), /^4 of 11 pages saved\./);
});

test('the offline worker revalidates shared files instead of downloading each one again', () => {
  const worker = read('reader-offline-sw.js');
  assert.match(worker, /cache:\s*'no-cache'/);
  assert.doesNotMatch(worker, /cache:\s*'reload'/);
});
