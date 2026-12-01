// Poster plates are reusable snapshots. The result panel always describes the reader's exact settings.
const plates = new Map();
function plate(id, key, state, alt, caption, image, focus) {
  const name = id + '-' + key;
  plates.set(name, {id, name, state, src: image || '/assets/scenes/' + name + '.webp', alt, caption, render: !image, focus});
  return name;
}
const external = (id, key, image, alt, caption) => plate(id, key, {}, alt, caption, image);
external('gudu','shop-off','/assets/gudu-off.webp','An unlit brass chandelier hangs over the market counter.','The buyer waits at the shop counter.');
external('gudu','shop-battery-on','/assets/gudu-on.webp','The lighting shop’s chandelier shines. The rooftop panel and battery belong to the lighting shop. The tailor next door has an unlit workshop lamp.','The lighting shop’s charged battery powers its chandelier. The tailor’s lamp stays dark.');
external('street','full-drawer','/assets/street-drawer.webp','The street stands above a network of equipment and a drawer of accounts.','The accounts drawer sits underneath the electricity network.');
function guduFrameKey(view, variant, incomingSupply) {
  return view + (view === 'supply' && !incomingSupply ? '-upstream-' : '-') + variant;
}
function guduBatteryVariant(lit, bars) {
  return 'battery-' + (lit ? 'on' : 'off') + (bars === 4 ? '' : '-' + bars);
}
for (const [stage, view] of ['shop', 'street', 'supply'].entries()) {
  const subject = ['lighting shop', 'local street circuit', 'wider supply route'][stage];
  for (const constraint of (view === 'supply' ? ['local','upstream'] : ['local'])) {
    const incoming = constraint === 'local';
    function addFrame(variant, change, press, elapsed, caption) {
      const key = guduFrameKey(view, variant, incoming);
      if (plates.has('gudu-' + key)) return;
      const supply = view === 'supply' ? (incoming ? ' Incoming grid supply is available.' : ' Incoming grid supply is interrupted.') : '';
      plate('gudu', key, {view, constraint, change, press, elapsed},
        'A cutaway of the ' + subject + '. ' + caption, caption + supply);
    }
    addFrame('off', 'none', 0, 0, 'Both shops are without grid power and both lamps are dark.');
    addFrame('meter', 'meter', 1, 0, 'The meter is installed. The lighting shop and the tailor are still without power.');
    if (incoming) {
      addFrame('grid-on', 'repair', 1, 0, 'The repaired circuit supplies both shops. The chandelier and the tailor’s lamp are lit.');
      addFrame('grid-off', 'repair', 0, 0, 'The tailor’s lamp is lit on grid power. The chandelier’s own switch is off.');
    }
    for (let bars = 4; bars >= 0; bars--) {
      for (const lit of (bars ? [false, true] : [false])) {
        const effect = bars === 0 ? 'The lighting shop’s battery is empty. Both lamps are dark.'
          : lit ? 'The lighting shop’s battery powers its chandelier. The tailor’s lamp stays dark.'
          : 'The lighting shop has battery power but its switch is off. The tailor’s lamp stays dark.';
        addFrame(guduBatteryVariant(lit, bars), 'battery', Number(lit), 4 - bars, effect);
      }
    }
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
function coldRoomVariant(insulated, iceDay) {
  if(insulated && iceDay)return '-improved';
  if(insulated)return '-insulated';
  return iceDay ? '-day-ice' : '';
}
for(const [phase,elapsed,time] of fishPhases){
  for(let equipment=0;equipment<4;equipment++){
    const solar=Boolean(equipment&2),battery=Boolean(equipment&1);
    const outfit=solar?(battery?'rooftop solar and battery storage':'rooftop solar'):(battery?'a storage cabinet and no array':'neither solar panels nor storage');
    for(const insulated of [false,true]){
      for(const iceDay of [false,true]){
        const insulation=insulated?'added insulation':'standard walls';
        const iceStart=iceDay?'12:00':'20:00';
        const caption='Example '+time+' with '+outfit+' and '+insulation+'. Ice-making is scheduled from '+iceStart+'.';
        plate('fish',phase+'-'+equipment+coldRoomVariant(insulated,iceDay),
          {elapsed,panel:solar?'6':'0',capacity:battery?'8':'0',insulated,iceDay},
          'A waterside cold room with '+insulation+' and an ice-making schedule starting at '+iceStart+'.',caption);
      }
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
// A street's equipment and window lighting are independent of its neighbour.
for(const [path,title] of Object.entries(paths)){
  for(const lit of [false,true]){
    const key=path+(lit?'-lit':'-unlit');
    plate('futures',key,{pathA:path,hoursA:lit?24:0,clock:12},
      'Street equipment for '+title+' with '+(lit?'lit':'unlit')+' windows.','',undefined,'left');
  }
}
// The gallery and the no-script reading sequence still use complete two-street studies.
for(const [a,b,mask] of [['gas-grid','local',1],['renewables','combined',1],['gas-grid','local',3]]){
  const litA=Boolean(mask&2),litB=Boolean(mask&1);
  plate('futures',a+'_'+b+'_'+mask,{pathA:a,pathB:b,hoursA:litA?16:8,hoursB:litB?16:8,clock:19},
    'At 19:00 the '+paths[a]+' street on the left has '+(litA?'lit':'unlit')+' windows. The '+paths[b]+' street on the right has '+(litB?'lit':'unlit')+' windows.','Example visit at 19:00.');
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
      const variant=v.battery?guduBatteryVariant(v.lit, Math.round(v.level*4)):v.network?'grid-'+(v.lit?'on':'off'):v.meter?'meter':'off';
      key=guduFrameKey(view,variant,v.upstreamAvailable);
      break;
    }
    case 'street': key=phase===0?'front':phase===1?'network':v.option; break;
    case 'hours': key=(v.option||'tailor')+'-'+(Number(!!v.leftLit)*2+Number(!!v.rightLit)); break;
    case 'fish': {
      const time=phase===18?'dawn':phase>=6?'evening':'noon';
      key=time+'-'+(Number(!!v.solar)*2+Number(!!v.battery))+coldRoomVariant(v.insulated,v.iceDay);
      break;
    }
    case 'meter': key=(v.level===0?'empty':v.option)+'-'+v.selectedDoor; break;
    case 'plan': key=(state.month||'1')+'-'+dominantBudget(v); break;
    case 'grant': key=['grant','install','commission','service'][phase]; break;
    case 'futures': {
      const streets=[v.left,v.right].map((side,i)=>{
        const path=side?.option||(i?'local':'gas-grid'),lit=!!side?.lit;
        const frame=plates.get('futures-'+path+(lit?'-lit':'-unlit'));
        return {src:frame.src,alt:frame.alt,label:'Street '+(i?'B':'A')+' · '+(lit?'Supply on':'No supply')};
      });
      const hour=String(v.hour??19).padStart(2,'0')+':00';
      return {streets,caption:'At '+hour+' the windows show the supply you selected. Street A uses '+paths[v.left?.option||'gas-grid']+'. Street B uses '+paths[v.right?.option||'local']+'.'};
    }
    default: throw new Error('Unknown illustrated story');
  }
  const frame=plates.get(id+'-'+key)||plates.get(id+'-'+staticFrames[id][0]);
  return publicFrame(frame);
}

export function renderRecipes(){
  return Array.from(plates.values()).filter(frame=>frame.render);
}
