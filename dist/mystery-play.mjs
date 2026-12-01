import {cases,assess,streetEvidence} from './mystery-cases.mjs';

const byId=id=>document.getElementById(id);
const tabs=document.querySelector('.myst-tabs');
const toolbar=document.querySelector('.myst-toolbar');
const model=byId('myst-model'),plate=byId('myst-plate'),view=byId('myst-view');
const selected=new URLSearchParams(location.search).get('case');
let story=cases.find(c=>c.id===selected)||cases[0];
let opened=new Set(),yaw=0,frame=0;
let renderer,rendererPromise;

function details(container,title,text){
  const heading=document.createElement('strong'),body=document.createElement('p');
  heading.textContent=title;body.textContent=text;container.replaceChildren(heading,body);
}
function sceneNote(){
  let text=story.shopLit?'The tailor’s shop is lit. The house next door is dark.':'Both buildings are dark. A small light stands on the pavement.';
  const known=story.clues.filter(clue=>opened.has(clue.id));
  if(known.length)text+=' Evidence opened: '+known.map(c=>c.source.toLowerCase()).join(', ')+'.';
  return text;
}
function showMode(){
  const three=view.value==='3d'&&Boolean(renderer);
  model.hidden=!three;plate.hidden=three;byId('myst-turn').hidden=!three;
  if(!three)return;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
    if(model.hidden)return;
    try{
      if(!renderer(model,streetEvidence(story,[...opened]),yaw))disableGraphics();
    }catch{disableGraphics();}
  });
}
function disableGraphics(){
  view.querySelector('[value="3d"]').disabled=true;view.value='illustrated';showMode();
}
async function chooseView(){
  if(view.value==='3d'&&!renderer){
    rendererPromise??=import('./mystery-world.mjs');
    try{renderer=(await rendererPromise).renderMystery;}catch{disableGraphics();}
  }
  showMode();
}
function updateScene(){
  const mask=story.clues.reduce((n,clue,i)=>n|(opened.has(clue.id)?1<<i:0),0);
  const src='/assets/mystery/'+story.id+'-'+mask+'.webp';
  if(plate.getAttribute('src')!==src)plate.src=src;
  const note=sceneNote();byId('myst-scene-note').textContent=note;
  model.setAttribute('aria-label',note);plate.alt=note;
  showMode();
}
function selectClue(clue,button){
  const isNew=!opened.has(clue.id);
  opened.add(clue.id);
  if(isNew)byId('myst-feedback').replaceChildren();
  for(const other of byId('myst-clues').children){
    other.setAttribute('aria-pressed',String(other===button));
    other.querySelector('.myst-read').textContent=opened.has(other.dataset.clue)?'Read':'';
  }
  details(byId('myst-record'),clue.source,clue.detail);updateScene();
}
function setCase(next){
  story=next;opened=new Set();yaw=0;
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
  byId('myst-clues').replaceChildren(...buttons);updateScene();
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
byId('myst-left').addEventListener('click',()=>{yaw-=Math.PI/8;showMode();});
byId('myst-right').addEventListener('click',()=>{yaw+=Math.PI/8;showMode();});
view.addEventListener('change',chooseView);
if(navigator.connection?.saveData)view.value='illustrated';
for(const node of [tabs,toolbar,byId('myst-clue-tools'),byId('myst-decision')])node.hidden=false;
setCase(story);chooseView();
if('ResizeObserver' in window)new ResizeObserver(showMode).observe(model.parentElement);
else window.addEventListener('resize',showMode);
