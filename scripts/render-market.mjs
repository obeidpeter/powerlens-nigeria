import {createRequire} from 'node:module';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {drawMarket} from '../dist/market-scene.mjs';
import {simulate} from '../dist/market-model.mjs';
const require=createRequire(import.meta.url);
const root=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const {createCanvas}=require(root?join(root,'@napi-rs/canvas'):'@napi-rs/canvas');
const slot=simulate().hours[18];
for(const [filename,neutral] of [['market-evening',false],['market-layout',true]]){
  const frame=createCanvas(1302,756),poster=createCanvas(868,504);
  drawMarket(frame,slot,0,neutral);
  const ctx=poster.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(frame,0,0,poster.width,poster.height);
  await writeFile(new URL('../dist/assets/'+filename+'.webp',import.meta.url),poster.encodeSync('webp',81));
}
