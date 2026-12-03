// Personalize the initial HTML for bookmarked comparisons from the same reviewed
// options the browser uses. The default response remains a cacheable static file.
import {sharePreview} from './share-preview.mjs';
const comparisonTemplates = new WeakMap();
function comparisonTemplate(file) {
  if (comparisonTemplates.has(file)) return comparisonTemplates.get(file);
  const html = new TextDecoder().decode(Uint8Array.from(atob(file.data), c => c.charCodeAt(0)));
  const start = html.indexOf('<!--atlas-pair-start-->');
  const end = html.indexOf('<!--/atlas-pair-start-->',start);
  if (start < 0 || end < start) return null;
  const panel = html.slice(start,end);
  const records = new Map();
  for (const [,id,access,name] of panel.matchAll(/<option value="([a-z-]+)" data-access="([^"]+)"(?: selected)?>([^<]+)<\/option>/g)) {
    records.set(id,{name,access});
  }
  if (!records.has('lagos') || !records.has('bayelsa')) return null;
  const template = {before:html.slice(0,start),panel,after:html.slice(end),records};
  comparisonTemplates.set(file,template);
  return template;
}

export function comparisonPairResponse(request,url,file) {
  if (!['state','peer','compare'].some(key => url.searchParams.has(key))) return null;
  const template = comparisonTemplate(file);
  if (!template) return null;
  const {records} = template, query = url.searchParams;
  const table = (query.get('compare') || '').split(',').filter(id => records.has(id));
  const first = records.has(query.get('state')) ? query.get('state') : table[0] || 'lagos';
  const preferred = query.get('peer');
  const second = records.has(preferred) && preferred !== first ? preferred :
    table.find(id => id !== first) || (first === 'bayelsa' ? 'lagos' : 'bayelsa');

  const selected = {state:first,'pair-state':second};
  let panel = template.panel.replace(/(<select id="(state|pair-state)"[^>]*>)([\s\S]*?)(<\/select>)/g,
    (_match,open,key,list,close) => open + list.replace(/ selected(?=>)/g,'')
      .replace('<option value="'+selected[key]+'"','<option selected value="'+selected[key]+'"') + close);
  const reading = [first,second].map(id => records.get(id).name + ' · ' + records.get(id).access).join('   |   ');
  panel = panel.replace(/(<p id="pair-quick-result"[^>]*>)[^<]*(<\/p>)/,(_match,open,close) => open + reading + close);
  panel = panel.replace(/(<a class="atlas-profile-link" href=")\/states\/(lagos|bayelsa)\.html">[^<]+(<\/a>)/g,
    (_match,open,old,close) => {
      const id=old==='lagos'?first:second;
      return open + '/states/'+id+'.html">' + records.get(id).name + ' profile' + close;
    });
  const pairPath = '/atlas-compare.html?' + new URLSearchParams({state:first,peer:second});
  const correctionPath = '/corrections.html?' + new URLSearchParams({page:pairPath});
  const title = 'Compare ' + records.get(first).name + ' and ' + records.get(second).name + ' | PowerLens Nigeria';
  const description = 'Compare the two 2021 electricity access estimates. ' + reading;
  const header = sharePreview(template.before, pairPath, title, description);
  const html = (header + panel + template.after).replaceAll('href="/corrections.html"', 'data-page-correction href="' + correctionPath + '"');
  return new Response(request.method==='HEAD' ? null : html,{
    headers:{'Content-Type':file.type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
  });
}
