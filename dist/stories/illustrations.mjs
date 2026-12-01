// Poster plates are reusable snapshots. The result panel always describes the reader's exact settings.
const plates = new Map();
function plate(id, key, state, alt, caption, image) {
  const name = id + '-' + key;
  plates.set(name, {id, name, state, src: image || '/assets/scenes/' + name + '.webp', alt, caption, render: !image});
  return name;
}
const external = (id, key, image, alt, caption) => plate(id, key, {}, alt, caption, image);
external('gudu','shop-off','/assets/gudu-off.webp','An unlit brass chandelier hangs over the market counter.','The buyer waits at the shop counter.');
external('gudu','shop-battery-on','/assets/gudu-on.webp','The display chandelier shines beneath a rooftop solar and storage example.','Illustrated shop with a charged battery. Available backup time appears in the results.');
external('street','full-drawer','/assets/street-drawer.webp','The street stands above a network of equipment and a drawer of accounts.','The accounts drawer sits underneath the electricity network.');
for (const [stage, view] of ['shop','street','supply'].entries()) {
  const subject = ['shop counter','local street circuit','wider supply route'][stage];
  const choices = [
    ['off','none',0,'the chandelier is dark'],
    ['grid-on','repair',1,'a completed local repair lets the chandelier shine'],
    ['grid-off','repair',0,'the local circuit is available and the chandelier switch is off'],
    ['meter','meter',1,'the meter is installed and the chandelier stays dark'],
    ['battery-on','battery',1,'a charged battery powers the chandelier'],
    ['battery-off','battery',0,'a battery is in place and the chandelier is dark']
  ];
  for (const [key,change,press,effect] of choices) {
    if (plates.has('gudu-'+view+'-'+key)) continue;
    plate('gudu',view+'-'+key,{view,change,press},'A cutaway of the '+subject+' where '+effect+'.','Illustrative '+subject+'. The outcome below follows the chosen interruption and switch.');
  }
}
plate('street','front',{lift:0},'Model houses and shops share a local street.','Street level. The customer’s receipt is the starting point.');
plate('street','network',{lift:1},'The street lifts to expose a turbine, power line, transformer and meter.','Network layer. Delivered electricity is measured in kWh.');
for(const ledger of ['retail','wholesale','support','legacy']){
  plate('street',ledger,{lift:2,ledger},'The open accounts drawer highlights the '+ledger+' tray.','The '+ledger+' ledger is highlighted below the electricity equipment.');
}
const occupations={tailor:'tailoring shops', lighting:'lighting shops', coldroom:'cold rooms'};
for(const [trade,title] of Object.entries(occupations)) {
  for(let mask=0;mask<4;mask++){
    const a=Boolean(mask&2), b=Boolean(mask&1);
    plate('hours',trade+'-'+mask,{trade,startA:a?12:0,startB:b?12:0,hour:14,backup:'0'},
      'Two '+title+'. Market A is '+(a?'powered':'idle')+' and market B is '+(b?'powered':'idle')+'.',
      'Representative 14:00 view of two '+title+'. The clocks in the illustration use sample six-hour windows. Your chosen windows and backup use appear in the results.');
  }
}
const fishPhases=[['noon',0,'at noon'],['evening',8,'after sunset'],['dawn',18,'at sunrise']];
for(const [phase,elapsed,time] of fishPhases){
  for(let equipment=0;equipment<4;equipment++){
    const solar=Boolean(equipment&2),battery=Boolean(equipment&1);
    const outfit=solar?(battery?'rooftop solar and battery storage':'rooftop solar'):(battery?'a storage cabinet and no array':'a generator and no solar or storage');
    for (const improved of [false,true]) {
      plate('fish',phase+'-'+equipment+(improved?'-improved':''),{elapsed,panel:solar?'6':'0',capacity:battery?'8':'0',insulated:improved,iceDay:improved},
        'A waterside fish market '+time+' with '+outfit+'.','Example '+time+' with '+outfit+(improved?', insulation and daytime ice-making.':'.')+' Your equipment settings and costs are shown below.');
    }
  }
}
for(const rule of ['shared','household','empty']){
  for(let door=0;door<3;door++){
    const name='Door '+(door+1);
    const label=rule==='empty'?'no protected units':rule==='shared'?'a single block of units shared at the meter':'an allowance for each eligible household';
    plate('meter',rule+'-'+door,{door:String(door),rule:rule==='empty'?'shared':rule,block:rule==='empty'?0:50},
      name+' is highlighted in a three-door compound with one meter.','Illustrative compound with '+label+'. '+name+' is selected. The bills below use your own allowance and eligibility choices.');
  }
}
const budgets=['invoices','plant','network','meters','support'];
const names={invoices:'verified current invoices',plant:'generation repairs',network:'distribution repairs',meters:'metering',support:'household support'};
for(const month of [1,6,12,24]){
  for(const focus of [...budgets,'equal','empty']){
    const weights=Object.fromEntries(budgets.map(id=>[id,focus==='empty'?0:focus===id?4:1]));
    const split=focus==='empty'?'unallocated funds':focus==='equal'?'equal funding weights':'a higher weight on '+names[focus];
    plate('plan',month+'-'+focus,{...weights,month:String(month)},'A five-part pilot budget table with '+split+' at month '+month+'.',
      'Example allocation at month '+month+' with '+split+'. The results list your actual amounts and readiness tests.');
  }
}
for (const [i,key] of ['grant','install','commission','service'].entries()){
  const descriptions=['The signed grant sits beside outlines of future equipment.',
    'The installation outline is highlighted beside the signed grant.',
    'The commissioning checkpoint is highlighted. The equipment stays in outline.',
    'The service checkpoint is highlighted beside an unlit wireframe house.'];
  plate('grant',key,{milestone:i},descriptions[i],i===0?'Documented grant agreement, 27 June 2025.':'This later milestone needs its own evidence. The equipment stays in outline.');
}
const paths={'baseline':'business as usual',gradual:'gradual reform','gas-grid':'gas and grid investment',renewables:'renewables and storage',local:'decentralised development',combined:'comprehensive reform'};
for(const a of Object.keys(paths)){
  for(const b of Object.keys(paths)){
    // Both day and night images for the signature case depict the actual light states.
    const masks=a==='gas-grid'&&b==='local'?[0,1,2,3]:[1];
    for(const mask of masks){
      const litA=Boolean(mask&2), litB=Boolean(mask&1);
      plate('futures',a+'_'+b+'_'+mask,{pathA:a,pathB:b,hoursA:litA?16:8,hoursB:litB?16:8,clock:19},
        'Two representative neighbourhoods. The left uses '+paths[a]+' and the right uses '+paths[b]+'.',
        'Equipment for '+paths[a]+' on the left and '+paths[b]+' on the right. Window lighting in this sample uses a 19:00 visit. Your local hours and national ranges are shown below.');
    }
  }
}

const staticFrames={
  gudu:['shop-off','shop-battery-on','supply-grid-on'], street:['front','network','full-drawer'],
  hours:['tailor-1','coldroom-2','lighting-3'], fish:['noon-3','evening-3-improved','dawn-3-improved'],
  meter:['shared-0','shared-1','household-2'], plan:['1-equal','6-equal','24-network'],
  grant:['grant','commission','service'], futures:['gas-grid_local_1','renewables_combined_1','gas-grid_local_3']
};
function publicFrame(frame) {
  return {src:frame.src,alt:frame.alt,caption:frame.caption};
}
export function readingFrames(id) {
  return (staticFrames[id]||[]).map(key=>publicFrame(plates.get(id+'-'+key)));
}

function dominantBudget(v) {
  const values=budgets.map(id=>Number(v.allocations?.[id])||0);
  const high=Math.max(...values), low=Math.min(...values);
  if(!high)return 'empty';
  return high===low?'equal':budgets[values.indexOf(high)];
}

export function illustrationFor(id,state={},result={}) {
  const v=result.visual||{}, phase=Number(v.stage)||0;
  let key;
  switch(id){
    case 'gudu': {
      const view=['shop','street','supply'][phase]||'shop';
      const variant=v.battery?'battery-'+(v.lit?'on':'off'):v.network?'grid-'+(v.lit?'on':'off'):v.meter?'meter':'off';
      key=view+'-'+variant;
      break;
    }
    case 'street': key=phase===0?'front':phase===1?'network':v.option; break;
    case 'hours': key=(v.option||'tailor')+'-'+(Number(!!v.leftLit)*2+Number(!!v.rightLit)); break;
    case 'fish': {
      const time=phase===18?'dawn':phase>=6?'evening':'noon';
      key=time+'-'+(Number(!!v.solar)*2+Number(!!v.battery))+(v.insulated||v.iceDay?'-improved':'');
      break;
    }
    case 'meter': key=(v.level===0?'empty':v.option)+'-'+v.selectedDoor; break;
    case 'plan': key=(state.month||'1')+'-'+dominantBudget(v); break;
    case 'grant': key=['grant','install','commission','service'][phase]; break;
    case 'futures': {
      const a=v.left?.option||'gas-grid', b=v.right?.option||'local';
      const mask=a==='gas-grid'&&b==='local'?Number(!!v.left?.lit)*2+Number(!!v.right?.lit):1;
      key=a+'_'+b+'_'+mask; break;
    }
    default: throw new Error('Unknown illustrated story');
  }
  const frame=plates.get(id+'-'+key)||plates.get(id+'-'+staticFrames[id][0]);
  return publicFrame(frame);
}

export function renderRecipes(){
  return Array.from(plates.values()).filter(frame=>frame.render);
}
