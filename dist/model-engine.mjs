/* All displayed prices and model parameters are user-editable illustrative assumptions. */
const field = (key, label, unit, value, max, min=0) => ({key,label,unit,value,min,max});
const pct = (key,label,value,min=0) => field(key,label,'%',value,100,min);
const money = (key,label,value) => field(key,label,'₦',value,1e12);
const rate = (key,label,value) => field(key,label,'₦/kWh',value,1e5);
const years = (key,label,value) => ({...field(key,label,'years',value,60,1),integer:true});
const row = (label,value,unit,description='') => ({label,value,unit,description});
export const states = ['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'];
const EIA='https://www.eia.gov/energyexplained/electricity/measuring-electricity.php';
const NERC='https://nerc.gov.ng/faq/electricity-tariffs/';
const FUEL='https://nerc.gov.ng/resources/nerc-q2-2026-report-highlights/';
const SOLAR='https://www.energy.gov/cmei/systems/solar-photovoltaic-system-design-basics';
const CAPACITY='https://www.eia.gov/tools/glossary/index.php?id=Capacity_Factor';
const factors = n => n / 100;
export function crf(r,n) {
  if(r === 0) return 1/n;
  const x=r/100;
  return x/-Math.expm1(-n*Math.log1p(x));
}
function replacementPV(amount,interval,life,interest) {
  let pv=0;
  for(let t=interval;t<life;t+=interval) pv+=amount/(1+interest/100)**t;
  return pv;
}
const base = {
tariff: {
  title:'Electricity tariff', group:'Households & bills',
  question:'Who pays for a discounted unit of electricity?',
  intro:'Try a protected first block of units and a levy on heavier use. Follow the bill, the public contribution and the cash actually received.',
  inputs:[field('use','Monthly consumption','kWh',180,1e7),rate('cost','Cost-recovery price',180),rate('price','Standard retail tariff',120),field('block','Protected first block','kWh',50,1e7),rate('low','Protected-block tariff',60),rate('levy','Levy on units above the block',0),pct('paid','Public contribution paid',75),pct('collected','Customer bill collected',100)],
  equations:['Protected units = min(consumption, block). Remaining units = consumption − protected units.','Customer bill = protected units × protected tariff + remaining units × (retail tariff + levy).','Public contribution due = max(energy cost − bill, 0). Cash received = bill × collection share + contribution due × public payment share.'],
  limits:'One illustrative account for one month. Cost recovery and any levy are pooled within this account. A real lifeline scheme would pool across customers and depend on eligibility, household size, service quality and a funding rule. VAT, fixed charges, arrears and vending deductions are excluded. Use the tariff on your own bill.',
  sources:[['NERC tariff guidance',NERC]],
  run(v) {
    const protectedUnits=Math.min(v.block,v.use), unprotected=v.use-protectedUnits;
    const bill=protectedUnits*v.low+unprotected*(v.price+v.levy);
    const cost=v.use*v.cost, due=Math.max(0,cost-bill), paid=due*factors(v.paid), cash=bill*factors(v.collected)+paid;
    return [row('Monthly customer bill',bill,'₦'),row('Public contribution due',due,'₦'),row('Cash received by the sector',cash,'₦'),row('Public contribution received',paid,'₦'),row('Cash gap after both payments',Math.max(0,cost-cash),'₦'),row('Cash above modelled cost',Math.max(0,cash-cost),'₦'),row('Levy included in bill',unprotected*v.levy,'₦')];
  }
},
generation: {
  title:'Generation mix',group:'System planning',question:'How much energy can a mix of plants produce in one year?',
  intro:'Compare gas, hydro and solar using annual energy. Change the plant mix, output assumption, mechanical availability and network losses.',
  inputs:['Gas','Hydro','Solar'].flatMap((technology,i)=> {
    const id=technology.toLowerCase();
    return [field(id+'MW',technology+' nameplate capacity','MW',[500,200,100][i],1e6),pct(id+'CF',technology+' target annual capacity factor',[60,47,20][i]),pct(id+'Avail',technology+' physical availability',[80,90,98][i])];
  }).concat(pct('loss','Network energy loss',10)),
  equations:['For each technology, realised capacity factor = min(target annual capacity factor, physical availability). Gross annual energy (GWh) = MW × 8,760 × realised factor / 1,000.','Delivered energy = sum of gross energy × (1 − network loss). Average gross MW = gross GWh / 8.76.'],
  limits:'A non-leap year and flat annual averages. The target capacity factor already includes utilisation, fuel and weather. Availability caps that factor, so ordinary outages are not counted twice. Annual energy cannot establish evening adequacy, ramping capability, local reliability or transmission constraints.',
  sources:[['EIA capacity factor definition',CAPACITY],['NERC generation reporting',FUEL]],
  run(v) {
    const energy={};
    for(const id of ['gas','hydro','solar']) energy[id]=v[id+'MW']*8.76*factors(Math.min(v[id+'CF'],v[id+'Avail']));
    const sum=energy.gas+energy.hydro+energy.solar;
    return [row('Annual gross generation',sum,'GWh'),row('Annual delivered energy',sum*(1-factors(v.loss)),'GWh'),row('Average gross output',sum/8.76,'MW'),...Object.entries(energy).map(([id,n])=>row(id[0].toUpperCase()+id.slice(1)+' output',n,'GWh'))];
  }
},
reform: {
  title:'National reform',group:'System planning',question:'Can more generation, better billing and subsidy payments close the cash gap?',
  intro:'Test a simplified annual electricity market. Fuel availability limits thermal output. Network capacity caps delivery. Meter coverage and collections affect how much cash returns.',
  inputs:[field('gasBase','Gas capacity available before fuel restriction','MW',4600,1e6),pct('fuel','Gas-supported operating share',70),field('existing','Other average generation','MW',900,1e6),field('green','Additional renewable nameplate','MW',500,1e6),pct('cf','Additional renewable capacity factor',20),field('limit','Existing average delivery ceiling','MW',4100,1e6),field('gridSpend','Network investment','₦ bn',60,1e6),field('gridGain','Assumed deliverable gain per ₦bn','MW/₦bn',1,1000),pct('loss','Physical distribution losses',10),pct('meter','Share of energy on metered accounts',60),pct('unmetered','Unmetered energy value captured in bills',65),pct('collection','Collection on customer bills',80),rate('retail','Retail tariff',120),rate('cost','Service cost per delivered unit',180),pct('sub','Subsidy obligation actually paid',70),field('debt','Opening validated arrears','₦ bn',600,1e6),field('repay','Arrears appropriation outside current bills','₦ bn',90,1e6)],
  equations:['Average available MW = gas MW × fuel share + other average MW + renewable MW × capacity factor. Throughput = min(available MW, existing delivery ceiling + grid investment × assumed gain).','Delivered TWh = throughput × 8,760 / 1,000,000 × (1 − physical loss). Billed TWh = delivered TWh × [metered energy share + (1 − metered share) × unmetered billing yield].','Bills (₦bn) = billed TWh × tariff. Public obligation = delivered TWh × max(cost − tariff, 0). Current cash gap = max(0, delivered cost − customer receipts − public receipts).','Closing modelled arrears = max(opening validated arrears − separately funded repayment, 0) + current cash gap.'],
  limits:'A one-year accounting experiment. Metering is expressed as a share of energy and assumes perfect billing of metered volume. It does not mean every new meter will raise collections. The investment-to-MW gain is a user hypothesis. Capital funding is ring-fenced and shown separately. Historical debt interest, contracts, fixed costs, outages, weather covariance and investment lead times are excluded.',
  sources:[['NERC quarterly operating and commercial measures',FUEL],['NERC billing and collection definitions','https://nerc.gov.ng/wp-content/uploads/2026/01/2025_Q3-Report.pdf']],
  run(v) {
    const available=v.gasBase*factors(v.fuel)+v.existing+v.green*factors(v.cf), ceiling=v.limit+v.gridSpend*v.gridGain;
    const delivered=Math.min(ceiling,available)*0.00876*(1-factors(v.loss)), billed=delivered*(factors(v.meter)+(1-factors(v.meter))*factors(v.unmetered));
    const bills=billed*v.retail, receipts=bills*factors(v.collection), subsidy=delivered*Math.max(v.cost-v.retail,0), paid=subsidy*factors(v.sub), gap=Math.max(0,delivered*v.cost-receipts-paid);
    return [row('Delivered energy',delivered,'TWh/year'),row('Current cash gap',gap,'₦ bn'),row('Closing modelled arrears',Math.max(0,v.debt-v.repay)+gap,'₦ bn'),row('Energy billed',billed,'TWh/year'),row('Customer receipts',receipts,'₦ bn'),row('Public contribution due',subsidy,'₦ bn'),row('Public contribution received',paid,'₦ bn'),row('Average available output above ceiling',Math.max(0,available-ceiling),'MW'),row('Separate network capital budget',v.gridSpend,'₦ bn')];
  }
},
household: {
  title:'Household power costs',group:'Households & bills',question:'What would the same electricity use cost from five different sources?',
  intro:'Compare grid, petrol, diesel, solar with storage, and a grid–solar hybrid. Every option supplies the same annual demand under your assumptions.',
  inputs:[field('use','Monthly household use','kWh',180,1e7,1),rate('grid','Grid tariff',120),field('petrol','Petrol price','₦/litre',1000,1e5),field('pf','Petrol consumption','litres/kWh',0.45,10),money('pcap','Petrol generator purchase',250000),money('pmaint','Petrol generator annual maintenance',35000),field('diesel','Diesel price','₦/litre',1350,1e5),field('df','Diesel consumption','litres/kWh',0.33,10),money('dcap','Diesel generator purchase',600000),money('dmaint','Diesel generator annual maintenance',50000),years('genLife','Generator cost-recovery life',6),money('solar','Solar and initial battery installed cost',3000000),field('sized','Monthly use the solar installation is sized for','kWh',180,1e7,1),money('smaint','Solar annual maintenance',35000),money('batt','Battery replacement',650000),years('bLife','Battery replacement interval',7),years('sLife','Solar project life',20),pct('interest','Annual financing / discount rate',12),pct('hybrid','Hybrid energy supplied by solar',55)],
  equations:['Annual kWh = monthly kWh × 12. Grid cost = annual kWh × tariff. Fuel cost = annual kWh × litres/kWh × fuel price.','Annual generator cost = fuel + maintenance + purchase × capital recovery factor (CRF). CRF = r / [1 − (1 + r)^−years], or 1 / years when r = 0.','Solar annual cost = [(initial cost + discounted future battery replacements) × CRF + maintenance] × (monthly use ÷ monthly use the installation is sized for). Replace only before project end.','Hybrid cost = solar share × full solar annual cost + grid share × grid annual cost. This estimates a proportionally resized solar installation.'],
  limits:'This is an annual cost comparison assuming every scenario meets demand. The solar cost, battery replacement and solar maintenance entered describe an installation sized for a stated monthly use. They are scaled in proportion to the monthly use being compared. Quotes include fixed costs, so enter a quote sized for your own use where you have one. Generator purchase and maintenance stay as entered. Solar adequacy, generator sizing, fuel use at partial load, grid availability and financing fees need separate checks. Solar and hybrid equipment costs rarely scale exactly in proportion to energy. All unit prices are illustrative inputs. Inflation, taxes, export income, salvage and extraordinary repairs are excluded.',
  sources:[['EIA electricity measurement',EIA],['DOE solar system components',SOLAR]],
  run(v) {
    const kWh=v.use*12, grid=kWh*v.grid, genCR=crf(v.interest,v.genLife);
    const petrol=kWh*v.petrol*v.pf+v.pmaint+v.pcap*genCR, diesel=kWh*v.diesel*v.df+v.dmaint+v.dcap*genCR;
    // The priced installation serves v.sized kWh a month. Resize it to the use being compared.
    const quoted=(v.solar+replacementPV(v.batt,v.bLife,v.sLife,v.interest))*crf(v.interest,v.sLife)+v.smaint;
    const solar=quoted*v.use/v.sized, hybrid=solar*factors(v.hybrid)+grid*(1-factors(v.hybrid));
    return [row('Grid only',grid,'₦/year'),row('Petrol generator',petrol,'₦/year'),row('Diesel generator',diesel,'₦/year'),row('Solar with battery',solar,'₦/year'),row('Grid–solar hybrid',hybrid,'₦/year'),row('Annual comparable consumption',kWh,'kWh/year')];
  }
},
sme: {
  title:'SME outage costs',group:'Business & investment',question:'How much is interrupted trading costing a business?',
  intro:'Compare today’s backup with a proposed improvement. Count the contribution lost when work stops, then compare it with the cost of restoring those hours.',
  inputs:[field('days','Trading days per month','days',24,31,1),field('hours','Opening hours per day','hours',9,24,0.1),field('load','Average operating load','kW',4,1e6),pct('out','Share of opening time without grid',45),pct('base','Outage hours covered by existing backup',35),pct('future','Outage hours covered after upgrade',85),rate('grid','Grid tariff',120),rate('old','Existing backup variable cost',510),rate('improved','Upgrade backup variable cost (all covered hours)',200),field('margin','Contribution lost per unserved hour','₦/hour',4500,1e10),money('fixed','Existing annual backup overhead',90000),money('newfixed','Post-upgrade annual backup overhead',150000),money('upgrade','Additional equipment investment',1800000),years('life','Upgrade project life',7),pct('interest','Annual financing / discount rate',12)],
  equations:['Annual outage hours = trading days × 12 × opening hours × outage share. Unserved hours = outage hours × (1 − backup coverage).','Annual economic cost = grid energy cost + backup energy cost + fixed overhead + unserved hours × lost contribution. Upgrade economic cost also includes additional equipment × CRF.','Annual economic saving = current economic cost − upgrade economic cost. Simple payback = additional investment / annual operating and trading benefit before financing, when positive.','Break-even trading contribution per recovered hour = (change in annual running cash expense + annualised equipment cost) / reduction in unserved trading hours. If the upgrade loses hours, an annual cost saving sets a maximum contribution per lost hour. With equal hours, compare annual costs directly.'],
  limits:'Lost contribution means sales lost less costs avoided. Enter only losses actually attributable to outages after allowing for rescheduled work. Refrigeration spoilage, contract penalties and staff overtime need separate checks. Treat the post-upgrade cost as a measured blend of all backup sources.',
  sources:[['EIA energy and power units',EIA]],
  run(v) {
    const total=v.days*12*v.hours, off=total*factors(v.out), grid=(total-off)*v.load*v.grid;
    function calculate(coverage,price,overhead) {
      const short=off*(1-factors(coverage));
      const spend=grid+off*factors(coverage)*v.load*price+overhead;
      return {short,spend,business:spend+short*v.margin};
    }
    const old=calculate(v.base,v.old,v.fixed), next=calculate(v.future,v.improved,v.newfixed), saved=old.business-next.business;
    const annualized=v.upgrade*crf(v.interest,v.life);
    return [row('Current annual economic cost',old.business,'₦/year'),row('Upgrade annual economic cost',next.business+annualized,'₦/year'),row('Annual economic saving',saved-annualized,'₦/year'),row('Current unserved trading time',old.short,'hours/year'),row('Upgrade unserved trading time',next.short,'hours/year'),row('Current energy and backup cash expense',old.spend,'₦/year'),row('Upgrade energy and backup cash expense',next.spend,'₦/year'),row('Simple payback',saved>0?v.upgrade/saved:null,'years','No positive annual operating benefit'),
      row('Change in running cash expense',next.spend-old.spend,'₦/year'),
      row('Trading contribution recovered',(old.short-next.short)*v.margin,'₦/year'),
      row('Annualised upgrade equipment cost',annualized,'₦/year')];
  }
},
solar: {
  title:'Solar investment',group:'Business & investment',question:'What would solar have to displace to pay for itself?',
  intro:'Size a first-pass solar and battery system around an energy target. Change the replaced power price and test the effect on savings and payback.',
  inputs:[field('daily','Target electricity displaced per day','kWh/day',6,1e7,0.01),field('sun','Equivalent peak sun hours','hours/day',4.5,12,0.1),pct('pr','PV performance ratio after conversion losses',78,1),pct('used','Share of usable PV output matched to load',80,1),pct('night','Share of displaced load served through battery',45),pct('dod','Usable battery depth of discharge',80,1),pct('eff','Battery-to-load discharge efficiency',90,1),pct('charge','Battery charging efficiency',95,1),field('pvCost','Fully installed PV cost excluding battery','₦/kWp',1250000,1e9),field('batCost','Installed battery cost per nameplate kWh','₦/kWh',220000,1e9),rate('avoided','Marginal cost of displaced power',320),money('maint','Annual operating cost',32000),years('bLife','Battery life',7),years('life','Project life',20),pct('r','Annual discount rate',12)],
  equations:['Battery-delivered demand = daily target × night share. Battery nameplate kWh = battery-delivered demand / (usable depth × discharge efficiency).','PV energy needed = direct demand + battery-delivered demand / (charge efficiency × discharge efficiency). PV kWp = PV energy needed / (sun hours × performance ratio × matched share).','Installed cost = PV kWp × installed PV price + battery kWh × installed battery price. Gross saving = daily displaced kWh × 365 × marginal avoided price.','Net annual cash saving = gross saving − annual operating cost. Simple payback = upfront cost / positive net annual cash saving. Discounted NPV = annual saving / CRF − initial cost − present value of battery replacements.'],
  limits:'One representative day repeated for 365 days. Enter measured demand and site-specific solar yield. The performance ratio is upstream of battery losses and the matching share addresses timing or curtailment. Seasonal yield, peak inverter power, cloudy-day autonomy, degradation, taxes, export sales and roof surveys require separate analysis. Simple payback excludes battery replacements. NPV includes them. The starting PV price of ₦1,250,000/kWp is about US$900/kW at ₦1,392/US$. That is the low end of the US$900–2,000/kW installation range assumed in the PowerLens electricity futures report. IRENA’s 2024 global average for utility-scale projects was US$691/kW, and small installations usually cost more per kW. The starting battery price and price of displaced power are illustrative. Replace all three with dated quotes and your own bills.',
  sources:[['DOE solar photovoltaic system design',SOLAR],['DOE electricity storage basics','https://www.energy.gov/cmei/systems/solar-integration-solar-energy-and-storage-basics'],['IRENA renewable power generation costs in 2024','https://www.irena.org/-/media/Files/IRENA/Agency/Publication/2025/Jul/IRENA_TEC_RPGC_in_2024_Summary_2025.pdf']],
  run(v) {
    const stored=v.daily*factors(v.night), b=stored/(factors(v.dod)*factors(v.eff));
    const pv=(v.daily-stored+stored/(factors(v.charge)*factors(v.eff)))/(v.sun*factors(v.pr)*factors(v.used));
    const bc=b*v.batCost, cap=pv*v.pvCost+bc, annual=v.daily*365, saved=annual*v.avoided-v.maint;
    return [row('Estimated PV capacity',pv,'kWp'),row('Battery nameplate capacity',b,'kWh'),row('Estimated installed cost',cap,'₦'),row('Displaced electricity',annual,'kWh/year'),row('Net annual cash saving',saved,'₦/year'),row('Simple payback',saved>0?cap/saved:null,'years','Annual cash saving is zero or negative'),row('Net present value',saved/crf(v.r,v.life)-cap-replacementPV(bc,v.bLife,v.life,v.r),'₦')];
  }
},
state: {
  title:'State electricity planning',group:'System planning',question:'Can a proposed state scheme meet demand at an affordable tariff?',
  intro:'Name the jurisdiction, enter the scheme’s customers and resource assumptions, and compare energy served, revenue needs and budget support.',
  inputs:[{key:'place',label:'Planning jurisdiction',type:'choice',choices:states,value:'FCT'},field('homes','Connected households','households',25000,1e8),field('daily','Average household demand','kWh/day',3,1000),field('anchor','Annual business and public demand','GWh',30,1e6),field('mw','Proposed generation nameplate','MW',20,1e6),pct('factor','Annual generation capacity factor',42),field('line','Network annual transfer ceiling','GWh',80,1e6),pct('loss','Delivery losses',12),field('cap','Generation and network capital cost','₦ bn',18,1e7),pct('grant','Non-repayable capital contribution',35),years('life','Investment recovery period',15),pct('interest','Annual financing rate',10),field('fixed','Annual fixed operating cost','₦ bn',0.65,1e5),rate('variable','Variable cost per gross kWh used',30),rate('price','Affordable retail tariff assumption',110),pct('pay','Customer collection rate',85)],
  equations:['Demand GWh = households × daily kWh × 365 / 1,000,000 + non-household GWh. Gross generation GWh = MW × 8.76 × capacity factor.','Delivered GWh = min(demand, min(generation, network ceiling) × (1 − losses)). Variable cost is charged on the gross energy used for that delivery.','Annual revenue requirement = capital net of grant × CRF + fixed operating cost + variable cost. Required retail rate = annual requirement / (delivered kWh × collection share).','Required annual support = max(0, annual requirement − projected collections).'],
  limits:'State selection labels the scenario. Every state starts with the same editable example. Annual energy balance cannot establish village-level access, peak adequacy, customer affordability or the jurisdiction’s legal authority over an individual project. Spinning reserve, grid interconnection, land, environmental approvals and procurement need project-specific studies.',
  sources:[['EIA capacity and energy units',EIA]],
  run(v) {
    const demand=v.homes*v.daily*365/1e6+v.anchor, supply=v.mw*8.76*factors(v.factor), effective=1-factors(v.loss);
    const delivered=Math.min(demand,Math.min(supply,v.line)*effective), used=effective>0?delivered/effective:0;
    const annual=v.cap*(1-factors(v.grant))*crf(v.interest,v.life)+v.fixed+used*v.variable/1000, paymentBase=delivered*factors(v.pay), received=paymentBase*v.price/1000;
    return [row('Energy delivered',delivered,'GWh/year'),row('Annual demand unserved',demand-delivered,'GWh/year'),row('Annual support required',Math.max(0,annual-received),'₦ bn'),row('Annual revenue requirement',annual,'₦ bn'),row('Retail rate to recover cost',paymentBase>0?annual*1000/paymentBase:null,'₦/kWh','No paid energy to recover costs'),row('Grant required at inception',v.cap*factors(v.grant),'₦ bn'),row('Projected customer receipts',received,'₦ bn')];
  }
}
};
export const models=base;
export function defaults(id) {return Object.fromEntries(models[id].inputs.map(i=>[i.key,i.value]));}
export function evaluate(id,raw) {
  if(!Object.hasOwn(models,id)) return {errors:['Choose a listed model.']};
  const errors=[], values={};
  for(const f of models[id].inputs) {
    const x=raw[f.key];
    if(f.type==='choice') {
      if(!f.choices.includes(x)) errors.push(f.label+' must be one of the listed choices.');
      values[f.key]=x;
    } else {
      const value=Number(x);
      if((typeof x!=='number' && typeof x!=='string') || String(x).trim()==='' || !Number.isFinite(value) || value<f.min || value>f.max || (f.integer && !Number.isInteger(value)))
        errors.push(f.label+' must be '+(f.integer?'a whole number ':'')+'between '+f.min+' and '+f.max+' '+f.unit+'.');
      values[f.key]=value;
    }
  }
  if(errors.length) return {errors};
  const results=models[id].run(values);
  if(results.some(r=>r.value!==null&&!Number.isFinite(r.value))) return {errors:['These assumptions exceed the numerical range.']};
  return {errors:[],values,results};
}
