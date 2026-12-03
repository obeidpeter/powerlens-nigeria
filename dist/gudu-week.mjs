import {readFieldReport,dates,newWeek,labels,ordered,daySummary,openSales,mergeEntries,exportWeek,importWeek,exampleWeek,lagosTime} from './gudu-week-model.mjs';
import {openDiaryDB,savedWeeks,loadWeek,updateWeek} from './gudu-week-storage.mjs';

const by=id=>document.getElementById(id);
function element(tag,text){const node=document.createElement(tag);node.textContent=text;return node;}
const fmtDay=(date,options)=>new Intl.DateTimeFormat('en-NG',{timeZone:'UTC',...options}).format(new Date(date+'T12:00:00Z'));
const fmtMoney=value=>'₦'+new Intl.NumberFormat('en-NG',{maximumFractionDigits:2}).format(value);
const demo=exampleWeek(), memory=new Map();
let publicReport, reportError=false;
let db, channel, temporary=false,week=newWeek(lagosTime().slice(0,10)), mode='record', day=0, objectURL;
const business=()=>by('business').value;
const replayExample=()=>mode==='replay' && by('replay-source').value==='demo';
const replayReport=()=>mode==='replay' && by('replay-source').value==='report';
const tell=message=>{by('notice').textContent=message;};
function entryText(e,entries){
  let detail=labels[e.kind];
  if (e.kind==='sale_delayed' || e.ref) {
    const sales=ordered(entries.filter(x=>x.case===e.case && x.kind==='sale_delayed'));
    const num=sales.findIndex(s=>s.id===(e.ref || e.id))+1;
    detail+=' · sale '+num;
  }
  if (e.kind==='spending') detail+=' · '+fmtMoney(e.amount)+' ('+e.basis+')';
  return detail;
}
function listEntries(list,entries,all,longDate=false){
  const rows=entries.map(e=>{
    const li=element('li',''),time=element('time',(longDate?fmtDay(e.at.slice(0,10),{day:'numeric',month:'short'})+' · ':'')+e.at.slice(11));
    time.dateTime=e.at+'+01:00';li.append(time,element('span',entryText(e,all)));return li;
  });
  list.replaceChildren(...rows);
}
function refreshSales(){
  const at=by('use-now').checked?lagosTime():by('event-time').value, select=by('open-sale'),old=select.value;
  const entries=ordered(week.entries.filter(e=>e.case===business() && e.kind==='sale_delayed'));
  select.replaceChildren(new Option('New sale', ''));
  for(const e of openSales(week.entries,business(),at))select.add(new Option('Sale '+(entries.indexOf(e)+1)+' · '+e.at.replace('T',' '),e.id));
  if([...select.options].some(o=>o.value===old))select.value=old;
  document.querySelector('[data-kind=sale_completed]').disabled=!select.value;
}
function localStatus(){
  by('local-state').textContent=temporary?'Device storage is unavailable. Keep this tab open and download your entries before leaving.':
    'Entries and audio are saved in this browser on this device. Clearing site data removes them.';
}
async function selectWeek(start){
  const prior=week.start;
  try{
    newWeek(start);
    week=temporary?(memory.get(start)||newWeek(start)):(await loadWeek(db,start));
    memory.set(start,week);day=0;by('event-time').value=start+'T09:00';by('open-sale').value='';
    render();
  }catch(e){by('week-start').value=prior;throw e;}
}
async function update(updater){
  if (!temporary) {
    try{week=await updateWeek(db,week.start,updater);}
    catch(err){
      if (!(err instanceof DOMException)) throw err;
      temporary=true; week=updater(week);localStatus();
    }
  } else week=updater(week);
  memory.set(week.start,week);
  channel?.postMessage(week.start);
  await renderSaved();render();
}
async function renderSaved(){
  let keys=[...memory.keys()].filter(k=>memory.get(k).entries.length || Object.keys(memory.get(k).voices).length);
  if(!temporary)keys=[...new Set([...await savedWeeks(db),...keys])];
  const select=by('saved-weeks');select.replaceChildren(new Option('Choose a saved week',''));
  for(const key of keys.sort().reverse())select.add(new Option(key,key));
  select.value=keys.includes(week.start)?week.start:'';
  by('saved-label').hidden=replayExample() || replayReport() || !keys.length;
}
function renderRecord(){
  refreshSales();
  const all=ordered(week.entries.filter(e=>e.case===business()));
  by('stored-info').textContent=all.length?all.length+' entries this week. Showing the latest '+Math.min(6,all.length)+'.':'No entries yet for Case '+business()+'.';
  listEntries(by('recent'),all.slice(-6).reverse(),week.entries,true);
  by('undo').hidden=!all.length;by('remove-voice').hidden=!week.voices[business()];
}
function renderReplay(){
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}
  const pane=by('replay').querySelector('.workspace');
  const noReport=replayReport() && !publicReport;
  by('day-rail').hidden=noReport;pane.hidden=noReport;
  if(noReport){
    by('replay-title').textContent='Reported field week';
    by('source-note').textContent=reportError?'The reviewed field report is unavailable. Reconnect to check it.':'Recruitment and observations are pending. The field replay will show anonymous diary entries and interviews once consenting traders and the editorial team have reviewed them.';
    return;
  }
  const w=replayExample()?demo:replayReport()?publicReport:week, days=dates(w.start),code=business();
  by('replay-title').textContent='Case '+code+' · '+fmtDay(w.start,{day:'numeric',month:'long'})+' to '+fmtDay(days[6],{day:'numeric',month:'long',year:'numeric'});
  by('source-note').textContent=replayExample()?'Illustrative example with constructed entries for three businesses. Field observations and trader recordings are awaiting recruitment.' :replayReport()?'Published anonymous field observations, reviewed with consent. Empty days have no recorded observations. Times use Abuja local time.':'Private device diary. Empty days have no recorded observations. Times use Abuja local time.';
  const forCase=ordered(w.entries.filter(e=>e.case===code));
  by('day-rail').replaceChildren(...days.map((date,i)=>{
    const count=forCase.filter(e=>e.at.startsWith(date)).length;
    const button=element('button',fmtDay(date,{weekday:'short',day:'numeric'}));
    button.type='button';button.setAttribute('aria-label',fmtDay(date,{weekday:'long',day:'numeric',month:'long'})+', '+count+' entries');
    button.setAttribute('aria-pressed',String(i===day));button.append(element('small',count===1?'1 entry':count+' entries'));
    button.onclick=()=>{day=i;renderReplay();by('day-rail').children[i].focus();};
    return button;
  }));
  const date=days[day],events=forCase.filter(e=>e.at.startsWith(date)),sum=daySummary(events);
  by('selected-day').textContent=fmtDay(date,{weekday:'long',day:'numeric',month:'long'});
  const boxes=[['Timed grid interruption',sum.spans?sum.outageMinutes+' min':'Unmeasured'],['Delayed sales completed',events.length?String(sum.completed):'—'],['Recorded spending',events.some(e=>e.kind==='spending')?fmtMoney(sum.spending):'Unrecorded']];
  by('figures').replaceChildren(...boxes.map(([label,value])=>{const block=element('div','');block.append(element('strong',value),element('span',label));return block;}));
  listEntries(by('timeline'),events,w.entries);
  if (!events.length)by('timeline').append(element('li','No entries recorded for this day.'));
  if (sum.incomplete)by('timeline').append(element('li','An outage has no return time on this day. Its duration is unknown.'));
  const host=by('voice-playback');host.replaceChildren();
  const voice=w.voices[code];
  if (!voice){host.append(element('p',replayExample()?'This example has no trader recording.' :replayReport()?'No published audio account for this case.':'No consented audio account saved for this case.'));return;}
  const audio=document.createElement('audio');
  if (replayReport())audio.src=voice.src;else {objectURL=URL.createObjectURL(voice.file);audio.src=objectURL;}
  audio.controls=true;audio.preload='metadata';
  const details=element('details',''),transcript=element('p',voice.text);transcript.className='transcript';
  details.append(element('summary','Read the transcript'),transcript);host.append(audio,details);
}
function render(){
  by('week-start').value=week.start;by('dates-label').hidden=replayExample()||replayReport();
  for(const option of by('business').options) option.disabled=Boolean(replayReport() && publicReport && !publicReport.approvedCases.includes(option.value));
  if(replayReport() && publicReport && !publicReport.approvedCases.includes(business()))by('business').value=publicReport.approvedCases[0];
  by('saved-label').hidden=replayExample() || replayReport() || by('saved-weeks').options.length<=1;
  by('saved-weeks').value=week.start;by('mode-label').hidden=mode==='record';
  by('record').hidden=mode!=='record';by('replay').hidden=mode!=='replay';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  if (mode==='record')renderRecord();else renderReplay();
}
// Sequence edits from rapid taps and merge with the current record inside one IndexedDB transaction.
let work=Promise.resolve();
function enqueue(task){work=work.then(task).catch(e=>tell(e.message || 'This action could not be completed.'));}
function forgetDraft(){
  by('voice-file').value='';by('voice-text').value='';by('voice-consent').checked=false;
  by('money').value='';by('open-sale').value='';
}
function setMode(next){
  mode=next;tell('');render();
}
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>enqueue(()=>setMode(button.dataset.mode));
by('week-start').onchange=e=>{const value=e.target.value;enqueue(async()=>{forgetDraft();await selectWeek(value);tell('');});};
by('saved-weeks').onchange=e=>{const value=e.target.value;if(value)enqueue(async()=>{forgetDraft();await selectWeek(value);tell('');});};
by('replay-source').onchange=()=>{day=0;render();};
by('business').onchange=()=>{forgetDraft();tell('');render();};
by('open-sale').onchange=refreshSales;
by('use-now').onchange=()=>{by('manual-label').hidden=by('use-now').checked;if(!by('use-now').checked){const now=lagosTime();by('event-time').value=dates(week.start).includes(now.slice(0,10))?now:week.start+'T09:00';}refreshSales();};
by('event-time').onchange=refreshSales;
for(const button of document.querySelectorAll('[data-kind]')){
  button.onclick=()=>{
    const kind=button.dataset.kind, at=by('use-now').checked?lagosTime():by('event-time').value, code=business(), ref=by('open-sale').value;
    const e={id:crypto.randomUUID(),case:code,at,kind};
    if (kind==='spending'){e.amount=Number(by('money').value);e.basis=by('basis').value;}
    if (['sale_completed','sale_abandoned'].includes(kind)&&ref)e.ref=ref;
    enqueue(async()=>{
      if (at>lagosTime())throw Error('Enter an observation time up to the present minute in Abuja.');
      const days=dates(week.start);
      if(!at || !days.includes(at.slice(0,10)))throw Error('The event must fall between '+days[0]+' and '+days[6]+'. Change the week or enter its recorded time.');
      await update(w=>mergeEntries(w,[e]));
      if(kind==='spending')by('money').value='';
      tell(labels[kind]+' · Case '+code+' · '+at.slice(11)+(temporary?' · kept in this tab.':' · saved.'));
    });
  };
}
by('undo').onclick=()=>{
  const latest=ordered(week.entries.filter(e=>e.case===business())).at(-1);
  if (!latest || !confirm('Remove “'+labels[latest.kind]+'” at '+latest.at.replace('T',' ')+'?'))return;
  enqueue(async()=>{await update(w=>({...w,entries:exportWeek({...w,entries:w.entries.filter(e=>e.id!==latest.id)}).entries}));tell('Entry removed.');});
};
by('withdraw').onclick=()=>{
  const code=business();
  if (!confirm('Remove all entries, audio and the transcript for Case '+code+' for the selected week from this device?'))return;
  enqueue(async()=>{await update(w=>{const voices={...w.voices};delete voices[code];return {...w,voices,entries:w.entries.filter(e=>e.case!==code)};});forgetDraft();tell('Case '+code+' removed from this device for this week.');});
};
by('download').onclick=()=>{
  const output=JSON.stringify(exportWeek(week),null,2), url=URL.createObjectURL(new Blob([output],{type:'application/json'}));
  const a=element('a','');a.href=url;a.download='PowerLens-Gudu-'+week.start+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  tell('Prepared a private entries file for this week.');
};
by('restore').onchange=()=>{
  const file=by('restore').files[0];by('restore').value='';if(!file)return;
  enqueue(async()=>{
    if(file.size>2_000_000)throw Error('Choose a diary export smaller than 2 MB.');
    let raw;try{raw=JSON.parse(await file.text());}catch{throw Error('Choose a readable diary JSON export.');}
    const restored=importWeek(raw);forgetDraft();await selectWeek(restored.start);await update(w=>mergeEntries(w,restored.entries));tell('Entries restored for the week beginning '+week.start+'.');
  });
};
by('add-voice').onclick=()=>{
  const file=by('voice-file').files[0],text=by('voice-text').value.trim(),consent=by('voice-consent').checked,code=business();
  enqueue(async()=>{
    if(temporary)throw Error('Device storage is unavailable. Keep the original recording for a later session.');
    if (!consent || !file || !text)throw Error('Choose a short audio file, enter its transcript and confirm the speaker’s permission.');
    if (!file.type.startsWith('audio/') || file.size>6*1024*1024 || file.size===0 || text.length>5000) throw Error('Use an audio file up to 6 MB and a transcript of up to 5,000 characters.');
    if(week.voices[code] && !confirm('Replace the existing recording and transcript for Case '+code+'?'))return;
    await update(w=>({...w,voices:{...w.voices,[code]:{file:new Blob([file],{type:file.type}),text}}}));
    forgetDraft();tell(temporary?'Audio is available only until this tab closes. Keep the original file.':'Audio and transcript saved for Case '+code+'.');
  });
};
by('remove-voice').onclick=()=>{
  const code=business();if(!confirm('Remove this case’s audio and transcript for the selected week?'))return;
  enqueue(async()=>{await update(w=>{const voices={...w.voices};delete voices[code];return {...w,voices};});tell('Audio account removed.');});
};
async function init(){
  try{
    db=await openDiaryDB();const keys=await savedWeeks(db);
    const wanted=keys[0]||week.start;
    await selectWeek(wanted);
    if ('BroadcastChannel' in window){channel=new BroadcastChannel('powerlens-gudu-diary-changes');channel.onmessage=e=>enqueue(async()=>{if(!temporary && e.data===week.start){week=await loadWeek(db,week.start);render();}await renderSaved();});}
  }catch{temporary=true;}
  await renderSaved().catch(()=>{temporary=true;});localStatus();render();
  by('diary-app').hidden=false;
  // Fetch only the editorial edition. Recorded entries and voices have no outbound request path.
  fetch('/data/gudu-field-week.json',{cache:'no-store'}).then(async response=>{
    if(!response.ok) throw Error('Fieldwork plan unavailable.');
    publicReport=readFieldReport(await response.json());
  }).catch(()=>{reportError=true;}).finally(()=>{if(replayReport())render();});
  if ('serviceWorker' in navigator) {
    try{await navigator.serviceWorker.register('/gudu-week-sw.js',{scope:'/gudu-week.html'});await navigator.serviceWorker.ready;by('offline-state').textContent='The diary page is ready to reopen offline on this device.';}
    catch{by('offline-state').textContent='Keep this tab open while recording offline. Offline reopening is unavailable in this browser.';}
  }else by('offline-state').textContent='Keep this tab open while recording offline.';
}
init();
