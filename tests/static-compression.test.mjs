import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {gunzipSync} from 'node:zlib';
import {servePowerLensAsset} from '../worker/static-response.mjs';

const origin='https://powerlens.example';
const catalogue=await readFile(new URL('../dist/library.html',import.meta.url));
const files={
  '/library.html':{type:'text/html; charset=utf-8',size:catalogue.length,etag:'"reader-edition"',data:catalogue.toString('base64')},
  '/clip.mp3':{type:'audio/mpeg',size:3000,etag:'"audio"',data:Buffer.alloc(3000,42).toString('base64')}
};
const get=(headers={},method='GET',path='/library.html')=>servePowerLensAsset(new Request(origin+path,{method,headers}),files);

test('compressed HTML decodes to the complete original and validators follow its representation', async()=>{
  const compressed=get({'Accept-Encoding':'br, gzip, deflate'});
  assert.equal(compressed.status,200);assert.equal(compressed.headers.get('Content-Encoding'),'gzip');
  assert.equal(compressed.headers.get('Vary'),'Accept-Encoding');assert.equal(compressed.headers.get('Content-Length'),null);
  const zipped=Buffer.from(await compressed.arrayBuffer());
  assert.deepEqual(gunzipSync(zipped),catalogue);assert.ok(zipped.length < catalogue.length);
  const tag=compressed.headers.get('ETag');assert.match(tag,/^W\//);
  const hit=get({'Accept-Encoding':'gzip','If-None-Match':tag});
  assert.equal(hit.status,304);assert.equal(hit.body,null);assert.equal(hit.headers.get('ETag'),tag);
  assert.equal(get({'Accept-Encoding':'gzip','If-None-Match':'"reader-edition"'}).status,200);
  assert.equal(get({'Accept-Encoding':'identity','If-None-Match':tag}).status,200);
  const head=get({'Accept-Encoding':'gzip'},'HEAD');
  assert.equal(head.body,null);assert.equal(head.headers.get('Content-Encoding'),'gzip');
  assert.equal(head.headers.get('ETag'),tag);assert.equal(head.headers.get('Content-Length'),null);
});

test('visitor preferences, identity HEAD and uncompressed byte ranges are respected', async()=>{
  for(const accepted of ['identity','br','gzip;q=0, *;q=1','gzip;q=0.3, identity;q=0.8']){
    const response=get({'Accept-Encoding':accepted},'HEAD');
    assert.equal(response.status,200,accepted);assert.equal(response.headers.get('Content-Encoding'),null,accepted);
    assert.equal(response.headers.get('Content-Length'),String(catalogue.length),accepted);
  }
  const original=new Request(origin+'/library.html',{headers:{'Accept-Encoding':'br,gzip'}});
  Object.defineProperty(original,'cf',{value:{clientAcceptEncoding:'identity'}});
  assert.equal(servePowerLensAsset(original,files).headers.get('Content-Encoding'),null);
  const range=get({'Accept-Encoding':'gzip','Range':'bytes=10-20','If-Range':'"reader-edition"'});
  assert.equal(range.status,206);assert.equal(range.headers.get('Content-Encoding'),null);
  assert.equal(range.headers.get('Content-Range'),'bytes 10-20/'+catalogue.length);
  assert.deepEqual(Buffer.from(await range.arrayBuffer()),catalogue.subarray(10,21));
  const compressedOnly=get({'Accept-Encoding':'gzip, identity;q=0','Range':'bytes=10-20'});
  assert.equal(compressedOnly.status,200);
  assert.deepEqual(gunzipSync(Buffer.from(await compressedOnly.arrayBuffer())),catalogue);
  assert.equal(get({'Accept-Encoding':'*;q=0'}).status,406);
  const media=get({'Accept-Encoding':'gzip'},'HEAD','/clip.mp3');
  assert.equal(media.headers.get('Content-Encoding'),null);assert.equal(media.headers.get('Content-Length'),'3000');
});
