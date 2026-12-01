import {writeFileSync,mkdirSync} from 'node:fs';
import {models,defaults,evaluate} from '../dist/model-engine.mjs';
import {lessons,references,flowSteps} from '../dist/lesson-data.mjs';
const to=(rel,s)=>writeFileSync(new URL(rel,import.meta.url),s);
mkdirSync(new URL('../dist/data/',import.meta.url),{recursive:true});
const out=['# PowerLens Nigeria · Model handbook','Release 1.0 · Editorial date 1 December 2026.','## How to use the seven models',
'Choose a model on the simulators page. Replace the starting assumptions with measured consumption, dated prices, a project quote, a budget or a documented policy assumption. Read the result beside its starting example. Download a scenario to preserve the exact inputs and formulas. A copied scenario URL includes the input values explicitly.',
'All starting prices, equipment capacities, discounts, fuel-use rates, project costs and operating assumptions are illustrative. They do not represent observed Nigerian tariffs or market averages. Values in this handbook are reproduced from the versioned calculation engine. Fixed-price cash flows assume no inflation. Money, capacity, annual energy and measurement intervals are kept distinct.',
'## Scope and verification','These models estimate bills, annual energy balance or financial consequences for specified assumptions. Network stability, infrastructure siting, appliance safety, affordability for real households, actual market remittance and engineering-grade adequacy need separate evidence. Missing payback or cost-recovery denominators display an explanation. Values are computed in-browser and downloaded on request. No user inputs leave the browser during calculation.',''];
for(const [id,m] of Object.entries(models)){
 const base=evaluate(id,defaults(id));
 out.push('## '+m.title,m.question,m.intro,'### Inputs and starting example','| Input | Unit | Starting value | Supported range |','|---|---|---:|---|');
 for(const f of m.inputs)out.push('| '+f.label+' | '+(f.unit||'Jurisdiction')+' | '+f.value+' | '+(f.type==='choice'?'36 states and FCT':f.min+'–'+f.max+(f.integer?' (whole years)':''))+' |');
 out.push('','### Equations',...m.equations.map(e=>'- '+e),'','### Default results','| Measure | Value | Unit |','|---|---:|---|');
 for(const r of base.results)out.push('| '+r.label+' | '+(r.value===null?'Unavailable':new Intl.NumberFormat('en-NG',{maximumFractionDigits:3}).format(r.value))+' | '+r.unit+' |');
 out.push('','### Interpretation',m.limits,'','### Background evidence',...m.sources.map(([n,url])=>'- ['+n+']('+url+')'),'');
}
to('../dist/data/model-methods.md',out.join('\n\n').replace(/\|\n\n\|/g,'|\n|')+'\n');
const articles=['# PowerLens Nigeria · Electricity school','Release 1.0 · 1 December 2026. Eight introductory lessons for students, households and business owners.'];
for(const [id,l] of Object.entries(lessons)){
 articles.push('## '+l.title,l.lede,...l.sections.flatMap(([h,s])=>['### '+h,s]));
 if(id==='flow')articles.push('### Six stages of the journey',...flowSteps.map(([h,p])=>'- **'+h+'**. '+p));
 articles.push('### Sources',...l.sources.map(k=>'- ['+references[k][0]+']('+references[k][1]+')'),'');
}
to('../dist/data/electricity-lessons.md',articles.join('\n\n')+'\n');
