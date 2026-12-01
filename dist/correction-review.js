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
    const wrapper=element('label',label+' ');wrapper.append(input);form.append(wrapper);return wrapper;
  }
  function submitReview(form,record,path,label,values,message) {
    const button=element('button',label);button.type='submit';button.className='pl-secondary';
    const result=element('p');result.setAttribute('role','status');
    form.append(button,result);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      button.disabled=true;result.textContent='Saving…';
      try {
        const response=await fetch(path,{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({receipt:record.receipt,expectedVersion:record.version,...values()})
        });
        const value=await response.json();
        if(!response.ok) throw Error(value.error || 'The review could not be saved.');
        await load(false,message);
      } catch(e) { result.textContent=e.message; }
      finally { button.disabled=false; }
    });
  }
  function assessmentPanel(record) {
    const details=element('details');
    if(record.status==='closed') {
      details.append(element('summary','View private preliminary assessment'));
      const choice=assessments.find(([value])=>value===record.assessment);
      if(choice) details.append(element('p',choice[1]));
      if(record.note) details.append(element('p',record.note));
      if(record.reviewSource) details.append(link('Open review source',record.reviewSource));
      return details;
    }
    details.append(element('summary',record.status==='triaged'?'View or revise preliminary assessment':'Record preliminary assessment'));
    const form=element('form');
    const select=element('select');
    for (const [value,label] of assessments) select.add(new Option(label,value));
    select.value=record.assessment || 'more_evidence_needed';
    const note=element('textarea');note.required=true;note.maxLength=1800;note.rows=3;note.value=record.note||'';
    const source=element('input');source.type='url';source.maxLength=2048;source.value=record.reviewSource||'';
    field(form,'Assessment',select);field(form,'Private evidence note',note);field(form,'Additional source (optional)',source);
    submitReview(form,record,'/corrections/triage','Save preliminary assessment',
      ()=>({assessment:select.value,note:note.value,source:source.value}),
      'Preliminary assessment saved. Choose Triaged to record a final decision.');
    details.append(form);return details;
  }
  function publishedPath(value) {
    const entered=value.trim();
    let url;
    try { url=entered.startsWith('/') ? new URL(entered,location.origin) : new URL(entered); }
    catch { throw Error('Enter a published PowerLens page path or a link from this site.'); }
    if (entered.startsWith('//') || url.origin!==location.origin || url.pathname.startsWith('//') ||
        url.username || url.password || /[\\\s]/.test(entered)) {
      throw Error('Enter a published PowerLens page path or a link from this site.');
    }
    return url.pathname+url.search+url.hash;
  }
  function decisionPanel(record) {
    const details=element('details');
    details.open=true;
    if(record.status==='closed') {
      details.append(element('summary','Final editorial decision'));
      const amended=record.decision==='amended';
      const date=record.closedAt.slice(0,10);
      details.append(element('p',(amended?'Article amended':'Closed without a change')+' · '+date),element('p',record.publicNote));
      if(amended && record.publishedPage) details.append(link('Open the amended page',record.publishedPage));
      return details;
    }
    details.append(element('summary','Record the final decision'));
    const form=element('form');
    const decision=element('select');decision.required=true;
    decision.add(new Option('Choose a decision',''));
    decision.add(new Option('Article amended','amended'));
    decision.add(new Option('No change to the publication','no_change'));
    field(form,'Editorial decision',decision);
    const page=element('input');
    page.type='text';page.autocomplete='off';page.maxLength=2048;page.placeholder='/data.html';page.value=record.page;
    const published=field(form,'Link to the published amendment',page);published.hidden=true;page.disabled=true;
    decision.addEventListener('change',()=>{
      const amended=decision.value==='amended';
      published.hidden=!amended;page.disabled=!amended;page.required=amended;
    });
    const note=element('textarea');note.required=true;note.maxLength=500;note.rows=3;
    field(form,'Decision note for the reader',note);
    form.append(element('p','This note will appear on the receipt. If you amended an article, publish it before closing the correction.'));
    submitReview(form,record,'/corrections/close','Close correction and update receipt',()=>{
      const data={decision:decision.value,publicNote:note.value.trim()};
      if(decision.value==='amended') data.publishedPage=publishedPath(page.value);
      return data;
    },'Correction closed. The reader’s receipt now shows the final decision.');
    details.append(form);return details;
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
    article.append(assessmentPanel(record));
    if(record.status==='triaged' || record.status==='closed') article.append(decisionPanel(record));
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
    } catch(e) { if(thisRequest===requestNumber) notice.textContent=[message,e.message].filter(Boolean).join(' '); }
    finally { if(thisRequest===requestNumber) more.disabled=false; }
  }
  status.onchange=()=>load();
  document.querySelector('#queue-refresh').onclick=()=>load();
  more.onclick=()=>load(true);
  load();
})();
