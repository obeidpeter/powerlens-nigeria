import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {scenes,sceneImage,initialState} from '../dist/stories/registry.mjs';
import {readingFrames} from '../dist/stories/illustrations.mjs';
const output=fileURLToPath(new URL('../dist/',import.meta.url));
const site='https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const route=s=>'/stories/'+s.id+'.html';
const passages={
  gudu:[['At the counter','The buyer wants to see the fitting lit. Both shops have lost grid supply. Pressing the lighting shop’s switch leaves the chandelier dark.'],['Using shop backup','The lighting shop’s charged battery lets the buyer see the chandelier. The tailor has no backup, so the workshop lamp stays dark.'],['Repairing the street circuit','A local repair restores both shops when incoming power is available. The tailor’s switch is already on. The lighting shop controls its own chandelier.']],
  street:[['At the socket','Power passes through the supply network before the customer can use it.'],['At the billing desk','Energy delivered and the amount billed are different measurements. A bill issued is a claim for payment.'],['In the drawer','Trace receipts, verified wholesale invoices, funded support and historical debt on their own records. They have different dates and obligations.']],
  hours:[['Two markets','Each has six hours of electricity in the example. One receives it overnight and the other over lunchtime and the afternoon.'],['Open the workshop','A tailor with daytime orders can use supply that overlaps opening hours. A cold room may also need power while the market is shut.'],['Move the clock','Compare useful hours, additional backup or missed work. The total number of grid hours can stay the same.']],
  fish:[['At noon','A cold room requires energy while the sun is up. Solar generation can serve the load and charge a battery when output exceeds it.'],['After sunset','A battery has finite usable energy. Insulation reduces demand and moving ice-making changes when the load is needed.'],['At sunrise','Read backup energy, cost and operating hours across the period. These are electricity estimates for an illustrative market.']],
  meter:[['Open the compound','Three households use one shared connection. Each contributes part of the electricity demand.'],['Support per meter','The shared meter receives one qualifying block. How neighbours share its value affects each bill.'],['Support per household','A household-based design can cover more eligible units. It requires an eligibility register and a funded contribution.']],
  plan:[['Open the budget','A fixed pilot fund can pay current invoices, restore plant, repair distribution, fund meters or protect households.'],['Turn the calendar','Payments, repairs and meter installations have different lead times. Compare what can be delivered in the first period and later.'],['Check the constraints','Upstream capacity and a working local network both matter for service. Compare affordability and payment coverage separately.']],
  grant:[['Grant agreement','The June 2025 announcement identifies Bayelsa among six states covered by Darway Coast’s agreement.'],['Construction and commissioning','An installed system and a signed commissioning record require their own evidence. Select a stage to see what is documented.'],['Measured service','A dated service record would be needed to report delivered hours at a particular site.']],
  futures:[['Choose two paths','The national scenarios compare delivered electricity under explicit generation, network and distributed-supply assumptions.'],['Move through time','Select 2030, 2035 or 2040 to inspect the central result and sensitivity range of each path.'],['Open a local case','A national annual total alone cannot tell a shop its hours of supply. Adjust the local assumptions to examine that question.']]
};
const basis={
  gudu:'Illustrative Abuja shop and outage',
  street:'Illustrated supply chain with dated financial records',
  hours:'Illustrative trading schedules and energy prices',
  fish:'Illustrative market equipment and costs',
  meter:'Illustrative household bills under a proposed support rule',
  plan:'Illustrative ₦100 million pilot and delivery dates',
  grant:'Documented grant and evidence gaps',
  futures:'National projections and separate local assumptions'
};
const img=(src,alt,cl='')=>`<img class="${cl}" src="${esc(src)}" alt="${esc(alt)}" width="700" height="400" loading="lazy" decoding="async">`;
function card(scene){
  return `<a class="story-card" href="${route(scene)}">
    ${scene.calculator?'':img(sceneImage(scene),scene.alt||('Illustrative 3D view for '+scene.title))}
    <div><span>${esc(scene.section)}</span><h2>${esc(scene.title)}</h2><p>${esc(scene.excerpt)}</p></div>
  </a>`;
}
function shell(title,description,url,body,id=''){
  return `<!doctype html>
<html lang="en-NG">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#173f34"><title>${esc(title)} | PowerLens Nigeria</title>
  <meta name="description" content="${esc(description)}"><link rel="canonical" href="${site+url}">
  <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
  <link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/stories/studio.css">
  <script defer src="/shell.js"></script>${id?'<script type="module" src="/stories/player.mjs"></script>':''}
</head>
<body data-page="stories">
  <noscript><nav class="studio-home" aria-label="Story navigation"><a href="/">PowerLens Nigeria</a> · <a href="/stories.html">Electricity stories</a></nav></noscript>
  <main id="content" class="studio"${id?' data-scene="'+id+'"':''}>${body}</main>
</body></html>`.replace(/^[ \t]+$/gm, '');
}
function workbench(scene,story){
  return `<section class="workbench${scene.calculator?' calculator-workbench':''}" aria-label="Interactive electricity story">
    ${scene.calculator?'':`<div class="scene-frame">
      <div class="scene-stage"><img id="poster" width="700" height="400" src="${sceneImage(scene)}" alt="${esc(scene.alt||('Illustrative model for '+scene.title))}" decoding="async">
        <canvas id="world" aria-label="${esc(scene.title)} interactive model" aria-describedby="scene-summary" role="img" hidden></canvas>
      </div>
      <div class="view-bar" hidden id="view-bar">
        <label for="view-mode">View</label><select id="view-mode"><option value="3d">3D model</option><option value="light">Illustrated</option></select>
        <div id="camera-tools">
          <button type="button" data-camera="left" aria-label="Rotate model left">Turn left</button>
          <button type="button" data-camera="right" aria-label="Rotate model right">Turn right</button>
          <button type="button" data-camera="in" aria-label="Zoom in">+</button>
          <button type="button" data-camera="out" aria-label="Zoom out">−</button>
        </div>
      </div>
      <p id="scene-summary" class="scene-caption">Illustration · ${esc(scene.section)}</p>
    </div>`}
    <section class="control-panel" id="control-panel" hidden>
      <h2>${esc(story.question)}</h2><div id="story-controls"></div>
      <span id="story-announcement" class="story-announcement" role="status" aria-atomic="true"></span>
      <div class="panel-foot"><button type="button" id="reset-scene">Reset settings</button><a href="#outcome-title">View results</a></div>
    </section>
  </section>`;
}
const relatedExperiments={
  gudu:['/street-mystery.html','Investigate a dark street'],
  street:['/headlines.html','Test two electricity headlines'],
  hours:['/gudu-week.html','Record a trading week'],
  fish:['/market.html','Compare market supply priorities'],
  meter:['/reform-effects.html','Compare who gains from reform'],
  plan:['/reform-effects.html','See who pays for a repair'],
  grant:['/headlines.html#bayelsa','Test the Bayelsa headlines'],
  futures:['/market.html','Compare market supply priorities']
};
function storyPage(scene,story,next){
  const [relatedUrl,relatedLabel]=relatedExperiments[scene.id];
  const result=story.evaluate(initialState(story));
  const frames=readingFrames(scene.id);
  const staticSteps=passages[scene.id].map(([title,body],i)=>
    `<li>${frames[i]?img(frames[i].src,frames[i].alt):''}<div><strong>${esc(title)}</strong><p>${esc(body)}</p></div></li>`).join('');
  const references=story.evidence.map(e=>`<li><a href="${esc(e.url)}">${esc(e.label)}</a></li>`).join('');
  const metrics=result.metrics.map(m=>`<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('');
  return `<header class="story-heading">
      <a class="studio-crumb" href="/stories.html">All electricity stories</a><span class="studio-place">${esc(scene.section)}</span>
      <h1>${esc(scene.title)}</h1><p>${esc(story.intro)}</p>${scene.id === 'meter' ? '<p><a href="/shared-meter.html">Split a real electricity payment between households</a></p>' : ''}
    </header>
    ${workbench(scene,story)}
    <section class="outcomes" aria-labelledby="outcome-title">
      <p class="result-basis">${esc(basis[scene.id])}</p>
      <div class="outcome-message"><h2 id="outcome-title">${esc(result.headline)}</h2><p id="outcome-body">${esc(result.body)}</p></div>
      <dl id="metrics">${metrics}</dl>
    </section>
    <details id="experiment-sharing" class="experiment-sharing" hidden>
      <summary>Share this experiment</summary>
      <p>Reopen these settings with a link, or save a picture of the result with a scannable link.</p>
      <div class="experiment-actions">
        <button type="button" data-share="copy">Copy experiment link</button>
        <button type="button" data-share="card">Download result card</button>
        <button type="button" data-share="native" hidden>Share from this device</button>
      </div>
      <label class="experiment-manual" hidden>Experiment link<input type="text" readonly></label>
      <p class="experiment-status" role="status"></p>
    </details>
    <section class="story-notes">
      <details id="reading"><summary>${scene.calculator?'Read the worked example':'Read the illustrated story'}</summary><ol>${staticSteps}</ol></details>
      <details><summary>Assumptions and sources</summary><p>${esc(story.note)}</p><ul>${references}</ul></details>
    </section>
    <nav class="next-scene" aria-label="Continue exploring">
      <a href="${esc(relatedUrl)}">${esc(relatedLabel)}</a><a href="/stories.html">Browse electricity stories</a><a href="${route(next)}">Next story · ${esc(next.title)}</a>
    </nav>`;
}
async function buildStories(){
  await mkdir(output+'/stories',{recursive:true});
  const landing=`<header class="exhibit-index">
    <div class="exhibit-lead"><a class="studio-crumb" href="/">PowerLens Nigeria</a>
      <h1>Electricity stories</h1><p>Compare backup power, trading hours and fuel costs, or explore how household bills, grid payments and reforms work.</p>
    </div>
  </header>
  <section aria-labelledby="business-stories"><h2 class="collection-heading" id="business-stories">Power for a working day</h2>
    <div class="scene-list business-list">${scenes.filter(scene=>scene.calculator).map(card).join('')}</div>
  </section>
  <section aria-labelledby="network-stories"><h2 class="collection-heading" id="network-stories">Explore the electricity system in 3D</h2>
    <div class="scene-list">${scenes.filter(scene=>!scene.calculator).map(card).join('')}</div>
  </section>`;
  await writeFile(output+'/stories.html',shell('Electricity stories','Explore eight electricity stories and compare outage responses, trading hours, costs and reforms.','/stories.html',landing));
  const blueprint=JSON.parse(await readFile(output+'/data/blueprint.json'));
  for(const [index,scene] of scenes.entries()){
    const mod=await scene.load();
    if(scene.id==='futures')await mod.loadFutureData(blueprint);
    const next=scenes[(index+1)%scenes.length];
    const body=storyPage(scene,mod[scene.id],next);
    await writeFile(output+route(scene),shell(scene.title,scene.excerpt,route(scene),body,scene.id));
  }
}
await buildStories();
