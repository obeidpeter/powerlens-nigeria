import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {cp, mkdir, readFile, readdir, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

await import('./build-stories.mjs');
await import('./build-lesson-reading.mjs');
await import('./build-headlines.mjs');
await import('./render-planner-tariffs.mjs');
await import('./build-scenario-first-view.mjs');

const root = fileURLToPath(new URL('../', import.meta.url));
// Regenerated stories and editorial pages must receive the same reading controls
// as the existing pages before the Worker captures the edition.
for (const command of [
  ['scripts/build-evidence-register.py'],
  ['scripts/source_archives.py','build','--strict-links'],
  ['scripts/build-history.py', '--zungeru-only'],
  ['scripts/recording_page.py'],
  ['scripts/publish-editorial-pages.py'],
  ['scripts/reader_feeds.py'],
  ['scripts/build-reader-edition.py'],
  ['scripts/feature-share-cards.py'],
  ['scripts/search_page_text.py'],
  ['scripts/build-reading-pages.py'],
  ['scripts/public_previews.py'],
  ['scripts/check-reading-budgets.py', '--offline'],
  ['scripts/build-reader-sitemap.py']
]) {
  execFileSync('python3',command,{cwd:root,stdio:'inherit'});
}
const dist = path.join(root, 'dist');
const output = path.join(dist, 'server');
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.json':'application/json', '.webmanifest':'application/manifest+json', '.geojson':'application/geo+json', '.csv':'text/csv; charset=utf-8',
  '.txt':'text/plain; charset=utf-8', '.md':'text/markdown; charset=utf-8', '.xml':'application/xml',
  '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png',
  '.webp':'image/webp', '.ico':'image/x-icon', '.woff2':'font/woff2', '.woff':'font/woff',
  '.pdf':'application/pdf', '.zip':'application/zip',
  '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.vtt':'text/vtt; charset=utf-8', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.m4a':'audio/mp4',
  '.ogg':'audio/ogg', '.mp4':'video/mp4', '.webm':'video/webm'
};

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
    files[href] = {
      type: types[path.extname(filename).toLowerCase()] || 'application/octet-stream',
      size: bytes.length, etag: '"' + createHash('sha256').update(bytes).digest('hex') + '"',
      data: bytes.toString('base64')
    };
  }
}

await collect(dist);
if (!Object.hasOwn(files, '/index.html')) throw new Error('Missing the PowerLens homepage.');
const [staticHandler, shareMetadata, atlasComparison, monitorView, monitorRules, correctionsHandler, manifest] = await Promise.all([
  readFile(path.join(root,'worker/static-response.mjs'),'utf8'),
  readFile(path.join(root,'worker/share-preview.mjs'),'utf8'),
  readFile(path.join(root,'worker/atlas-comparison.mjs'),'utf8'),
  readFile(path.join(root,'worker/monitor-view.mjs'),'utf8'),
  readFile(path.join(dist,'monitor-filter.mjs'),'utf8'),
  readFile(path.join(root,'worker/corrections.mjs'),'utf8'),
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
export default {
  async fetch(request, env, ctx) {
    const response = await handleCorrections(request, env, powerLensPublicFiles);
    return response ?? servePowerLensAsset(request, powerLensPublicFiles);
  }
};
`;
await mkdir(output, {recursive:true});
await mkdir(path.join(dist,'.openai'), {recursive:true});
await writeFile(path.join(output,'index.js.tmp'),entry);
await rename(path.join(output,'index.js.tmp'),path.join(output,'index.js'));
await writeFile(path.join(dist,'.openai/hosting.json'),manifest);
await cp(path.join(root,'drizzle'),path.join(dist,'.openai/drizzle'),{recursive:true});
console.log('Built Worker with ' + Object.keys(files).length + ' public files.');
