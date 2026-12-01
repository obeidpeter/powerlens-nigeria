import {clock,defaults,simulate,traders} from './market-model.mjs';

const byId=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('en-NG',{maximumFractionDigits:2});
const signed=n=>n>0?'+'+fmt.format(n):fmt.format(n);
const units=n=>fmt.format(n/1000);
const naira=n=>'₦'+fmt.format(n);
const canvas=byId('market-world'), poster=byId('market-poster');
const view=byId('display-mode'), settings=byId('market-settings');
const field=name=>settings.elements.namedItem(name);
let saved=simulate(defaults);
try{
  const stored=localStorage.getItem('powerlens-market-reference-v1');
  if(stored)saved=simulate(JSON.parse(stored));
}catch{}
let run=simulate(saved.policy),hour=18,angle=0,frame=0,draw,graphicsFailed=false;
view.value=navigator.connection?.saveData?'light':'3d';

function setForm(){
  for(const id of ['ice','priority','fuel'])field(id).value=run.policy[id];
  field('reserve').checked=run.policy.reserve;
}
function difference(){
  const hours=saved.paused-run.paused,ice=run.iceBatches-saved.iceBatches,cost=run.cost-saved.cost;
  const count=Object.keys(defaults).filter(k=>run.policy[k]!==saved.policy[k]).length;
  if(count===0)return 'Same plan as your saved day. Change one decision and compare the hours each trader receives.';
  return count+' decision'+(count===1?'':'s')+' changed. Powered trader-hours '+signed(hours)+', ice batches '+signed(ice)+', fuel spending '+(cost<0?'−':cost>0?'+':'')+naira(Math.abs(cost))+' compared with the saved day.';
}
function updateDay(){
  byId('daily-hours').textContent=fmt.format(53-run.paused)+' of 53 h';
  byId('daily-ice').textContent=run.iceBatches+' of 2';
  byId('daily-fuel').textContent=fmt.format(run.litres)+' L';
  byId('daily-cost').textContent=naira(run.cost);
  const ledger=byId('trade-ledger');
  for(const [index,trader] of traders.entries()){
    const row=ledger.rows[index];
    row.cells[1].textContent=saved.trades[trader.key].served+' h';
    row.cells[2].textContent=run.trades[trader.key].served+' h';
    row.cells[3].textContent=run.trades[trader.key].paused+' h';
  }
  byId('comparison').textContent=difference();
}
async function paint(){
  if(view.value!=='3d'||graphicsFailed){
    poster.src='/assets/market-layout.webp';poster.alt='Market layout reference. Current trader activity is listed below the picture.';
    canvas.hidden=true;poster.hidden=false;byId('turn-controls').hidden=true;return;
  }
  try{
    draw??=(await import('./market-scene.mjs')).drawMarket;
    if(view.value!=='3d')return;
    canvas.hidden=false;poster.hidden=true;byId('turn-controls').hidden=false;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      try{if(!draw(canvas,run.hours[hour],angle))throw Error('Drawing unavailable');}
      catch{fallback();}
    });
  }catch{fallback();}
}
function fallback(){
  graphicsFailed=true; view.value='light';view.querySelector('option[value="3d"]').disabled=true;paint();
}
function updateHour(){
  const slot=run.hours[hour];
  byId('clock').textContent=clock(hour); byId('visit-hour').setAttribute('aria-valuetext',clock(hour)+' local time');
  const list=byId('trade-status');
  const working=traders.filter(t=>slot.status[t.key]==='working').length;
  const scheduled=traders.filter(t=>slot.status[t.key]!=='closed').length;
  byId('hour-caption').textContent='At '+clock(hour)+', '+working+' of '+scheduled+' scheduled trading activities have power.'+
    (slot.status.ice==='working'?' An ice batch is running.':slot.status.ice==='paused'?' The scheduled ice batch is waiting.':'');
  for(const [i,trader] of traders.entries()){
    const status=slot.status[trader.key];
    const shown=status==='closed'?'Off shift':status==='paused'?'Paused':'Working';
    const tag=document.createElement('strong');tag.className=status;tag.textContent=shown;
    list.children[i].replaceChildren(document.createTextNode(trader.name+' '),tag);
  }
  byId('slot-energy').textContent='Solar available '+units(slot.solarWh)+' kWh · Battery at hour end '+units(slot.charge)+' kWh · Diesel electricity '+units(slot.fromGenerator)+' kWh';
  canvas.setAttribute('aria-label','Market model at '+clock(hour)+'. '+traders.map(t=>t.name+' '+slot.status[t.key]).join(', '));
  paint();
}
function evaluatePlan(){
  run=simulate({ice:field('ice').value,priority:field('priority').value,reserve:field('reserve').checked,fuel:field('fuel').value});
  updateDay();updateHour();byId('plan-feedback').textContent=difference();
}
settings.addEventListener('change',evaluatePlan);
byId('visit-hour').addEventListener('input',e=>{hour=Number(e.target.value);updateHour();});
byId('save-day').addEventListener('click',()=>{
  saved=simulate(run.policy);let storageMessage='Saved for this visit.';
  try{localStorage.setItem('powerlens-market-reference-v1',JSON.stringify(saved.policy));storageMessage='Saved on this device.';}catch{}
  updateDay();byId('plan-feedback').textContent=storageMessage+' Change one decision to replay the same weather and opening charge.';
});
byId('restore-day').addEventListener('click',()=>{
  run=simulate(saved.policy);setForm();updateDay();updateHour();byId('plan-feedback').textContent='Saved day restored. You can now try a different decision.';
});
view.addEventListener('change',paint);
let drag;
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,angle};canvas.setPointerCapture?.(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(drag){angle=drag.angle+(e.clientX-drag.x)*.009;paint();}});
canvas.addEventListener('pointerup',()=>{drag=null;});
canvas.addEventListener('pointercancel',()=>{drag=null;});
for(const [id,step] of [['turn-left',-.3],['turn-right',.3]])byId(id).addEventListener('click',()=>{angle+=step;paint();});
if(typeof ResizeObserver==='function')new ResizeObserver(()=>paint()).observe(canvas.parentElement);
setForm();for(const id of ['market-view','time-input','market-settings'])byId(id).hidden=false;
updateDay();updateHour();
byId('plan-feedback').textContent=difference();
