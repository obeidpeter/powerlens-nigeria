import {makeScenes} from './story-world-scenes.mjs';
import {drawWorld} from './story-world.mjs';
import {C,platform,store,panel,battery,generator,paving,sign,person,pole,wire,boat,tree} from './story-world-objects.mjs';

function barber(m,x,z,lit){
  m.local(x,0,z,1,()=>{
    m.box(0,.06,0,2.65,.12,2.0,C.cream);m.box(0,.18,-.95,2.65,2.44,.13,'#cbd2b8');
    m.box(-1.26,.18,-.25,.12,2.42,1.45,C.timber);m.box(1.25,.18,-.48,.12,2.42,.99,C.wood);
    m.box(0,2.61,-.40,2.88,.10,1.45,C.roof);m.box(0,2.56,.51,2.89,.14,.46,C.rust);
    sign(m,0,2.13,.74,2.54,'BARBER',C.blue);
    m.box(-.03,.93,-.88,1.12,1.03,.07,C.timber);m.box(-.03,.99,-.83,.99,.88,.04,'#b2c9c4');
    m.box(0,.7,-.67,1.98,.1,.45,C.wood);m.post(.02,.17,.29,.12,.45,C.metal);
    m.box(.02,.62,.30,.84,.16,.58,C.green);m.box(.02,.78,.02,.78,.59,.16,C.deep);
    for(const dx of [-.4,.4])m.box(dx,.8,.29,.11,.09,.51,C.timber);
    m.rod([.76,2.28,-.37],[.76,1.91,-.37],.018,C.dark);m.oval(.76,1.88,-.37,.13,.09,.13,lit?C.bulb:C.metal,7);
  });
}

function produce(m,x,z,lit){
  m.local(x,0,z,1,()=>{
    m.box(0,.02,0,3.0,.13,1.68,C.stone);
    for(const dx of [-1.38,1.38])for(const dz of [-.7,.65])m.post(dx,.14,dz,.055,1.72,C.timber);
    for(let k=0;k<9;k++)m.box(-1.41+k*.35,1.83,0,.35,.11,1.85,k%2?C.paper:C.rust);
    m.box(0,.65,.18,2.5,.13,.79,C.wood);sign(m,0,.42,.59,2.2,'STALLS',C.green);
    for(let k=0;k<9;k++)m.oval(-.92+(k%5)*.40,.85,.08+Math.floor(k/5)*.2,.13,.13,.12,k%2?C.gold:C.leaf,6);
    for(const dx of [-.79,.79])m.oval(dx,1.69,.75,.09,.08,.09,lit?C.bulb:C.metal,6);
    person(m,1.00,-.41,C.green,'stand',.75);
  });
}

makeScenes['shared-market']=(m,visual)=>{
  const {states,charge,gen,neutral}=visual;
  const lit=key=>!neutral&&states[key]==='working';
  platform(m,0,.13,10.68,6.88,0,C.soil);
  // A waterside quay fronts the four trading spaces.
  m.box(0,.015,2.68,10.45,.04,1.39,C.water);
  for(let i=0;i<18;i++)m.box(-4.9+i*.54,.06,2.27+(i%3)*.29,.25+(.1*(i%2)),.013,.036,'#a7d1bf');
  paving(m,.55,.50,8.73,1.0);
  m.local(-3.55,.02,-1.53,.89,()=>store(m,0,0,'ice',lit('fish'),false));
  barber(m,-.7,-1.56,lit('barber'));
  m.local(2.32,.02,-1.53,.85,()=>store(m,0,0,'tailor',lit('tailor'),false));
  produce(m,3.25,1.12,lit('stalls'));
  // Exterior work lights keep the power transition visible even at phone scale.
  for(const [key,x,y,z] of [['fish',-3.55,2.34,-.71],['barber',-.70,2.03,-.79],['tailor',2.32,2.19,-.73],['stalls',3.23,1.67,1.91]]){
    m.box(x,y,z,.52,.075,.11,C.wood);m.oval(x,y-.073,z+.018,.17,.074,.09,lit(key)?C.bulb:C.metal,7);
    if(lit(key))m.oval(x,.158,z+.24,.51,.008,.35,'#ddbe7c',10);
  }
  for(let i=0;i<2;i++){m.box(-3.83+i*1.65,.09,.55,.12,1.06,.5,C.metal);panel(m,-3.83+i*1.65,1.18,.55,1.59,1.1);}
  battery(m,-2.27,1.47,neutral?null:charge);generator(m,-3.56,1.4,gen&&!neutral);
  sign(m,-3.09,.13,1.77,2.40,'POWER',C.green);
  for(const x of [-4.82,4.79])pole(m,x,-2.48,3.12);
  wire(m,[-4.82,3.09,-2.48],[4.79,3.09,-2.48],.28);
  tree(m,4.71,-1.38,.72);person(m,-.66,.22,C.blue,'stand',.76);person(m,1.49,.30,C.rust,'point',.80);
  m.local(-.35,.04,2.58,.63,()=>boat(m,0,0));
};
export function drawMarket(canvas,slot,angle=0,neutral=false,capacityWh=6000){
  return drawWorld(canvas,'shared-market',{hour:neutral?12:slot.hour,states:slot.status,
    charge:capacityWh>0?slot.charge/capacityWh:0,gen:slot.fromGenerator>0,neutral},{yaw:angle,zoom:1});
}
