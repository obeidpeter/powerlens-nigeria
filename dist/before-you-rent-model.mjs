const options = {
  meter:{prepaid:'Prepaid, for this unit only', billed:'Billed, for this unit only', sharedPrepaid:'Shared prepaid meter', sharedBilled:'Shared billed meter', unmetered:'No meter for this unit'},
  access:{tenant:'Tenant can check', joint:'Tenant and manager can check', manager:'Only landlord, caretaker or manager can check', group:'Another tenant checks'},
  payer:{tenant:'Tenant pays directly', manager:'Landlord, caretaker or manager', group:'Tenants collect and pay together', included:'Included in rent'},
  split:{readings:'Separate submeter readings', equal:'Equal shares', occupancy:'By occupancy or floor area', fixed:'Fixed contribution', rent:'Included in rent', variable:'Agreed each time'},
  bill:{seen:'Recent bill or vending receipt seen', promised:'Document promised', unavailable:'Document unavailable'},
  backup:{gen:'Shared generator', battery:'Shared battery or solar system', both:'Shared generator and battery', self:'Tenant arranges their own backup', none:'No backup supplied'},
  period:{hour:'Per hour used', day:'Per day', week:'Per week', month:'Per month', run:'Per generator run', refill:'Per fuel purchase', included:'Included in another payment', free:'No separate charge'},
  feeSource:{terms:'Written rental terms', receipt:'Dated receipt or payment record', tenant:'Current tenant’s account', landlord:'Landlord or caretaker’s account'},
  supplySource:{viewing:'Timed personally during a viewing', log:'Dated supply log', tenant:'Current tenant’s account', landlord:'Landlord or caretaker’s estimate'}
};
export {options};
const numericFields = ['fee','window','hours'];
export const fields = [...Object.keys(options), ...numericFields];
export const blankProperty = () => Object.fromEntries(fields.map(key => [key,'']));
const sharedMeter = p => ['sharedPrepaid','sharedBilled','unmetered'].includes(p.meter);
const hasSharedBackup = p => ['gen','battery','both'].includes(p.backup);
const chargeKnownAsIncluded = p => ['included','free'].includes(p.period);
export function visibleField(key,p) {
  if (key==='access') return p.meter!=='unmetered';
  if (key==='split') return !p.meter || sharedMeter(p);
  if (key==='fee' || key==='feeSource' || key==='period') {
    if (p.backup && !hasSharedBackup(p)) return false;
    return key!=='fee' || !chargeKnownAsIncluded(p);
  }
  return true;
}
const number = new Intl.NumberFormat('en-NG',{maximumFractionDigits:3});
const display = n => number.format(n);
const currency = new Intl.NumberFormat('en-NG',{style:'currency', currency:'NGN',minimumFractionDigits:0,maximumFractionDigits:2});
function parseNumeric(value) {
  if (value==='') return null;
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return NaN;
  const n = Number(value);
  return Number.isFinite(n) && n<=Number.MAX_SAFE_INTEGER ? n : NaN;
}
export function problems(p) {
  const errors={};
  for (const key of numericFields) {
    if (!visibleField(key,p) || p[key]==='') continue;
    const n=parseNumeric(p[key]);
    if (!Number.isFinite(n) || (key==='window' && n===0))
      errors[key]=key==='window'?'Enter a window longer than zero hours.':'Enter zero or a positive number.';
    else if (key==='fee' && p[key].includes('.') && p[key].split('.')[1].length>2)
      errors.fee='Enter naira with at most two decimal places.';
    else if (key!=='fee' && p[key].includes('.') && p[key].split('.')[1].length>3)
      errors[key]='Use up to three decimal places for hours.';
  }
  const hours=parseNumeric(p.hours), window=parseNumeric(p.window);
  if (!errors.hours && !errors.window && hours!==null && window!==null && hours>window)
    errors.hours='Grid hours cannot exceed the period checked.';
  return errors;
}
const label = (key,p) => options[key][p[key]] || 'Not recorded';
export function comparison(p) {
  const errors=problems(p);
  let charge='Not recorded';
  if (p.backup==='none') charge='No backup supplied';
  else if (p.backup==='self') charge='Tenant arranges backup independently';
  else if (chargeKnownAsIncluded(p)) charge=label('period',p);
  else if (errors.fee) charge='Check the amount';
  else if (p.fee!=='') charge=currency.format(parseNumeric(p.fee))+' · '+(p.period?label('period',p).toLowerCase():'charge period unknown');
  else if (p.period) charge=label('period',p)+' · amount unknown';
  let supply='Not recorded';
  if (errors.hours || errors.window) supply='Check the hours entered';
  else if (p.window!=='' && p.hours!=='') supply=display(parseNumeric(p.hours))+' of '+display(parseNumeric(p.window))+' hours';
  else if (p.hours!=='') supply=display(parseNumeric(p.hours))+' hours · period unknown';
  else if (p.window!=='') supply=display(parseNumeric(p.window))+'-hour period · grid time unknown';
  return [
    ['Meter',label('meter',p)],['Who can check it',p.meter==='unmetered'?'No unit meter':label('access',p)],['Who pays for grid power',label('payer',p)],
    ['Grid bill split',visibleField('split',p)?label('split',p):'Unit has its own meter'],['Recent bill or receipt',label('bill',p)],
    ['Backup supply',label('backup',p)],['Charge for this tenant',charge],['Evidence for charge',visibleField('feeSource',p)?label('feeSource',p):'No shared backup charge recorded'],
    ['Grid power in the period checked',supply],['Source of hours',label('supplySource',p)]
  ];
}
export function questions(p) {
  const q=[];
  if (!p.meter) q.push('Does this unit have its own meter, share a meter, or receive an estimated bill?');
  if (p.meter!=='unmetered' && (!p.access || ['manager','group'].includes(p.access))) q.push('Can you show me how I can check the meter reading or prepaid balance myself?');
  if (!p.payer) q.push('Who buys the units or pays the electricity bill, and how will I see that payment?');
  if (visibleField('split',p) && (!p.split || p.split==='variable')) q.push('If other units use the same supply, how is my share worked out on each bill?');
  if (p.bill!=='seen') q.push('Can I see a recent bill or vending receipt with personal and meter details covered?');
  if (!p.backup) q.push('What backup supply is available and who can switch it on?');
  if (hasSharedBackup(p)) {
    if (!p.period || (!chargeKnownAsIncluded(p) && (p.fee==='' || problems(p).fee))) q.push('What is my backup charge in naira, and is it per hour, day, week, month, run or fuel purchase?');
    if (!['terms','receipt'].includes(p.feeSource)) q.push('Can you show the backup charge in the rental terms or on a dated payment record?');
  }
  if (p.window==='' || p.hours==='' || !p.supplySource || problems(p).hours || problems(p).window || p.supplySource==='landlord' || p.supplySource==='tenant')
    q.push('For a specific period, how many hours did the grid supply this unit, and can I check a dated record or observe it myself?');
  return q;
}
export function encodePair(pair) {
  const cleaned=pair.map(p=>Object.fromEntries(fields.map(k=>[k,visibleField(k,p)?p[k]:''])));
  return JSON.stringify({version:1,properties:cleaned});
}
export function decodePair(text) {
  const {version,properties}=JSON.parse(text);
  if (version!==1 || !Array.isArray(properties) || properties.length!==2) throw Error('Unknown checklist format.');
  return properties.map(p=>{
    if (!p || typeof p!=='object' || Array.isArray(p)) throw Error('Invalid property.');
    const fresh=blankProperty();
    for (const key of fields) {
      if (typeof p[key]!=='string' || (p[key] && options[key] && !Object.hasOwn(options[key],p[key]))) throw Error('Invalid checklist entry.');
      fresh[key]=p[key];
    }
    if (Object.keys(problems(fresh)).length) throw Error('Invalid checklist values.');
    for (const key of fields) if (!visibleField(key,fresh)) fresh[key]='';
    return fresh;
  });
}
export const propName = i=>'Property '+(i===0?'A':'B');
export function questionText(p,i) {
  const q=questions(p);
  return propName(i)+' — electricity questions for the viewing\n\n'+(q.length?q.map((row,n)=>(n+1)+'. '+row).join('\n'):'The checklist has no outstanding questions. Check the written terms before agreeing.');
}
export function viewingNotes(pair) {
  return 'Before you rent · PowerLens Nigeria\n\n'+pair.map((p,i)=>propName(i)+'\n'+comparison(p).map(([label,value])=>label+': '+value).join('\n')+'\n\n'+questionText(p,i)).join('\n\n');
}
