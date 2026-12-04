import {lessons,references,flowSteps} from './lesson-data.mjs';
const el=(tag,attrs={},s='')=>{const e=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(s)e.textContent=s;return e};
const qs=new URLSearchParams(location.search).get('lesson'),id=Object.hasOwn(lessons,qs)?qs:'flow',lesson=lessons[id],parent=document.getElementById('lesson');
const readingFallback=document.getElementById('lesson-reading');
if(readingFallback){readingFallback.hidden=true;readingFallback.remove();}
for (const link of document.querySelectorAll('#lessons a')) {
 const lessonId = new URL(link.href).searchParams.get('lesson');
 if (lessonId) link.setAttribute('href', '?lesson=' + lessonId);
 if (lessonId === id) link.setAttribute('aria-current','page');
}
const head=el('section',{class:'plm-modelhead'});head.append(el('h2',{},lesson.title),el('p',{},lesson.lede));parent.append(head);
const grid=el('section',{class:'plm-lesson-grid'}),left=el('div'),fig=el('figure',{class:'plm-figure'}),right=el('article',{class:'plm-lesson-copy'});
left.append(fig);grid.append(left,right);parent.append(grid);
for(const [h,p] of lesson.sections)right.append(el('h3',{},h),el('p',{},p));
const foot=el('div',{class:'plm-lesson-foot'}),sources=el('div',{class:'plm-srcs'});for(const k of lesson.sources)sources.append(el('a',{href:references[k][1]},references[k][0]));
const lessonActions=el('div',{class:'plm-actions'});
const extraLinks={
 money:[['/money-flow.html','Open Follow the Naira explorer']],
 grid:[['/grid-disturbances.html','Open national grid collapse ledger']],
 tariffs:[['/feeder-finder.html','Find my feeder, cap & tariff']],
 meter:[['/receipt-check.html','Check a prepaid receipt'],['/meter-trouble.html','Diagnose prepaid meter trouble']]
};
for(const [href,label] of extraLinks[id]||[])lessonActions.append(el('a',{class:'plm-tool',href},label));
lessonActions.append(el('a',{class:'plm-tool',href:'/models.html?model='+lesson.model},lesson.cta));
foot.append(sources,lessonActions);parent.append(foot);
const lessonOrder=Object.keys(lessons),lessonIdx=lessonOrder.indexOf(id);
const pager=el('nav',{class:'plm-lesson-pager','aria-label':'Lesson navigation'});
if(lessonIdx>0){const prevId=lessonOrder[lessonIdx-1];pager.append(el('a',{class:'plm-pager-prev',href:'?lesson='+prevId},'← Previous: '+lessons[prevId].title));}
if(lessonIdx>=0 && lessonIdx<lessonOrder.length-1){const nextId=lessonOrder[lessonIdx+1];pager.append(el('a',{class:'plm-pager-next',href:'?lesson='+nextId},'Next: '+lessons[nextId].title+' →'));}
parent.append(pager);
const shell=(content,title,w=540,h=260)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+title+'"><title>'+title+'</title>'+content+'</svg>';
const text=(x,y,content,size=14,fill='#ffffff',align='start',bold=false)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+fill+'" font-family="system-ui,sans-serif" font-size="'+size+'" font-weight="'+(bold?'700':'400')+'">'+content+'</text>';
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+c+'"/>';
const colors=['#50e6f5','#f2ac76','#84c1b3','#cee8b6','#e9d4b2','#86c4d2'];
const board=el('div');fig.append(board);
const caption=el('figcaption');fig.append(caption);
function controls(){const node=el('div',{class:'plm-steps'});fig.insertBefore(node,caption);return node;}
function range(parent,label,min,max,value,fn,step=1) {
 const wrapper=el('label',{class:'learn-control-label'}),span=el('span',{},label+' '),input=el('input',{type:'range',min,max,step,value,'aria-label':label}),output=el('output',{},String(value));
 wrapper.append(span,input,' ',output);parent.append(wrapper);
 input.addEventListener('input',()=>{output.textContent=input.value;fn(+input.value)});
 return input;
}
function flow(){
 let selected=0, mode='diagram', angle=26, animation=0, running=false, progress=0;
 const list=controls(),buttons=[], extra=el('div',{class:'plm-steps'}), stage=el('div',{class:'plm-note'}), detailTitle=el('h3'), desc=el('p');
 stage.append(detailTitle,desc);left.append(stage);
 const planar=el('button',{type:'button',class:'plm-chip','aria-pressed':'true'},'2D diagram'),spatial=el('button',{type:'button',class:'plm-chip','aria-pressed':'false'},'Rotate 3D scene'),animate=el('button',{type:'button',class:'plm-tool'},'Play flow');
 extra.append(planar,spatial,animate);fig.insertBefore(extra,caption);
 const rotation=el('div');range(rotation,'Rotate',-48,48,angle,n=>{angle=n;draw()});fig.insertBefore(rotation,caption);
 for(let i=0;i<flowSteps.length;i++){const b=el('button',{class:'plm-chip',type:'button'},flowSteps[i][0]);b.addEventListener('click',()=>{selected=i;draw()});list.append(b);buttons.push(b);}
 function setMode(m){mode=m;planar.setAttribute('aria-pressed',String(mode==='diagram'));spatial.setAttribute('aria-pressed',String(mode==='scene'));draw();}
 planar.addEventListener('click',()=>setMode('diagram'));spatial.addEventListener('click',()=>setMode('scene'));
 const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
 function stop(){
   running=false;
   cancelAnimationFrame(animation);
   animate.textContent=motionPreference.matches ? 'Next stage' : 'Play flow';
   progress=0;
   draw();
 }
 animate.textContent=motionPreference.matches ? 'Next stage' : 'Play flow';
 motionPreference.addEventListener('change', stop);
 animate.addEventListener('click',()=>{
   if (motionPreference.matches) { selected=(selected+1)%flowSteps.length; draw(); return; }
   if (running) { stop(); return; }
   running=true;
   animate.textContent='Pause flow';
   const start=performance.now();
   function frame(time){
     progress=((time-start)%5000)/5000;
     draw();
     if(running && time-start<15000) animation=requestAnimationFrame(frame);
     else stop();
   }
   animation=requestAnimationFrame(frame);
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop()});
 function draw(){
  rotation.hidden=mode!=='scene';detailTitle.textContent=flowSteps[selected][0];desc.textContent=flowSteps[selected][1];buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
  if(mode==='diagram'){
   const p=[[66,75],[260,75],[454,75],[454,190],[260,190],[66,190]],names=['Resource','Plant','Bulk grid','Local wires','Meter and bill','Settlement'];let html='';
   for(let i=0;i<5;i++){const [a,b]=p[i],[c,d]=p[i+1];html+='<path d="M'+a+' '+b+' L'+c+' '+d+'" stroke="#7197ae" fill="none" stroke-width="4"/>';}
   p.forEach(([x,y],i)=>{html+='<circle cx="'+x+'" cy="'+y+'" r="'+(selected===i?25:18)+'" fill="'+(selected===i?'#50e6f5':'#26445c')+'" stroke="#a6c2d4" stroke-width="2"/>';html+=text(x,y+5,String(i+1),15,selected===i?'#071725':'#fff','middle',true)+text(x,y+43,names[i],15,'#dceaf1','middle');});
   if(running){const n=progress*5,i=Math.min(4,Math.floor(n)),f=n-i;html+='<circle r="7" fill="#f6b37a" cx="'+(p[i][0]+f*(p[i+1][0]-p[i][0]))+'" cy="'+(p[i][1]+f*(p[i+1][1]-p[i][1]))+'"/>'}
   board.innerHTML=shell(html,'Six stages in the electricity and payments journey',520,244);
  }else{
   let canvas=board.querySelector('canvas');if(!canvas){board.replaceChildren();canvas=el('canvas',{width:1040,height:530,role:'img','aria-label':'Rotatable three-dimensional teaching model showing a generic generating plant, power lines and houses'});board.append(canvas);}
   const ctx=canvas.getContext('2d');
   if (!ctx) {
     spatial.disabled=true;
     setMode('diagram');
     caption.textContent='This device could not draw the 3D scene. Choose any stage in the diagram.';
     return;
   }
   draw3D(ctx,angle,selected,running?progress:null);
  }
  caption.textContent=mode==='scene'?'Illustrative 3D model. Rotate to see a generic plant, wires and homes. Billing and settlement have no physical route on the map.':'Select a stage to explore its role. The line follows a teaching sequence from energy resources to market settlement.';
 }
 draw();
}
function draw3D(ctx,angle,selected,progress){
 const rad=angle*Math.PI/180, scale=3.05, cos=Math.cos(rad),sin=Math.sin(rad);
 const project=([x,y,z])=>[520+scale*(x*cos-z*sin),326+scale*((x*sin+z*cos)*0.46-y*.85)];
 ctx.clearRect(0,0,1040,530);
 function poly(points,fill){ctx.beginPath();points.forEach((p,i)=>{const [x,y]=project(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#28516a';ctx.lineWidth=1.5;ctx.stroke();}
 function line(points,color,width=2){ctx.beginPath();points.forEach((p,i)=>{const [x,y]=project(p);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 poly([[-137,0,-47],[137,0,-47],[137,0,47],[-137,0,47]],'#18354b');
 for(let z=-40;z<47;z+=12)line([[-135,.2,z],[135,.2,z]],'#365d71',1);
 function box(x,z,w,d,h,col){
 const b=[[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d]],t=b.map(([a,,c])=>[a,h,c]), sides=[0,1,2,3].sort((i,j)=>((b[i][0]+b[(i+1)%4][0])-(b[j][0]+b[(j+1)%4][0]))*sin+((b[i][2]+b[(i+1)%4][2])-(b[j][2]+b[(j+1)%4][2]))*cos);
 sides.forEach((i)=>{const j=(i+1)%4;poly([b[i],b[j],t[j],t[i]],col[i%2]);});poly(t,col[2]);
 }
 const neutral=['#547d98','#31576d','#99b8c9'],active=['#60d1dc','#419eaf','#8fedf3'],warm=['#b89973','#ac825d','#e4bd89'];
 box(-118,-12,47,26,20,selected<2?active:neutral);box(-115,-24,6,7,34,warm);box(-100,-23,6,7,31,warm);
 const tCol=selected===2? '#70e4ee':'#97b8c8';
 for(const x of [-45,2,43]){line([[x-4,0,0],[x,35,0],[x+4,0,0]],tCol,3.5);line([[x-7,25,0],[x+7,25,0]],tCol,3.5);}
 for(const [a,b] of [[-81,-45],[-45,2],[2,43],[43,77]])line([[a,27,0],[(a+b)/2,23,0],[b,27,0]],'#c3d6e2',2);
 for(const [x,z] of [[76,-18],[93,-7],[78,10],[102,15]]){const w=12,d=10,h=10;box(x,z,w,d,h,selected===3||selected===4?active:neutral);poly([[x,h,z],[x+w,h,z],[x+w/2,h+6,z+d/2]],'#dcc398');poly([[x+w,h,z],[x+w,h,z+d],[x+w/2,h+6,z+d/2]],'#c5a778');poly([[x+w,h,z+d],[x,h,z+d],[x+w/2,h+6,z+d/2]],'#d7b18b');}
 if(progress!==null){const [x,y]=project([-80+progress*157,27,0]);ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle='#ffb977';ctx.fill();}
}
function statInteraction(){
 const configs={
  units:{heading:'Appliance energy',inputs:[['Power (kW)',0,10,2,.1],['Hours of use',0,24,.5,.1]],measure:v=>v[0]*v[1],unit:'kWh',note:'Energy equals average power multiplied by time.'},
  efficiency:{heading:'Lighting energy saved',inputs:[['Old lamp (W)',1,150,60,1],['Replacement lamp (W)',1,150,9,1],['Hours per day',0,24,5,1]],measure:v=>(v[0]-v[1])*v[2]*30/1000,unit:'kWh / 30 days',note:'A negative result means the replacement uses more electricity at the same operating hours.'},
  meter:{heading:'Units since the first reading',inputs:[['First register (kWh)',1000,1500,1240,1],['Later register (kWh)',1000,1600,1415,1]],measure:v=>v[1]<v[0]?null:v[1]-v[0],unit:'kWh',note:'Use readings from the same cumulative register. A reset or replacement needs a separate reconciliation.'},
  grid:{heading:'Illustrative hourly energy balance',inputs:[['Available supply (MW)',0,200,80,1],['Customer demand (MW)',0,200,100,1]],measure:v=>Math.max(0,v[1]-v[0]),unit:'MW shortfall',note:'This average power comparison shows unmet demand for the chosen hour. National grid stability also depends on time and network behaviour.'},
  solar:{heading:'Energy available from storage',inputs:[['Battery energy (kWh)',0,20,5,.1],['Usable depth (%)',0,100,80,1],['Delivery efficiency (%)',0,100,90,1]],measure:v=>v[0]*v[1]*v[2]/10000,unit:'kWh',note:'Available energy is battery nameplate energy × usable depth × battery-to-load efficiency. It is distinct from inverter peak power.'}
 };
 const config=configs[id],values=config.inputs.map(x=>x[3]),ctrl=el('div');
 fig.insertBefore(ctrl,caption);
 function draw(){
  const value=config.measure(values);
  const title=value===null?'Check register order':new Intl.NumberFormat('en-NG',{maximumFractionDigits:3}).format(value);
  let s=text(16,39,config.heading,20,'#dceaf1')+text(16,108,title,value===null?36:64,'#50e6f5','start',true)+text(17,142,value===null?'Later reading is smaller':config.unit,21,'#dceaf1');
  config.inputs.forEach((a,i)=>{const x=16+i*173;const ratio=(values[i]-a[1])/(a[2]-a[1]);s+=rect(x,177,140,9,'#365368')+rect(x,177,140*ratio,9,colors[i]);s+=text(x,213,a[0],13)});
  board.innerHTML=shell(s,config.heading+' '+title+' '+config.unit,535,235);caption.textContent=config.note;
 }
 config.inputs.forEach(([label,min,max,val,step],i)=>range(ctrl,label,min,max,val,n=>{values[i]=n;draw()},step));draw();
}
function money(){
 const stages=[['Received value',341.05],['Billed',270.49],['Collected',222.86]];
 const choices=controls(),summary=el('div',{class:'plm-note'});left.append(summary);
 let stage=0;const buttons=[];
 function render(){const y0=40,thick=100;let s='';
 const bands=[[60,214,341.05,270.49],[242,401,270.49,222.86]];
 bands.forEach(([a,b,total,good],i)=>{const height=total/341.05*thick,keep=good/341.05*thick,lost=height-keep;const rt=stage===i||stage===i+1?'#83bca2':'#57866d';s+='<path d="M'+a+' '+y0+' C'+(a+60)+' '+y0+' '+(b-60)+' '+y0+' '+b+' '+y0+' V'+(y0+keep)+' C'+(b-60)+' '+(y0+keep)+' '+(a+60)+' '+(y0+keep)+' '+a+' '+(y0+keep)+' Z" fill="'+rt+'"/>';
 s+='<path d="M'+a+' '+(y0+keep)+' C'+(a+65)+' '+(y0+keep)+' '+(b-65)+' 173 '+b+' 173 v'+lost+' C'+(b-60)+' '+(173+lost)+' '+(a+60)+' '+(y0+height)+' '+a+' '+(y0+height)+' Z" fill="#cd9772"/>';});
 for(const [i,x] of [32,214,401].entries()){let height=stages[i][1]/341.05*thick;s+=rect(x,y0,28,height,i===stage?'#d6efa6':'#b2d3bd');s+=text(x,22,stages[i][0],13);s+=text(x,i===0?163:143,'₦'+stages[i][1]+'bn',15,'#fff','start',true);}
 s+=text(207,214,'₦70.56bn',14,'#ffcead','middle',true)+text(207,233,'Value unbilled',13,'#e3ddce','middle')+text(409,214,'₦47.63bn',14,'#ffcead','middle',true)+text(409,233,'Bills less collections',13,'#e3ddce','middle');
 board.innerHTML=shell(s,'September 2026 DisCo money flows from received value to bills and collections',510,254);
 const copy=['₦341.05bn is the reported value of energy received by the DisCos. It provides the denominator for billing efficiency.','₦270.49bn of bills were issued. Dividing billed value by received value gives 79.31% using NERC’s published rounded values.','₦222.86bn was collected in the month. Dividing collections by bills gives 82.39%. The amount collected per ₦100 of received energy value was about ₦65.35.'][stage];
 summary.replaceChildren(el('h3',{},stages[stage][0]),el('p',{},copy));buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(stage===i)));
 caption.textContent='NERC national DisCo aggregate, September 2026. Band widths show monetary value. The two differences are calculated from published rounded figures.';
 }
 stages.forEach(([label],i)=>{const b=el('button',{class:'plm-chip',type:'button'},label);choices.append(b);buttons.push(b);b.addEventListener('click',()=>{stage=i;render()})});render();
}
function bands(){
 const hrs=[20,16,12,8,4],names=['A','B','C','D','E'],ctrl=controls(),items=[];let chosen=0;
 function draw(){let s=text(15,27,'Minimum daily supply commitment',19);hrs.forEach((h,i)=>{const y=54+i*41;s+=text(15,y+15,'Band '+names[i],15);s+=rect(92,y,290,18,'#3e6855')+rect(92,y,290*h/24,18,i===chosen?'#50e6f5':'#7ba790');s+=text(398,y+15,h+' h',16,'#e2eee6','start',true)});board.innerHTML=shell(s,'Service bands and minimum hours of supply',475,263);items.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chosen)));caption.textContent='Band '+names[chosen]+' corresponds to a '+hrs[chosen]+'-hour minimum under the NERC service-based tariff guidance published 8 October 2023. Verify the current order for the customer’s jurisdiction.';}
 names.forEach((n,i)=>{const b=el('button',{type:'button',class:'plm-chip'},'Band '+n);ctrl.append(b);items.push(b);b.addEventListener('click',()=>{chosen=i;draw()})});draw();
}
if(id==='flow')flow();else if(id==='money')money();else if(id==='tariffs')bands();else statInteraction();

head.id = 'lesson-text-' + id;
