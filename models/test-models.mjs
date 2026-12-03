import test from 'node:test';
import assert from 'node:assert/strict';
import {models,defaults,evaluate,crf,states} from '../dist/model-engine.mjs';
import {guideValues,guideToModel,sensitivity} from '../dist/sme-guide.mjs';
import {lessons,references,flowSteps} from '../dist/lesson-data.mjs';
import fs from 'node:fs';
const fixture=(id,edits={})=>evaluate(id,{...defaults(id),...edits});
function output(id,edits,label) {const v=fixture(id,edits);assert.deepEqual(v.errors,[]);const item=v.results.find(x=>x.label===label);assert(item,label);return item.value;}
function approx(actual,expected){assert(Math.abs(actual-expected)<1e-7*Math.max(1,Math.abs(expected)),actual+' vs '+expected);}
for(const id of Object.keys(models)){
 test(id+' accepts every documented default and returns finite meaningful values',()=>{
  const r=fixture(id);assert.equal(r.errors.length,0);assert(r.results.length>=5);
  for(const m of r.results)assert(m.value===null||Number.isFinite(m.value));assert.equal(new Set(r.results.map(o=>o.label)).size,r.results.length);
 });
 test(id+' rejects empty, out-of-range and non-finite numeric fields',()=>{
  const f=models[id].inputs.find(x=>x.type!=='choice');for(const val of ['', ' ',undefined,null,'NaN',Infinity,f.min-1,f.max+1])assert(fixture(id,{[f.key]:val}).errors.length);
 });
}
test('tariff reconciles public obligation and received cash separately from levy',()=>{
 const d={use:120,block:50,low:40,price:100,levy:10,cost:150,paid:50,collected:80};
 assert.equal(output('tariff',d,'Monthly customer bill'),9700);
 assert.equal(output('tariff',d,'Public contribution due'),8300);
 assert.equal(output('tariff',d,'Cash received by the sector'),11910);
 assert.equal(output('tariff',d,'Cash gap after both payments'),6090);
 assert.equal(output('tariff',{use:0},'Monthly customer bill'),0);
});
test('tariff above accounted cost shows positive surplus and no negative subsidy',()=>{
 const d={use:100,block:0,price:200,levy:0,cost:150,collected:100,paid:100};
 assert.equal(output('tariff',d,'Public contribution due'),0);assert.equal(output('tariff',d,'Cash above modelled cost'),5000);
});
test('generation does not double-discount observed utilisation by availability',()=>{
 const d={gasMW:100,gasCF:60,gasAvail:80,hydroMW:0,solarMW:0,loss:10};
 approx(output('generation',d,'Annual gross generation'),525.6);
 approx(output('generation',d,'Annual delivered energy'),473.04);
 approx(output('generation',{...d,gasAvail:40},'Average gross output'),40);
});
test('national reform honours network ceiling and uses separate arrears appropriation',()=>{
 const d={gasBase:100,fuel:100,existing:0,green:0,limit:80,gridSpend:0,loss:0,meter:100,collection:100,cost:200,retail:100,sub:100,debt:3,repay:10};
 approx(output('reform',d,'Delivered energy'),.7008);approx(output('reform',d,'Public contribution due'),70.08);
 approx(output('reform',d,'Current cash gap'),0);approx(output('reform',d,'Closing modelled arrears'),0);
 approx(output('reform',{...d,meter:0,unmetered:50},'Current cash gap'),35.04);
 approx(output('reform',{...d,gridSpend:40,gridGain:1},'Delivered energy'),.876);
});
test('zero-rate CRF and discounted future battery replacement match independent arithmetic',()=>{
 assert.equal(crf(0,10),.1);approx(crf(10,2),1.21/2.1);
 const d={use:100,sized:100,grid:100,solar:100000,batt:20000,bLife:4,sLife:10,smaint:1000,interest:0,hybrid:0};
 assert.equal(output('household',d,'Solar with battery'),15000);assert.equal(output('household',d,'Grid–solar hybrid'),120000);
 assert.equal(output('household',{...d,hybrid:100},'Grid–solar hybrid'),15000);
 const y={...d,sLife:8};assert.equal(output('household',y,'Solar with battery'),16000);
});
test('household solar cost follows the monthly use entered, from the use its priced installation serves',()=>{
 const start=defaults('household');
 assert.equal(start.sized,start.use);
 const d={use:100,sized:100,grid:100,solar:100000,batt:20000,bLife:4,sLife:10,smaint:1000,interest:0,hybrid:0};
 assert.equal(output('household',{...d,use:300},'Solar with battery'),45000);
 assert.equal(output('household',{...d,use:50},'Solar with battery'),7500);
 assert.equal(output('household',{...d,sized:200},'Solar with battery'),7500);
 assert.equal(output('household',{...d,use:300,hybrid:50},'Grid–solar hybrid'),.5*45000+.5*360000);
 const base=output('household',{},'Solar with battery');
 for(const use of [60,600,2000]){
  approx(output('household',{use},'Solar with battery'),base*use/start.use);
  approx(output('household',{use,sized:use},'Solar with battery'),base);
 }
 assert(output('household',{use:600},'Solar with battery')>output('household',{use:600},'Grid only'));
 assert(fixture('household',{sized:0}).errors.length);
});
test('petrol and diesel consumption are compared for the same annual energy',()=>{
 const d={use:100,petrol:1000,pf:.4,pcap:0,pmaint:0,diesel:1200,df:.3,dcap:0,dmaint:0};
 assert.equal(output('household',d,'Petrol generator'),480000);
 assert.equal(output('household',d,'Diesel generator'),432000);
});
test('SME lost contribution, capex recovery, and non-positive benefit handling',()=>{
 const d={days:1,hours:10,load:2,out:50,base:0,future:100,grid:100,improved:200,margin:1000,fixed:0,newfixed:0,upgrade:36000,life:2,interest:0};
 assert.equal(output('sme',d,'Current annual economic cost'),72000);assert.equal(output('sme',d,'Upgrade annual economic cost'),54000);
 assert.equal(output('sme',d,'Simple payback'),1);assert.equal(output('sme',{...d,margin:100},'Simple payback'),null);
});
test('SME receipts reconcile to existing backup energy and keep cash independent of lost trading value',()=>{
 const v=defaults('sme');
 const guide={...guideValues(v),low:0};
 const update=guideToModel(guide,v);
 assert(!update.error);
 approx(update.changes.old,v.old);
 approx(update.changes.out,v.out);
 const scenario=sensitivity(v,0);
 assert.equal(Math.round(scenario.lowAnnualEconomicSaving),-414754);
 assert.equal(Math.round(scenario.highAnnualEconomicSaving),2209646);
 assert.equal(Math.round(scenario.annualRunningCashAfter-scenario.annualRunningCashBefore),20342);
 const receipts=guideToModel({...guide,hours:8,outage:2,receipts:15000},v);
 const edited={...v,...receipts.changes};
 approx(Number(guideValues(edited).receipts),15000);
 assert.equal(edited.out,25);
 assert.equal(sensitivity({...edited,margin:0},0).highAnnualTradingContributionRecovered,0);
});
test('SME guide rejects inconsistent hours, receipts and estimates, and handles genuine zero use',()=>{
 const v=defaults('sme'),guide={...guideValues(v),low:0};
 for(const edits of [{hours:''},{outage:10},{low:4501},{high:-1},{receipts:-1},{outage:0,receipts:1}]){
   assert(guideToModel({...guide,...edits},v).error);
 }
 const unused=guideToModel({...guide,receipts:0,outage:0},v);
 assert(!unused.error);assert.equal(unused.changes.old,v.old);
 assert(guideToModel(guide,{...v,base:0}).error);
 assert(guideToModel({...guide,outage:0.00001},v).error);
});
test('solar without storage has zero battery cost and closed-form payback',()=>{
 const d={daily:5,sun:5,pr:100,used:100,night:0,pvCost:100000,avoided:100,maint:0,r:0,life:10};
 assert.equal(output('solar',d,'Estimated PV capacity'),1);assert.equal(output('solar',d,'Battery nameplate capacity'),0);
 assert.equal(output('solar',d,'Estimated installed cost'),100000);assert.equal(output('solar',d,'Net present value'),1725000);
 assert.equal(output('solar',{...d,avoided:0},'Simple payback'),null);
});
test('battery charge and discharge losses increase PV size and physically usable capacity',()=>{
 const d={daily:8,sun:4,pr:100,used:100,night:100,dod:50,charge:80,eff:80};
 approx(output('solar',d,'Battery nameplate capacity'),20);approx(output('solar',d,'Estimated PV capacity'),3.125);
});
test('starting solar price states its basis and is no lower than the published utility-scale benchmark',()=>{
 // IRENA 2024 global utility-scale average, US$691/kW, at the ₦1,392.01/US$ reference rate used in the blueprint.
 const price=defaults('solar').pvCost;
 assert(price>=691*1392.01,price+' is below the utility-scale benchmark');
 assert(price>=900*1392.01*.99&&price<=2000*1392.01,price+' is outside the blueprint installation range');
 assert(models.solar.limits.includes('₦'+price.toLocaleString('en-NG')+'/kWp'));
 assert(models.solar.sources.some(([name])=>name.includes('IRENA')));
});
test('state caps delivered energy, correctly converts GWh to naira and handles zero cash denominator',()=>{
 const d={homes:0,anchor:100,mw:100,factor:100,line:50,loss:20,cap:1,grant:0,life:10,interest:0,fixed:0,variable:100,price:100,pay:100};
 approx(output('state',d,'Energy delivered'),40);approx(output('state',d,'Annual revenue requirement'),5.1);
 approx(output('state',d,'Retail rate to recover cost'),127.5);
 approx(output('state',d,'Annual support required'),1.1);
 assert.equal(output('state',{...d,loss:100},'Retail rate to recover cost'),null);
 assert.equal(output('state',{...d,pay:0},'Retail rate to recover cost'),null);
 for(const place of states) assert.equal(fixture('state',{place}).errors.length,0);
 assert.equal(states.length,37);assert(fixture('state',{place:'outside'}).errors.length);
});
test('guard missing models, supported life intervals and tiny rates',()=>{
 assert(evaluate('constructor',{}).errors.length);assert(fixture('solar',{life:2.5}).errors.length);
 approx(crf(1e-10,10),.1);
});
test('article and simulator navigation covers all topics, links and sources',()=>{
 const url=path=>new URL(path,import.meta.url), mh=fs.readFileSync(url('../dist/models.html'),'utf8'),lh=fs.readFileSync(url('../dist/learn.html'),'utf8');
 assert.equal(Object.keys(models).length,7);assert.equal(Object.keys(lessons).length,8);assert.equal(flowSteps.length,6);
 for(const id of Object.keys(models))assert(mh.includes('href="?model='+id+'"'));
 const lessonLinks=[...lh.matchAll(/href="([^"]+)"/g)].map(([,href])=>new URL(href,'https://example.invalid/learn.html'));
 for (const [id,lesson] of Object.entries(lessons)) {
   assert(lessonLinks.some(link=>link.origin==='https://example.invalid' && link.pathname==='/learn.html' && link.searchParams.get('lesson')===id),id);
   assert(Object.hasOwn(models,lesson.model));
   for(const key of lesson.sources) assert.equal(new URL(references[key][1]).protocol,'https:');
 }
});

test('SME break-even reflects the sign of extra cost and gained or lost trading hours', async () => {
 const {breakEvenExplanation} = await import('../dist/sme-summary.mjs');
 const values = defaults('sme');
 const range = sensitivity(values, 0);
 approx(range.annualTradingHoursRecovered, 583.2);
 const extra = range.annualRunningCashAfter - range.annualRunningCashBefore + range.annualEquipmentCost;
 const threshold = extra / range.annualTradingHoursRecovered;
 approx(output('sme',{margin:threshold},'Annual economic saving'),0);
 assert.match(breakEvenExplanation(range), /about ₦711 per recovered/);
 const describe = (hours, cost) => breakEvenExplanation({
   annualTradingHoursRecovered:hours, annualRunningCashBefore:100,
   annualRunningCashAfter:100+cost, annualEquipmentCost:0,
 });
 assert.match(describe(10,-100), /contribute ₦0/);
 assert.match(describe(10,0), /contribute ₦0/);
 assert.match(describe(0,100), /₦100 more per year/);
 assert.match(describe(0,-100), /saves about ₦100/);
 assert.match(describe(0,0), /any hourly contribution/);
 assert.match(describe(-10,-100), /up to about ₦10 per lost hour/);
 assert.match(describe(-10,100), /cannot break even/);
 assert.match(describe(-10,0), /only if those lost hours contribute ₦0/);
});
