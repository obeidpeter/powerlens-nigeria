import {options, fields, blankProperty, comparison, questions, visibleField, problems, encodePair, decodePair, propName, questionText, viewingNotes} from './before-you-rent-model.mjs';

const id = name => document.getElementById('rent-'+name);
const storeKey='powerlens-rent-checklist-v1';
let pair=[blankProperty(),blankProperty()];
let selected=0;
let lastSaved=null;
let storageIssue='';
try {
  lastSaved=localStorage.getItem(storeKey);
  if (lastSaved!==null) pair=decodePair(lastSaved);
} catch {
  storageIssue='Your previous copy could not be opened. You can still record a viewing here and download the notes.';
}
const labels={
  meter:'How is grid electricity measured?',access:'Who can check the meter reading or balance?',payer:'Who pays the grid bill or buys units?',split:'How is the grid bill shared?',bill:'Could you see a recent grid bill or receipt?',
  backup:'What backup supply is available?',period:'How is backup charged to this unit?',fee:'Backup charge for this unit (₦)',feeSource:'What supports the stated charge?',
  window:'Length of period checked (hours)',hours:'Grid power available in that period (hours)',supplySource:'Where did the hours come from?'
};
const inputs={};
const containers={};
const inlineErrors={};
function addField(key,group) {
  const wrapper=document.createElement('div');
  const label=document.createElement('label');
  label.htmlFor='rent-field-'+key;
  label.textContent=labels[key];
  const input=document.createElement(options[key]?'select':'input');
  if (options[key]) {
    input.add(new Option('Not recorded',''));
    for (const [value,title] of Object.entries(options[key])) input.add(new Option(title,value));
  } else {
    input.type='text';input.inputMode='decimal';input.maxLength=18;
  }
  input.id=label.htmlFor;
  input.name=key;
  const error=document.createElement('span');
  error.className='rent-field-error';error.id='rent-error-'+key;error.hidden=true;
  input.setAttribute('aria-describedby',error.id);
  wrapper.append(label,input,error);
  id(group+'-fields').append(wrapper);inputs[key]=input;containers[key]=wrapper;inlineErrors[key]=error;
}
for(const key of ['meter','access','payer','split','bill']) addField(key,'meter');
for(const key of ['backup','period','fee','feeSource']) addField(key,'backup');
for(const key of ['window','hours','supplySource']) addField(key,'hours');

function renderQuestions() {
  const i=Number(id('question-property').value);
  const q=questions(pair[i]);
  id('questions').replaceChildren(...q.map(s=>{
    const li=document.createElement('li');li.textContent=s;return li;
  }));
  id('complete').hidden=q.length!==0;
  const wa=id('whatsapp');
  if (wa) wa.href='https://wa.me/?text='+encodeURIComponent(questionText(pair[i],i));
  id('copy-status').textContent='';
  id('fallback-label').hidden=true;
}
function renderNotes() {
  const property=pair[selected];
  const errors=problems(property);
  for (const key of fields) {
    containers[key].hidden=!visibleField(key,property);
    inlineErrors[key].textContent=errors[key] || '';
    inlineErrors[key].hidden=!errors[key];
    inputs[key].setAttribute('aria-invalid',errors[key]?'true':'false');
  }
  const [a,b]=pair.map(comparison);
  const rows=a.map(([label,value],i)=>{
    const tr=document.createElement('tr');
    const th=document.createElement('th');th.scope='row';th.textContent=label;
    const left=document.createElement('td');left.textContent=value;
    const right=document.createElement('td');right.textContent=b[i][1];
    tr.append(th,left,right);return tr;
  });
  id('rows').replaceChildren(...rows);
  renderQuestions();
}
function edit(i) {
  selected=i;
  for (const key of fields) inputs[key].value=pair[selected][key];
  id('switch-a').setAttribute('aria-pressed',String(i===0));
  id('switch-b').setAttribute('aria-pressed',String(i===1));
  id('question-property').value=String(i);
  renderNotes();
}
id('switch-a').onclick=()=>edit(0);
id('switch-b').onclick=()=>edit(1);
id('question-property').onchange=renderQuestions;
id('form').onsubmit=event=>event.preventDefault();
id('form').oninput=event=>{
  const key=event.target.name;
  if (!fields.includes(key)) return;
  pair[selected][key]=event.target.value;
  for (const k of fields) if (!visibleField(k,pair[selected])) {
    pair[selected][k]='';inputs[k].value='';
  }
  id('storage-status').textContent=lastSaved===null?'':'Changes made. Save again to update the device copy.';
  id('export-status').textContent='';
  renderNotes();
};
function valid() {
  for (const [i,p] of pair.entries()) {
    const key=Object.keys(problems(p))[0];
    if (key) {
      edit(i);inputs[key].closest('details').open=true;inputs[key].focus();
      return false;
    }
  }
  return true;
}
id('save').onclick=()=>{
  if (!valid()) {id('storage-status').textContent='Check the highlighted entry before saving.';return;}
  try {
    const current=localStorage.getItem(storeKey);
    if (current!==lastSaved) {
      id('storage-status').textContent='Another tab changed the device copy. Download your current notes before reloading to open the latest saved version.';
      return;
    }
    const value=encodePair(pair);
    localStorage.setItem(storeKey,value);
    lastSaved=value;
    id('remove').hidden=false;id('storage-status').textContent='Both properties saved on this device.';
  } catch {
    id('storage-status').textContent='Device saving is unavailable. Download both checklists to keep your notes.';
  }
};
id('remove').onclick=()=>{
  try {
    if (localStorage.getItem(storeKey)!==lastSaved) {
      id('storage-status').textContent='Another tab changed the saved copy. Reload to review that copy before removing it.';return;
    }
    localStorage.removeItem(storeKey);lastSaved=null;
    id('remove').hidden=true;id('storage-status').textContent='Saved device copy removed. The entries in this tab are still available until you leave.';
  } catch {
    id('storage-status').textContent='The browser could not remove the device copy.';
  }
};
id('copy').onclick=async()=>{
  const i=Number(id('question-property').value);
  const text=questionText(pair[i],i);
  try {
    await navigator.clipboard.writeText(text);
    id('copy-status').textContent=propName(i)+' questions copied.';
  } catch {
    id('fallback-label').hidden=false;
    id('fallback').value=text;id('fallback').focus();id('fallback').select();
    id('copy-status').textContent='Select Copy in your browser to copy the highlighted questions.';
  }
};
id('download').onclick=()=>{
  if (!valid()) {id('export-status').textContent='Check the highlighted entry before downloading.';return;}
  const url=URL.createObjectURL(new Blob([viewingNotes(pair)],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='powerlens-rental-viewings.txt';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  id('export-status').textContent='Viewing notes and questions prepared for download.';
};
id('remove').hidden=lastSaved===null;
id('storage-status').textContent=storageIssue || (lastSaved!==null?'Your saved device copy is open.':'');
edit(0);id('app').hidden=false;
