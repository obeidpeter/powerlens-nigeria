import {scenes,initialState} from './registry.mjs';
import {illustrationFor} from './illustrations.mjs';
import {controlFeedback} from './control-feedback.mjs';

const root=document.querySelector('[data-scene]');
const scene=scenes.find(entry=>entry.id===root?.dataset.scene);
const byId=id=>document.getElementById(id);
function el(tag,props={},content=''){
  const node=document.createElement(tag);
  Object.assign(node,props);
  node.textContent=content;
  return node;
}
function valueText(control,value){
  return control.format ? String(control.format(value)) : String(value);
}
function showImage(image,illustration){
  if(image.getAttribute('src')!==illustration.src)image.src=illustration.src;
  image.alt=illustration.alt;
}
function controlValue(control,raw){
  if(control.type==='checkbox')return raw==='true'||raw==='1';
  if(control.type==='select')return control.options.find(item=>String(item.value)===raw)?.value??control.initial;
  const n=Number(raw);
  if(!Number.isFinite(n))return control.initial;
  if(control.type==='button')return Math.max(0,Math.min(1000,Math.floor(n)));
  const step=control.step||1;
  return Math.min(control.max,Math.max(control.min,control.min+Math.round((n-control.min)/step)*step));
}
async function mount(){
  const mod=await scene.load();
  const story=mod[scene.id];
  await story.prepare?.();
  const state=initialState(story);
  const query=new URLSearchParams(location.search);
  for(const c of story.controls)if(query.has(c.id))state[c.id]=controlValue(c,query.get(c.id));
  const form=byId('story-controls'),mode=byId('view-mode'),canvas=byId('world'),poster=byId('poster');
  let streetPortraits;
  if(scene.id==='futures'){
    streetPortraits=el('div',{className:'street-portraits',hidden:true});
    for(const street of ['A','B']){
      const figure=el('figure');
      figure.append(el('img',{decoding:'async'}),el('figcaption',{},'Street '+street));
      streetPortraits.append(figure);
    }
    poster.after(streetPortraits);
  }
  const camera={yaw:0,zoom:1,focus:'both'};
  const paired=scene.id==='hours'||scene.id==='futures';
  let focusControl;
  const fields=new Map();
  let draw, result, frame=0, graphicsFailed=false;
  let savedView;
  try{savedView=localStorage.getItem('powerlens-story-view')}catch{}
  mode.value=(query.get('viewMode')==='light'||savedView==='light'||navigator.connection?.saveData)?'light':'3d';
  function noteView(){
    const three=mode.value==='3d'&&!graphicsFailed;
    canvas.hidden=!three;poster.hidden=three||!!streetPortraits;
    if(streetPortraits)streetPortraits.hidden=three;
    byId('camera-tools').hidden=!three;
    if(focusControl)focusControl.parentElement.hidden=!three;
    let caption=three?'Drag sideways to turn the model, or use the camera controls.':'Illustrated view · '+scene.section+'. Your choices update the results below.';
    if(three && scene.id==='hours')caption='Market A is on the left at the starting angle. Market B is on the right. Drag sideways to turn the model.';
    if(three && scene.id==='futures')caption='Path A is on the left at the starting angle. Path B is on the right. Both use the local hours you choose.';
    if(three && paired && camera.focus!=='both')caption='Inside '+(scene.id==='hours'?'market ':'street ')+(camera.focus==='left'?'A.':'B.')+' Use the camera controls to turn and zoom.';
    if(graphicsFailed)caption='Illustrated view · The model could not load on this device. You can still change every setting.';
    byId('scene-summary').textContent=caption;
    if(!three){
      const illustration=illustrationFor(scene.id,state,result);
      if(streetPortraits){
        illustration.streets.forEach((street,i)=>{
          const figure=streetPortraits.children[i];
          showImage(figure.querySelector('img'),street);
          figure.querySelector('figcaption').textContent=street.label;
        });
      }else showImage(poster,illustration);
      byId('scene-summary').textContent=(graphicsFailed?'Illustrated view · ':'')+illustration.caption;
    }
  }
  function failGraphics(){
    graphicsFailed=true;mode.value='light';mode.querySelector('[value="3d"]').disabled=true;noteView();
  }
  function paint(){
    cancelAnimationFrame(frame);
    if(mode.value!=='3d'||!draw||!result)return;
    frame=requestAnimationFrame(()=>{
      try{if(draw(canvas,scene.id,result.visual,camera)===false)failGraphics()}
      catch{failGraphics()}
    });
  }
  async function ensureRenderer(){
    noteView();
    if(mode.value==='light')return;
    try{
      if(!draw)draw=(await import('../story-world.mjs')).drawWorld;
      noteView();paint();
    }catch{failGraphics()}
  }
  const linkNav=el('nav',{className:'scenario-links'});linkNav.setAttribute('aria-label','Explore this calculation');
  byId('metrics').after(linkNav);
  const nearbyResult=el('p',{className:'control-feedback'});
  nearbyResult.setAttribute('aria-hidden','true');
  const announcement=byId('story-announcement');
  function render(activeRow){
    const previous=result;
    result=story.evaluate(state);
    const feedback=controlFeedback(result,previous);
    nearbyResult.textContent=feedback;
    const anchor=activeRow||form.firstElementChild;
    if(anchor.nextElementSibling!==nearbyResult)anchor.after(nearbyResult);
    if(activeRow&&announcement.textContent!==feedback)announcement.textContent=feedback;
    byId('outcome-title').textContent=result.headline;
    byId('outcome-body').textContent=result.body;
    byId('metrics').replaceChildren(...result.metrics.map(metric=>{
      const row=el('div');row.append(el('dt',{},metric.label),el('dd',{},String(metric.value)));return row;
    }));
    linkNav.replaceChildren(...(result.links||[]).map(link=>el('a',{href:link.url},link.label)));
    linkNav.hidden=!linkNav.childElementCount;
    for(const c of story.controls){
      const f=fields.get(c.id);
      if(c.type==='range'){f.field.value=state[c.id];f.out.textContent=valueText(c,state[c.id]);f.field.setAttribute('aria-valuetext',f.out.textContent)}
      if(c.type==='select')f.field.value=state[c.id];
      if(c.type==='checkbox')f.field.checked=state[c.id];
      if(c.type==='button'&&c.id==='press')f.field.setAttribute('aria-pressed',String(Boolean(state[c.id]%2)));
    }
    noteView();paint();
  }
  for(const c of story.controls){
    const row=el('div',{className:'scene-control type-'+c.type});
    const id='setting-'+c.id;
    if(c.type==='button'){
      const b=el('button',{id,type:'button',className:'scene-action'},c.label);
      b.addEventListener('click',()=>{state[c.id]++;render(row)});
      fields.set(c.id,{field:b});row.append(b);
    }else{
      const title=el('label',{htmlFor:id},c.label);
      const field=c.type==='select'?el('select',{id}):el('input',{id,type:c.type});
      if(c.type==='select')for(const option of c.options)field.add(new Option(option.label,option.value));
      let out;
      if(c.type==='range'){
        Object.assign(field,{min:c.min,max:c.max,step:c.step||1});out=el('output');out.setAttribute('for',id);out.setAttribute('aria-hidden','true');
        const heading=el('div',{className:'range-line'});heading.append(title,out);row.append(heading,field);
      }else if(c.type==='checkbox'){row.append(field,title)}else row.append(title,field);
      field.addEventListener(c.type==='range'?'input':'change',()=>{
        state[c.id]=c.type==='checkbox'?field.checked:c.type==='range'?Number(field.value):field.value;
        render(row);
      });
      fields.set(c.id,{field,out});
    }
    form.append(row);
  }
  if(paired){
    const group=el('div',{className:'camera-focus'});
    const label=scene.id==='hours'?'Market':'Street';
    focusControl=el('select',{id:'focus-side'});
    focusControl.add(new Option('Both '+label.toLowerCase()+'s','both'));
    focusControl.add(new Option('Enter '+label.toLowerCase()+' A','left'));
    focusControl.add(new Option('Enter '+label.toLowerCase()+' B','right'));
    group.append(el('label',{htmlFor:'focus-side'},'Camera position'),focusControl);
    byId('view-bar').append(group);
    focusControl.addEventListener('change',()=>{
      camera.focus=focusControl.value; camera.yaw=0; camera.zoom=1; noteView(); paint();
    });
  }
  mode.addEventListener('change',()=>{
    try{localStorage.setItem('powerlens-story-view',mode.value)}catch{}
    ensureRenderer();
  });
  byId('camera-tools').addEventListener('click',event=>{
    const action=event.target.closest('[data-camera]')?.dataset.camera;
    if(action==='left'||action==='right')camera.yaw+=(action==='left'?-1:1)*Math.PI/10;
    if(action==='in'||action==='out')camera.zoom=Math.max(.65,Math.min(1.65,camera.zoom+(action==='in' ? 0.15 : -0.15)));
    paint();
  });
  let drag;
  canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,yaw:camera.yaw};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;camera.yaw=drag.yaw+(e.clientX-drag.x)*.009;paint()});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>{drag=null});
  const reset=byId('reset-scene');
  reset.addEventListener('click',()=>{Object.assign(state,initialState(story));Object.assign(camera,{yaw:0,zoom:1,focus:'both'});if(focusControl)focusControl.value='both';render(reset.parentElement)});
  byId('control-panel').hidden=false;byId('view-bar').hidden=false;
  render();await ensureRenderer();
  if(globalThis.ResizeObserver)new ResizeObserver(paint).observe(canvas.parentElement);
  else window.addEventListener('resize',paint);
}
if(scene)mount().catch(()=>{byId('reading').open=true;byId('scene-summary').textContent='Illustrated story · Use the reading view below.'});
