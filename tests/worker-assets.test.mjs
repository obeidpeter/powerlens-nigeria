import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../dist/server/index.js';
import {servePowerLensAsset} from '../worker/static-response.mjs';

const directory=fileURLToPath(new URL('../dist/',import.meta.url));
const origin='https://powerlens.invalid';
const request=(pathname,init={})=>worker.fetch(new Request(origin+pathname,init),{}, {});

test('the Worker delivers exact public edition bytes and content types',async()=>{
  const omitted=new Set(['server','.openai','_appgen_meta']);
  async function checkDirectory(subdirectory){
    for(const item of await readdir(subdirectory,{withFileTypes:true})){
      if(item.name.startsWith('.') || (path.resolve(directory)===path.resolve(subdirectory)&&omitted.has(item.name)))continue;
      const full=path.join(subdirectory,item.name);
      if(item.isDirectory()){await checkDirectory(full);continue;}
      const pathname='/'+path.relative(directory,full).split(path.sep).join('/');
      // This queue-status endpoint is provided by the API when bound to its database.
      if(pathname==='/data/correction-channel.json' || pathname==='/gudu-report.html')continue;
      const response=await request(pathname);
      assert.equal(response.status,200,pathname);
      assert.ok(response.headers.get('Content-Type'),pathname);
      assert.ok(Buffer.from(await response.arrayBuffer()).equals(await readFile(full)),pathname + ' differs from the build. Rebuild the Worker after editing public files.');
    }
  }
  await checkDirectory(path.resolve(directory));
  for(const [pathname,type] of [
    ['/', 'text/html'],['/assets/inter.woff2','font/woff2'],['/atlas.js','text/javascript'],
    ['/library.mjs','text/javascript'],['/data/atlas-boundaries.geojson','application/geo+json'],
    ['/reports/downloads/responsive-wireframes.pdf','application/pdf'],
    ['/reports/downloads/Nigeria_Electricity_Sector_Study.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
  ])assert.ok((await request(pathname)).headers.get('Content-Type').startsWith(type),pathname);
});

test('saved comparisons open their own Atlas page while single-state map links keep their address',async()=>{
  for(const query of ['?state=bayelsa&peer=borno&layer=mini','?state=fct&compare=kano,taraba&view=3d']){
    const old=await request('/atlas.html'+query);
    assert.equal(old.status,308);
    assert.equal(old.headers.get('location'),origin+'/atlas-compare.html'+query);
    const comparison=await request('/atlas-compare.html'+query);
    assert.equal(comparison.status,200);
    assert.match(await comparison.text(),/data-atlas-view="compare"/);
  }
  const map=await request('/atlas.html?state=niger&layer=hydro&view=3d');
  assert.equal(map.status,200);
  assert.match(await map.text(),/data-atlas-view="explore"/);
});

test('directory links, byte ranges, validators, and reserved deployment paths',async()=>{
  const redirect=await request('/states?q=fct');
  assert.equal(redirect.status,308);assert.equal(redirect.headers.get('location'),origin+'/states/?q=fct');
  assert.equal(await (await request('/reports/')).text(),await readFile(path.join(directory,'reports/index.html'),'utf8'));
  for(const pathname of ['/.openai/hosting.json','/server/index.js','/_appgen_meta/drizzle','/missing.html']) {
    assert.equal((await request(pathname)).status,404,pathname);
  }
  const pathname='/reports/downloads/Nigeria_Electricity_Sector_Study.docx';
  const bytes=await readFile(path.join(directory,pathname));
  assert.equal(bytes.subarray(0,2).toString(),'PK');
  const head=await request(pathname,{method:'HEAD'});
  const etag=head.headers.get('etag');
  assert.equal(head.headers.get('content-length'),String(bytes.length));assert.equal(await head.text(),'');
  const conditional=await request(pathname,{headers:{'If-None-Match':'W/'+etag}});
  assert.equal(conditional.status,304);assert.equal(await conditional.text(),'');
  for(const [range,offset,end] of [['bytes=5-17',5,17],['bytes=-3',bytes.length-3,bytes.length-1],['bytes=33-',33,bytes.length-1]]){
    const response=await request(pathname,{headers:{Range:range,'If-Range':etag}});
    assert.equal(response.status,206);
    assert.equal(response.headers.get('Content-Range'),'bytes '+offset+'-'+end+'/'+bytes.length);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes.subarray(offset,end+1));
  }
  assert.equal((await request(pathname,{headers:{Range:'bytes=9999999999-'}})).status,416);
  assert.equal((await request(pathname,{headers:{Range:'bytes=2-3','If-Range':'"old"'}})).status,200);
  assert.equal((await request(pathname,{method:'POST'})).status,405);
  const assets={'/clip.mp4':{data:Buffer.from('media sample').toString('base64'),size:12,type:'video/mp4',etag:'"clip"'}};
  const clip=servePowerLensAsset(new Request(origin+'/clip.mp4',{headers:{Range:'bytes=1-5'}}),assets);
  assert.equal(clip.status,206);assert.equal(clip.headers.get('content-type'),'video/mp4');assert.equal(await clip.text(),'edia ');
});

test('reader shortcuts and the moved Gudu plan retain incoming query parameters',async()=>{
  for(const [alias,destination] of Object.entries({'/receipt':'/receipt-check.html','/plan':'/service-window.html','/check':'/check.html','/atlas':'/atlas.html','/numbers':'/check.html','/promises':'/monitor-ledger.html','/corrections':'/corrections.html','/about':'/about.html','/gudu-report.html':'/about/gudu-study.html'})){
    const moved=await request(alias+'?ref=reader');
    assert.equal(moved.status,308,alias);
    assert.equal(moved.headers.get('Location'),origin+destination+'?ref=reader');
    assert.equal((await request(destination)).status,200);
  }
});
