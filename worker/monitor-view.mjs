import {sharePreview} from './share-preview.mjs';
import {monitorFields, monitorFilterState, matchingMonitorIds, monitorCount} from '../dist/monitor-filter.mjs';

const monitorTemplateCache=new WeakMap();
function monitorTemplate(file) {
  if(monitorTemplateCache.has(file))return monitorTemplateCache.get(file);
  const bytes=Uint8Array.from(atob(file.data),character=>character.charCodeAt(0));
  const html=new TextDecoder().decode(bytes);
  const match=html.match(/<script type="application\/json" id="monitor-search-index">([\s\S]*?)<\/script>/);
  if (!match)return null;
  const template={html,index:JSON.parse(match[1])};
  monitorTemplateCache.set(file,template);
  return template;
}
function monitorAttribute(value) {
  return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;'}[ch]));
}

export function filteredMonitorResponse(request,url,file) {
  if (!['GET','HEAD'].includes(request.method) || ![...monitorFields,'query'].some(name=>url.searchParams.has(name))) return null;
  if (url.search.length>4096) return new Response(request.method==='HEAD' ? null : 'Search address is too long.',{status:414});
  const template=monitorTemplate(file);
  if (!template)return null;
  const state=monitorFilterState(url.searchParams,template.index);
  const matching=matchingMonitorIds(template.index,state);
  const filters = new URLSearchParams();
  for (const key of monitorFields) if (key !== 'q' && state[key]) filters.set(key,state[key]);
  const filterNames = [...filters.values()].join(' · ');
  const html = filterNames ? sharePreview(template.html, '/monitor-ledger.html?' + filters,
    'Promise tracker · ' + filterNames + ' | PowerLens Nigeria',
    'Follow documented electricity commitments and milestones. Selected filters: ' + filterNames + '.') : template.html;
  const body=html
    .replace(/(<article class="mon-record" id="([^"]+)")/g,(all,opening,id)=>opening+(matching.has(id)?'':' hidden'))
    .replace(/(<input type="search" name="q" maxlength="180" value=")"/,(_,prefix)=>prefix+monitorAttribute(state.q)+'"')
    .replace('<details id="ledger-more">', ['owner','stage','gap','money'].some(name=>state[name]) ? '<details id="ledger-more" open>' : '<details id="ledger-more">')
    .replace(/(<select name="([^"]+)">)([\s\S]*?)(<\/select>)/g,(all,start,name,options,end)=>{
      const value=state[name];
      return value ? start+options.replace('<option value="'+monitorAttribute(value)+'">','<option value="'+monitorAttribute(value)+'" selected>')+end : all;
    })
    .replace(/(<p id="ledger-status"[^>]*>)[\s\S]*?(<\/p>)/,(_,start,end)=>start+monitorCount(matching.size)+end);
  return new Response(request.method==='HEAD'?null:body,{headers:{'Content-Type':file.type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
