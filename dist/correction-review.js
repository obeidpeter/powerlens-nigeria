'use strict';
(() => {
  const status = document.querySelector('#queue-status');
  const records = document.querySelector('#review-records');
  const notice = document.querySelector('#queue-notice');
  const more = document.querySelector('#queue-next');
  if (!status || !records) return;
  const assessments = [
    ['source_supports_claim','Source supports the published claim'],
    ['possible_change','Possible change for independent review'],
    ['more_evidence_needed','More evidence needed'],
  ];
  let nextOffset = null, requestNumber = 0;
  const element = (tag,text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent=text;
    return node;
  };
  function link(text,url) {
    const node=element('a',text);node.href=url;node.rel='noopener noreferrer';return node;
  }
  function field(form,label,input) {
    const wrapper=element('label',label+' ');wrapper.append(input);form.append(wrapper);
  }
  function card(record) {
    const article=element('article');article.className='pl-entry';
    article.append(element('p',record.receivedAt.slice(0,10)+(record.period?' · '+record.period:'')),element('h2',record.claim),
      link('Open referenced page',record.page),element('p',record.change),link('Open supporting source',record.source));
    const exportFile=element('button','Download correction for the private editorial desk');
    exportFile.type='button';exportFile.className='pl-secondary';
    exportFile.addEventListener('click',()=>{
      const draft={format:'powerlens-correction-v1',page:record.page,claim:record.claim,change:record.change,source:record.source};
      if(record.period) draft.period=record.period;
      const objectURL=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));
      const a=element('a');a.href=objectURL;a.download='powerlens-correction.json';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(objectURL),30000);
    });
    const exportRow=element('p');exportRow.append(exportFile);article.append(exportRow);
    const details=element('details');
    details.append(element('summary',record.status==='triaged'?'View or revise preliminary assessment':'Record preliminary assessment'));
    const form=element('form');
    const select=element('select');
    for (const [value,label] of assessments) select.add(new Option(label,value));
    select.value=record.assessment || 'more_evidence_needed';
    const note=element('textarea');note.required=true;note.maxLength=1800;note.rows=3;note.value=record.note||'';
    const source=element('input');source.type='url';source.maxLength=2048;source.value=record.reviewSource||'';
    field(form,'Assessment',select);field(form,'Evidence checked and reasoning',note);field(form,'Additional source (optional)',source);
    const button=element('button','Save preliminary assessment');button.type='submit';button.className='pl-secondary';
    const result=element('p');result.setAttribute('role','status');
    form.append(button,result);details.append(form);article.append(details);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      button.disabled=true;
      try {
        const response=await fetch('/corrections/triage',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
            receipt:record.receipt,expectedVersion:record.version,assessment:select.value,note:note.value,source:source.value,
          })
        });
        const value=await response.json();
        if(!response.ok) throw Error(value.error || 'Assessment could not be saved.');
        result.textContent='Preliminary assessment saved.';
        await load(false,'Preliminary assessment saved.');
      } catch(e) { result.textContent=e.message; }
      finally {button.disabled=false;}
    });
    return article;
  }
  async function load(append=false,message='') {
    const thisRequest=++requestNumber;
    more.disabled=true;notice.textContent='Loading queue…';
    if (!append) {nextOffset=null;records.replaceChildren();more.hidden=true;}
    try {
      const params=new URLSearchParams({status:status.value,offset:String(append?nextOffset:0)});
      const response=await fetch('/corrections/queue?'+params,{cache:'no-store'});
      const result=await response.json();
      if(thisRequest!==requestNumber) return;
      if(!response.ok) throw Error(result.error || 'Queue could not be loaded.');
      records.append(...result.records.map(card));
      nextOffset=result.nextOffset;more.hidden=nextOffset===null;
      notice.textContent=[message,records.children.length?records.children.length+' records displayed.':'No corrections in this queue.'].filter(Boolean).join(' ');
    } catch(e) { if(thisRequest===requestNumber) notice.textContent=e.message; }
    finally { if(thisRequest===requestNumber) more.disabled=false; }
  }
  status.onchange=()=>load();
  document.querySelector('#queue-refresh').onclick=()=>load();
  more.onclick=()=>load(true);
  load();
})();
