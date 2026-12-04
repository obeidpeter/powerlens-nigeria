import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {titleFromPublishedHTML} from '../worker/corrections.mjs';
import {execFileSync} from 'node:child_process';
import {cp, mkdir, readFile, readdir, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findPython, pythonEnv} from './python-bin.mjs';

await import('./build-stories.mjs');
await import('./build-lesson-reading.mjs');
await import('./build-headlines.mjs');
await import('./render-planner-tariffs.mjs');
await import('./build-scenario-first-view.mjs');

const root = fileURLToPath(new URL('../', import.meta.url));
const python = findPython();
const pyEnv = pythonEnv();
// Regenerated stories and editorial pages must receive the same reading controls
// as the existing pages before the Worker captures the edition.
for (const command of [
  ['atlas/state_tariffs.py'],
  ['scripts/build-state-markets.py'],
  ['scripts/build-money-flow.py'],
  ['scripts/build-grid-disturbances.py'],
  ['scripts/build-right-of-reply.py'],
  ['scripts/build-evidence-register.py'],
  ['scripts/source_archives.py','build','--strict-links'],
  ['scripts/build-history.py', '--zungeru-only'],
  ['scripts/recording_page.py'],
  ['scripts/publish-editorial-pages.py'],
  ['scripts/reader_feeds.py'],
  ['scripts/build-reader-edition.py'],
  ['scripts/sync-catalogue-entries.py'],
  ['scripts/feature-share-cards.py'],
  ['scripts/search_page_text.py'],
  ['scripts/build-reading-pages.py'],
  ['scripts/public_previews.py'],
  ['scripts/build-home-styles.py'],
  ['scripts/check-reading-budgets.py', '--offline'],
  ['scripts/build-reader-sitemap.py']
]) {
  execFileSync(python,command,{cwd:root,env:pyEnv,stdio:'inherit'});
}
const dist = path.join(root, 'dist');
const output = path.join(dist, 'server');
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.json':'application/json', '.webmanifest':'application/manifest+json', '.geojson':'application/geo+json', '.csv':'text/csv; charset=utf-8',
  '.txt':'text/plain; charset=utf-8', '.md':'text/markdown; charset=utf-8', '.xml':'application/xml',
  '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png',
  '.webp':'image/webp', '.avif':'image/avif', '.ico':'image/x-icon', '.woff2':'font/woff2', '.woff':'font/woff',
  '.pdf':'application/pdf', '.zip':'application/zip',
  '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.vtt':'text/vtt; charset=utf-8', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.m4a':'audio/mp4',
  '.ogg':'audio/ogg', '.mp4':'video/mp4', '.webm':'video/webm'
};

const offloadR2 = process.env.POWERLENS_R2_OFFLOAD === '1' || process.argv.includes('--r2-offload');
const R2_PREFIXES = ['/media/', '/reports/downloads/', '/data/source-archives/', '/data/evidence-editions/'];
const R2_THRESHOLD_BYTES = 256 * 1024;
const r2Candidates = [];
// Dynamic HTML templates and API input datasets stay directly readable by the Worker.
const dynamicTemplates = new Set(['/atlas-compare.html', '/monitor-ledger.html', '/corrections.html']);
const clientTextTypes = new Set(['.html', '.js', '.mjs', '.css', '.geojson', '.svg', '.xml', '.md', '.txt', '.vtt']);
const files = Object.create(null);
async function collect(directory) {
  for (const entry of (await readdir(directory, {withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    if (entry.name.startsWith('.') || (directory === dist && ['server','_appgen_meta'].includes(entry.name))) continue;
    const filename = path.join(directory,entry.name);
    if (entry.isDirectory()) {
      await collect(filename);
      continue;
    }
    if (!entry.isFile()) throw new Error('Unexpected file type in public output: ' + filename);
    const bytes = await readFile(filename);
    const href = '/' + path.relative(dist, filename).split(path.sep).join('/');
    const digest = createHash('sha256').update(bytes).digest('hex');
    const type = types[path.extname(filename).toLowerCase()] || 'application/octet-stream';
    const isLargeBinaryOrArchive = bytes.length >= R2_THRESHOLD_BYTES && R2_PREFIXES.some(prefix => href.startsWith(prefix));
    if (isLargeBinaryOrArchive) {
      r2Candidates.push({href, key: 'assets/' + digest.slice(0, 16) + href, size: bytes.length, type, sha256: digest});
    }
    if (offloadR2 && isLargeBinaryOrArchive) {
      files[href] = {
        type, size: bytes.length, etag: '"' + digest + '"',
        storage: 'r2', key: 'assets/' + digest.slice(0, 16) + href
      };
    } else {
      const file = {type, size: bytes.length, etag: '"' + digest + '"'};
      const extension = path.extname(filename).toLowerCase();
      if (bytes.length >= 1024 && clientTextTypes.has(extension) && !dynamicTemplates.has(href)) {
        const packed = gzipSync(bytes, {level: 9});
        file.gzipData = packed.toString('base64');
        file.gzipSize = packed.length;
        if (extension === '.html') file.pageTitle = titleFromPublishedHTML(bytes.toString('utf8'));
      } else {
        file.data = bytes.toString('base64');
      }
      files[href] = file;
    }
  }
}

await collect(dist);
if (!Object.hasOwn(files, '/index.html')) throw new Error('Missing the PowerLens homepage.');
const [staticHandler, shareMetadata, atlasComparison, monitorView, monitorRules, correctionsHandler, publicApiHandler, manifest] = await Promise.all([
  readFile(path.join(root,'worker/static-response.mjs'),'utf8'),
  readFile(path.join(root,'worker/share-preview.mjs'),'utf8'),
  readFile(path.join(root,'worker/atlas-comparison.mjs'),'utf8'),
  readFile(path.join(root,'worker/monitor-view.mjs'),'utf8'),
  readFile(path.join(dist,'monitor-filter.mjs'),'utf8'),
  readFile(path.join(root,'worker/corrections.mjs'),'utf8'),
  readFile(path.join(root,'worker/public-api.mjs'),'utf8'),
  readFile(path.join(root,'.openai/hosting.json'),'utf8')
]);

// Sites Worker ESM deployment accepts one module. Keep all source files and
// generators in their current locations and create the asset index only for builds.
const entry = `
const powerLensPublicFiles = ${JSON.stringify(files)};
${monitorRules}
${monitorView.replace(/^import [^\n]+;\n/gm, '')}
${shareMetadata}
${atlasComparison.replace(/^import [^\n]+;\n/gm, '')}
${staticHandler.replace(/^(?:import [^\n]+;\n)+/, '')}
${correctionsHandler}
${publicApiHandler}
export default {
  async fetch(request, env, ctx) {
    const publicApi = await handlePublicApi(request, powerLensPublicFiles);
    if (publicApi) return publicApi;
    const response = await handleCorrections(request, env, powerLensPublicFiles);
    return response ?? servePowerLensAsset(request, powerLensPublicFiles, env);
  }
};
`;
await mkdir(output, {recursive:true});
await mkdir(path.join(dist,'.openai'), {recursive:true});
await writeFile(path.join(output,'index.js.tmp'),entry);
await rename(path.join(output,'index.js.tmp'),path.join(output,'index.js'));
await writeFile(path.join(dist,'.openai/hosting.json'),manifest);
await writeFile(path.join(dist,'.openai/r2-assets.json'), JSON.stringify({
  offloadEnabled: offloadR2,
  thresholdBytes: R2_THRESHOLD_BYTES,
  candidateCount: r2Candidates.length,
  candidateTotalBytes: r2Candidates.reduce((sum, item) => sum + item.size, 0),
  assets: r2Candidates
}, null, 2) + '\n');
await cp(path.join(root,'drizzle'),path.join(dist,'.openai/drizzle'),{recursive:true});
const r2MB = (r2Candidates.reduce((sum, item) => sum + item.size, 0) / 1048576).toFixed(2);
console.log('Built Worker with ' + Object.keys(files).length + ' public files (' + (offloadR2 ? r2Candidates.length + ' offloaded to R2, saving ' + r2MB + ' MB raw' : r2Candidates.length + ' R2 offload candidates totaling ' + r2MB + ' MB raw') + ').');
