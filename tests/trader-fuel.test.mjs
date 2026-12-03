import test from 'node:test';
import assert from 'node:assert/strict';
import {adoptSupplier,bandsFor,chosenSupplier,dateWarning,fuelShift,matchingBand,referenceMonth,referenceNote,referenceOrder,referencePhrase,setBandControls,supplierChoices,supplyBands,tariffSource} from '../dist/trader-fuel.mjs';
import {planWindow} from '../dist/service-window-model.mjs';
import {bandHours} from '../dist/service-bands.mjs';
import {currentTariff,tariffDistributors} from '../dist/tariff-model.mjs';
import {compare,defaults} from '../dist/market-options-model.mjs';
import {plannerLink,readPlanner} from '../dist/cost-per-sale-model.mjs';

const fixture = (from,until,equipment=['barber'])=>({from,until,equipment});
const spend = {mode:'spend',spend:'4800',run:'6'};
const volume = {mode:'volume',price:'1200',litres:'0.75'};
for (const [label, input, target, expected] of [
  ['daily spend over a four-hour shift',spend,fixture(16,20),3200],
  ['daily spend over a five-hour overnight shift',spend,fixture(22,3),4000],
  ['measured fuel in four hours',volume,fixture(16,20),3600],
  ['measured fuel during a full day',volume,fixture(6,6),21600],
  ['fractional recorded runtime',{...spend,spend:3000,run:2.5},fixture(21,1),4800]
]) test(label,()=>{
  const rows=planWindow(target).results.grid.rows;
  const r=fuelShift(input,rows);
  assert.equal(Math.round(r.dailyCost),expected);
  assert.equal(r.full,null);
});
test('capacity and cost per haircut handoff use the same overnight schedule',()=>{
  const target=fixture(22,2);
  const rows=planWindow(target).results.grid.rows;
  const tooSmall=fuelShift({...spend,kw:.25},rows);
  assert.equal(tooSmall.full,0);
  const rated=fuelShift({...spend,kw:.55},rows);
  assert.equal(rated.full,4);
  const handoff=readPlanner(new URL(plannerLink('petrol',rated,target),'https://example.org').hash);
  assert.equal(handoff.cost,3200);
  assert.equal(handoff.trade,'barber');
  assert.match(handoff.note,/petrol.*next day/);
});
test('daily market schedule uses hours with demand, rejects invalid rates and runtime',()=>{
  assert.equal(fuelShift(volume,compare().grid.hours).dailyCost,21600);
  const rows=[{demand:1},{demand:0},{demand:2}];
  assert.equal(fuelShift(volume,rows).dailyCost,1800);
  for(const input of [{...spend,run:0},{...spend,run:25},{...volume,price:''},{...volume,litres:-1},{...spend,kw:'NaN'}]) {
    assert.throws(()=>fuelShift(input,rows),RangeError);
  }
});
test('prices and service commitment are paired; missing equipment quotes cannot become zero-cost power',()=>{
  assert.deepEqual(supplyBands.A,{tariff:209.5,duration:20});
  assert.deepEqual(supplyBands.B,{tariff:63.35,duration:16});
  // The opening example is the Abuja order now in force, read from the nationwide tables.
  const signed = currentTariff('abuja');
  assert.equal(tariffSource,signed.source);
  assert.equal(referenceMonth,signed.month);
  assert.equal(referenceMonth,'2026-12');
  assert.deepEqual(supplyBands.E,{tariff:signed.rates.E,duration:4});
  assert.equal(dateWarning('2025-12',Date.UTC(2026,11,3)),true);
  assert.equal(dateWarning('2026-09',Date.UTC(2026,11,3)),true);
  assert.equal(dateWarning('2026-09',Date.UTC(2026,9,1)),false);
  assert.equal(defaults.duration,supplyBands.A.duration);
  assert.equal(compare().solar.market,null);
  assert.equal(compare().diesel.market,null);
  assert.equal(compare({fuel:1200,genPrice:0}).diesel.market>0,true);
});
test('recorded petrol cost per haircut remains usable with an unknown output rating',()=>{
  const target=fixture(22,2);
  const r=fuelShift(spend,planWindow(target).results.grid.rows);
  const transfer=readPlanner(new URL(plannerLink('petrol',r,target),'https://example.org').hash);
  assert.equal(transfer.cost,3200);
  assert.match(transfer.note,/coverage unverified/);
});
test('fuel controls switch modes and clear stale share and handoff links after an invalid edit',async()=>{
  const {mountPetrol}=await import('../dist/trader-fuel-ui.mjs');
  const elements=new Map();
  const select=key => {
    if(!elements.has(key)) elements.set(key,Object.assign(new EventTarget(),{value:'',hidden:false}));
    return elements.get(key);
  };
  const f=name=>select('[data-fuel="'+name+'"]');
  const panel={hidden:true,querySelector:select};
  const saved=globalThis.location;
  globalThis.location={origin:'https://example.org',pathname:'/service-window.html'};
  try {
    const target=fixture(22,2);
    f('mode').value='spend';f('spend').value='4800';f('run').value='6';
    const app=mountPetrol(panel);
    app.update(planWindow(target).results.grid.rows,target);
    assert.equal(panel.hidden,false);
    assert.equal(f('share').hidden,false);
    assert.equal(f('sale').hidden,false);
    assert.match(f('result').textContent,/₦3,200/);
    assert.equal(select('[data-mode="volume"]').disabled,true);
    f('mode').value='volume';
    select('form').dispatchEvent(new Event('change'));
    assert.equal(f('share').hidden,true);
    assert.equal(f('sale').hidden,true);
    f('price').value='1200';f('litres').value='.75';
    select('form').dispatchEvent(new Event('input'));
    assert.match(f('result').textContent,/₦3,600/);
    assert.equal(select('[data-mode="spend"]').disabled,true);
    assert.match(decodeURIComponent(f('share').href),/example\.org\/service-window\.html/);
    app.clear();
    assert.equal(f('share').hidden,true);
  } finally {
    if(saved===undefined) delete globalThis.location;else globalThis.location=saved;
  }
});

test('each company offers the bands its newest order prices, paired with the committed hours',()=>{
  assert.deepEqual(supplierChoices().map(row=>row.key),tariffDistributors().map(row=>row.key));
  assert.equal(supplierChoices()[0].label,'Abuja DisCo (AEDC)');
  assert.equal(supplierChoices().find(row=>row.key==='ikeja').label,'Ikeja Electric (IE)');
  for (const {key} of tariffDistributors()) {
    const now=currentTariff(key), bands=bandsFor(key);
    for (const [band,hours] of Object.entries(bandHours)) {
      assert.deepEqual(bands[band],now.rates[band]===null ? undefined : {tariff:now.rates[band],duration:hours},key+' Band '+band);
    }
    assert.equal(referenceOrder(key).source,now.source);
    assert.equal(referenceOrder(key).page,'/distributors/'+key+'.html#tariffs');
  }
  assert.deepEqual(bandsFor('kano').B,{tariff:65.29,duration:16});
  assert.deepEqual(Object.keys(bandsFor('yola')),['A','B','C','D']);
  for (const unknown of ['aba-power','other','','constructor']) assert.deepEqual(bandsFor(unknown),{});
  assert.equal(referenceOrder('constructor').supplier,'abuja');
});
test('the note under the band says whose prices these are, where they apply and what the table leaves out',()=>{
  const today=Date.UTC(2026,11,3);
  assert.equal(referenceNote('abuja',today),'AEDC prices for non-maximum-demand customers in the Federal Capital Territory (Abuja) and Nasarawa. '
    +'The order does not name Kogi or Niger; enter the rate on your bill there. Nasarawa has its own electricity regulator, which can approve a different price. '
    +'Check against your latest bill. Hours are a band commitment. Set the start and actual hours observed for your location.');
  assert.match(referenceNote('eko',today),/^EKEDP prices for non-maximum-demand customers in Ogun\. The order does not name Lagos; enter the rate on your bill there\. Ogun has its own electricity regulator, which can approve a different price\./);
  assert.match(referenceNote('enugu',today),/Abia and Anambra have their own electricity regulators, which can approve different prices\./);
  assert.match(referenceNote('yola',today),/NERC’s table for YEDC prints no Band E price\./);
  assert.equal(referenceNote('kano',today),'KEDCO prices for non-maximum-demand customers in Jigawa, Kano and Katsina. '
    +'Check against your latest bill. Hours are a band commitment. Set the start and actual hours observed for your location.');
  assert.match(referenceNote('kano',Date.UTC(2027,3,15)),/This reference is over 90 days old\. Enter the rate on your latest bill\./);
  assert.equal(referencePhrase(),'December 2026 AEDC reference for the Federal Capital Territory (Abuja) and Nasarawa.');
  assert.equal(referencePhrase('port-harcourt'),'December 2026 PHED reference for Akwa Ibom, Bayelsa, Cross River and Rivers.');
  for (const {key} of tariffDistributors()) assert.doesNotMatch(referenceNote(key,today)+referencePhrase(key),/undefined|null|NaN|\[object/);
});
test('choosing a company loads its band price in that form and keeps a second form on the page in step',()=>{
  const control=extra=>Object.assign(new EventTarget(),{value:'',children:[],replaceChildren(...nodes){this.children=nodes;}},extra);
  const form=(band,tariff,hours)=>{
    const options=['custom','A','B','C','D','E'].map(value=>({value,disabled:false}));
    return {supplier:control(),band:control({value:band,options}),rate:control({value:String(tariff)}),hours:control({value:String(hours)}),note:control(),seen:[],refreshed:0};
  };
  const mount=f=>setBandControls({...f,refresh(){f.refreshed++;},onSupplier(key){f.seen.push(key);}});
  const first=form('B',63.35,16), second=form('B',63.35,16);
  const page=globalThis.document;
  globalThis.document={createElement:tag=>({tag})};
  try {
  mount(first);mount(second);
  assert.equal(chosenSupplier(),'abuja');
  assert.deepEqual(first.supplier.children.map(option=>option.value),tariffDistributors().map(row=>row.key));
  assert.deepEqual([first.supplier.value,second.supplier.value,first.band.value,second.band.value],['abuja','abuja','B','B']);
  assert.match(first.note.children[0],/^AEDC prices for non-maximum-demand customers/);
  assert.deepEqual(first.note.children.slice(1).map(node=>node.href ?? node),[currentTariff('abuja').source,' · ','/distributors/abuja.html#tariffs']);

  first.supplier.value='kano';
  first.supplier.dispatchEvent(new Event('change'));
  assert.equal(chosenSupplier(),'kano');
  assert.deepEqual([first.rate.value,first.hours.value,first.band.value,first.refreshed],['65.29','16','B',1]);
  // The second form still shows the Abuja price, so it can no longer call it Band B.
  assert.deepEqual([second.supplier.value,second.rate.value,second.band.value,second.refreshed],['kano','63.35','custom',0]);
  assert.deepEqual([first.seen,second.seen],[['abuja','kano'],['abuja','kano']]);
  assert.equal(second.note.children[1].textContent,'December 2026 NERC order NERC/2026/130, Table 3');
  assert.equal(second.note.children[3].textContent,'All KEDCO prices and where they apply');
  assert.equal(matchingBand(65.29,16),'B');
  assert.equal(matchingBand(63.35,16),'custom');

  first.band.value='E';
  first.band.dispatchEvent(new Event('change'));
  assert.deepEqual([first.rate.value,first.hours.value],['31.88','4']);
  // Yola's table prints no Band E price: the band is released and the entered price is left alone.
  first.supplier.value='yola';
  first.supplier.dispatchEvent(new Event('change'));
  assert.deepEqual([first.band.value,first.rate.value,first.hours.value],['custom','31.88','4']);
  assert.deepEqual(first.band.options.filter(option=>option.disabled).map(option=>option.value),['E']);
  first.supplier.value='jos';
  first.supplier.dispatchEvent(new Event('change'));
  assert.deepEqual(first.band.options.filter(option=>option.disabled),[]);
  first.band.value='C';
  first.band.dispatchEvent(new Event('change'));
  assert.deepEqual([first.rate.value,first.hours.value],['52.83','12']);
  first.rate.value='60';
  first.rate.dispatchEvent(new Event('input'));
  assert.equal(first.band.value,'custom');

  // A shared scenario names no company: the first table that holds its price and hours is adopted.
  assert.equal(adoptSupplier(209.5,20),'jos');
  assert.equal(adoptSupplier(68.96,16),'port-harcourt');
  assert.deepEqual([first.supplier.value,second.supplier.value],['port-harcourt','port-harcourt']);
  assert.equal(adoptSupplier(75,9),'port-harcourt');
  assert.equal(adoptSupplier(63.35,16),'abuja');
  assert.equal(chosenSupplier(),'abuja');
  } finally {
    if(page===undefined) delete globalThis.document;else globalThis.document=page;
  }
});
