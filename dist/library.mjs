import {figureRecords, citationText} from './figure-search.mjs';
import {displayDate} from './review-calendar.mjs';

const readerCollection = 'Electricity evidence';
const projectCollection = 'Project materials';
export const pageSize = 12;
const preferredTypes = new Set(['State profile', 'Calculator', 'Lesson', 'Commitment']);
const filler = new Set('a an are as at can did do does for from have how i in is it me my of on our so the to what why with were was'.split(' '));
const questions = {
  '/learn.html?lesson=flow': ['How does electricity get to my house?', 'How does electricity reach homes?', 'how electricity gets to my home',
    'generation transmission and distribution', 'generation versus distribution', 'generation vs distribution', 'difference between generation and distribution', 'how does the grid work?', 'understand how the grid works'],
  '/history/jonathan.html': ['electricity privatisation in 2013','privatisation in 2013','reforms under Jonathan','Goodluck Jonathan electricity reforms'],
  '/history/zungeru.html': ['Zungeru first electricity','first grid export from Zungeru','when did Zungeru start generating'],
  '/intelligence/2026-q2.html': ['quarterly finance brief','what did distributors collect','electricity revenue collection','electricity billing and collections','NERC quarterly finance'],
  '/history.html': ['historical electricity statistics','history of electricity in Nigeria','electricity history since 1999'],
  '/media/metering-rollout.html': ['metering podcast', 'metering film', 'metering documentary', 'metering transcript', 'electricity meter documentary', 'listen to the metering episode'],
  '/solutions.html': ['power options for a market','powerlens solutions lab'],
  '/market-power-options.html': ['power options for a market', 'compare grid and generator costs','compare costs of electricity', 'compare cost of grid and generator', 'compare generator and solar power costs'],
  '/monitor-ledger.html': ['which government promises were delivered','what happened to electricity promises','electricity reform','reform commitments','electricity promises','track electricity reforms','government electricity projects'],
  '/atlas-compare.html': ['compare two states', 'compare states', 'state comparison', 'compare state electricity'],
  '/reports/blueprint-02-solutions-assessment.html': ['gas to power','gas power','gas-to-power research','gas rehabilitation','solar energy solutions','compare energy technologies'],
  '/media.html': ['latest podcast','watch a documentary','watch a film','watch or listen','electricity films and podcasts'],
  '/learn.html?lesson=meter': [
    'Why is my electricity bill so high?', 'Why is my light bill too high?', 'Why did my bill go up?',
    'How do I check my estimated bill?', 'Why did I get fewer units?', 'How do I check my prepaid meter?'
  ],
  '/learn.html?lesson=tariffs': ['What is Band A?', 'What is my service band?', 'Which band am I on?', 'How do I know my band?', 'How does my electricity tariff work?', 'tariff information', 'electricity tariff', 'tariff bands'],
  '/learn.html?lesson=grid': ['Why did my light go off?', 'Why is there no light?', 'Why does NEPA take light?', 'NEPA took light', 'They took light', 'Why are there power cuts?'],
  '/learn.html?lesson=units': ['How much power does my appliance use?', 'What is a kilowatt hour?', 'MW vs kWh', 'MW and kWh', 'what is a megawatt', 'what is MW', 'what does MW mean', 'what does kWh mean', 'what does a kilowatt hour mean', 'power and energy units', 'difference between power and energy'],
  '/models.html?model=solar': ['How long until solar pays for itself?', 'solar payback'],
  '/models.html?model=sme': ['how much petrol does my gen use','generator petrol consumption','What do power cuts cost my business?', 'How much do I spend on backup power?', 'How much does it cost to run my gen?'],
  '/after-the-ribbon.html': ['did the power station actually start generating','did the project deliver power','check whether the project delivered electricity'],
  '/solar-quotes.html': ['solar for my shop','can a battery run my freezer','compare solar and inverter quotes','How long will my inverter last?', 'Compare my inverter quotes'],
  '/supply-diary.html': ['Am I getting my band’s hours?', 'How many hours of light should I get?', 'How many hours of supply for Band A?', 'record power cuts', 'keep a record of outages', 'track hours of light'],
  '/estimated-bill.html': ['Is my estimated bill too high?', 'How much can I be billed without a meter?', 'What is the energy cap for my feeder?', 'I have no meter', 'bill for a house with no meter'],
  '/distributors/': ['Which DisCo is best?', 'How is my DisCo performing?', 'compare DisCos', 'compare distribution companies', 'which DisCo has the most meters', 'DisCo losses', 'complaints by DisCo'],
  '/disconnection-check.html': ['Was my disconnection unlawful?', 'unlawful disconnection', 'they cut my light', 'cut my light without notice', '10 days notice disconnection', 'shared transformer disconnection', '48 hours reconnection'],
  '/meter-trouble.html': ['rejected token', 'tamper lockout', 'meter tamper', 'previous tenant debt', 'debt migration', 'faulty prepaid meter', 'unused credit transfer', 'STS rollover', 'TID rollover', 'meter trouble'],
  '/get-a-meter.html': ['how to get a meter', 'apply for a meter', 'free meter', 'MAF meter', 'MAP meter', 'Meter Acquisition Fund', '10 working days meter', 'meter reimbursement'],
  '/feeder-finder.html': ['find my feeder', 'what band is my feeder', 'feeder lookup', 'Band A feeder', 'Enugu tariff', 'state tariff order'],
  '/household-power.html': ['generator vs solar', 'gen vs solar', 'borehole inverter', 'solar for my house', 'household inverter size', 'AC inverter size'],
  '/money-flow.html': ['Follow the Naira', 'electricity subsidy', 'tariff shortfall', 'NBET invoice', 'power sector money flow', 'policy sandbox'],
  '/grid-disturbances.html': ['national grid collapse', 'grid collapse ledger', 'system collapse', 'total collapse', 'partial collapse', 'grid disturbances'],
  '/state-markets.html': ['Electricity Act 2023', 'state electricity market', 'state market transition', 'EERC', 'state regulatory transfer'],
  '/right-of-reply.html': ['right of reply', 'institutional replies', 'questions sent to DisCos'],
  '/my-records.html': ['my saved records', 'backup my records', 'local vault', 'export my complaints']
};
const normalise = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').replace(/%/g,' percent ').replace(/\bper cent\b/g,'percent').replace(/₦/g,' naira ')
  .replace(/(\d)(?=\p{L})/gu,'$1 ').replace(/\b(\d+)\.(\d+)\b/g, (_,whole,fraction) => {
    const digits = fraction.replace(/0+$/,'');
    return digits ? whole + '.' + digits : whole;
  })
  .replace(/[^\p{L}\p{N}.]+/gu,' ').replace(/(?<!\d)\.|\.(?!\d)/g,' ').replace(/\s+/g,' ').trim();
const unique = (items) => [...new Set(items.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));
// Correct common search words only. Preserve names, numbers, units and source identifiers.
const searchSpellings = new Map(Object.entries({
  electricty:'electricity', eletricity:'electricity', electrcity:'electricity',
  reciept:'receipt', recipt:'receipt', recepit:'receipt',
  generetor:'generator', genrator:'generator', tarrif:'tariff', teriff:'tariff',
  compaint:'complaint', complant:'complaint', regulater:'regulator'
}));
const searchQuery = value => normalise(value).split(' ').map(word=>searchSpellings.get(word) ?? word).join(' ');

const prepaidRoute = {url:'/receipt-check.html', label:'I bought prepaid units', detail:'Check a prepaid receipt against your distribution company’s approved rate.'};
const billedRoute = {url:'/learn.html?lesson=meter', label:'I received a bill', detail:'Check meter readings, charges and estimated bills.'};
const estimatedRoute = {url:'/estimated-bill.html', label:'I have no meter', detail:'Compare an estimated bill with NERC’s monthly cap for your feeder.'};
const diaryRoute = {url:'/supply-diary.html', label:'Log my supply hours', detail:'Record when power comes on and goes off. Compare the hours with the minimum for your band.'};
const regulatorRoute = {url:'/regulators.html', label:'Find my complaint route', detail:'Choose your state or the FCT to find the distributor and electricity regulator.'};
const complaintRecord = {url:'/complaint-record.html',label:'Prepare my electricity complaint',detail:'Keep a record of your disputed bill, complaint reference and replies.'};
const editorialCorrection = {url:'/corrections.html',label:'Correct a PowerLens publication',detail:'Flag an error in a published chart, article or figure.'};
const contactRoute = {url:'/contact.html',label:'Contact PowerLens',detail:'Find the right route for an editorial query or an electricity supply issue.'};

const supplyRoutes = [
  ['abuja','AEDC','Abuja'], ['benin','BEDC','Benin'], ['eko','EKEDC','Eko'],
  ['enugu','EEDC','Enugu'], ['ibadan','IBEDC','Ibadan'], ['ikeja','IKEDC','Ikeja'],
  ['jos','JED','Jos',['JEDC']], ['kaduna','KAEDCO','Kaduna',['Kaduna Electric']], ['kano','KEDCO','Kano'],
  ['port-harcourt','PHED','Port Harcourt',['PHEDC']], ['yola','YEDC','Yola']
].map(([slug,code,place,otherNames=[]]) => ({
  url:'/distributors/'+slug+'.html', label:place+' electricity distribution', code, place,
  names:[code,...otherNames,...['DisCo','Electric','Electricity Distribution','Distribution Company','Electricity Distribution Company','Electricity Distribution Plc'].map(ending=>place+' '+ending)].map(normalise),
  detail:'Find the service area, complaint route and quarterly figures.'
}));
const plannerRoute = {url:'/service-window.html',label:'Plan power for my shop',detail:'Compare the cost of grid supply, generator fuel and solar for your working hours.'};
const disconnectionRoute = {url:'/disconnection-check.html',label:'Check if my disconnection was unlawful',detail:'Check 10-working-day written notice, active bill-dispute protections and the 48-hour reconnection rule.'};
const meterTroubleRoute = {url:'/meter-trouble.html',label:'Diagnose prepaid meter trouble & debt',detail:'Rejected tokens, tamper lockouts, previous-tenant arrears, faulty meters and STS rollover.'};
const getMeterRoute = {url:'/get-a-meter.html',label:'How to get a meter (MAP & MAF check)',detail:'Check free MAF eligibility, MAP price rules and the 10-working-day installation countdown.'};
const feederRoute = {url:'/feeder-finder.html',label:'Find my feeder, cap and tariff',detail:'Search across all 11 DisCos for unmetered caps, Band A–E prices and state-regulator rates.'};
const householdRoute = {url:'/household-power.html',label:'Generator vs. solar household check',detail:'Size inverters for borehole pumps, freezers and ACs with state solar yields and 5-year TCO.'};
const moneyFlowRoute = {url:'/money-flow.html',label:'Follow the Naira (money & subsidy flows)',detail:'Trace six quarters of NERC billing, collection, NBET/MO and subsidy flows or test reforms.'};
const gridCollapseRoute = {url:'/grid-disturbances.html',label:'National grid disturbance & collapse ledger',detail:'Verified ledger of total and partial national grid collapses from NERC quarterly reports.'};
const stateMarketsRoute = {url:'/state-markets.html',label:'State electricity market transition tracker',detail:'Track Electricity Act 2023 regulatory transfers, commissions and tariff orders across 36 states & FCT.'};
const vaultRoute = {url:'/my-records.html',label:'My saved records (Local backup vault)',detail:'Export, restore or clear locally saved PowerLens complaints, supply diaries and checklists.'};
function everydayRoutes(q) {
  if (['nepa','phcn','light','crazy bill'].includes(q)) return [billedRoute,prepaidRoute];
  if (['unit','units','token','tokens'].includes(q)) return [prepaidRoute,billedRoute];
  if (['band','band a','service band'].includes(q)) return [{url:'/learn.html?lesson=tariffs',label:'Check my service band',detail:'Understand service bands and tariff orders.'}, feederRoute];
  if (['supply hours','hours of supply','hours of light','light hours','outage diary','supply diary','power cut diary'].includes(q)) return [diaryRoute];
  if (['no meter','unmetered','energy cap','monthly energy cap','estimated bill cap'].includes(q)) return [estimatedRoute,billedRoute];
  if (['gen','generator','petrol generator','i pass my neighbour','i better pass my neighbour','i pass my neighbor'].includes(q)) return [plannerRoute, householdRoute];
  if (['unlawful disconnection','disconnection','disconnected','cut my light','they cut my light','reconnection','48 hours reconnection'].includes(q)) return [disconnectionRoute, complaintRecord];
  if (['tamper','tamper lockout','meter tamper','meter trouble','previous tenant debt','debt migration','sts rollover','tid rollover','rejected token','faulty meter'].includes(q)) return [meterTroubleRoute, complaintRecord];
  if (['get a meter','how to get a meter','free meter','maf meter','map meter','apply for a meter','meter reimbursement'].includes(q)) return [getMeterRoute];
  if (['my feeder','find my feeder','feeder finder','feeder cap','band a feeder'].includes(q)) return [feederRoute];
  if (['follow the naira','electricity subsidy','tariff shortfall','policy sandbox'].includes(q)) return [moneyFlowRoute];
  if (['national grid collapse','grid collapse ledger','system collapse','total collapse','partial collapse'].includes(q)) return [gridCollapseRoute];
  if (['electricity act 2023','state electricity market','state market transition','eerc'].includes(q)) return [stateMarketsRoute];
  if (['my saved records','backup my records','local vault'].includes(q)) return [vaultRoute];
  if (['generator vs solar','gen vs solar','borehole inverter','household solar','solar for my house'].includes(q)) return [householdRoute, plannerRoute];
  const distributor = supplyRoutes.find(row => row.names.includes(q));
  return distributor ? [distributor] : [];
}
const hasTerm = (text,term) => (' '+text+' ').includes(' '+term+' ');

export function billingChoices(value, records=[]) {
  const q = searchQuery(value);
  const everyday = everydayRoutes(q);
  if (everyday.length) return everyday;
  const publishedError = /\b(chart|article|figure|publication|powerlens|published number)\b/.test(q) && /\b(wrong|incorrect|error|mistake|correct|correction|dispute)\b/.test(q);
  if (publishedError) return [editorialCorrection];
  if (q==='contact' || /\bcontact\b/.test(q) && /\b(powerlens|editor|website)\b/.test(q)) return [contactRoute];
  // Institutional and numerical searches keep the ordinary evidence ranking.
  if (/\b(bill|billing|billed)\b/.test(q) && /\b(error|mistake|wrong|disput\w*)\b/.test(q)) return [complaintRecord,billedRoute,regulatorRoute];
  const complaint = /\b(complain|complaint|complaints|escalate|contact|regulator|regulates)\b/.test(q) || /\breport (?:a |my |an )?(?:fault|outage|meter problem)\b/.test(q);
  if (/\b(history|reform|revenue|efficiency|collections?|installations?|rollout|statistics|contracts?|act|privatisation|dataset|market share|inflation|price index|quarterly|subsidy)\b/.test(q) || (/\breports?\b/.test(q) && !complaint)) return [];
  if (/\b(shared|split|compound|neighbour[s]?|tenant[s]?|landlord)\b/.test(q)) return [];
  if (/\bcomplaint\b/.test(q) && /\b(prepare|draft|write|assemble|track|save|log|record|letter|wording)\b/.test(q)) return [complaintRecord];
  const prepaid = /\b(fewer|less|short|low|small|only|missing|finish(?:ed)?|eat(?:ing)?|credited|bought|buy|recharge|prepaid|tokens?)\b/.test(q) && /\bunits?\b/.test(q) ||
    /\b(electricity|prepaid|vending|vend|aedc|meter|light)\s+receipt\b/.test(q) ||
    /^(?:check|verify) (?:my |this |a )?receipt$/.test(q) || q === 'receipt' ||
    /\b(?:pre\s?paid|meter|nepa|phcn|aedc|electricity|light)\s+(?:token[s]?|recharge|top\s?up|credit)\b/.test(q) ||
    /\b(?:recharge|load|buy|bought|top up)\b.*\b(?:meter|token[s]?|light|units?)\b/.test(q) ||
    /\b(?:light|nepa|meter)\s+money\b/.test(q) || /^(?:pre\s?paid|pre\s?paid meter|token[s]?|vending receipt)$/.test(q);
  const billed = /^(?:bill[s]?|(?:my )?(?:estimated bill(?:ing)?|post\s?paid))$/.test(q) ||
    /\b(?:nepa|phcn|aedc|light|electricity|power|estimated|post\s?paid)\s+bill(?:s|ing)?\b/.test(q) ||
    /\b(?:my|our|this|the)\s+bill\b/.test(q);
  // An estimated bill has its own check: the monthly cap NERC sets for the feeder.
  const estimated = /\bestimated\b/.test(q) && /\bbill(?:s|ing|ed)?\b/.test(q) || /\b(?:no|without (?:a )?) ?meter\b/.test(q) && /\bbill(?:s|ing|ed)?\b/.test(q) ||
    /\b(?:unmetered|energy cap)\b/.test(q);
  const tokenFault = /\btoken\b/.test(q) && /\b(rejected|invalid|failed|refused|error|accept|accepting)\b/.test(q);
  if (/\b(disconnect\w*|cut off|cut my light|reconnect\w*)\b/.test(q)) return [disconnectionRoute, complaintRecord];
  if (/\b(tamper|tid rollover|sts rollover|tenant debt|debt migration|unused credit|faulty meter)\b/.test(q)) return [meterTroubleRoute, complaintRecord];
  if (/\b(?:get|apply|request|buy|free)\b.*\bmeter\b|\b(?:map|maf)\s+meter\b/.test(q)) return [getMeterRoute];
  if (/\bmy feeder\b|\bfind\b.*\bfeeder\b/.test(q)) return [feederRoute];
  if (complaint || tokenFault || prepaid) {
    const supplier = supplyRoutes.find(row => row.names.some(name=>hasTerm(q,name)));
    const state = records.find(row => row.type==='State profile' && [normalise(row.geography),...(row.url==='/states/fct.html'?['abuja','fct']:[])].some(name=>hasTerm(q,name)));
    const stateRoute = state && {url:state.url,label:state.geography+' electricity services',detail:'Find your distributor, regulator and complaint route.'};
    if (supplier && (complaint || tokenFault || supplier.code!=='AEDC')) return [supplier];
    if (stateRoute && (complaint || tokenFault || !['/states/fct.html','/states/nasarawa.html'].includes(state.url))) return [stateRoute];
    const localSupplier = supplyRoutes.find(row => hasTerm(q,normalise(row.place)));
    if (localSupplier && (complaint || tokenFault || localSupplier.code!=='AEDC')) return [localSupplier];
    if (tokenFault) return [regulatorRoute, meterTroubleRoute];
    if (complaint) return [regulatorRoute];
    if (prepaid) return [prepaidRoute, billedRoute];
  }
  const generator = /\b(gen|genset|generators?)\b/.test(q);
  const fuel = generator || /\b(petrol|fuel)\b/.test(q);
  const shopOrSpend = /\b(shop|salon|stall|kiosk|shift|spent|spend|spending|refill|running|run)\b/.test(q);
  if (fuel && shopOrSpend || generator && /\b(cost|hours?)\b/.test(q)) return [plannerRoute];
  if (estimated) return [estimatedRoute, billedRoute];
  return billed ? [billedRoute, prepaidRoute] : [];
}

// These links help the reader continue, but are never counted as catalogue matches.
export function relatedPages(value) {
  const q=searchQuery(value);
  const suggested=billingChoices(q);
  if (suggested.length) return suggested;
  if (/\b(disconnect\w*|reconnect\w*)\b/.test(q)) return [disconnectionRoute, complaintRecord];
  if (/\b(tamper|rollover|debt migration|faulty meter)\b/.test(q)) return [meterTroubleRoute, complaintRecord];
  if (/\b(subsidy|shortfall|nbet|money flow|naira)\b/.test(q)) return [moneyFlowRoute];
  if (/\b(collapse|disturbance)\b/.test(q)) return [gridCollapseRoute];
  if (/\b(electricity act|state market|state regulator)\b/.test(q)) return [stateMarketsRoute, regulatorRoute];
  if (/\b(complain\w*|fault|outage|token|rejected|regulator|contact)\b/.test(q)) return [regulatorRoute];
  if (/\b(film|documentary|podcast|transcript|episode|interview)\b/.test(q)) return [{url:'/media.html',label:'Browse PowerLens Media',detail:'Listen, watch or read an episode.'}];
  if (/\b(presiden\w*|histori\w*|privatis\w*|obasanjo|yaradua|jonathan|buhari|tinubu|zungeru)\b/.test(q)) return [{url:'/history.html',label:'Explore electricity history',detail:'Follow reforms and projects across presidencies.'}];
  if (/\b(quarterly|finance|billed|revenue|collections?)\b/.test(q)) return [{url:'/intelligence.html',label:'Explore PowerLens Intelligence',detail:'Read the finance brief and follow published figures.'}];
  if (/\b(promises?|programmes?|commitments?|delivered)\b/.test(q)) return [{url:'/monitor-ledger.html',label:'Open the promise tracker',detail:'Trace promises to documents and delivery records.'}];
  if (/\b(generator|gen|fuel|petrol|shop|shift|freezer|battery|solar)\b/.test(q)) return [plannerRoute];
  if (/\b(receipt|units|bill|meter)\b/.test(q)) return [prepaidRoute,billedRoute];
  if (/\d|\b(figure|statistics|percentage|revenue|collection|generation)\b/.test(q)) return [
    {url:'/check.html',label:'Browse published numbers',detail:'Check figures, periods and their sources.'}
  ];
  return [
    {url:'/tools.html',label:'Browse electricity tools',detail:'Find calculators and guides by task.'},
    {url:'/atlas.html',label:'Browse the state atlas',detail:'Look up a state or the FCT.'}
  ];
}

// A distributor's territory can cross state lines. Keep that filter distinct from host-state records.
export function geographicAreas(scope, stateNames, title='') {
  if (!scope) return ['Unspecified'];
  const area = normalise(scope);
  if ((/\b(disco|discos|aedc)\b/.test(area) || area === 'aba ring fenced area') && !area.startsWith('nigeria')) return ['Nigeria','Distribution service areas'];
  const states = stateNames.filter(name => (' ' + area + ' ').includes(' ' + normalise(name) + ' '));
  if (/\b(fct|abuja)\b/.test(area) && !states.includes('Federal Capital Territory')) states.push('Federal Capital Territory');
  const everywhere = /(?:all|36) states and fct|37 (?:nigerian )?jurisdictions/.test(area);
  if (everywhere) return ['Nigeria'];
  if (states.length) return ['Nigeria', ...states];
  if (/\b(nigeria|nigerian|nerc|federation|states|jurisdictions)\b/.test(area)) return ['Nigeria'];
  if (area === 'philippines or india as named') return ['International', ...['Philippines','India'].filter(country=>normalise(title).includes(normalise(country)))];
  for (const country of ['Australia','Bangladesh','Ghana','India','Kenya','Morocco','Philippines','Rwanda','Vietnam','United States']) {
    if (area.startsWith(normalise(country))) return ['International', country];
  }
  if (area.startsWith('us background')) return ['International', 'United States'];
  if (/\b(international|global)\b/.test(area)) return ['International'];
  if (area === 'general') return ['General'];
  return ['Other documented areas'];
}

export function prepareRecords(records, figures) {
  const states = unique(records.filter(item => item.type === 'State profile').map(item => item.geography));
  const locations = supplyRoutes.filter(row => !records.some(item => item.url === row.url)).map(row => ({
    url:row.url,title:row.label,description:row.detail,aliases:row.names,collection:readerCollection,topic:'Electricity supply',
    type:'Distributor profile',date:'2026-12-03',geography:'Distribution service areas',organisation:'PowerLens Nigeria'
  }));
  for (const [route,title,topic,type,aliases] of [
    [regulatorRoute,'Who regulates my electricity?','Electricity supply','Directory',['regulator lookup','complaint directory']],
    [editorialCorrection,'Suggest a correction to PowerLens','Editorial standards','Reader guide',['editorial corrections','report a mistake']],
    [contactRoute,'Contact PowerLens','Editorial standards','Reader guide',['editorial contact']],
    [{url:'/data.html',detail:'Explore national figures by period. Open the chart controls to download the series.'},
      'National electricity data','Electricity statistics','Data explorer',['historical data download','can I download historical data','download historical electricity data','national electricity statistics']],
    [{url:'/reports/',detail:'Browse published studies, methods and files on Nigeria’s electricity sector.'},
      'Research publications','Research','Research index',['research publications','research papers','download research']]
  ]) {
    if (!records.some(row=>row.url===route.url && !row.pageOnly)) locations.push({
      url:route.url,title,description:route.detail,aliases,collection:readerCollection,topic,type,
      date:'2026-12-03',geography:'Nigeria',organisation:'PowerLens Nigeria'
    });
  }
  const guides = new Map(locations.map(row => [row.url,row]));
  const indexed = records.map(row => row.pageOnly && guides.has(row.url) ? {...row,...guides.get(row.url)} : row);
  const added = locations.filter(row => !records.some(existing => existing.url === row.url));
  return [...indexed, ...added, ...figureRecords(figures)].map(item => {
    const description = item.url === '/learn.html?lesson=meter'
      ? 'Compare the billing period, units used and price per unit with your last bill or vending receipt. Then check whether the total includes arrears, tax or other deductions.'
      : item.description;
    const title = normalise(item.title);
    const distributor = supplyRoutes.find(route => route.url === item.url);
    if (distributor && item.pageOnly) item = {...item,type:'Distributor profile',topic:'Electricity supply',geography:'Distribution service areas'};
    const aliases = [...(item.aliases || []), ...(questions[item.url] || []), ...(distributor?.names || []),
      item.pageTitle].filter(Boolean).map(normalise);
    const headlineKey = normalise(item.headline);
    const haystack = normalise([item.title, headlineKey, ...aliases, description, item.pageSummary, item.topic, item.organisation,
      item.geography, item.type, item.period, item.date, item.reference?.[0]].filter(Boolean).join(' '));
    return {...item, description, titleKey:title, headlineKey, aliasKeys:aliases, haystack, areas:geographicAreas(item.geography,states,item.title),
      year:String(item.date || '').match(/(?:19|20)\d{2}/)?.[0] || ''};
  });
}

function relevance(record, query, words) {
  if (!query) return 1;
  if (record.headlineKey && record.headlineKey === query) return 650;
  if (record.titleKey === query || record.aliasKeys.includes(query)) return 500;
  if (!words.every(word => {
    if (/^\d+(?:\.\d+)?$/.test(word)) return (' ' + record.haystack + ' ').includes(' ' + word + ' ');
    return record.haystack.includes(word);
  })) return 0;
  let score = preferredTypes.has(record.type) ? 5 : 0;
  if (record.titleKey.includes(query)) score += 65;
  if (record.aliasKeys.some(term => term.includes(query))) score += 40;
  for (const word of words) if (record.titleKey.includes(word)) score += 8;
  return 1 + score;
}

export function findRecords(records, filters = {}) {
  const query = searchQuery(filters.q);
  const words = query ? query.split(' ') : [];
  const meaningful = words.filter(term => !filler.has(term));
  const terms = meaningful.length ? meaningful : words;
  const collection = filters.collection ?? readerCollection;
  const choices = billingChoices(query,records);
  // Preserve the order of places in a comparison question and open the matching Atlas pair.
  let comparison = null;
  if (/^(?:compare|comparison (?:of|between)|difference between)\b/.test(query) || /\b(?:vs|versus)\b/.test(query)) {
    const states = records.filter(row=>row.type==='State profile').map(row=>{
      const names = row.url === '/states/fct.html' ? ['abuja','fct','federal capital territory'] : [normalise(row.geography)];
      const index = names.filter(name=>hasTerm(query,name)).map(name=>query.indexOf(name)).sort((a,b)=>a-b)[0];
      return {index, name:row.geography, id:row.url.split('/').pop().replace('.html','')};
    }).filter(state=>state.index!==undefined).sort((a,b)=>a.index-b.index);
    if (states.length===2) comparison=states;
  }
  return records.filter(row =>
    (!collection || row.collection === collection) &&
    (!filters.topic || row.topic === filters.topic) &&
    (!filters.publisher || row.organisation === filters.publisher) &&
    (!filters.year || row.year === filters.year) &&
    (!filters.area || row.areas.includes(filters.area)) &&
    (!filters.type || row.type === filters.type)
  ).map(item => {
    if (comparison && item.url==='/atlas-compare.html') {
      const [first,second]=comparison;
      const params=new URLSearchParams({state:first.id,peer:second.id});
      return {item:{...item,title:'Compare '+first.name+' and '+second.name,url:item.url+'?'+params},score:600};
    }
    const route = choices.findIndex(choice => choice.url === item.url);
    return {item, score:route < 0 ? relevance(item, query, terms) : 600 - route};
  })
   .filter(hit => hit.score > 0)
   .sort((a,b) => b.score-a.score)
   .map(hit => hit.item);
}

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function makeCard(record) {
  const card = element('article','','pl-entry');
  const heading = element('h3');
  const link = element('a',record.title);
  link.href = /^(?:https?:\/\/|\/(?!\/))/.test(record.url) ? record.url : '/reports/';
  heading.append(link);
  card.append(element('span',[record.type,record.topic].filter(Boolean).join(' · '),'pl-cap'),heading);
  if (record.description) card.append(element('p',record.description));
  const dateLabel = ['Source publication','Figure'].includes(record.type) ? 'Publication' : 'Edition';
  const metadata = [record.organisation, record.date && (dateLabel+' '+displayDate(record.date)),
    record.period && ('Reporting period: '+record.period), record.geography && ('Coverage: '+record.geography)];
  card.append(element('p',metadata.filter(Boolean).join(' · '),'pl-source'));
  if (record.reference) {
    if (record.classification) card.append(element('p',record.classification,'pl-source'));
    const source = element('a', record.reference[0]);
    source.href = record.reference[1];
    const original = element('p', 'Original source · ', 'pl-source');
    original.append(source);
    card.append(original);
    const actions = element('div','','pl-tools');
    const copy = element('button','Copy citation','pl-secondary');
    copy.type = 'button';
    copy.setAttribute('aria-label','Copy citation for ' + record.title);
    const status = element('div');
    status.setAttribute('role','status');
    copy.addEventListener('click', async () => {
      const citation = citationText(record, location.origin);
      try {
        await navigator.clipboard.writeText(citation);
        status.textContent = 'Citation copied.';
      } catch {
        const manual = element('textarea');
        manual.value = citation;
        manual.readOnly = true;
        manual.setAttribute('aria-label','Citation to copy');
        manual.rows = 4;
        manual.style.width = '100%';
        status.replaceChildren(element('p','Select and copy the citation below.'),manual);
        manual.focus();
        manual.select();
      }
    });
    actions.append(copy);
    if (record.type === 'Figure') {
      const correct = element('a','Suggest a correction');
      const page = '/library.html?q=' + encodeURIComponent(record.title);
      correct.href = '/corrections.html?' + new URLSearchParams({
        page, claim:record.title + '. ' + record.description, period:record.period, source:record.reference[1]
      });
      actions.append(correct);
    }
    card.append(actions,status);
  }
  return card;
}

// Browsers that cannot decode gzip or receive a damaged copy use the canonical JSON.
export async function loadCatalogue(fetchFile=fetch, Decoder=globalThis.DecompressionStream) {
  if (typeof Decoder==='function') {
    try {
      const response=await fetchFile('/data/catalogue.json.gz');
      if (response.ok && response.body) {
        const decoded=response.body.pipeThrough(new Decoder('gzip'));
        return await new Response(decoded).json();
      }
    } catch {
      // An unsupported format, interrupted transfer or invalid JSON can use the text copy.
    }
  }
  const response=await fetchFile('/data/catalogue.json');
  if (!response.ok) throw Error('Catalogue unavailable');
  return response.json();
}

async function mount() {
  const controls = document.getElementById('controls');
  const results = document.getElementById('results');
  controls.querySelector('[data-library-error]')?.remove();
  const form = controls.querySelector('.library-form');
  const search = form.elements.namedItem('q');
  const reset = form.querySelector('[data-search-reset]');
  const details = form.querySelector('.library-filters');
  const more = details.querySelector('.pl-controls');
  const address = new URL(location.href);
  if (search.disabled) search.value = address.searchParams.get('q') || '';
  search.disabled=false;
  reset.disabled=true;
  const waiting=event=>event.preventDefault();
  form.addEventListener('submit',waiting);
  results.setAttribute('aria-busy','true');
  const loading=element('p','Loading search results…','pl-count');
  loading.setAttribute('role','status');
  results.replaceChildren(loading);
  try {
    const catalogue = await loadCatalogue();
    const records = prepareRecords(catalogue.records, catalogue.figures);
    const fields = {q:search};
    more.replaceChildren();
    const choices = [
      ['collection','Collection',null,[readerCollection,projectCollection,'All collections']],
      ['topic','Topic','All topics',unique(records.map(r=>r.topic))],
      ['publisher','Publisher','All publishers',unique(records.map(r=>r.organisation))],
      ['year','Publication or edition year','All years',unique(records.map(r=>r.year)).reverse()],
      ['area','Geographic area','All areas',unique(records.flatMap(r=>r.areas))],
      ['type','Record type','All types',unique(records.map(r=>r.type))]
    ];
    for (const [name,title,all,values] of choices) {
      const label = element('label',title); const select = element('select');
      select.name = name;
      if (all) select.add(new Option(all,''));
      for (const value of values) select.add(new Option(value,value));
      const initial=address.searchParams.get(name);
      if (initial && Array.from(select.options).some(opt => opt.value === initial)) select.value=initial;
      fields[name] = select; label.append(select); more.append(label);
    }
    if (choices.some(([name])=>address.searchParams.has(name))) details.open=true;
    reset.disabled=false;
    const status = element('p','','pl-count');
    status.setAttribute('role','status');status.tabIndex=-1;
    const routes = element('nav', '', 'library-bill-routes');
    routes.setAttribute('aria-label','Suggested electricity tasks');
    const grid = element('div','','pl-grid');
    const recovery = element('div');
    const pages = element('nav','','library-pages'); pages.setAttribute('aria-label','Catalogue pages');
    results.replaceChildren(routes,status,recovery,grid,pages);
    let page = Math.max(1,Number.parseInt(address.searchParams.get('page'),10)||1);

    const filterSummary = details.querySelector('summary');
    function syncFilterBadge() {
      if (!filterSummary) return;
      const activeCount = choices.filter(([name]) => name === 'collection'
        ? fields[name].value !== readerCollection : Boolean(fields[name].value)).length;
      filterSummary.querySelector('.pl-filter-badge')?.remove();
      if (activeCount > 0) {
        filterSummary.append(element('span', activeCount + ' active', 'pl-filter-badge'));
      }
    }
    for (const chip of form.querySelectorAll('.library-quick-chips a')) {
      chip.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const chipQuery = new URL(chip.href, location.href).searchParams.get('q') || '';
        search.value = chipQuery;
        page = 1;
        refresh(true);
      });
    }

    function refresh(moveFocus=false) {
      syncFilterBadge();
      const filters = Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value]));
      if (filters.collection === 'All collections') filters.collection='';
      const matches = findRecords(records,filters);
      const pageCount = Math.max(1,Math.ceil(matches.length/pageSize));
      page = Math.min(page,pageCount);
      const start = (page-1)*pageSize;
      const browsing = !filters.q.trim() && !choices.some(([name])=>name==='collection'
        ? fields[name].value!==readerCollection : Boolean(fields[name].value));
      const available = browsing ? [
        {url:'/learn.html',label:'Learn the basics',detail:'How electricity reaches a home.'},
        {url:'/states/',label:'Find my state',detail:'State profiles and survey figures.'},
        {url:'/tools.html',label:'Calculate a cost',detail:'Bills, generators and solar.'},
        {url:'/reports/',label:'Browse research',detail:'Studies, sources and downloads.'}
      ] : billingChoices(filters.q,records).filter(choice => matches.some(item => item.url === choice.url));
      routes.hidden = !available.length || page !== 1;
      function taskLink(choice) {
        const link = element('a');
        link.href = choice.url;
        link.append(element('strong', choice.label), element('span', choice.detail));
        return link;
      }
      routes.replaceChildren(...available.map(taskLink));
      status.textContent = matches.length
        ? (start+1)+'–'+Math.min(start+pageSize,matches.length)+' of '+matches.length+' records · '+fields.collection.value
        : 'No matching records. Try a shorter question or browse a related page.';
      recovery.replaceChildren();
      if (!matches.length) {
        const activeFilters = choices.some(([name]) => name==='collection'
          ? fields[name].value!==readerCollection : Boolean(fields[name].value));
        if (activeFilters) {
          const clearFilters=element('button','Clear filters and keep my search','pl-secondary');
          clearFilters.type='button';
          clearFilters.addEventListener('click',()=>{
            for (const [name] of choices) fields[name].value=name==='collection'?readerCollection:'';
            page=1;refresh(true);
          });
          recovery.append(clearFilters);
        }
        const alternatives=element('nav','','library-bill-routes');
        alternatives.setAttribute('aria-label','Related pages outside the search results');
        alternatives.append(...relatedPages(filters.q).map(taskLink));
        recovery.append(alternatives);
      }
      grid.replaceChildren(...matches.slice(start,start+pageSize).map(makeCard));
      pages.replaceChildren();
      if (pageCount>1) {
        for (const [title,step] of [['Previous',-1],['Next',1]]) {
          if (step===1) pages.append(element('span','Page '+page+' of '+pageCount));
          const button=element('button',title,'pl-secondary');
          button.type='button'; button.disabled=page+step<1 || page+step>pageCount;
          button.addEventListener('click',()=>{page+=step;refresh(true);}); pages.append(button);
        }
      }
      const next=new URL(location.href);
      for (const [key,field] of Object.entries(fields)) {
        if (field.value && !(key==='collection' && field.value===readerCollection)) next.searchParams.set(key,field.value);
        else next.searchParams.delete(key);
      }
      if (page>1) next.searchParams.set('page',String(page)); else next.searchParams.delete('page');
      if (location.href!==next.href) history.replaceState(null,'',next.href);
      if (moveFocus) { status.focus();status.scrollIntoView({block:'start'}); }
    }
    form.addEventListener('input',()=>{page=1;refresh();});
    form.addEventListener('submit',e=>{e.preventDefault();page=1;refresh(true);});
    reset.addEventListener('click',()=>{for(const input of Object.values(fields)) input.value='';
      fields.collection.value=readerCollection;page=1;refresh();search.focus();});
    refresh();
  } catch {
    const retry=element('button','Try search again','pl-secondary');
    retry.type='button';
    retry.addEventListener('click',()=>{
      retry.disabled=true;
      results.setAttribute('aria-busy','true');
      mount();
    });
    const message=element('div');
    message.dataset.libraryError='';
    const explanation=element('p','Search could not load. Browse the catalogue below or try again.');
    explanation.setAttribute('role','status');
    message.append(explanation,retry);
    form.after(message);
    results.replaceChildren();
    controls.querySelector('.library-index').open=true;
  } finally {
    form.removeEventListener('submit',waiting);
    results.setAttribute('aria-busy','false');
  }
}
if (typeof document!=='undefined' && document.body.dataset.page==='library') mount();
