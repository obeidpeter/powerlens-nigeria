import {monitorFields, monitorFilterState, monitorViewURL, matchingMonitorIds, monitorCount} from './monitor-filter.mjs';

const form=document.getElementById('ledger-filters');
const indexNode=document.getElementById('monitor-search-index');
if (form && indexNode) initialise();

function initialise() {
  const index=JSON.parse(indexNode.textContent);
  const records=Array.from(document.querySelectorAll('article.mon-record'));
  const status=document.getElementById('ledger-status');
  const outside=document.getElementById('ledger-outside');
  const manual=document.getElementById('ledger-manual-copy');
  const feedback=document.getElementById('ledger-share-feedback');
  let editingQuery=false;

  function render(state, restore=false) {
    const more = document.getElementById('ledger-more');
    const hiddenActive = monitorFields.slice(2).filter(field => Boolean(state[field])).length;
    if (restore) {
      for (const field of monitorFields) form.elements[field].value=state[field];
      if (more) more.open = hiddenActive > 0;
    }
    const moreSummary = more?.querySelector('summary');
    if (moreSummary) {
      moreSummary.querySelector('.pl-filter-badge')?.remove();
      if (hiddenActive > 0) {
        const badge = document.createElement('span');
        badge.className = 'pl-filter-badge';
        badge.textContent = hiddenActive + ' active';
        moreSummary.append(badge);
      }
    }
    const shown=matchingMonitorIds(index,state);
    for (const record of records) record.hidden=!shown.has(record.id);
    status.textContent=monitorCount(shown.size);
    feedback.textContent=''; manual.hidden=true;
    outside.hidden=true;
  }
  function anchor() {
    let id;
    try {id=decodeURIComponent(location.hash.slice(1));} catch {return;}
    const target=document.getElementById(id);
    const record=target?.closest('article.mon-record');
    if (!record) return;
    if (record.hidden) {
      outside.hidden=false;
      outside.querySelector('a').href=monitorViewURL(location.href,{},true).href;
    } else {
      const detail=target.closest('details') || record.querySelector('details');
      if (detail) detail.open=true;
      target.scrollIntoView();
    }
  }
  function restore() {
    editingQuery=false;
    render(monitorFilterState(new URL(location.href).searchParams,index),true);
    anchor();
  }
  function change(mode) {
    const state=monitorFilterState(new URLSearchParams(new FormData(form)),index);
    const next=monitorViewURL(location.href,state,false);
    if (next.href !== location.href) history[mode+'State'](null,'',next);
    render(state);
  }
  form.elements.q.addEventListener('input',() => {
    change(editingQuery ? 'replace' : 'push');
    editingQuery=true;
  });
  form.elements.q.addEventListener('blur',() => {editingQuery=false;});
  form.addEventListener('change',event => {
    if(event.target.tagName==='SELECT') { editingQuery=false; change('push'); }
  });
  form.addEventListener('submit',event => {event.preventDefault(); editingQuery=false; change('push');});
  document.getElementById('ledger-clear').addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    for(const name of monitorFields) form.elements[name].value='';
    editingQuery=false; change('push');
  });

  function shareURL() {
    return monitorViewURL(location.href,monitorFilterState(new URLSearchParams(new FormData(form)),index)).href;
  }
  function showCopyField(url) {
    manual.hidden=false;
    const field=document.getElementById('ledger-view-link');
    field.value=url; field.focus(); field.select();
    feedback.textContent='Copy the selected view address.';
  }
  document.getElementById('ledger-copy').addEventListener('click',async () => {
    const url=shareURL();
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(url);
      manual.hidden=true; feedback.textContent='View link copied.';
    } catch { showCopyField(url); }
  });
  const share=document.getElementById('ledger-share');
  share.hidden=typeof navigator.share!=='function';
  share.addEventListener('click',async () => {
    const url=shareURL();
    try {await navigator.share({title:'PowerLens promise tracker',url});}
    catch (error) {if(error.name!=='AbortError')showCopyField(url);}
  });
  document.getElementById('ledger-sharing').hidden=false;
  addEventListener('popstate',restore); addEventListener('hashchange',restore);
  restore();
}
