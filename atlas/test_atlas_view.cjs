/* Start the actual atlas UI against local release data, then reopen its share URL in a fresh DOM. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const dist = path.join(__dirname, '../dist');
const origin = 'https://edition.test/atlas.html';
const compareURL = 'https://edition.test/atlas-compare.html';

async function open(href, compact = false) {
  const html = await fs.readFile(path.join(dist,new URL(href).pathname),'utf8');
  const dom = new JSDOM(html,{url:href,runScripts:'outside-only'});
  const {window} = dom;
  const media = new window.EventTarget();
  media.matches = compact;
  window.matchMedia = () => media;
  const resize = (small) => {
    media.matches = small;
    media.dispatchEvent(new window.Event('change'));
  };
  window.fetch = async (url) => ({
    ok:true,
    json:async () => JSON.parse(readFileSync(path.join(dist, new URL(url,href).pathname), 'utf8'))
  });
  window.eval(await fs.readFile(path.join(dist,'atlas-navigation.js'),'utf8'));
  window.eval(await fs.readFile(path.join(dist,'atlas.js'),'utf8'));
  const get = id => window.document.getElementById(id);
  const evidence = () => window.document.querySelector('.atlas-evidence');
  for(let i=0;i<100 && !evidence();i++)await new Promise(resolve => setTimeout(resolve,5));
  assert.ok(evidence(),'The selected evidence must appear.');
  const change=(id,value)=>{
    get(id).value=value;
    get(id).dispatchEvent(new window.Event('change'));
  };
  return {window,get,evidence,change,resize,reopen:()=>open(get('share-view').href,media.matches),close:()=>setImmediate(()=>window.close())};
}

async function checkHomeProfileLinks() {
  const html=await fs.readFile(path.join(dist,'index.html'),'utf8');
  const dom=new JSDOM(html,{url:'https://edition.test/',runScripts:'outside-only'});
  const {window}=dom;
  const doc=window.document;
  const get=id=>doc.getElementById(id);
  const states=JSON.parse(readFileSync(path.join(dist,'data/atlas-states.json'),'utf8')).states;
  const directory=get('atlas-link');
  assert.equal(directory.pathname,'/states/','State lookup works without JavaScript.');
  window.fetch=async()=>({ok:false});
  window.eval(await fs.readFile(path.join(dist,'home.js'),'utf8'));
  const picker=get('atlas-picker');
  assert.equal(picker.hidden,false);
  assert.equal(picker.options.length,states.length+1);
  for(const {id} of states){
    picker.value=id;
    picker.dispatchEvent(new window.Event('change'));
    assert.equal(get('atlas-profile-link').pathname,'/states/'+id+'.html');
    assert.equal(get('atlas-link').href,get('atlas-profile-link').href);
    assert.equal(get('atlas-map-link').pathname,'/atlas.html');
    assert.equal(get('atlas-map-link').hash,'#national-map');
    assert.equal(new URL(get('atlas-map-link').href).searchParams.get('state'),id);
    assert.equal(get('atlas-map-cover').href,get('atlas-map-link').href);
    const profile=readFileSync(path.join(dist,get('atlas-profile-link').pathname),'utf8');
    assert.ok(profile.includes('/atlas-compare.html?state='+id+'"'),id+' comparison link must start at the chosen state');
  }
  picker.value='';picker.dispatchEvent(new window.Event('change'));
  assert.equal(get('atlas-profile-link').hidden,true);
  assert.equal(get('atlas-map-link').search,'');
  assert.equal(get('atlas-link').pathname,'/states/');
  window.close();
}

async function run() {
  await checkHomeProfileLinks();
  const explorer=await open(origin);
  assert.equal(explorer.get('state').value,'fct');
  assert.equal(explorer.get('pair-state'),null);
  assert.equal(explorer.get('share-view').hash,'#national-map');
  assert.equal(explorer.get('comparison-table'),null);
  explorer.change('state','niger');explorer.change('layer','hydro');explorer.get('raised').click();
  assert.equal(explorer.get('layer').options.length,23);
  const compareLink=explorer.window.document.querySelector('.atlas-view-nav [data-atlas-section="compare"]');
  const linked=await open(compareLink.href);
  assert.equal(linked.get('state').value,'niger');
  assert.equal(linked.get('layer').value,'hydro');
  assert.equal(linked.get('raised').getAttribute('aria-pressed'),'true');
  const returnLink=linked.window.document.querySelector('.atlas-view-nav [data-atlas-section="map"]');
  assert.equal(returnLink.pathname,'/atlas.html');
  assert.equal(returnLink.hash,'#national-map');
  assert.equal(new URL(returnLink.href).searchParams.has('peer'),false);
  assert.equal(new URL(returnLink.href).searchParams.has('compare'),false);
  linked.close();explorer.close();
  const pair=await open(compareURL);
  assert.equal(pair.get('state').value,'lagos');
  assert.equal(pair.get('pair-state').value,'bayelsa');
  assert.match(pair.get('pair-access').textContent,/Lagos99.5%.*Bayelsa72.0%/);
  assert.equal(pair.get('pair-state').options.length,36);
  pair.change('state','bayelsa');
  assert.equal(pair.get('pair-state').value,'lagos','Choosing the comparison state on the map swaps the pair.');
  pair.change('pair-state','borno');
  assert.match(pair.get('pair-access').textContent,/BornoPartial sample/);
  assert.match(pair.get('pair-survey').textContent,/seven LGAs/);
  assert.match(pair.get('pair-projects').textContent,/Bayelsa5 reviewed records/);
  assert.equal(pair.window.document.querySelector('.atlas-state-markers .peer-marker text').textContent,'Borno');
  const sharePair=await pair.reopen();
  assert.equal(sharePair.get('state').value,'bayelsa');
  assert.equal(sharePair.get('pair-state').value,'borno');
  pair.get('pair-table').click();
  const columns=v=>[...v.get('comparison-table').querySelectorAll('th[scope="col"]')].slice(1).map(th=>th.textContent);
  assert.deepEqual(columns(pair),['Bayelsa','Borno']);
  const profilePaths=[...pair.get('pair-profiles').querySelectorAll('a')].map(a=>a.pathname);
  assert.deepEqual(profilePaths,['/states/bayelsa.html','/states/borno.html']);
  sharePair.close();pair.close();
  const unpinned=await open(compareURL+'?state=bayelsa#compare');
  assert.deepEqual(columns(unpinned),['Bayelsa','Lagos']);
  assert.equal(unpinned.get('comparison-state').value,'');
  assert.ok(unpinned.get('add-state').disabled);
  assert.equal(new URL(unpinned.get('share-view').href).searchParams.has('compare'),false);
  unpinned.change('state','ondo');
  assert.deepEqual(columns(unpinned),['Ondo','Lagos']);
  unpinned.change('comparison-state','bayelsa');
  assert.ok(!unpinned.get('add-state').disabled);
  unpinned.get('add-state').click();
  unpinned.change('state','kano');
  assert.deepEqual(columns(unpinned),['Ondo','Lagos','Bayelsa']);
  const reopened=await unpinned.reopen();
  assert.deepEqual(columns(reopened),['Ondo','Lagos','Bayelsa']);
  const mapVisit=await open(reopened.window.document.querySelector('.atlas-view-nav [data-atlas-section="map"]').href);
  assert.equal(mapVisit.get('state').value,'kano');
  for(const key of ['peer','compare','against','table'])assert.ok(!new URL(mapVisit.get('share-view').href).searchParams.has(key));
  const returning=await open(mapVisit.window.document.querySelector('.atlas-view-nav [data-atlas-section="compare"]').href);
  assert.equal(returning.get('pair-state').value,'lagos');
  assert.deepEqual(columns(returning),['Ondo','Lagos','Bayelsa']);
  returning.close();mapVisit.close();
  reopened.change('state','rivers');
  assert.deepEqual(columns(reopened),['Ondo','Lagos','Bayelsa']);
  reopened.get('restart-comparison').click();
  assert.deepEqual(columns(reopened),['Rivers','Lagos']);
  assert.ok(!new URL(reopened.get('share-view').href).searchParams.has('compare'));
  reopened.close();unpinned.close();
  const view=await open(compareURL+'?state=bayelsa&layer=disco&compare=kano,taraba');
  assert.equal(view.get('disco').value,'Port Harcourt DisCo','Old state links should use a documented local provider.');
  view.change('disco','Abuja DisCo');
  assert.match(view.evidence().textContent,/does not include Bayelsa/);
  view.change('disco','Port Harcourt DisCo');
  view.get('lga').click();
  view.get('focus-state').click();
  const fresh=await view.reopen();
  assert.equal(fresh.get('state').value,'bayelsa');
  assert.equal(fresh.get('disco').value,'Port Harcourt DisCo');
  assert.match(fresh.evidence().textContent,/includes part of Bayelsa/);
  assert.equal(fresh.get('lga').checked,true);
  assert.match(fresh.get('compared').textContent,/Kano.*Taraba/);
  const viewport=v=>v.get('map').getAttribute('viewBox').split(' ').map(Number);
  const [oldBox,newBox]=[viewport(view),viewport(fresh)];
  oldBox.forEach((v,i)=>assert.ok(Math.abs(v-newBox[i])<.05,'The focused area must survive a reload.'));
  fresh.close();

  view.change('layer','night');
  view.change('night-year','2012');
  const night=await view.reopen();
  assert.equal(night.get('night-year').value,'2012');
  assert.match(night.evidence().textContent,/2012/);
  assert.equal(night.get('viewport').querySelector('image').getAttribute('href'),'/data/atlas-night-2012.png');
  night.close();
  view.change('layer','pv');view.get('raised').click();
  view.get('rotation').value='35';
  view.get('rotation').dispatchEvent(new view.window.Event('input'));
  view.change('rotation','35');
  const rotated=await view.reopen();
  assert.equal(rotated.get('raised').getAttribute('aria-pressed'),'true');
  assert.equal(rotated.get('rotation').value,'35');
  rotated.close();

  view.get('flat').click();
  view.change('layer','mini');
  const findings=view.evidence().textContent;
  for(const phrase of ['Grant signed','Darway Coast','no individual state count','hours of service are unverified']){
    assert.ok(findings.includes(phrase),phrase);
  }
  assert.ok(!findings.includes('72.0%'),'An unrelated 2021 access value must not lead the mini-grid view.');
  assert.equal(view.get('layer').querySelectorAll('optgroup').length,4);
  const opts=[...view.get('layer').options];
  assert.equal(opts.length,23);
  for(const opt of opts){
    view.change('layer',opt.value);
    assert.equal(view.evidence().querySelector('h3').textContent,opt.textContent);
    assert.ok(view.evidence().querySelector('a[href^="https://"]'),opt.value);
  }
  view.change('state','fct');view.change('layer','receipt');
  assert.match(view.evidence().textContent,/outside the nine-state/);
  view.change('state','borno');view.change('layer','member');
  assert.match(view.evidence().textContent,/seven LGAs/);
  view.close();

  const invalid=await open(compareURL+'?state=bayelsa&layer=disco&disco=Missing&year=2025&compare=xxxxx');
  assert.equal(invalid.get('link-notice').hidden,false);
  for(const setting of ['disco','year','comparison states'])assert.ok(invalid.get('link-notice').textContent.includes(setting));
  assert.equal(invalid.get('disco').value,'Port Harcourt DisCo');
  assert.ok(!invalid.get('share-view').href.includes('Missing'));
  invalid.close();

  const phone=await open(origin+'?state=bayelsa&layer=mini',true);
  const drawer=phone.get('compact-map-tools'),summary=phone.get('selection-summary');
  assert.equal(drawer.hidden,false);
  assert.equal(drawer.open,false);
  assert.equal(summary.textContent,'Bayelsa · 5 separate project records');
  assert.equal(summary.getAttribute('href'),'#profile');
  assert.ok(!drawer.contains(phone.get('state'))&&!drawer.contains(phone.get('layer')));
  for(const id of ['state-search','raised','copy-view','zoom-in','focus-state','lga','night-year']){
    assert.ok(drawer.contains(phone.get(id)),id+' should be in the phone disclosure.');
  }
  drawer.querySelector('summary').click();
  phone.get('focus-state').click();
  const share=phone.get('share-view').href;
  assert.ok(new URL(share).searchParams.has('zoom'));
  phone.get('copy-view').focus();
  phone.resize(false);
  assert.equal(phone.window.document.activeElement,phone.get('copy-view'));
  assert.equal(summary.hidden,true);
  assert.equal(drawer.hidden,true);
  assert.equal(drawer.contains(phone.get('zoom-in')),false);
  assert.equal(phone.get('share-view').href,share);
  phone.resize(true);
  assert.equal(phone.window.document.activeElement,phone.get('copy-view'));
  assert.equal(drawer.open,true);
  phone.change('state','borno');
  phone.change('layer','member');
  assert.match(summary.textContent,/Borno.*seven LGAs/);
  phone.change('state','fct');phone.change('layer','receipt');
  assert.match(summary.textContent,/Outside survey/);
  phone.change('layer','disco');phone.change('disco','Port Harcourt DisCo');
  assert.match(summary.textContent,/Port Harcourt DisCo · no recorded overlap/);
  phone.change('layer','pv');assert.match(summary.textContent,/kWh\/kWp\/yr/);
  phone.change('layer','night');phone.change('night-year','2012');
  assert.match(summary.textContent,/Night-light image · 2012/);
  phone.close();
  console.log('PASS: all 37 state routes, selected-state comparisons, saved links, 23 layers and responsive controls.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
