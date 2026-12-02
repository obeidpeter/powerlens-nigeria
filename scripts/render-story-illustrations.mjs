// Run from the repository with @napi-rs/canvas installed or the Codex primary Node runtime.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {copyFile, mkdir, readFile, readdir, unlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {drawWorld} from '../dist/story-world.mjs';
import {scenes, initialState} from '../dist/stories/registry.mjs';
import {illustrationFor, readingFrames, renderRecipes} from '../dist/stories/illustrations.mjs';
import {loadFutureData} from '../dist/stories/outlook.mjs';

const require=createRequire(import.meta.url);
const runtimeModules=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const {createCanvas}=runtimeModules?require(join(runtimeModules,'@napi-rs/canvas')):require('@napi-rs/canvas');
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const directory=join(dist,'assets','scenes');
await mkdir(directory,{recursive:true});
await loadFutureData(JSON.parse(await readFile(join(dist,'data','blueprint.json'),'utf8')));
const stories=Object.fromEntries(await Promise.all(scenes.map(async ({id,load})=>[id,(await load())[id]])));

// Supersample fine wires and miniature details, then reduce them to a compact mobile plate.
function plateCanvas(width,height){
  const sceneCanvas=createCanvas(width*1.5,height*1.5);
  const poster=createCanvas(width,height),context=poster.getContext('2d');
  context.imageSmoothingEnabled=true;
  context.imageSmoothingQuality='high';
  return {sceneCanvas,poster,context};
}
const fullScene=plateCanvas(700,400),streetPortrait=plateCanvas(480,480);
const recipes=renderRecipes();
for(const frame of recipes){
  const story=stories[frame.id];
  const state={...initialState(story),...frame.state};
  const visual=story.evaluate(state).visual;
  if(frame.focus)visual.equipmentPortrait=true;
  const {sceneCanvas,poster,context}=frame.focus?streetPortrait:fullScene;
  if(!drawWorld(sceneCanvas,frame.id,visual,{yaw:0,zoom:1,focus:frame.focus}))throw new Error('Unable to render '+frame.name);
  context.drawImage(sceneCanvas,0,0,poster.width,poster.height);
  await writeFile(join(directory,frame.name+'.webp'),poster.encodeSync('webp',74));
}
// Use the same residential network in both the reader’s opening picture and the interactive model.
await copyFile(join(directory,'street-retail.webp'),join(dist,'assets','street-drawer.webp'));
// The illustrated gallery cards share the first interactive examples.
for(const id of ['meter','plan','grant','futures']){
  const story=stories[id], state=initialState(story);
  const frame=id==='futures'?readingFrames(id)[0]:illustrationFor(id,state,story.evaluate(state));
  await copyFile(join(dist,frame.src.slice(1)),join(directory,id+'.webp'));
}
// Retire only the superseded generated pathway-pair examples.
const activeNames=new Set(recipes.map(frame=>frame.name+'.webp'));
for(const filename of await readdir(directory)){
  if(/^futures-[a-z-]+_[a-z-]+_[0-3]\.webp$/.test(filename)&&!activeNames.has(filename))await unlink(join(directory,filename));
}
console.log('Rendered '+recipes.length+' state plates and refreshed four gallery images.');
