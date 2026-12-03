import {comparisonPairResponse} from './atlas-comparison.mjs';
import {filteredMonitorResponse} from './monitor-view.mjs';
// The build provides a map of public paths to immutable file bytes, sizes and validators.
export function servePowerLensAsset(request, files) {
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
    '/corrections':'/corrections.html','/about':'/about.html','/gudu-report.html':'/about/gudu-study.html'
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
  if (!Object.hasOwn(files, pathname)) return new Response('Page not found', {status: 404});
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
  const headers = new Headers({
    'Content-Type': file.type,
    'Cache-Control': 'private, max-age=0, must-revalidate',
    'ETag': file.etag,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff'
  });
  const validators = (request.headers.get('If-None-Match') || '').split(',');
  if (validators.some(tag => tag.trim() === '*' || tag.trim().replace(/^W\//, '') === file.etag)) {
    return new Response(null, {status: 304, headers});
  }

  let first = 0, last = file.size - 1, status = 200;
  const range = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  // Multiple ranges may be served as a complete representation.
  const single = range && /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (request.method === 'GET' && single && (!ifRange || ifRange === file.etag)) {
    first = single[1] ? Number(single[1]) : Math.max(0, file.size - Number(single[2]));
    last = single[1] && single[2] ? Math.min(last, Number(single[2])) : last;
    if ((!single[1] && !single[2]) || first > last || first >= file.size) {
      headers.set('Content-Range', 'bytes */' + file.size);
      return new Response(null, {status: 416, headers});
    }
    headers.set('Content-Range', 'bytes ' + first + '-' + last + '/' + file.size);
    status = 206;
  }
  headers.set('Content-Length', String(last - first + 1));
  if (request.method === 'HEAD') return new Response(null, {status, headers});

  // Read whole base64 quanta around the requested range so clients seeking in
  // a PDF or media file do not allocate the entire file for each small request.
  const firstGroup = Math.floor(first / 3);
  const endGroup = Math.ceil((last + 1) / 3);
  const decoded = atob(file.data.slice(firstGroup * 4, endGroup * 4));
  const bytes = new Uint8Array(last - first + 1);
  const offset = first - firstGroup * 3;
  for (let i = 0; i < bytes.length; i++) bytes[i] = decoded.charCodeAt(offset + i);
  return new Response(bytes, {status, headers});
}
