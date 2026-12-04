import {comparisonPairResponse} from './atlas-comparison.mjs';
import {filteredMonitorResponse} from './monitor-view.mjs';
// Prefer the visitor's original header when Cloudflare normalises Accept-Encoding.
function transferCoding(request, compressible) {
  const header = request.cf?.clientAcceptEncoding ?? request.headers.get('Accept-Encoding') ?? '';
  const weights = new Map();
  for (const entry of header.split(',')) {
    const match = /^(gzip|identity|\*)(?:\s*;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(entry.trim());
    if (match) weights.set(match[1].toLowerCase(), Number(match[2] ?? 1));
  }
  const explicitIdentity = weights.get('identity');
  const identity = explicitIdentity ?? (weights.get('*') === 0 ? 0 : 1);
  const gzip = compressible ? (weights.get('gzip') ?? weights.get('*') ?? 0) : 0;
  // Published byte offsets and strong If-Range validators describe the identity file.
  if (request.headers.has('Range') && identity > 0) return 'identity';
  if (gzip > 0 && (explicitIdentity === undefined || gzip >= explicitIdentity)) return 'gzip';
  return identity > 0 ? 'identity' : null;
}

const missingPageHTML = `<!doctype html><html lang="en-NG"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Page not found | PowerLens Nigeria</title><link rel="icon" href="/assets/mark.svg">
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/reader-display.css"><script defer src="/reader-display.js"></script></head>
<body><main class="pl-wrap pl-page" id="content"><header class="pl-pagehead">
<a class="pl-logo" href="/" aria-label="PowerLens Nigeria home"><img src="/assets/mark.svg" width="34" height="34" alt=""><b>PowerLens</b><span>Nigeria</span></a>
<h1>Page not found</h1><p class="pl-deck">This address may have changed. Search for the article, tool or place you were looking for.</p>
</header><nav class="pl-actions" aria-label="Find a PowerLens page"><a class="pl-primary" href="/library.html">Search PowerLens</a>
<a class="pl-secondary" href="/states/">Browse state profiles</a><a class="pl-secondary" href="/atlas.html#national-map">Open the state map</a>
<a class="pl-secondary" href="/">Go to the homepage</a></nav></main></body></html>`;

function missingAsset(request, pathname) {
  const headers = {'Vary':'Accept, Sec-Fetch-Dest','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  const documentRoute = /(?:\.html?\/?$|\/[^./]*\/?$)/i.test(pathname) && !/^\/(?:api|mcp|corrections|assets|data|field)(?:\/|$)/.test(pathname);
  const accept = request.headers.get('Accept');
  const dest = request.headers.get('Sec-Fetch-Dest');
  const htmlAccept = /text\/html|application\/xhtml\+xml/i.test(accept || '');
  const wantsPage = ['GET','HEAD'].includes(request.method) && documentRoute &&
    (dest === 'document' || dest === 'iframe' || ((!dest || dest === 'empty') && (htmlAccept || (!dest && (!accept || accept === '*/*')))));
  headers['Content-Type'] = wantsPage ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8';
  return new Response(request.method === 'HEAD' ? null : (wantsPage ? missingPageHTML : 'Page not found'), {status:404,headers});
}

async function serveR2Asset(request, file, env, status, headers, first, last, coding) {
  const bucket = env?.R2;
  if (!bucket || typeof bucket.get !== 'function') {
    return new Response('Object storage is unavailable for this asset.', {
      status: 503,
      headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}
    });
  }
  const options = status === 206 ? {range: {offset: first, length: last - first + 1}} : undefined;
  const object = await bucket.get(file.key, options);
  if (!object || !object.body) {
    return new Response('Asset missing from object storage.', {
      status: 404,
      headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}
    });
  }
  if (coding === 'gzip') {
    return new Response(object.body.pipeThrough(new CompressionStream('gzip')), {status, headers, encodeBody: 'manual'});
  }
  return new Response(object.body, {status, headers});
}

function assetCachePolicy(url, pathname, file) {
  if (pathname === '/assets/home.css' && url.searchParams.get('v') === file.etag.slice(1, 17)) {
    return 'public, max-age=31536000, immutable';
  }
  if (/^\/(assets|history|media)\//.test(pathname) && /^(image|font)\//.test(file.type)) {
    return 'public, max-age=86400, must-revalidate';
  }
  return 'private, max-age=0, must-revalidate';
}

function servePackedText(file, coding, status, headers, first, last) {
  const packed = Uint8Array.from(atob(file.gzipData), c => c.charCodeAt(0));
  if (coding === 'gzip') {
    return new Response(packed, {status, headers, encodeBody: 'manual'});
  }
  const body = new Response(packed).body.pipeThrough(new DecompressionStream('gzip'));
  if (status === 206) {
    return new Response(body).arrayBuffer().then(buffer =>
      new Response(new Uint8Array(buffer, first, last - first + 1), {status, headers})
    );
  }
  return new Response(body, {status, headers});
}

// The build provides a map of public paths to immutable file bytes (or R2 keys), sizes and validators.
export function servePowerLensAsset(request, files, env = {}) {
  const url = new URL(request.url);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response('Invalid path', {status: 400});
  }

  const shortcuts = {
    '/receipt':'/receipt-check.html', '/plan':'/service-window.html', '/check':'/check.html',
    '/atlas':'/atlas.html','/numbers':'/check.html','/promises':'/monitor-ledger.html',
    '/corrections':'/corrections.html','/about':'/about.html','/gudu-report.html':'/about/gudu-study.html',
    '/feeder':'/feeder-finder.html','/meter':'/get-a-meter.html','/surge':'/household-power.html',
    '/grid':'/grid-disturbances.html','/replies':'/right-of-reply.html',
    '/disconnection':'/disconnection-check.html','/trouble':'/meter-trouble.html',
    '/records':'/my-records.html','/markets':'/state-markets.html',
    '/naira':'/money-flow.html','/money-flow':'/money-flow.html'
  };
  if (Object.hasOwn(shortcuts,pathname) && Object.hasOwn(files,shortcuts[pathname]) && ['GET','HEAD'].includes(request.method)) {
    url.pathname=shortcuts[pathname];
    return Response.redirect(url.toString(),308);
  }
  if (!pathname.endsWith('/') && Object.hasOwn(files, pathname + '/index.html')) {
    url.pathname += '/';
    return Response.redirect(url.toString(), 308);
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  if (!Object.hasOwn(files, pathname)) return missingAsset(request, pathname);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
  }
  // Older Atlas releases saved state comparisons under the map's address.
  if (pathname === '/atlas.html' && (url.searchParams.has('peer') || url.searchParams.has('compare'))) {
    url.pathname = '/atlas-compare.html';
    return Response.redirect(url.toString(), 308);
  }

  const file = files[pathname];
  if (pathname === '/atlas-compare.html') {
    const comparison = comparisonPairResponse(request,url,file);
    if (comparison) return comparison;
  }
  if (pathname === '/monitor-ledger.html') {
    const filtered = filteredMonitorResponse(request,url,file);
    if (filtered) return filtered;
  }
  const compressible = file.size >= 1024 &&
    /^(text\/|application\/(?:javascript|json|geo\+json|xml)(?:;|$)|image\/svg\+xml(?:;|$))/i.test(file.type);
  const coding = transferCoding(request, compressible);
  if (!coding) return new Response(null, {status: 406, headers: {Vary: 'Accept-Encoding'}});
  // The compressed stream depends on the runtime compressor. Its validator is weak.
  const validator = coding === 'gzip' ? 'W/' + file.etag.slice(0, -1) + '-gzip"' : file.etag;
  const headers = new Headers({
    'Content-Type': file.type,
    'Cache-Control': assetCachePolicy(url, pathname, file),
    'ETag': validator,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff'
  });
  if (compressible) headers.set('Vary', 'Accept-Encoding');
  if (coding === 'gzip') {
    headers.set('Content-Encoding', 'gzip');
    if (file.gzipData) headers.set('Content-Length', String(file.gzipSize));
  }
  const validators = (request.headers.get('If-None-Match') || '').split(',');
  if (validators.some(tag => tag.trim() === '*' || tag.trim().replace(/^W\//, '') === validator.replace(/^W\//, ''))) {
    return new Response(null, {status: 304, headers, encodeBody: 'manual'});
  }

  let first = 0, last = file.size - 1, status = 200;
  const range = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  // Multiple ranges may be served as a complete representation.
  const single = range && /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (coding === 'identity' && request.method === 'GET' && single && (!ifRange || ifRange === file.etag)) {
    first = single[1] ? Number(single[1]) : Math.max(0, file.size - Number(single[2]));
    last = single[1] && single[2] ? Math.min(last, Number(single[2])) : last;
    if ((!single[1] && !single[2]) || first > last || first >= file.size) {
      headers.set('Content-Range', 'bytes */' + file.size);
      return new Response(null, {status: 416, headers});
    }
    headers.set('Content-Range', 'bytes ' + first + '-' + last + '/' + file.size);
    status = 206;
  }
  if (coding === 'identity') headers.set('Content-Length', String(last - first + 1));
  if (request.method === 'HEAD') return new Response(null, {status, headers, encodeBody: 'manual'});
  if (file.storage === 'r2') return serveR2Asset(request, file, env, status, headers, first, last, coding);

  if (file.gzipData) return servePackedText(file, coding, status, headers, first, last);

  // Read whole base64 quanta around the requested range so clients seeking in
  // a PDF or media file do not allocate the entire file for each small request.
  const firstGroup = Math.floor(first / 3);
  const endGroup = Math.ceil((last + 1) / 3);
  const decoded = atob(file.data.slice(firstGroup * 4, endGroup * 4));
  const bytes = new Uint8Array(last - first + 1);
  const offset = first - firstGroup * 3;
  for (let i = 0; i < bytes.length; i++) bytes[i] = decoded.charCodeAt(offset + i);
  if (coding === 'gzip') {
    const body = new Response(bytes).body.pipeThrough(new CompressionStream('gzip'));
    return new Response(body, {status, headers, encodeBody: 'manual'});
  }
  return new Response(bytes, {status, headers});
}
