/* Start the actual atlas UI against local release data, then reopen its share URL in a fresh DOM. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const dist = path.join(__dirname, '../dist');
const origin = 'https://edition.test/atlas.html';

async function open(href) {
  const html = await fs.readFile(path.join(dist,'atlas.html'),'utf8');
  const dom = new JSDOM(html,{url:href,runScripts:'outside-only'});
  const {window} = dom;
  window.fetch = async (url) => ({
    ok:true,
    json:async () => JSON.parse(readFileSync(path.join(dist, new URL(url,href).pathname), 'utf8'))
  });
  window.eval(await fs.readFile(path.join(dist,'atlas.js'),'utf8'));
  const get = id => window.document.getElementById(id);
  const evidence = () => window.document.querySelector('.atlas-evidence');
  for(let i=0;i<100 && !evidence();i++)await new Promise(resolve => setTimeout(resolve,5));
  assert.ok(evidence(),'The selected evidence must appear.');
  const change=(id,value)=>{
    get(id).value=value;
    get(id).dispatchEvent(new window.Event('change'));
  };
  return {window,get,evidence,change,reopen:()=>open(get('share-view').href),close:()=>setImmediate(()=>window.close())};
}

async function run() {
  const view=await open(origin+'?state=bayelsa&layer=disco&compare=kano,taraba');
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

  const invalid=await open(origin+'?state=bayelsa&layer=disco&disco=Missing&year=2025&compare=xxxxx');
  assert.equal(invalid.get('link-notice').hidden,false);
  for(const setting of ['disco','year','comparison states'])assert.ok(invalid.get('link-notice').textContent.includes(setting));
  assert.equal(invalid.get('disco').value,'Port Harcourt DisCo');
  assert.ok(!invalid.get('share-view').href.includes('Missing'));
  invalid.close();
  console.log('PASS: provider, imagery, 3D rotation, bounds, focus and comparison links; 23 layer summaries; partial data and invalid selections.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
