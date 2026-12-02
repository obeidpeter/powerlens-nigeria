import {cases,assess} from './mystery-cases.mjs';

const byId=id=>document.getElementById(id);
const tabs=document.querySelector('.myst-tabs');
const selected=new URLSearchParams(location.search).get('case');
let story=cases.find(c=>c.id===selected)||cases[0];
let opened=new Set();

function details(container,title,text){
  const heading=document.createElement('strong'),body=document.createElement('p');
  heading.textContent=title;body.textContent=text;container.replaceChildren(heading,body);
}
function selectClue(clue,button){
  const isNew=!opened.has(clue.id);
  opened.add(clue.id);
  if(isNew)byId('myst-feedback').replaceChildren();
  for(const other of byId('myst-clues').children){
    other.setAttribute('aria-pressed',String(other===button));
    other.querySelector('.myst-read').textContent=opened.has(other.dataset.clue)?'Read':'';
  }
  details(byId('myst-record'),clue.source,clue.detail);
}
function setCase(next){
  story=next;opened=new Set();
  for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.case===story.id));
  byId('myst-case-name').textContent=story.name;byId('myst-time').textContent='Fictional case · '+story.time;
  byId('myst-opening').textContent=story.opening;byId('myst-form').reset();
  byId('myst-record').replaceChildren();byId('myst-feedback').replaceChildren();
  const buttons=story.clues.map(clue=>{
    const b=document.createElement('button'),read=document.createElement('small');
    b.type='button';b.dataset.clue=clue.id;b.setAttribute('aria-pressed','false');
    read.className='myst-read';b.append(clue.title,read);
    b.addEventListener('click',()=>selectClue(clue,b));return b;
  });
  byId('myst-clues').replaceChildren(...buttons);
}
function navigate(next,focus){
  setCase(next);
  const url=new URL(location.href);url.searchParams.set('case',next.id);
  history.replaceState(null,'',url);
  if(focus)tabs.querySelector('[aria-pressed="true"]').focus();
}
for(const button of tabs.children)button.onclick=()=>navigate(cases.find(c=>c.id===button.dataset.case),false);
byId('myst-form').addEventListener('submit',e=>{
  e.preventDefault();
  const verdict=assess(story,[...opened],new FormData(e.currentTarget).get('diagnosis'));
  const feedback=byId('myst-feedback');feedback.dataset.kind=verdict.kind;
  details(feedback,verdict.title,verdict.body);
});
byId('myst-form').addEventListener('change',()=>byId('myst-feedback').replaceChildren());
byId('myst-reset').addEventListener('click',()=>navigate(story,true));
byId('myst-next').addEventListener('click',()=>navigate(cases[(cases.indexOf(story)+1)%cases.length],true));
for(const node of [tabs,byId('myst-clue-tools'),byId('myst-decision')])node.hidden=false;
setCase(story);
