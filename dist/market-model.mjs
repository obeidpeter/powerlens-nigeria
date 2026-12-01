// Energy is counted in whole Wh for one-hour teaching intervals.
export const traders = [
  {key:'fish', name:'Fish seller', task:'Cold storage', start:0, end:24, watts:750},
  {key:'barber', name:'Barber', task:'Clippers and shop lights', start:10, end:21, watts:550},
  {key:'tailor', name:'Tailor', task:'Sewing machines', start:8, end:19, watts:800},
  {key:'stalls', name:'Evening stalls', task:'Shared stall lighting', start:16, end:23, watts:1200}
];
export const defaults = {ice:'evening', priority:'fish', reserve:false, fuel:'0'};
export const priorities = {
  fish:['fish','ice','barber','tailor','stalls'],
  work:['barber','tailor','stalls','fish','ice'],
  stalls:['stalls','fish','ice','barber','tailor']
};
export const solar = [0,0,0,0,0,0,300,850,2200,3300,4500,5200,5800,6000,5500,4200,2800,1500,400,0,0,0,0,0];
export const equipment = {capacity:6000, initial:3000, powerLimit:3000, genLimit:2500, litresPerKWh:0.4, nairaPerLitre:1100};
export const clock = h=>String(h).padStart(2,'0')+':00';
export function simulate(settings={}) {
  const policy={
    ice:settings.ice==='midday'?'midday':'evening',
    priority:Object.hasOwn(priorities,settings.priority)?settings.priority:'fish',
    reserve:settings.reserve===true,
    fuel:['0','1.2','2.4','4.8'].includes(String(settings.fuel))?String(settings.fuel):'0'
  };
  const iceStart=policy.ice==='midday'?12:18;
  let charge=equipment.initial, fuelWh=Math.round(Number(policy.fuel)*1000/equipment.litresPerKWh);
  const trades=Object.fromEntries(traders.map(t=>[t.key,{served:0,paused:0}]));
  const hours=[]; let iceBatches=0, generatorWh=0;
  for(let hour=0;hour<24;hour++){
    const openingCharge=charge;
    const protectedWh=policy.reserve&&hour>=8&&hour<18?5000:0;
    let daylight=solar[hour], batteryWh=Math.min(equipment.powerLimit,Math.max(0,charge-protectedWh));
    let availableGen=hour>=17?Math.min(equipment.genLimit,fuelWh):0;
    let fromGenerator=0, fromBattery=0;
    const tasks=Object.fromEntries(traders.map(t=>[t.key,hour>=t.start&&hour<t.end?t.watts:0]));
    tasks.ice=hour>=iceStart&&hour<iceStart+2?1650:0;
    const status={};
    const queue=hour<16?priorities.fish:priorities[policy.priority];
    for(const key of queue){
      let required=tasks[key];
      if(!required){status[key]='closed';continue;}
      if(daylight+batteryWh+availableGen<required || (key==='ice'&&status.fish!=='working')){
        status[key]='paused';
        if(trades[key]) trades[key].paused++;
        continue;
      }
      status[key]='working';
      if(trades[key]) trades[key].served++; else iceBatches++;
      const sun=Math.min(required,daylight); daylight-=sun; required-=sun;
      const stored=Math.min(required,batteryWh); batteryWh-=stored; charge-=stored; fromBattery+=stored; required-=stored;
      availableGen-=required;fuelWh-=required;fromGenerator+=required;
    }
    const recharge=Math.min(daylight,equipment.capacity-charge,equipment.powerLimit);
    charge+=recharge;generatorWh+=fromGenerator;
    hours.push({hour,status,solarWh:solar[hour],openingCharge,charge,fromBattery,fromGenerator,recharge,curtailed:daylight-recharge,tasks});
  }
  const litres=generatorWh/1000*equipment.litresPerKWh;
  return {policy,hours,trades,iceBatches,litres,cost:Math.round(litres*equipment.nairaPerLitre),paused:Object.values(trades).reduce((sum,t)=>sum+t.paused,0)};
}
