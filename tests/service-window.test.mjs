import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialTarget, planWindow, readSolarShift, requiredHours} from '../dist/service-window-model.mjs';
import {compare} from '../dist/market-options-model.mjs';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' differs from ' + b);

test('counts shift hours only, with midnight exclusive and equal endpoints covering 24 hours', () => {
  assert.deepEqual(requiredHours(23, 0), [23]);
  assert.deepEqual(requiredHours(22, 2), [22, 23, 0, 1]);
  assert.deepEqual(requiredHours(17, 17), [...Array(7).keys()].map(i => i + 17).concat([...Array(17).keys()]));
  const {hours, load, energy, results} = planWindow(initialTarget);
  assert.equal(hours.length, 4);
  near(load, 1.95);
  near(energy, 7.8);
  for (const result of Object.values(results)) {
    assert.equal(result.full + result.partial + result.off, hours.length);
    near(result.missing + result.supplied, energy);
  }
});

test('wraps grid availability independently of the requested shift and prices only delivered energy', () => {
  const target = {...initialTarget, from: 22, until: 2};
  const {results} = planWindow(target, {start: 23, duration: 2, upgrade: 0, tariff: 215, generator: 1});
  assert.deepEqual(results.grid.rows.map(row => row.condition), ['off', 'full', 'full', 'off']);
  near(results.grid.dailyCost, 2 * 1.95 * 215);
  assert.equal(results.diesel.full, 0);
  assert.equal(results.diesel.partial, 4);
  near(results.diesel.missing, 3.8);
});

test('night shift uses energy charged in daylight and meets settled battery continuity', () => {
  const target = {from: 23, until: 1, equipment: ['fish']};
  const {solar} = planWindow(target).results;
  assert.equal(solar.full, 2);
  near(solar.rows[0].charge, solar.rows[1].opening);
  near(solar.rows[0].sun + solar.rows[1].sun, 0);
  for (const settings of [{panels: 0}, {storage: 0}, {power: 0}, {kwhPerKw: 0}]) {
    assert.equal(planWindow(target, settings).results.solar.off, 2);
  }
});

test('a 24-hour constant load agrees with the original dispatch and cost calculations', () => {
  const schedule = Array.from({length: 24}, () => ({fish: 0.75}));
  const original = compare({}, schedule);
  const {results} = planWindow({from: 7, until: 7, equipment: ['fish']});
  for (const [id, day] of Object.entries(original)) {
    assert.equal(results[id].full, day.full);
    near(results[id].dailyCost, day.market / 365);
    near(results[id].supplied, day.energy);
  }
  const empty = planWindow(initialTarget, {duration: 0, generator: 0, panels: 0});
  for (const result of Object.values(empty.results)) assert.equal(result.off, 4);
});

test('invalid targets and profiles cannot silently produce a favourable comparison', () => {
  for (const value of [-1, 24, 2.5, NaN]) assert.throws(() => requiredHours(value, 8), RangeError);
  for (const equipment of [[], ['desk'], ['fish', 'fish']]) {
    assert.throws(() => planWindow({...initialTarget, equipment}), RangeError);
  }
  for (const row of [{fish: Infinity}, {fish: -1}, {ice: '1.65'}, {desk: 0.5}, null]) {
    assert.throws(() => compare({}, Array(24).fill(row)), RangeError);
  }
  assert.throws(() => compare({}, Array(23).fill({})), RangeError);
});

test('both Solutions entry points expose the planner and its script exists', () => {
  for (const page of ['solutions', 'market-power-options']) {
    assert.match(readFileSync(new URL('../dist/' + page + '.html', import.meta.url), 'utf8'), /href="\/service-window\.html"/);
  }
  const page = readFileSync(new URL('../dist/service-window.html', import.meta.url), 'utf8');
  assert.match(page, /src="\/service-window-ui\.mjs"/);
  const quoteActions = [...page.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)]
    .map(match => match[0]).filter(link => /solar.quotes?|window-quotes/i.test(link));
  assert.deepEqual(quoteActions, ['<a id="window-quotes">Compare solar quotes for this shift</a>']);
  const fallback = page.match(/<noscript>(.*?)<\/noscript>/s)[1];
  const money = new Intl.NumberFormat('en-NG', {style: 'currency', currency: 'NGN', maximumFractionDigits: 0});
  const {energy, results} = planWindow(initialTarget);
  assert.ok(fallback.includes(energy + ' kWh'));
  for (const result of Object.values(results).filter(r=>r.dailyCost !== null)) assert.ok(fallback.includes(money.format(result.dailyCost)));
});

test('any edit hides handoff actions and a valid recomparison creates updated links', async () => {
  class TestNode extends EventTarget {
    hidden = true;
    children = [];
    value = '';
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    add(option) { this.append(option); }
    attrs = new Map();
    setAttribute(key,value) {this.attrs.set(key,String(value));}
    getAttribute(key) {return this.attrs.get(key);}
    setCustomValidity() {}
    get valueAsNumber() { return Number(this.value); }
  }
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id,new TestNode());
    return nodes.get(id);
  };
  const form = get('window-form');
  form.elements = {namedItem:get};
  const panel=get('owned-petrol');
  panel.querySelector=selector=>get('petrol'+selector);
  const fuel=name=>panel.querySelector('[data-fuel="'+name+'"]');
  fuel('mode').value='spend';
  const previousDocument = globalThis.document, previousOption = globalThis.Option, previousLocation=globalThis.location;
  globalThis.location={origin:'https://example.org',pathname:'/service-window.html'};
  globalThis.document = {querySelector:() => form, getElementById:get, createElement:() => new TestNode()};
  globalThis.Option = class {};
  try {
    await import('../dist/service-window-ui.mjs');
    const results = get('window-results'), gridLink = () => get('window-options').children[0].children.at(-1).href;
    assert.equal(results.hidden,false);
    assert.equal(get('window-options').children[3].children[1].textContent,'6 kW array yielding 3.5 kWh per kW a day, 8 usable kWh of storage and a 3 kW battery limit.');
    assert.equal(get('window-energy').textContent,'2.52 kWh');
    assert.equal(get('window-peak').textContent,'1.24 kW peak');
    assert.equal(get('window-shift-kind').textContent,'Illustrative shift');
    assert.equal(get('window-schedule').children[0].children[0].textContent,'2 sewing machines');
    assert.deepEqual(get('window-options').children.map(card=>card.hidden),[true,false,true,true]);
    assert.equal(get('window-tab-petrol').getAttribute('aria-selected'),'true');
    get('window-tab-diesel').dispatchEvent(new Event('click'));
    assert.equal(get('window-options').children[2].hidden,false);
    assert.equal(get('window-fuel-inputs').hidden,true);
    const left=new Event('keydown',{cancelable:true});Object.defineProperty(left,'key',{value:'ArrowLeft'});
    get('window-tab-diesel').dispatchEvent(left);
    assert.equal(get('window-tab-petrol').getAttribute('aria-selected'),'true');
    assert.equal(get('window-fuel-inputs').hidden,false);
    get('window-edit').dispatchEvent(new Event('click'));
    assert.equal(get('window-editor').hidden,false);
    assert.equal(get('window-edit').getAttribute('aria-expanded'),'true');
    get('window-cold-example').dispatchEvent(new Event('click'));
    assert.equal(get('window-shift-kind').textContent,'Edits pending');
    assert.equal(get('window-energy').textContent,'—');
    form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(get('window-editor').hidden,true);
    assert.equal(get('window-shift-kind').textContent,'Your shift');
    assert.match(gridLink(),/from=18&until=22/);
    assert.match(get('window-quotes').href,/from=18&until=22&equipment=fish%2Cstalls/);
    get('from').value = 20;
    form.dispatchEvent(new Event('input'));
    assert.equal(results.hidden,true);
    form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(results.hidden,false);
    assert.match(gridLink(),/from=20&until=22/);
    get('until').value = 23;
    form.dispatchEvent(new Event('change'));
    assert.equal(results.hidden,true);
    form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.equal(results.hidden,false);
    assert.match(gridLink(),/from=20&until=23/);
    assert.match(get('window-quotes').href,/from=20&until=23/);
    get('window-example').dispatchEvent(new Event('click'));
    assert.equal(results.hidden,true);
    form.dispatchEvent(new Event('submit',{cancelable:true}));
    assert.match(get('window-target').textContent,/8 hours with demand · 1.24 kW peak · 2.52 kWh/);
    assert.equal(get('window-options').children.length,4);
    assert.match(decodeURIComponent(get('window-share').href),/Owned petrol generator · coverage unknown · fuel cost pending/);
    fuel('spend').value=2400;fuel('run').value=4;fuel('kw').value=1;
    panel.querySelector('form').dispatchEvent(new Event('input'));
    assert.match(decodeURIComponent(get('window-share').href),/Owned petrol generator · 7\/8 active hours fully supplied · ₦4,800 fuel only/);
    assert.match(get('window-quotes').href,/custom=/);
    get('window-edit').dispatchEvent(new Event('click'));
    get('from').value = '21';
    get('until').value = '5';
    const [machines, iron, lights] = get('window-custom-rows').children;
    const field = (row, label) => row.children.find(child => child.children[0] === label).children[1];
    field(machines, 'Starts at').value = '21';
    field(iron, 'Starts at').value = '1';
    field(iron, 'Watts per appliance').value = '800';
    field(lights, 'Starts at').value = '21';
    form.dispatchEvent(new Event('input'));
    assert.equal(results.hidden, true);
    form.dispatchEvent(new Event('submit', {cancelable:true}));
    assert.equal(results.hidden, false);
    for (const supply of ['grid','petrol','diesel','solar']) {
      get('window-tab-' + supply).dispatchEvent(new Event('click'));
      assert.equal(get('window-tab-' + supply).getAttribute('aria-selected'), 'true');
      const url = new URL(get('window-quotes').href, globalThis.location.origin);
      assert.equal(url.pathname, '/solar-quotes.html');
      const saved = readSolarShift(url.hash);
      assert.deepEqual([saved.from,saved.until,saved.load,saved.energy], [21,5,1.04,2.32]);
      assert.deepEqual(saved.profile, [.24,.24,.24,.24,1.04,.24,.04,.04]);
      assert.deepEqual(saved.equipment.map(item=>item.label), ['Sewing machine','Iron','LED light']);
    }
  } finally {
    if(previousLocation===undefined) delete globalThis.location;else globalThis.location=previousLocation;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
    if (previousOption === undefined) delete globalThis.Option; else globalThis.Option = previousOption;
  }
});

test('tailoring example uses actual overlapping loads and retains its custom solar handoff',async()=>{
  const {tailoringExample,solarShiftLink,readSolarShift}=await import('../dist/service-window-model.mjs');
  const p=planWindow(tailoringExample,{start:9,duration:8,tariff:200,upgrade:0,generator:1});
  assert.deepEqual(p.profile,[.24,.24,.24,.24,1.24,.24,.04,.04]);
  assert.equal(p.load,1.24);assert.equal(p.energy,2.52);assert.equal(p.active,8);
  near(p.results.grid.dailyCost,504);
  assert.equal(p.results.diesel.partial,1);
  near(p.results.diesel.missing,.24);
  const result=readSolarShift(new URL(solarShiftLink(tailoringExample),'https://example.org').hash);
  assert.deepEqual(result.profile,p.profile);
  assert.equal(result.energy,2.52);
  assert.equal(result.load,1.24);
  assert.deepEqual(result.equipment.map(r=>[r.label,r.quantity,r.from,r.hours]),[['Sewing machine',2,9,6],['Iron',1,13,1],['LED light',4,9,8]]);
});

test('timed loads wrap midnight, distinguish idle from full, and price only the active hours',async()=>{
  const {petrolPlan} = await import('../dist/trader-fuel.mjs');
  const {plannerLink,readPlanner}=await import('../dist/cost-per-sale-model.mjs');
  const target={from:21,until:3,equipment:[],custom:[
    {label:'Cooler',watts:500,quantity:2,from:23,hours:2},
    {label:'Lamp',watts:40,quantity:1,from:0,hours:2}
  ]};
  const plan=planWindow(target,{start:0,duration:2,upgrade:0,tariff:100});
  assert.deepEqual(plan.profile,[0,0,1,1.04,.04,0]);
  assert.deepEqual(plan.results.grid.rows.map(row=>row.condition),['idle','idle','off','full','full','idle']);
  assert.equal(plan.active,3);assert.equal(plan.results.grid.full,2);near(plan.results.grid.dailyCost,108);
  const petrol=petrolPlan({mode:'spend',spend:1800,run:3,kw:1},plan.results.grid.rows);
  assert.equal(petrol.dailyCost,1800);assert.equal(petrol.full,2);assert.equal(petrol.partial,1);near(petrol.missing,.04);
  const link=readPlanner(new URL(plannerLink('petrol',petrol,target),'https://example.org').hash);
  assert.match(link.note,/2 of 3 active hours fully supplied during the 6-hour shift/);
  const noRating=petrolPlan({mode:'spend',spend:1800,run:3},plan.results.grid.rows);
  assert.equal(noRating.full,null);assert.equal(noRating.dailyCost,1800);
  const noFuel=petrolPlan({mode:'volume',kw:2},plan.results.grid.rows);
  assert.equal(noFuel.full,3);assert.equal(noFuel.dailyCost,null);
});

test('custom labels, wattages and in-shift periods are validated for the form and URL',async()=>{
  const {solarShiftLink,readSolarShift}=await import('../dist/service-window-model.mjs');
  const row={label:'Lamp',watts:25,quantity:2,from:22,hours:1};
  const target={from:21,until:3,equipment:[],custom:[row]};
  for(const change of [{label:''},{watts:Infinity},{watts:0},{quantity:1.5},{from:5},{hours:6}]){
    const t={...target,custom:[{...row,...change}]};
    assert.throws(()=>planWindow(t),RangeError);
    assert.equal(readSolarShift(new URL(solarShiftLink(t),'https://example.org').hash),null);
  }
  assert.throws(()=>planWindow({...target,custom:Array(13).fill(row)}),RangeError);
  const {profile}=planWindow({...target,equipment:['barber']});
  assert.deepEqual(profile,[.55,.6,.55,.55,.55,.55]);
});

test('the photographic planner renders the approved illustration and a valid tailoring schedule before scripts',()=>{
  const page=readFileSync(new URL('../dist/service-window.html',import.meta.url),'utf8');
  const strip=/<figure class="window-feature-photo">([\s\S]*?)<\/figure>/.exec(page)[1];
  assert.equal((strip.match(/<img /g)||[]).length,1);
  assert.match(strip,/src="\/assets\/feature-edition\/tailor-workbench.webp"/);
  assert.match(strip,/<figcaption>Editorial illustration/i);
  assert.match(page,/<h1>Power for my shop<\/h1>/);
  assert.match(page,/aria-controls="window-editor"/);
  assert.match(page,/2 sewing machines<\/th><td>09:00–15:00/);
  assert.match(page,/1 iron<\/th><td>13:00–14:00/);
  assert.match(page,/4 LED lights<\/th><td>09:00–17:00/);
  assert.match(page,/id="window-energy">2.52 kWh/);
  assert.match(page,/id="window-peak">1.24 kW peak/);
  const supplies = ['grid','petrol','diesel','solar'];
  assert.deepEqual([...page.matchAll(/id="window-tab-(\w+)" role="tab"/g)].map(m=>m[1]),supplies);
  for (const supply of supplies) {
    assert.ok(page.includes('aria-controls="window-panel-'+supply+'"'));
    assert.ok(page.includes('role="tabpanel" aria-labelledby="window-tab-'+supply+'"'));
  }
});
