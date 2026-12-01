'use strict';
(async () => {
 const page=document.body.dataset.page, controls=document.getElementById('controls'), out=document.getElementById('results');
 if(!out)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safeURL=v=>/^https?:\/\//i.test(v)||(/^\/(?!\/)/.test(v))?esc(v):'#';
 const field=(name,choices,all='All',preset='')=>'<label>'+esc(name)+'<select aria-label="'+esc(name)+'">'+(all===null?'':'<option value="">'+esc(all)+'</option>')+choices.map(v=>'<option'+(String(v)===String(preset)?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
 const search=label=>'<label>'+esc(label)+'<input type="search" placeholder="Search by keyword" aria-label="'+esc(label)+'"></label>';
 const drawControls=(html,fn)=>{controls.innerHTML='<div class="pl-controls">'+html+'</div>';controls.addEventListener('input',fn);fn()};
 const vals=()=>[...controls.querySelectorAll('input,select')].map(e=>e.value);
 const lower=s=>String(s??'').toLowerCase();
 const match=(text,q)=>lower(text).includes(lower(q));
 const unique=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b)));
 const grid=a=>a.length?'<div class="pl-grid">'+a.join('')+'</div>':'<p>No matching records. Adjust the filters to broaden your search.</p>';
 const card=(tag,title,body,tail='')=>'<article class="pl-entry"><div class="pl-cap">'+esc(tag)+'</div><h3>'+esc(title)+'</h3>'+body+tail+'</article>';
 const p=s=>s?'<p>'+esc(s)+'</p>':'';
 const dl=pairs=>'<dl class="pl-dl">'+pairs.filter(x=>x[1]!=null&&x[1]!=='').map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>';
 const details=(label,html)=>'<details><summary>'+esc(label)+'</summary>'+html+'</details>';
 const sourceLinks=(ids,map)=>{const links=(Array.isArray(ids)?ids:[ids]).map(id=>map.get(id)).filter(Boolean);return links.length?'<p class="pl-source">Sources · '+links.map(s=>'<a href="'+safeURL(s.url)+'">'+esc(s.title)+'</a>').join(' / ')+'</p>':''};
 const download=(name,html)=>'<a class="pl-secondary" href="'+safeURL(name)+'" download>'+esc(html)+'</a>';
 const table=(headers,rows)=>'<div class="pl-tablebox"><table class="pl-table"><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const bars=(items,unit)=>{const max=Math.max(1,...items.map(p=>+p.value||0));return '<div class="pl-bars" aria-label="'+esc(unit)+'">'+items.map(v=>'<div class="pl-bar"><span>'+esc(v.period)+'</span><i style="width:'+Math.max(0,Math.min(100,100*(+v.value||0)/max))+'%"></i><strong>'+esc(v.value)+'</strong></div>').join('')+'</div>'};
 const load=async file=>{const r=await fetch('/data/'+file+'.json');if(!r.ok)throw Error('Edition unavailable');return r.json()};
 try{
 const file=['blueprint','solutions','future'].includes(page)?'blueprint':page==='media'?'media':'global';
 const d=await load(file), sm=new Map((d.sources||[]).map(s=>[s.id,s]));
 const src=s=>sourceLinks(s,sm);
 if(page==='data'){
  const sets=d.series||[], choices=sets.map(s=>s.label);
  const url=new URL(location.href), selected=sets.find(s=>s.id===url.searchParams.get('series'))?.label;
  drawControls(field('Historical series',choices,null,selected)+field('Display',['Recent 8 observations','All observations'],null)+download('/data/global.json','Download national data'),()=>{
   const [seriesLabel,range]=vals(), s=sets.find(s=>s.label===seriesLabel)||sets[0];
   const subset=s?(range==='All observations'?s.points:s.points.slice(-8)):[];
   const chart=s?'<h2>'+esc(s.label)+'</h2>'+p('Reported in '+s.unit+'. Read the table for exact values and source periods.')+bars(subset,s.unit)+details('Accessible data table',table(['Period','Value','Unit'],subset.map(p=>[p.period,p.value,s.unit])))+src(unique([s.sourceId,...subset.map(p=>p.sourceId)]))+'<p><a href="/chart.html?series='+encodeURIComponent(s.id)+'">Open shareable chart</a></p>':'';
   out.innerHTML=chart+'<h2>National observations</h2>'+grid(d.indicators.map(i=>card(i.period,i.label,'<strong>'+esc(i.value)+' '+esc(i.unit)+'</strong>'+p(i.definition),details('Coverage and source',p(i.geography)+p(i.limitations)+src(i.sourceId)))))+'<p class="pl-source">Edition checked '+esc(d.asOf)+'. Historical figures retain their original observation period. Indicators from different sources may cover different markets.</p>';
  });
 }else if(page==='history'){
  const list=d.timeline||[];
  const periods=[['Olusegun Obasanjo',1999,2007],['Umaru Musa Yar’Adua',2007,2010],['Goodluck Jonathan',2010,2015],['Muhammadu Buhari',2015,2023],['Bola Ahmed Tinubu',2023,2024]];
  const access=new Map((d.series.find(s=>s.id==='access')?.points||[]).map(p=>[Number(p.period),p.value]));
  const compare=(a,b)=>table(['Administration','First calendar year','People with access','Last available year','People with access'],periods.filter(p=>p[0]===a||p[0]===b).map(([n,x,y])=>[n,x,access.get(x)+'%',y,access.get(y)+'%']));
  const compareBox=document.createElement('section');compareBox.className='pl-divider';out.after(compareBox);
  compareBox.innerHTML='<h2>Compare access across two administrations</h2><p>The World Bank series follows calendar years. Most handovers happened midyear. The latest estimate for the current administration is for 2024.</p><div class="pl-controls">'+field('First administration',periods.map(p=>p[0]),null,periods[0][0])+field('Second administration',periods.map(p=>p[0]),null,periods[4][0])+'</div><div class="comparison-table"></div>'+src('wdi-access')+'<p><a href="/reports/research-administrations.html">Read the output and investment evidence for each tenure</a></p>';
  const updateCompare=()=>{const [a,b]=[...compareBox.querySelectorAll('select')].map(s=>s.value);compareBox.querySelector('.comparison-table').innerHTML=compare(a,b)};compareBox.addEventListener('input',updateCompare);updateCompare();
  drawControls(field('Administration',unique(list.map(i=>i.administration)),'All administrations')+'<a class="pl-textlink" href="/reports/">Read the historical analysis</a>',()=>{
   const [term]=vals(), items=list.filter(i=>!term||i.administration===term);
   const rail='<nav aria-label="Jump to timeline year" class="pl-timerail">'+[...new Set(items.map(i=>i.year))].map(y=>'<a href="#year-'+esc(y)+'">'+esc(y)+'</a>').join('')+'</nav>';
   out.innerHTML=rail+'<div class="pl-timeline">'+items.map((i,ix)=>'<article class="pl-entry" '+(items.findIndex(r=>r.year===i.year)===ix?'id="year-'+esc(i.year)+'"':'')+'><div class="pl-year">'+esc(i.year)+'</div><div><span class="pl-cap">'+esc(i.administration)+'</span><h3>'+esc(i.title)+'</h3>'+p(i.summary)+src(i.sourceIds)+'</div></article>').join('')+'</div>';
   if(window.IntersectionObserver){out.timelineObserver?.disconnect();const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;out.querySelectorAll('.pl-timerail a').forEach(a=>{if(a.hash==='#'+entry.target.id)a.setAttribute('aria-current','date');else a.removeAttribute('aria-current')})}},{rootMargin:'-5% 0px -65% 0px'});out.querySelectorAll('.pl-timeline article[id]').forEach(a=>observer.observe(a));out.timelineObserver=observer;}

  });
 }else if(page==='tracker'){
  const list=d.tracker||[];
  drawControls(search('Find a commitment')+field('Status',unique(list.map(i=>i.status)),'All statuses'),()=>{
   const [q,status]=vals(), rows=list.filter(i=>(!status||i.status===status)&&match([i.title,i.owner,i.summary].join(' '),q));
   out.innerHTML='<p class="pl-count">'+rows.length+' commitments</p>'+grid(rows.map(i=>card(i.status,i.title,p(i.summary),dl([['Owner',i.owner],['Promised deadline',i.deadline||'No dated deadline verified'],['Latest evidence',i.latest]])+src(i.sourceIds))))+'<a href="/corrections.html?page=/tracker.html">Suggest a sourced correction</a>';
  });
 }else if(page==='cases'){
  out.innerHTML=grid((d.cases||[]).map(i=>card(i.country,i.title,dl([['What Nigeria can use',i.lesson],['What needs adaptation',i.tradeoff]]),src(i.sourceIds))));
 }else if(page==='blueprint'){
  const phaseHTML=d.phases.map(i=>card(i.period,i.title,p(i.action),dl([['Responsible institution',i.owner],['Cost basis',i.cost],['Funding',i.funding],['Dependency',i.dependencies],['How to measure delivery',i.kpi]])+src(i.sources)));
  out.innerHTML=p(d.summary)+'<h2>Programme of action</h2>'+grid(phaseHTML)+'<h2>Review of the original proposal</h2>'+grid(d.findings.map(i=>card(i.verdict,i.title,p(i.detail),src(i.sources))))+'<a href="/reports/">Read the full audit and downloadable calculations</a>';
 }else if(page==='solutions'){
  drawControls(search('Filter technologies and uses'),()=>{
   const [q]=vals();out.innerHTML=grid(d.solutions.filter(s=>match(Object.values(s).join(' '),q)).map(i=>card(i.where,i.title,p(i.benefit),dl([['Trade-off',i.tradeoff],['Investment gate',i.gate],['Cost and financing',i.finance],['Time horizon',i.timing]])+src(i.sources))));
  });
 }else if(page==='future'){
  const paths=unique(d.scenarios.map(i=>i.name));drawControls(field('Horizon',unique(d.scenarios.map(i=>i.year)),null,2030)+field('Pathway',paths,'Compare all pathways'),()=>{
   const [year,path]=vals();const rows=d.scenarios.filter(i=>String(i.year)===year&&(!path||i.name===path));
   out.innerHTML='<h2>Net electricity in '+esc(year)+'</h2>'+p(d.scenarioMethod)+bars(rows.map(i=>({period:i.name,value:i.netTWh})),'Net electricity, TWh')+table(['Pathway','Grid growth per year','Net TWh','Sensitivity range, TWh','Cost range¹, US$bn'],rows.map(i=>[i.name,i.growth+'%',i.netTWh,i.lowTWh+'–'+i.highTWh,i.illustrativeNewDistributedCapexLowUSDbn+'–'+i.illustrativeNewDistributedCapexHighUSDbn]))+'<p class="pl-source">¹ Illustrative capital cost of additional distributed generation only. These ranges are sensitivities to model inputs.</p>'+grid(rows.map(i=>card('Assumptions',i.name,p(i.note),dl(Object.entries((d.scenarioAssumptions||[]).find(s=>s.name===i.name)||{}).filter(x=>!['name','note'].includes(x[0])).map(([k,v])=>[({growth:'Grid growth (%/yr)',physicalLoss:'Physical loss (%)',distributedGWPerYear:'Additional distributed capacity (GW/year)',distributedCF:'Distributed capacity factor (fraction)'})[k]||k,v])))))+'<a href="/reports/">Read the scenario methods and source tables</a>';
  });
 }else if(page==='media'){
  const episodes=d.episodes||[];drawControls(search('Find a programme')+field('Programme format',unique(episodes.map(i=>i.format)),'All formats'),()=>{
   const [q,f]=vals(), filtered=episodes.filter(i=>match([i.title,i.question,i.guest].join(' '),q)&&(!f||f===i.format));
   const briefs=filtered.map(i=>{
    let brief=dl([['Suggested guest category',i.guest],['Production notes',i.production],['Calendar',i.month]]);
    if(i.script)brief+=details('Host script','<p class="pl-prose">'+esc(i.script)+'</p>')+details('Questions and chapters',p((i.questions||[]).join(' • '))+p((i.chapters||[]).join(' · '))+p(i.notes));
    if(i.sources?.length)brief+='<p class="pl-source">'+i.sources.map(s=>'<a href="'+safeURL(s.url)+'">'+esc(s.title)+'</a>').join(' / ')+'</p>';
    return card(i.format+' · Planned',i.title,p(i.question),details('Production brief',brief));
   });out.innerHTML='<h2>In development</h2><p class="pl-count">'+filtered.length+' planned programmes</p>'+grid(briefs);
  });
 }else if(page==='library'){
  const generated=await load('catalogue');
  const originals=generated.records||[], known=new Set(originals.map(r=>r.url));
  const external=(d.sources||[]).filter(i=>!known.has(i.url)).map(i=>({title:i.title,organisation:i.organisation,url:i.url,date:i.date,topic:i.topic||'Sector evidence',type:i.type||'Source publication',geography:i.geography,description:i.method||i.limitations}));
  const all=[...originals,...external], topics=unique(all.map(i=>i.topic)), orgs=unique(all.map(i=>i.organisation)), dates=unique(all.map(i=>String(i.date||'').match(/(?:19|20)\d{2}/)?.[0])).reverse(), areas=unique(all.map(i=>i.geography)), types=unique(all.map(i=>i.type));
  drawControls(search('Find evidence')+field('Topic',topics,'All topics')+field('Publisher',orgs,'All publishers')+field('Year',dates,'All years')+field('Coverage',areas,'All areas')+field('Document type',types,'All types'),()=>{
   const [q,t,o,y,a,ty]=vals();const items=all.filter(i=>match([i.title,i.description,i.topic,i.organisation,i.geography].join(' '),q)&&(!t||t===i.topic)&&(!o||o===i.organisation)&&(!y||String(i.date).includes(y))&&(!a||i.geography===a)&&(!ty||i.type===ty));
   out.innerHTML='<p class="pl-count" role="status">'+items.length+' records</p>'+grid(items.map(i=>card(i.type+' · '+i.topic,i.title,p(i.description),'<p class="pl-source">'+esc(i.organisation)+' · '+esc(i.date||'Date not specified')+' · '+esc(i.geography)+'</p><a href="'+safeURL(i.url)+'">'+(i.url.startsWith('/')?'Open document':'Visit original source')+'</a>')));
  });
 }
 out.setAttribute('aria-busy','false');
 }catch(err){out.setAttribute('aria-busy','false');out.innerHTML='<p class="pl-note">This edition could not be loaded. <a href="/reports/">Open the lightweight research editions</a> or reload this page.</p>'}
})();
