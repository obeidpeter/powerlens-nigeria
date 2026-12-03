const $ = id => document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
const url = new URL(location.href);
const comparisonPage = $('atlas').dataset.atlasView === 'compare';
const palette = comparisonPage
  ? ['#15273a','#183749','#155062','#166c79','#208894']
  : ['#cfe4d3','#9fcbb2','#72b091','#488b75','#24644f'];
const binary = comparisonPage ? ['#192e40','#247987'] : ['#e5e6dc','#326d59'];
const marketColors = comparisonPage ? ['#208894','#bc8853'] : ['#32735d','#e2a769'];
const missing = 'url(#missing-hatch)';
const percent = [0,20,40,60,80];
const layers = {
  member:{label:'People with household electricity',period:'2021 MICS',key:'member_access_pct',source:'mics',limits:percent,unit:'%',note:'Weighted share of household members with access. Borno’s results cover seven LGAs and are shown only in its profile.'},
  grid:{label:'Households on the grid',period:'2021 MICS',key:'hh_grid_pct',source:'mics',limits:percent,unit:'%',note:'Share of households reporting an interconnected grid connection. A connection can coexist with long outages.'},
  offgrid:{label:'Households reporting off-grid electricity',period:'2021 MICS',key:'hh_offgrid_pct',source:'mics',limits:[0,3,6,10,20],unit:'%',note:'Share of households that reported off-grid electricity in the survey’s mutually exclusive categories.'},
  pilot:{label:'Homes with a national grid connection',period:'2024 NBS · 9 states',key:'pilot_grid_pct',source:'pilot',limits:percent,unit:'%',note:'Nine-state survey of dwellings. Hatching marks states outside the sample. This is a separate survey from MICS.'},
  receipt:{label:'Connected homes receiving any power',period:'2024 NBS · 9 states',key:'pilot_supply_pct',source:'pilot',limits:[0,60,75,85,95],unit:'%',note:'Any electricity received in the previous 30 days among connected households. One brief period of supply can qualify.'},
  billing:{label:'Homes on estimated billing',period:'2024 NBS · 9 states',key:'pilot_estimated_billing_pct',source:'pilot',limits:[0,60,75,85,95],unit:'%',note:'Share of supplied survey households reporting estimated billing. A household billing response and a DisCo customer count use different denominators.'},
  pv:{label:'Solar electricity potential',period:'1994–2018 model',key:'pvout_year',source:'solar',limits:[0,1350,1450,1550,1650],unit:'kWh/kWp/yr',note:'Modelled annual electricity from one kWp of optimally tilted PV, averaged over the state. A site’s shading, design and losses can change its yield.'},
  density:{label:'Historical population density',period:'2006 census',key:'census_density',source:'census',limits:[0,75,150,300,600],unit:'people/km²',note:'Census population divided by full-resolution administrative polygon area. This is a historical baseline.'},
  built:{label:'Built-up share of settlement land',period:'GRID3 · Aug 2026',key:'land_built_pct',source:'settlements',limits:percent,unit:'%',note:'Share of mapped settlement-block area classed as built-up. Denominator excludes unclassified land and cross-border blocks. CIESIN / GRID3, adapted under CC BY-SA 4.0.'},
  hamlet:{label:'Hamlet share of settlement land',period:'GRID3 · Aug 2026',key:'land_hamlet_pct',source:'settlements',limits:[0,10,20,30,40],unit:'%',note:'Share of mapped settlement-block area classified as hamlets. It describes settlement morphology, not the share of people living rurally. CIESIN / GRID3, adapted under CC BY-SA 4.0.'},
  gas:{label:'Gas-fired generation',period:'December 2024 · selected plants',source:'generation',note:'Highlights states hosting a selected grid-connected gas plant in NERC’s annual inventory. Nameplate capacity is a plant rating, irrespective of which state uses the electricity.'},
  hydro:{label:'Hydroelectric generation',period:'December 2024 · selected plants',source:'generation',note:'States hosting hydro plants in the reviewed NERC table. See each profile for plant names and historical installed capacities.'},
  solar:{label:'Public-institution solar projects',period:'EEP II / DARES',source:'eep',note:'Highlights selected programme jurisdictions. A selected institution can still be awaiting installation.'},
  mini:{label:'Community mini-grid projects',period:'2019–26 · selected records',source:'nep-nasarawa',note:'Selected commissioning events, grant agreements and assessment visits. See each state’s dated record before interpreting its status.'},
  wind:{label:'Other generation · wind projects',period:'2024 government report',source:'wind',note:'Highlights a documented wind rehabilitation proposal. Check the project milestone before interpreting delivery.'},
  line:{label:'Transmission investment areas',period:'2022–23 project documents',source:'jica',note:'Broad footprints of published line-investment projects. Status refers to the dated financing or resettlement milestone.'},
  station:{label:'Substation upgrade areas',period:'2024 project review',source:'stations',note:'States with clearly identified commissioning entries in the reviewed World Bank project table. This layer covers selected projects, not the entire network.'},
  pipeline:{label:'Gas-supply development areas',period:'AKK project · EIA',source:'gas',note:'Participating jurisdictions named in the public environmental assessment. The footprint provides historical project context.'},
  hub:{label:'Industrial development areas',period:'JICA · 2022',source:'jica',note:'Selected industrial hub jurisdictions identified in JICA’s project documents. State shading carries no implication about the industrial share of electricity use.'},
  disco:{label:'Distribution company coverage',period:'2024–26 source records',source:'distribution',note:'Select a company to see states containing any part of its documented area. Several operators can overlap a state. Confirm a street’s provider separately.'},
  market:{label:'State market transitions',period:'Dated NERC milestones',source:'q2transfer',note:'A confirmed transition and a transfer order are different milestones. Empty records represent gaps in this review.'},
  terrain:{label:'Regional terrain relief',period:'ETOPO1 · 2009',source:'terrain',note:'Sampled terrain elevation at 0.25° spacing. Select 3D to explore the terrain surface and rotate the view. Vertical relief is exaggerated; the coarse grid cannot support local siting.'},
  night:{label:'Satellite night lights',period:'NASA imagery',source:'night',note:'Choose a year to explore NASA’s grayscale night-light composite. Gas flaring, urban lighting and image processing affect brightness. It cannot measure a household’s access or outages.'}
};
const layerGroups = [
  ['Who has electricity?', ['member','grid','offgrid','pilot','receipt','billing']],
  ['Which projects are documented?', ['gas','hydro','solar','mini','wind','line','station','pipeline','hub']],
  ['Who distributes and regulates power?', ['disco','market']],
  ['What does the geography show?', ['pv','density','built','hamlet','terrain','night']]
];
let dataset, states, sources, shapes, byId, selected, peer, layer, compared, disco;
let comparisonPinned = false;
let terrain=null, terrainRequest=null;
let view3d=false, angle=0, zoom=1, pan=[0,0], selectionSeq=0;
const cache=new Map(); let localShapes=[], drag=null, suppressClickUntil=0;
const el=(name,content,cls) => {const n=document.createElement(name);if(content!==undefined)n.textContent=content;if(cls)n.className=cls;return n;};
const tag=(name,attrs={}) => {const n=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const link=(text,href) => {const a=el('a',text);a.href=href;return a;};
function sourceLink(id,label) {const src=sources.get(id);return link(label||src.organisation,src.url);}
function line(parent,text,id){const p=el('p',text);if(id){p.append(' ',sourceLink(id));}parent.append(p);return p;}
function options(select,items){select.replaceChildren(...items.map(([key,label])=>{const o=el('option',label);o.value=key;return o;}));}
function name(s){return s.id==='fct'?'FCT · Abuja':s.name;}
const num=(value,digits=0)=>Number(value).toLocaleString('en-NG',{maximumFractionDigits:digits,minimumFractionDigits:digits});
function value(s,l=layer){
  const def=layers[l];
  if(def.key) return s.partial&&def.source==='mics'?null:s[def.key];
  if(l==='gas'||l==='hydro') return s.selected_plants.some(p=>p.fuel===l);
  if(l==='disco') return s.distributors.includes(disco);
  if(l==='market') return s.transfer?.status||null;
  if(l==='night') return null;
  return s.projects.some(p=>p.layer===l);
}
function bin(v,limits){for(let i=limits.length-1;i>=0;i--)if(v>=limits[i])return i;return 0;}
function fill(s){const v=value(s);if(layer==='night'||layer==='terrain')return 'transparent';if(v===null||v===undefined)return missing;
  if(layer==='market') return marketColors[v==='Transition confirmed'?0:1];
  return layers[layer].limits?palette[bin(v,layers[layer].limits)]:binary[Number(v)];}
function height(s){if(!view3d)return 0;const v=value(s);if(v===null||v===undefined)return 2;
  const d=layers[layer];if(d.key){const max=Math.max(...states.map(x=>value(x)||0));return max?55*v/max:0;}
  if(layer==='market')return v==='Transition confirmed'?49:24;return v?46:3;}
const mapPoint=([lon,lat])=>[(lon-2)*48+18,(14.3-lat)*46+14];
function projected(p,elevation=0){const [x,y]=mapPoint(p); if(!view3d)return [x,y];
  const a=angle*Math.PI/180,dx=x-336,dy=y-260;
  return [336+dx*Math.cos(a)-dy*Math.sin(a),280+(dx*Math.sin(a)+dy*Math.cos(a))*.70-elevation];}
const coord=p=>p.map(x=>x.toFixed(1)).join(',');
function rings(geom){return geom.type==='Polygon'?geom.coordinates:geom.coordinates.flat();}
function outline(g,z=0){return rings(g).map(r=>'M'+r.map(p=>coord(projected(p,z))).join('L')+'Z').join(' ');}
function terrainHeight(lon,lat){
  if(!terrain)return 0;
  const x=clamp((lon-terrain.west)/terrain.step,0,terrain.cols-1.001),y=clamp((lat-terrain.south)/terrain.step,0,terrain.rows-1.001);
  const i=Math.floor(x),j=Math.floor(y),dx=x-i,dy=y-j,offset=j*terrain.cols+i;
  const a=terrain.altitude;return Math.max(0,(1-dy)*((1-dx)*a[offset]+dx*a[offset+1])+dy*((1-dx)*a[offset+terrain.cols]+dx*a[offset+terrain.cols+1]));
}
function terrainOutline(g){
  return rings(g).map(r=>'M'+r.map(p=>coord(projected(p,.023*terrainHeight(...p)))).join('L')+'Z').join(' ');
}
function drawTerrain(vp){
  const clip=tag('clipPath',{id:'relief-domain'});clip.append(tag('path',{d:shapes.features.map(f=>terrainOutline(f.geometry)).join(' '),'clip-rule':'nonzero'}));vp.append(clip);
  const mesh=tag('g',{'clip-path':'url(#relief-domain)','pointer-events':'none'});vp.append(mesh);
  const shades=['#dbe9d0','#b8d3a5','#87b18f','#5e927d','#376e67'];
  const bins=[0,200,400,800,1200];
  const points=terrain.altitude.map((v,i)=>coord(projected([terrain.west+(i%terrain.cols)*terrain.step,terrain.south+Math.floor(i/terrain.cols)*terrain.step],Math.max(0,v)*.023)));
  const paths=shades.map(()=>[]);
  for(let j=0;j<terrain.rows-1;j++)for(let i=0;i<terrain.cols-1;i++){
    const k=j*terrain.cols+i,n=k+terrain.cols;
    for(const triangle of [[k,k+1,n],[k+1,n+1,n]]){
      const v=triangle.reduce((sum,m)=>sum+Math.max(0,terrain.altitude[m]),0)/3;
      paths[bin(v,bins)].push('M'+triangle.map(m=>points[m]).join('L')+'Z');}}
  paths.forEach((a,i)=>mesh.append(tag('path',{d:a.join(''),fill:shades[i],stroke:shades[i],'stroke-width':.4})));
}
function loadTerrain(){
  if(terrain||terrainRequest)return;
  terrainRequest=fetch('/data/atlas-terrain.json').then(r=>{if(!r.ok)throw Error('terrain');return r.json();}).then(d=>{terrain=d;if(layer==='terrain')drawMap();}).catch(()=>{if(layer==='terrain'){
    $('layer-note').append(' The terrain file could not be loaded. Switch layers and return to retry.');notice('Terrain file unavailable.');}}).finally(()=>{terrainRequest=null;});
}
function sides(g,h){return rings(g).map(r=>{const segments=[];for(let i=1;i<r.length;i++){const a=projected(r[i-1]),b=projected(r[i]);segments.push('M'+coord(a)+'L'+coord(b)+'l0,'+-h+'L'+coord([a[0],a[1]-h])+'Z');}return segments.join('');}).join('');}
function applyView(){const w=675/zoom,h=520/zoom;$('map').setAttribute('viewBox',[337.5+pan[0]-w/2,260+pan[1]-h/2,w,h].join(' '));}
function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v));}
function drawCoordinates(vp) {
  const grid=tag('g', {class:'atlas-coordinate-grid', 'aria-hidden':'true','pointer-events':'none'});
  for (let lon=4; lon<=14; lon+=2) {
    const [x]=mapPoint([lon,14]);
    grid.append(tag('line',{x1:x,y1:26,x2:x,y2:497}));
    const label=tag('text',{x,y:18,'text-anchor':'middle'});
    label.textContent=lon+'°E';
    grid.append(label);
  }
  for (let lat=4; lat<=14; lat+=2) {
    const [,y]=mapPoint([4,lat]);
    grid.append(tag('line',{x1:38,y1:y,x2:637,y2:y}));
    const label=tag('text',{x:6,y:y+3});
    label.textContent=lat+'°N';
    grid.append(label);
  }
  vp.append(grid);
}

// Place each label inside its largest polygon, using a horizontal interior segment.
const anchors=new Map();
function stateAnchor(feature) {
  const id=feature.properties.id;
  if(anchors.has(id))return anchors.get(id);
  const area=ring=>Math.abs(ring.slice(1).reduce((sum,p,i)=>sum+ring[i][0]*p[1]-p[0]*ring[i][1],0));
  const polygons=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;
  const ring=polygons.map(poly=>poly[0]).sort((a,b)=>area(b)-area(a))[0];
  const latitudes=ring.map(p=>p[1]);
  const lat=(Math.min(...latitudes)+Math.max(...latitudes))/2;
  const crossings=[];
  for(let i=1;i<ring.length;i++) {
    const [x1,y1]=ring[i-1], [x2,y2]=ring[i];
    if((y1>lat)!==(y2>lat))crossings.push(x1+(lat-y1)*(x2-x1)/(y2-y1));
  }
  crossings.sort((a,b)=>a-b);
  let width=-1, lon=ring[0][0];
  for(let i=1;i<crossings.length;i+=2) {
    const span=crossings[i]-crossings[i-1];
    if(span>width){width=span;lon=(crossings[i]+crossings[i-1])/2;}
  }
  anchors.set(id,[lon,lat]);
  return [lon,lat];
}

function drawPairMarkers(vp) {
  const markers=tag('g', {class:'atlas-state-markers','aria-hidden':'true','pointer-events':'none'});
  const boxes=[];
  for(const id of [selected,peer]) {
    const state=byId.get(id),feature=shapes.features.find(f=>f.properties.id===id);
    const [x,y]=mapPoint(stateAnchor(feature));
    const label=name(state),w=Math.max(52,label.length*7+20),h=24;
    const slots=[[x+15,y-32],[x+15,y+10],[x-w-15,y-32],[x-w-15,y+10]];
    const [left,top]=slots.find(([left,top])=>left>0&&left+w<675&&top>0&&top+h<520&&
      boxes.every(b=>left>b.x+b.w+2||left+w+2<b.x||top>b.y+b.h+2||top+h+2<b.y))||slots[0];
    boxes.push({x:left,y:top,w,h});
    const group=tag('g', {class:id===selected?'primary-marker':'peer-marker'});
    group.append(tag('line',{x1:x,y1:y,x2:left>x?left:left+w,y2:top+h/2}),
      tag('circle',{cx:x,cy:y,r:3.7}),tag('rect',{x:left,y:top,width:w,height:h,rx:3}));
    const text=tag('text',{x:left+w/2,y:top+16,'text-anchor':'middle'});
    text.textContent=label;
    group.append(text);
    markers.append(group);
  }
  vp.append(markers);
}
function mapKey(event, state) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    choose(state.id);
    $('viewport').querySelector('[data-state="' + state.id + '"] [role="button"]').focus();
    return;
  }
  const step = {ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1}[event.key];
  if (!step && event.key !== 'Home' && event.key !== 'End') return;
  event.preventDefault();
  event.stopPropagation();
  const current = states.indexOf(state);
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? states.length-1 :
    (current + step + states.length) % states.length;
  const target = $('viewport').querySelector('[data-state="' + states[next].id + '"] [role="button"]');
  $('viewport').querySelector('[tabindex="0"]').setAttribute('tabindex', '-1');
  target.setAttribute('tabindex', '0');
  target.focus();
}
function drawMap(){
  const vp=$('viewport');
  const focusedState = vp.contains(document.activeElement) ? document.activeElement.closest('[data-state]')?.dataset.state : null;
  vp.replaceChildren();
  if(comparisonPage&&!view3d)drawCoordinates(vp);
  if(layer==='terrain'){if(terrain)drawTerrain(vp);else loadTerrain();}
  if(layer==='night'){const b=dataset.night_extent;const [x,y]=mapPoint([b[0],b[3]]),[ex,ey]=mapPoint([b[2],b[1]]);const image=tag('image',{href:'/data/atlas-night-'+$('night-year').value+'.png',x,y,width:ex-x,height:ey-y,preserveAspectRatio:'none'});vp.append(image);}
  const ordered=shapes.features.map(f=>{const s=byId.get(f.properties.id);const r=rings(f.geometry)[0];const center=r[Math.floor(r.length/2)];return {f,s,sort:projected(center)[1]};});
  if(view3d)ordered.sort((a,b)=>a.sort-b.sort);
  for(const {f,s} of ordered){const z=height(s),g=tag('g');g.dataset.state=s.id;
    if(view3d&&layer!=='terrain')g.append(tag('path',{d:sides(f.geometry,z),fill:comparisonPage?'#253f50':'#72897e',stroke:'none','pointer-events':'none'}));
    const label=comparisonPage?'Select '+name(s)+' for comparison':'Select '+name(s)+' to read its evidence';
    const shape=tag('path',{d:layer==='terrain'?terrainOutline(f.geometry):outline(f.geometry,z),fill:fill(s),class:'map-state'+(s.id===selected?' selected':s.id===peer?' peer':''),'fill-rule':'evenodd',tabindex:s.id===(focusedState||selected)?'0':'-1',role:'button','aria-label':label,'aria-pressed':s.id===selected});
    if(layer==='terrain'&&s.id!==selected&&s.id!==peer)shape.style.stroke='#617c69';
    if(layer==='night'&&s.id!==selected&&s.id!==peer)shape.style.stroke='#a7c4b5';
    const title=tag('title');title.textContent=name(s);shape.append(title);g.append(shape);
    shape.addEventListener('click',()=>{if(performance.now()>=suppressClickUntil)choose(s.id);});
    shape.addEventListener('keydown',event=>mapKey(event,s));
    vp.append(g);}
  if(comparisonPage&&!view3d&&layer==='member'){
    // The image spans 2–15°E and 4–14°N in the map's geographic projection.
    const [x,y]=mapPoint([2,14]);
    vp.append(tag('image',{href:'/data/atlas-relief-wash.webp',x,y,width:624,height:460,
      preserveAspectRatio:'none','pointer-events':'none','aria-hidden':'true'}));
  }
  if(!view3d&&$('lga').checked)for(const f of localShapes){const p=tag('path',{d:outline(f.geometry),fill:'none',stroke:layer==='night'?'#e3c8a1':comparisonPage?'#9db7c8':'#314e46','stroke-width':.72,'vector-effect':'non-scaling-stroke','pointer-events':'none'});vp.append(p);}
  if(comparisonPage&&!view3d)drawPairMarkers(vp);
  applyView();
  if(focusedState)vp.querySelector('[data-state="'+focusedState+'"] [role="button"]')?.focus({preventScroll:true});
}
function legend(){
  const d=layers[layer];$('map-title').textContent=d.label;$('map-period').textContent=layer==='night'?'NASA · '+$('night-year').value:d.period;
  const l=$('legend');l.replaceChildren();let items=[];
  if(d.limits)items=d.limits.map((v,i)=>[palette[i],i===0&&layer==='pv'?'Below '+num(d.limits[1]):d.limits[i+1]!==undefined?num(v)+'–<'+num(d.limits[i+1]):num(v)+'+']);
  else if(layer==='terrain')items=[['#dbe9d0','Below 200 m'],['#b8d3a5','200–<400 m'],['#87b18f','400–<800 m'],['#5e927d','800–<1,200 m'],['#376e67','1,200+ m']];
  else if(layer==='market')items=[[marketColors[0],'Transition confirmed'],[marketColors[1],'Order published'],[missing,'Status unverified']];
  else if(layer!=='night')items=[[binary[1],layer==='disco'?'State overlap':'Documented here'],[binary[0],'No entry in reviewed source']];
  if(d.key&&states.some(s=>value(s)==null))items.push([missing,'Limited / unavailable']);
  items.forEach(([color,t])=>{const span=el('span'),i=el('i');if(color===missing)i.className='atlas-hatch';else i.style.background=color;span.append(i,t+(d.unit&&color!==missing?(d.unit==='%'?'%':' '+d.unit):''));l.append(span);});
  const projectSources=[...new Set(states.flatMap(s=>s.projects.filter(p=>p.layer===layer).map(p=>p.source)))];
  const note=$('layer-note');note.replaceChildren(document.createTextNode(d.note+' '));
  if(projectSources.length>1){
    for(const [i,id] of projectSources.entries()){if(i)note.append(' · ');note.append(sourceLink(id,sources.get(id).title));}
  }else{note.append(sourceLink(projectSources[0]||d.source,'Source'));}
  if(comparisonPage&&!view3d&&layer==='member')note.append(' Background relief: ',sourceLink('terrain','NOAA ETOPO1'),'.');
  if(view3d&&layer!=='terrain')$('layer-note').append(' Height represents the selected indicator within this layer. It does not represent elevation.');
}
function selectedEvidence(s){
  const d=layers[layer];
  const block=el('section',undefined,'atlas-evidence');block.setAttribute('aria-label','Evidence for selected map layer');
  block.append(el('h3',d.label));
  let summary;
  if(d.key){
    const v=s[d.key],metric=el('div',undefined,'atlas-metric');
    const displayed=v==null?'Unavailable':num(v,d.unit==='%'||layer==='density'?1:0)+(d.unit==='%'?'%':'');
    const scope=s.partial&&d.source==='mics'?' · seven LGAs in Borno':'';
    metric.append(el('b',displayed),el('span',(d.unit==='%'?'':d.unit+' · ')+d.period+scope));
    summary=v==null?(d.source==='pilot'?'Outside survey':'Unavailable'):
      displayed+(d.unit==='%'?'':' '+d.unit)+' · '+d.period+scope;
    block.append(metric);
    if(v==null)line(block,d.source==='pilot'?'This state was outside the nine-state 2024 survey.':'The selected indicator is unavailable in this edition.',d.source);
    else {line(block,d.note,d.source);}
  }else if(layer==='disco'){
    block.append(el('strong',disco,'atlas-finding'));
    summary=disco+(s.distributors.includes(disco)?' · area overlap':' · no recorded overlap');
    line(block,(s.distributors.includes(disco)?'The reviewed operating area includes part of ':'The reviewed operating area does not include ')+name(s)+'.',d.source);
    line(block,'Recorded operators in this state: '+s.distributors.join(', ')+'. The records cover 2024–26. Check the provider serving a particular address separately.');
  }else if(layer==='market'){
    const m=s.transfer;
    summary=m?m.status:'Milestone unverified';
    block.append(el('strong',summary,'atlas-finding'));
    line(block,m?'Latest reviewed milestone for '+name(s)+' · '+m.date+'.':'The reviewed records do not establish this state’s latest transfer milestone.',m?.source||d.source);
  }else if(layer==='gas'||layer==='hydro'){
    const plants=s.selected_plants.filter(p=>p.fuel===layer);
    summary=plants.length?'Selected plants in the 2024 register':'No reviewed state entry';
    block.append(el('strong',summary,'atlas-finding'));
    line(block,plants.length?plants.map(p=>p.name+' ('+num(p.mw)+' MW)').join(', ')+'. December 2024 nameplate ratings. State-level dispatch and supply hours remain unverified.':d.period+'. This selection does not establish a statewide plant count.',d.source);
  }else if(layer==='night'||layer==='terrain'){
    summary=layer==='night'?'Night-light image · '+$('night-year').value:d.period;
    block.append(el('strong',summary,'atlas-finding'));
    line(block,d.note,d.source);
    line(block,'This edition provides a visual overlay for '+name(s)+'. A state-level measured value for this layer is unavailable.');
  }else{
    const entries=s.projects.filter(p=>p.layer===layer);
    if(entries.length){
      summary=entries.length === 1 ? entries[0].status : entries.length+' separate project records';
      for(const p of entries){
        block.append(el('strong',p.status,'atlas-finding'));
        line(block,p.title+' · '+p.period+'.'+(p.award_scope?' '+p.award_scope:''),p.source);
        if(p.award_scope)line(block,'Commissioning date and hours of service are unverified in this announcement.');
      }
    }else{
      summary='No reviewed state entry';
      block.append(el('strong',summary,'atlas-finding'));
      line(block,'The selected sources for '+d.period+' contain no matching entry for '+name(s)+'. Coverage is incomplete.',d.source);
    }
  }
  if (s.id === 'bayelsa' && layer === 'mini') {
    block.append(link('Trace the multi-state award in PowerLens Monitor', '/bayelsa-grant.html'));
    block.append(link('Examine the grant milestones in 3D', '/stories/grant.html'));
  }
  return {block,summary};
}
function preview(){
  const s=byId.get(selected);
  if(comparisonPage){
    const columns=[s,byId.get(peer)].map(state=>{
      const article=el('article');
      const mapLink=link('Explore '+name(state)+' on the map','/atlas.html#national-map');
      mapLink.dataset.atlasLink='explore';
      mapLink.dataset.atlasState=state.id;
      article.append(el('h2',name(state)),selectedEvidence(state).block,mapLink);
      return article;
    });
    $('layer-pair-evidence').replaceChildren(...columns);
    $('selection-summary').textContent='Read '+layers[layer].label.toLowerCase()+' for both states';
    return;
  }
  const box=$('profile');box.replaceChildren();box.append(el('div',s.zone+' · '+s.lga_count+' '+(s.id==='fct'?'area councils':'LGAs'),'atlas-meta'),el('h2',name(s)));
  const {block,summary}=selectedEvidence(s);
  box.append(block);
  const compact=$('selection-summary');
  compact.replaceChildren(el('strong',name(s)),' · '+summary);
  compact.setAttribute('aria-label','Read state evidence: '+compact.textContent);
  if(s.partial)line(box,'Borno’s 2021 household survey covered seven LGAs. The displayed MICS values describe that sample. Whole-state comparisons omit them.','mics').className='atlas-warning';
  box.append(el('h3','People and households'));
  line(box,'In 2021, '+num(s.hh_grid_pct,1)+'% of surveyed households reported a grid connection and '+num(s.hh_offgrid_pct,1)+'% reported off-grid electricity.','mics');
  line(box,'The 2006 census counted '+num(s.census_people)+' residents.','census');
  box.append(el('h3','Distribution and regulation'));line(box,s.distributors.join(' · ')+'. These are documented operating-area overlaps.','distribution');
  if(s.transfer)line(box,s.transfer.status+' · '+s.transfer.date+'.',s.transfer.source);
  else line(box,'A completed transfer has yet to be verified in the source records reviewed for this profile.');
  const details=el('details');details.append(el('summary','Infrastructure and planning'));line(details,'Modelled solar yield averages '+num(s.pvout_year)+' kWh per installed kWp per year across valid land cells.','solar');
  if(s.selected_plants.length)line(details,'Selected grid-connected plants in December 2024 include '+s.selected_plants.map(p=>p.name+' ('+num(p.mw)+' MW)').join(', ')+'. These are historical nameplate ratings.','generation');
  for(const p of s.projects)line(details,p.title+' · '+p.status+' · '+p.period+'.'+(p.award_scope?' '+p.award_scope:''),p.source);
  box.append(details);
  const compareLink=link('Compare '+name(s)+' with another state','/atlas-compare.html');
  compareLink.dataset.atlasLink='compare';
  const more=el('p');more.append(link('Read full state profile','/states/'+s.id+'.html'), ' · ', link('Check indicator coverage','/states/'+s.id+'.html#coverage'));box.append(more,compareLink);
}
function updateURL(){
  url.hash=location.hash;
  const query=url.searchParams;
  query.set('state',selected);query.set('layer',layer);
  const measure=$('finding-indicator');
  if(comparisonPage&&measure&&!measure.disabled){
    if(measure.value==='member')query.delete('finding');
    else query.set('finding',measure.value);
  }
  if(comparisonPage)query.set('peer',peer);
  else query.delete('peer');
  if(comparisonPage&&comparisonPinned) query.set('compare',compared.join(','));
  else query.delete('compare');
  for(const [key,v] of [
    ['disco',layer==='disco'||disco!=='Abuja DisCo'?disco:null],
    ['year',layer==='night'||$('night-year').value==='2012'?$('night-year').value:null],
    ['view',view3d?'3d':null],['rotation',angle||null],['lga',$('lga').checked?'1':null],
    ['zoom',zoom!==1?zoom.toFixed(4):null],['pan',pan.some(n=>n!==0)?pan.map(n=>n.toFixed(3)).join(','):null]
  ]){if(v==null)query.delete(key);else query.set(key,v);}
  // A map shared on its own only needs its geography and display settings.
  const shareURL=new URL(url);
  if (!comparisonPage) shareURL.hash='#national-map';
  shareURL.searchParams.delete('against');
  shareURL.searchParams.delete('table');
  if($('share-view').href!==shareURL.href)$('copy-feedback').textContent='';
  $('share-view').href=shareURL.href;
  if(location.href!==url.href)history.replaceState(null,'',url);
  document.dispatchEvent(new CustomEvent('powerlens-atlas-links', {
    detail:{state:selected, peer:comparisonPage ? peer : query.get('against')}
  }));
}
async function localBounds(){
  const seq=++selectionSeq,id=selected;localShapes=[];
  drawMap();
  if(view3d||!$('lga').checked)return;
  try{if(!cache.has(id)){const r=await fetch('/data/atlas-lga/'+id+'.geojson');if(!r.ok)throw new Error('download');cache.set(id,await r.json());}
    if(seq!==selectionSeq)return;localShapes=cache.get(id).features;drawMap();}
  catch{if(seq===selectionSeq){$('lga').checked=false;drawMap();updateURL();notice('Local boundaries could not load. Select the layer to retry.');}}
}
function notice(msg){$('atlas-status').textContent=msg;}
function choose(id){
  if(!byId.has(id))return;
  if(comparisonPage&&id===peer)peer=selected;
  if(!comparisonPage&&id===url.searchParams.get('against'))url.searchParams.set('against',selected);
  selected=id;
  $('state').value=id;
  if(!comparisonPage)document.dispatchEvent(new CustomEvent('powerlens-atlas-place',{detail:id}));
  if(comparisonPage)refreshComparison();
  preview();
  localBounds();
  updateURL();
  notice(comparisonPage?'Comparing '+name(byId.get(selected))+' and '+name(byId.get(peer))+'.':name(byId.get(id))+' profile selected.');
}
function controls(){
  const d=layers[layer];$('disco-control').hidden=layer!=='disco';$('year-control').hidden=layer!=='night';
  if(layer==='night')view3d=false;
  $('flat').setAttribute('aria-pressed',!view3d);$('raised').setAttribute('aria-pressed',view3d);$('raised').disabled=layer==='night';
  $('rotation-control').hidden=!view3d;$('lga').disabled=view3d;if(view3d)$('lga').checked=false;
  legend();preview();localBounds();updateURL();
}
const measures=[
 ['People with household electricity · MICS 2021','member_access_pct','%',true],['Grid-connected households · MICS 2021','hh_grid_pct','%',true],['Off-grid households · MICS 2021','hh_offgrid_pct','%',true],['Census residents · 2006','census_people','',false],['Population density · 2006','census_density',' people/km²',false],['Annual modelled PV yield · 1994–2018','pvout_year',' kWh/kWp',false],['Connected dwellings · 2024 nine-state survey','pilot_grid_pct','%',false],['Any supply in previous 30 days among connected homes · 2024','pilot_supply_pct','%',false],['Built-up share of mapped settlement land · GRID3 2026','land_built_pct','%',false],['Operating-area overlaps · NERC 2024–26','distributors','',false],['Latest reviewed state-market milestone','transfer','',false]];
function compare(){
  const list=$('compared');
  list.replaceChildren();
  for(const id of compared){
    const label=name(byId.get(id));
    const button=el('button',label+' ×');
    button.type='button';
    button.setAttribute('aria-label','Remove '+label);
    button.disabled=compared.length===1;
    button.onclick=()=>{
      compared=compared.filter(state=>state!==id);
      comparisonPinned=compared.length!==2||compared[0]!==selected||compared[1]!==peer;
      compare();
      updateURL();
      $('comparison-state').focus();
    };
    list.append(button);
  }
  const available=states.filter(s=>!compared.includes(s.id));
  options($('comparison-state'),[['','Choose another state'],...available.map(s=>[s.id,name(s)])]);
  $('comparison-state').disabled=compared.length>=4;
  $('add-state').disabled=true;
  const restart=$('restart-comparison');
  restart.hidden=!comparisonPinned;
  restart.textContent='Use '+name(byId.get(selected))+' and '+name(byId.get(peer));
  const table=el('table'),thead=el('thead'),tr=el('tr');
  table.setAttribute('aria-label','State indicators, periods and units');
  const indicatorHeading=el('th','Indicator');
  indicatorHeading.scope='col';
  tr.append(indicatorHeading);
  for(const id of compared){const th=el('th',name(byId.get(id)));th.scope='col';tr.append(th);}thead.append(tr);table.append(thead);const body=el('tbody');
  for(const [title,key,unit,mics] of measures){const row=el('tr'),h=el('th',title);h.scope='row';row.append(h);
    for(const id of compared){const s=byId.get(id),v=s[key];const td=el('td');
      if(mics&&s.partial)td.textContent='Partial · 7 LGAs';
      else if(v==null)td.textContent=key==='transfer'?'Status unverified':key.startsWith('pilot_')?'Outside survey':'Unavailable';
      else if(key==='distributors')td.textContent=v.join(', ');
      else if(key==='transfer')td.textContent=v.status+' · '+v.date;
      else {td.textContent=num(v,unit==='%'||key==='census_density'?1:0)+unit;
        if(unit==='%'){const bar=el('span',undefined,'atlas-bar');bar.setAttribute('aria-hidden','true');bar.style.width=v+'%';td.append(bar);}}
      row.append(td);}
    body.append(row);}table.append(body);$('comparison-table').replaceChildren(table);
}
function pairRow(parent, state, headline, description, href, linkText) {
  const row=el('div',undefined,'atlas-pair-row');
  row.append(el('strong',name(state)),el('b',headline));
  if(description)row.append(el('span',description));
  if(href)row.append(link(linkText,href));
  parent.append(row);
}
function renderPair() {
  const menu=$('pair-state');
  options(menu,states.filter(s=>s.id!==selected).map(s=>[s.id,name(s)]));
  menu.value=peer;
  const access=$('pair-access'),survey=$('pair-survey'),projects=$('pair-projects');
  for(const section of [access,survey,projects])section.replaceChildren();
  access.append(el('p','Share of people whose household reported having electricity.'));
  for(const id of [selected,peer]) {
    const state=byId.get(id),base='/states/'+id+'.html';
    const scope=state.partial?'Seven LGAs only. A statewide percentage is unavailable.':null;
    pairRow(access,state,state.partial?'Partial sample':num(state.member_access_pct,1)+'%',scope);
    const pilot=state.pilot_grid_pct==null?'Outside the 2024 NBS sample':'Included in the 2024 NBS sample';
    pairRow(survey,state,state.partial?'2021 MICS · seven LGAs':'2021 MICS · state covered',pilot,
      base+'#coverage','See indicator coverage');
    const count=state.projects.length+state.selected_plants.length;
    pairRow(projects,state,count+' reviewed '+(count===1?'record':'records'),count
      ?'Dated milestones and plant listings.':'No entry in the reviewed inventory.',
      base+'#projects','See project evidence');
  }
  access.append(sourceLink('mics','NBS / UNICEF survey'));
  survey.append(sourceLink('pilot','NBS residential energy survey'));
  projects.append(el('p','Counts refer to records. One project can appear at several stages.'));
  $('share-finding')?.dispatchEvent(new CustomEvent('atlas-pair', {
    detail:{states:[byId.get(selected),byId.get(peer)],layers,sources}
  }));
}
function refreshComparison(){
  if(!comparisonPinned)compared=[selected,peer];
  renderPair();
  compare();
}
function bindComparison(){
  $('finding-indicator')?.addEventListener('change',updateURL);
  $('pair-state').onchange=()=>{
    peer=$('pair-state').value;
    refreshComparison();preview();drawMap();updateURL();
    notice('Comparing '+name(byId.get(selected))+' and '+name(byId.get(peer))+'.');
  };
  $('comparison-state').onchange=()=>{
    $('add-state').disabled=!$('comparison-state').value||compared.length>=4;
  };
  $('add-state').onclick=()=>{
    const id=$('comparison-state').value;
    if(compared.length>=4||!byId.has(id)||compared.includes(id))return;
    comparisonPinned=true;
    compared.push(id);
    compare();
    updateURL();
    notice(name(byId.get(id))+' added to the comparison.');
    if($('comparison-state').disabled)$('restart-comparison').focus();
    else $('comparison-state').focus();
  };
  $('restart-comparison').onclick=()=>{
    comparisonPinned=false;
    compared=[selected,peer];
    compare();
    updateURL();
    $('comparison-state').focus();
    notice('Showing the two selected states.');
  };
}
function bind(){
  if(comparisonPage)bindComparison();
  $('state').onchange=()=>choose($('state').value);
  $('state-search').onsubmit=e=>{e.preventDefault();const q=$('state-query').value.trim().toLowerCase();
    const found=states.find(s=>s.name.toLowerCase()===q||s.id===q||(s.id==='fct'&&['abuja','fct · abuja','fct abuja'].includes(q)));
    if(found){$('state-query').setCustomValidity('');choose(found.id);$('state-query').value='';}
    else{$('state-query').setCustomValidity('Choose a state from the suggestions or type its full name.');$('state-query').reportValidity();}};
  $('state-query').oninput=()=>$('state-query').setCustomValidity('');
  $('layer').onchange=()=>{layer=$('layer').value;controls();};$('disco').onchange=()=>{disco=$('disco').value;controls();};$('lga').onchange=()=>{updateURL();localBounds();};
  $('night-year').onchange=controls;$('flat').onclick=()=>{view3d=false;controls();};$('raised').onclick=()=>{view3d=true;controls();};
  $('rotation').oninput=()=>{angle=+$('rotation').value;drawMap();};
  $('rotation').onchange=updateURL;
  const zoomBy=f=>{zoom=clamp(zoom*f,1,8);if(zoom===1)pan=[0,0];applyView();updateURL();};
  $('zoom-in').onclick=()=>zoomBy(1.4);$('zoom-out').onclick=()=>zoomBy(1/1.4);
  $('focus-state').onclick=()=>{const f=shapes.features.find(g=>g.properties.id===selected),pts=rings(f.geometry).flat().map(p=>projected(p,height(byId.get(selected))));
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    zoom=clamp(Math.min(540/(right-left),390/(bottom-top)),1,8);pan=[(right+left)/2-337.5,(top+bottom)/2-260];applyView();updateURL();};
  $('reset-map').onclick=()=>{zoom=1;pan=[0,0];angle=0;$('rotation').value=0;drawMap();updateURL();};
  $('copy-view').onclick=async()=>{
    try{await navigator.clipboard.writeText($('share-view').href);$('copy-feedback').textContent='Link copied.';}
    catch{$('copy-feedback').textContent='Use the link beside this button to open or copy the view.';$('share-view').focus();}
  };
  $('map').onkeydown=e=>{if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1.4);}else if(e.key==='-'){e.preventDefault();zoomBy(1/1.4);}else if(e.key.startsWith('Arrow')){e.preventDefault();const step=30/zoom;pan[0]=clamp(pan[0]+({ArrowLeft:-step,ArrowRight:step}[e.key]||0),-270,270);pan[1]=clamp(pan[1]+({ArrowUp:-step,ArrowDown:step}[e.key]||0),-210,210);applyView();updateURL();}};
  $('map').onpointerdown=e=>{if(e.button===0)drag={x:e.clientX,y:e.clientY,pan:[...pan],moved:false,pointer:e.pointerId};};
  $('map').onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>6&&!drag.moved){drag.moved=true;$('map').setPointerCapture(e.pointerId);$('map').classList.add('dragging');}
    if(drag.moved){const b=$('map').getBoundingClientRect();const scale=Math.min(b.width/675,b.height/520)*zoom;pan=[clamp(drag.pan[0]-dx/scale,-270,270),clamp(drag.pan[1]-dy/scale,-210,210)];applyView();}};
  const end=e=>{if(!drag)return;if(drag.moved){suppressClickUntil=performance.now()+200;updateURL();if($('map').hasPointerCapture(e.pointerId))$('map').releasePointerCapture(e.pointerId);}
    drag=null;$('map').classList.remove('dragging');};
  $('map').onpointerup=end;$('map').onpointercancel=end;$('map').onpointerleave=e=>{if(drag&&!drag.moved)end(e);};
}
function bindCompactTools(){
  if(!window.matchMedia)return;
  const query=window.matchMedia('(max-width: 770px)');
  const disclosure=$('compact-map-tools'),panel=disclosure.querySelector('.compact-tool-panel');
  // Move the existing controls so their settings, handlers and IDs survive a resize.
  const tools=[...document.querySelectorAll('[data-map-tool]')].map(control=>{
    const anchor=document.createComment('Original map control position');
    control.before(anchor);
    return {control,anchor};
  });
  const sharing=$('share-view').closest('.atlas-share');
  function arrange(){
    const focused=document.activeElement;
    if(query.matches&&tools.some(({control})=>control.contains(focused)))disclosure.open=true;
    if(!query.matches&&(focused===disclosure.querySelector('summary')||focused===$('selection-summary')))$('state').focus({preventScroll:true});
    const desktop=$('desktop-map-tools');
    if(desktop){
      if(!query.matches&&tools.some(({control,anchor})=>control.contains(focused)&&desktop.contains(anchor)))desktop.open=true;
      desktop.hidden=query.matches;
    }
    disclosure.hidden=!query.matches;
    $('selection-summary').hidden=!query.matches;
    for(const {control,anchor} of tools){
      if(query.matches)panel.append(control);
      else anchor.after(control);
    }
    if(query.matches)panel.append(sharing);
    if(tools.some(({control})=>control.contains(focused)))focused.focus({preventScroll:true});
  }
  arrange();
  query.addEventListener('change',arrange);
}
async function start(){
  const get=async path=>{const r=await fetch('/data/'+path);if(!r.ok)throw Error(path);return r.json();};
  let settlementData;
  [dataset,shapes,settlementData]=await Promise.all([get('atlas-states.json'),get('atlas-boundaries.geojson'),get('atlas-settlements.json').catch(()=>null)]);
  bindCompactTools();
  $('map').setAttribute('aria-label','Map of Nigeria. Use arrow keys on the map to pan, plus and minus to zoom. Tab once to the states. Use arrow keys to browse in alphabetical order, then Enter to select.');
  for(const s of dataset.states){
    const classes=settlementData?.states[s.id];
    const total=classes?Object.values(classes).reduce((a,v)=>a+v.area_km2,0):0;
    s.land_built_pct=total?100*classes['Built-up Area'].area_km2/total:null;
    s.land_hamlet_pct=total?100*classes.Hamlet.area_km2/total:null;
  }
  states=dataset.states;byId=new Map(states.map(s=>[s.id,s]));sources=new Map(dataset.sources.map(s=>[s.id,s]));
  url.search=location.search;
  const query=url.searchParams,ignored=[];
  function read(key,valid,fallback){
    if(!query.has(key))return fallback;
    const choice=query.get(key);
    if(valid(choice))return choice;
    ignored.push(key);return fallback;
  }
  function readList(key){
    const requested=query.has(key)?query.get(key).split(','):[];
    if(requested.some(id=>!byId.has(id))||new Set(requested).size>4)ignored.push('comparison states');
    return [...new Set(requested.filter(id=>byId.has(id)))].slice(0,4);
  }
  if(comparisonPage){
    compared=readList('compare');
    comparisonPinned=compared.length>0;
    selected=read('state',id=>byId.has(id),compared[0]||'lagos');
    const second=compared.find(id=>id!==selected)||(selected==='bayelsa'?'lagos':'bayelsa');
    peer=read('peer',id=>byId.has(id)&&id!==selected,second);
  }else{
    selected=read('state',id=>byId.has(id),'fct');
    if(!read('against',id=>byId.has(id)&&id!==selected,null))query.delete('against');
    const returnList=readList('table');
    if(returnList.length)query.set('table',returnList.join(','));
    else query.delete('table');
  }
  layer=read('layer',id=>Object.hasOwn(layers,id),'member');
  options($('atlas-names'),states.map(s=>[name(s),s.id==='fct'?'Abuja':s.name]));
  options($('state'),states.map(s=>[s.id,name(s)]));$('state').value=selected;
  $('layer').replaceChildren(...layerGroups.map(([label,ids])=>{
    const group=el('optgroup');group.label=label;
    for(const id of ids){const option=el('option',layers[id].label);option.value=id;group.append(option);}
    return group;
  }));$('layer').value=layer;
  const companies=[...new Set(states.flatMap(s=>s.distributors))].sort();
  disco=read('disco',company=>companies.includes(company),layer==='disco'?byId.get(selected).distributors[0]:'Abuja DisCo');
  options($('disco'),companies.map(x=>[x,x]));$('disco').value=disco;
  $('night-year').value=read('year',yr=>['2012','2016'].includes(yr),'2016');
  view3d=read('view',mode=>mode==='2d'||(mode==='3d'&&layer!=='night'),'2d')==='3d';
  $('lga').checked=read('lga',v=>v==='0'||(v==='1'&&!view3d),'0')==='1';
  const inBounds=(str,lo,hi)=>str.trim()!==''&&Number.isFinite(Number(str))&&Number(str)>=lo&&Number(str)<=hi;
  angle=Number(read('rotation',v=>inBounds(v,-70,70)&&Number(v)%5===0,'0'));$('rotation').value=angle;
  zoom=Number(read('zoom',v=>inBounds(v,1,8),'1'));
  pan=read('pan',v=>{const [x,y,...rest]=v.split(',');return y!==undefined&&!rest.length&&inBounds(x,-675,675)&&inBounds(y,-520,520);},'0,0').split(',').map(Number);
  if(ignored.length){
    $('link-notice').hidden=false;
    $('link-notice').textContent='Some saved map settings were unavailable ('+ignored.join(', ')+'). The controls show the current selection. Choose a supported value to share a new link.';
  }
  const srcList=el('ul');for(const src of dataset.sources){const li=el('li');li.append(link(src.title,src.url),document.createTextNode(' · '+src.period+'. '+src.limitations));srcList.append(li);}$('source-notes').replaceChildren(srcList);
  bind();
  if(!comparisonPage)document.dispatchEvent(new CustomEvent('powerlens-atlas-place',{detail:selected}));
  if(comparisonPage)refreshComparison();
  controls();
  if(comparisonPage&&location.hash==='#profile')$('profile').open=true;
  window.addEventListener('hashchange',()=>{
    if(followOldComparison())return;
    if(comparisonPage&&location.hash==='#profile')$('profile').open=true;
    updateURL();
  });
}
function followOldComparison(){
  if(comparisonPage)return false;
  const old=new URL(location.href);
  if(!old.searchParams.has('peer')&&!old.searchParams.has('compare')&&
    !['#compare','#comparison-table','#pair-heading','#pair-access','#pair-survey','#pair-projects','#pair-table'].includes(old.hash))return false;
  old.pathname='/atlas-compare.html';
  location.replace(old.href);
  return true;
}
async function openAtlas() {
  const workspace = $('workspace');
  workspace.setAttribute('aria-busy','true');
  try {
    await start();
    workspace.querySelector('.atlas-load-message')?.remove();
    workspace.classList.remove('atlas-load-failed');
    if(comparisonPage)for(const id of ['share-finding','compare'])$(id).hidden=false;
    notice('Map ready.');
    if(document.activeElement===document.body && workspace.dataset.retried)$('state').focus();
  } catch {
    workspace.classList.add('atlas-load-failed');
    if(comparisonPage)for(const id of ['share-finding','compare'])$(id).hidden=true;
    let panel=workspace.querySelector('.atlas-load-message');
    if(!panel){panel=el('div',undefined,'atlas-load-message');workspace.prepend(panel);}
    const retry=el('button','Try loading the map again');
    retry.type='button';
    retry.onclick=()=>{
      retry.disabled=true;
      retry.textContent='Loading map…';
      workspace.dataset.retried='true';
      openAtlas();
    };
    const message=el('p','You can still read the survey table and state profiles.');
    panel.replaceChildren(el('h2','The map data could not load'),message,retry,' ',link('Browse state profiles','/states/'));
    if(workspace.dataset.retried)retry.focus();
    notice('Map unavailable. Try again or browse the state profiles.');
  } finally {
    workspace.removeAttribute('aria-busy');
  }
}
if(!followOldComparison())openAtlas();
