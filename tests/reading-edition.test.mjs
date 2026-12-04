import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
const manifest = {};
vm.runInNewContext(read('data/reading/offline-tools.js'), {self:manifest});

test('reading editions show sourced material before scripts execute', () => {
  for(const [path,terms] of Object.entries({
    'library.html':['Source publication','State profile'],
    'data.html':['Average grid generation','Observation tables'],
    'atlas.html':['Abia','Federal Capital Territory','mics'],
    'history.html':['1999','Goodluck Jonathan'],
    'media.html':['Transcript','metering-rollout'],
    'tracker.html':['Rural Electrification Agency','2026']
  })) {
    const page=read(path);
    assert.doesNotMatch(page,/Loading (?:layers|states|the recording|the reviewed|the state profile)/i,path);
    for(const term of terms) assert.ok(page.toLowerCase().includes(term.toLowerCase()),path+' missing '+term);
  }
});

test('interactive graphics need a reader action; standalone and embedded charts support distinct layouts', () => {
  for(const [page,module] of [['atlas','/atlas.js'],['atlas-compare','/atlas.js'],['hydropower','/history/hydropower.mjs'],['night-lights','/night-lights.mjs'],['data','/explore.js']]) {
    const html=read(page+'.html');
    assert.ok(html.includes('data-reader-module="'+module+'"'));
    assert.ok(!html.includes('src="'+module+'"'));
  }
  assert.ok(read('stories/player.mjs').includes("mode.value='light'"));
  assert.ok(read('chart.html').includes('data-theme-switch'));
  assert.ok(read('reader-display.js').includes("window.self !== window.top"));
  assert.ok(read('media.html').includes('preload="none"'));
});

test('the offline caches contain local published resources only and the models each tool calculates with', () => {
  const tools=manifest.POWERLENS_OFFLINE_TOOLS;
  assert.deepEqual(Object.keys(tools).sort(),['/before-you-rent.html','/complaint-record.html','/cost-per-sale.html','/disconnection-check.html','/estimated-bill.html',
    '/feeder-finder.html','/get-a-meter.html','/household-power.html','/market-power-options.html','/meter-trouble.html','/money-flow.html','/my-records.html','/receipt-check.html','/service-window.html',
    '/shared-meter.html','/solar-quotes.html','/supply-diary.html','/tools.html']);
  for (const [page,entry] of Object.entries(tools)) {
    assert.ok(entry.assets.includes(page));
    assert.match(entry.revision,/^[a-f0-9]{16}$/);
    for(const asset of entry.assets) {
      assert.match(asset,/^\/(?!\/)/);
      assert.doesNotMatch(asset,/\?|\/api\/|corrections|\.mp[34]$/);
      assert.doesNotThrow(()=>readFileSync(new URL('../dist'+asset,import.meta.url)));
    }
  }
  assert.ok(tools['/receipt-check.html'].assets.includes('/receipt-check-model.mjs'));
  assert.ok(tools['/complaint-record.html'].assets.includes('/data/complaint-routes.mjs'));
  // Prices and service rules travel with the tools that quote them.
  for (const page of ['/receipt-check.html','/service-window.html','/market-power-options.html','/supply-diary.html']) {
    assert.ok(tools[page].assets.includes('/data/tariffs.mjs'),page);
    assert.ok(tools[page].assets.includes('/tariff-model.mjs'),page);
  }
  assert.ok(tools['/supply-diary.html'].assets.includes('/supply-rules.mjs'));
});

test('offline fallback requires a network error, and only serves the selected tool shell', async () => {
  const page='/receipt-check.html',origin='https://example.test',listeners={};
  const entry=manifest.POWERLENS_OFFLINE_TOOLS[page];const cacheName='powerlens-tool-'+encodeURIComponent(page)+'-'+entry.revision;
  let failNetwork=true;
  const scope={
    importScripts(){}, URL,Set,Response,Request,
    self:{registration:{scope:origin+page},location:{origin},POWERLENS_OFFLINE_TOOLS:manifest.POWERLENS_OFFLINE_TOOLS,addEventListener:(name,fn)=>listeners[name]=fn},
    caches:{open:async name=>{assert.equal(name,cacheName);return {match:async key=>new Response('Cached '+key)};}},
    fetch(){return failNetwork?Promise.reject(new TypeError('offline')):Promise.resolve(new Response('private',{status:403}));}
  };
  vm.runInNewContext(read('reader-offline-sw.js'),scope);
  function request(url,method='GET') {
    let output;
    listeners.fetch({request:new Request(origin+url,{method}),respondWith(promise){output=promise;}});
    return output;
  }
  assert.equal(await (await request(page+'?help=1')).text(),'Cached '+page);
  assert.equal(await (await request('/receipt-check-model.mjs')).text(),'Cached /receipt-check-model.mjs');
  assert.equal(request('/api/corrections'),undefined);
  assert.equal(request(page,'POST'),undefined);
  failNetwork=false;
  assert.equal((await request(page)).status,403);
});

function ratio(a,b) {
  const lum=value=> {
    const channels=value.match(/\w\w/g).map(v=>parseInt(v,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
    return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
  };
  const x=lum(a),y=lum(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
test('primary links, body text and controls meet the palette contrast rules',()=>{
  for(const [bg,panel,text,link,edge] of [
    ['091321','101f30','edf5ff','50e6f2','67849b'],
    ['f6f9fc','ffffff','102a3d','075c6b','61788c'],
  ]){
    for(const surface of [bg,panel]){
      assert.ok(ratio(text,surface)>=4.5); assert.ok(ratio(link,surface)>=4.5);assert.ok(ratio(edge,surface)>=3);
    }
  }
});
