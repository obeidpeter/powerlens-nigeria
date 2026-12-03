import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compare} from '../dist/market-options-model.mjs';
import {initialHour} from '../dist/solutions-workbench.mjs';

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const number = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 2});
const template = read('../scripts/solutions-workbench.html');
const pages = ['solutions','market-power-options'].map(slug => read('../dist/' + slug + '.html'));

test('both entry points render the same accessible simulator with real equipment assets', () => {
  for (const page of pages) {
    const commonControls = template.slice(template.indexOf('<div class="lab-layout">'));
    assert.ok(page.includes(commonControls));
    assert.ok(page.includes(page === pages[0] ? '<h1 id="lab-title">PowerLens Solutions Lab' : '<h1 id="lab-title">Power options for a market'));
    assert.equal((page.match(/<h1[ >]/g) ?? []).length,1);
    const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size,ids.length);
    for (const [,id] of template.matchAll(/\bfor="([^"]+)"/g)) assert.ok(ids.includes(id));
  }
  for (const [,src] of template.matchAll(/<img src="([^"]+)"/g)) {
    assert.equal(readFileSync(new URL('../dist' + src,import.meta.url)).subarray(8,12).toString(),'WEBP');
  }
});

test('server-rendered starting hour, hourly conditions and daily market costs use the model', () => {
  const model = compare();
  for (const [,key,card] of template.matchAll(/<article class="lab-card" data-option="(\w+)">([\s\S]*?)<\/article>/g)) {
    const start = model[key].hours[18];
    assert.equal(card.match(/data-result="supply">([^<]+)/)[1].toLowerCase(),start.condition);
    // The card shows what the script will render: energy to two decimal places.
    assert.equal(card.match(/data-result="energy">([^<]+)/)[1],number.format(start.supplied) + ' kWh');
    assert.ok(card.includes('Full supply for ' + model[key].full + ' of 24 hours'));
    if (model[key].market === null) {
      assert.match(card,/data-result="cost">Enter /);
      continue;
    }
    const unitCost = Number(card.match(/data-result="cost">₦([^<]+)/)[1].replaceAll(',',''));
    assert.equal(unitCost,Math.round(model[key].market/365));
  }
});
test('shared scenarios retain midnight and the final hour and reject invalid hour values', () => {
  for (const [input,expected] of [['0',0],['18',18],['23',23],['',18],['24',18],['-1',18],['1.5',18],['bad',18]]) {
    assert.equal(initialHour(new URLSearchParams({hour:input})),expected);
  }
});
