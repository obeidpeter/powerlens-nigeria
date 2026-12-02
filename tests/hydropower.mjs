import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { electricalPower, defaultFlow, stationMesh, parts, projection, referenceView } from '../dist/history/hydropower-model.mjs';

assert.equal(electricalPower(0),0);
assert.equal(electricalPower(defaultFlow).toFixed(1),'17.7');
assert.equal(electricalPower(100).toFixed(1),'35.3');
assert.equal(electricalPower(2*defaultFlow),2*electricalPower(defaultFlow));
const mesh=stationMesh();
assert.ok(mesh.every(Number.isFinite));
assert.ok(stationMesh(0).length < stationMesh(100).length, 'flow marks reflect scenario');
for (const [w,h] of [[320,192],[920,480]]) {
  for(const yaw of [-Math.PI/2,0,referenceView.yaw,Math.PI]) {
    const view=projection(mesh,w,h,{yaw,pitch:referenceView.pitch});
    for(const part of parts) {
      const [x,y]=view.screen(part.point);
      assert.ok(x>0 && x<w && y>0 && y<h,part.name+' is in the frame');
    }
  }
}

const html=readFileSync(new URL('../dist/hydropower.html',import.meta.url),'utf8');
for(const part of parts) {
  assert.ok(html.includes('data-part="'+part.id+'"'));
  assert.ok(html.includes('id="part-'+part.id+'"'));
}
for(const match of html.matchAll(/(?:href|src)="(\/[^"#?]+)/g)) {
  if(match[1]==='/') continue;
  assert.ok(existsSync(new URL('../dist'+match[1],import.meta.url)),match[1]);
}
for(const path of ['history.html','history/zungeru.html']) {
  assert.ok(readFileSync(new URL('../dist/'+path,import.meta.url),'utf8').includes('href="/hydropower.html"'));
}
for(const figure of ['700 MW','29 April 2024','336.56 MWh/h','357.92 MWh/h']) assert.ok(html.includes(figure));
console.log('Hydro model, camera projections, fallback sections and evidence links passed.');
