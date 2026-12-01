import {C,platform,paving,tree,person,store,house,sign,battery,generator,meter,pole,wire,transformer,pylon,powerPlant,panel,boat} from './story-world-objects.mjs';
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
function gudu(m,v){
  const stage=v.stage||0;
  platform(m,0,0,stage===2?12.1:stage===1?10.65:8.70,stage===2?8.9:stage===1?6.1:4.85);
  if(stage===2){
    powerPlant(m,-4.12,-2.6,.95);pylon(m,-1.92,-2.64,.78);pylon(m,.43,-2.75,.74);
    wire(m,[-2.58,2.02,-2.65],[-.25,1.9,-2.75]);transformer(m,3.48,-2.70,0,1.45,v.upstreamAvailable);
    tree(m,4.96,-2.62,.82);
  }
  const z=stage===2?1.66:stage===1?.35:0;
  m.local(0,0,z,1,()=>{
    paving(m,0,1.37,7.95,1.15);
    store(m,-1.58,-.15,'light',v.lit,!!v.solar);
    store(m,1.86,-.14,'tailor',v.tailorLit);
    person(m,-2.14,.76,C.blue,'point',.9);person(m,-.96,1.25,C.rust,'point',.91);
    m.box(-.47,1.08,1.36,.125,.195,.045,C.dark);m.box(-.47,1.10,1.387,.095,.155,.013,C.glass);
    m.oval(-.96,1.42,1.25,.158,.098,.158,C.gold,9);
    person(m,2.16,-.45,C.green,'stand',.79);
    if(v.meter)meter(m,.18,1.28,.67);
    if(v.battery)battery(m,-2.84,1.65,v.level);
    for(let i=0;i<3;i++)m.box(-3.45+i*.26,.16,1.15,.23,.23+(i%2)*.13,.27,C.paper);
  });
  if(stage>=1){pole(m,-4.32,z-.64,3.56);pole(m,4.39,z+.28,3.54);wire(m,[-4.70,3.47,z-.64],[4.02,3.44,z+.28],.39);
    transformer(m,4.25,z-1.3,0,.78,v.network);tree(m,-4.28,z+1.32,.6);}
}
function blockStreet(m,v,y=0){
  m.local(0,y,0,1,()=>{
    platform(m,0,0,7.88,3.44,0,C.stone);paving(m,0,.89,7.58,.95);
    house(m,-2.58,-.36,1.75,true,C.wall);store(m,-.27,-.41,'tailor',true,false);
    house(m,2.28,-.40,1.92,true,C.plaster);tree(m,3.32,.62,.50);
    person(m,-1.72,1.10,C.rust,'stand',.68);person(m,1.23,1.03,C.blue,'stand',.68);
  });
}
function drawer(m,v,y){
  m.local(0,y,1.48,1,()=>{
    platform(m,0,0,7.72,2.88,0,C.green);
    const titles=['RETAIL','WHOLESALE','SUPPORT','LEGACY'];
    const options=['retail','wholesale','support','legacy'];
    for(let i=0;i<4;i++){
      const x=-2.81+i*1.87,active=options[i]===v.option;
      m.box(x,.04,0,1.74,.16,2.43,active?C.gold:C.timber);
      for(const s of [-1,1])m.box(x+s*.82,.19,0,.09,.24,2.43,C.wood);
      m.box(x,.19,-1.17,1.67,.23,.09,C.wood);
      for(let j=0;j<3;j++){m.box(x,.22+j*.044,-.15,1.16,.043,1.45,j===2?C.paper:C.stone);}
      for(let k=0;k<4;k++)m.box(x-.15,.36,-.61+k*.17,.64-.11*(k%2),.011,.027,C.stone);
      for(let j=0;j<(active?5:2);j++)m.post(x+.32,.38+j*.057,.36,.17,.06,C.gold,11);
      sign(m,x,.16,1.2,1.56,titles[i],active?C.green:C.deep);
    }
  });
}
function street(m,v){
  const st=v.stage||0;
  if(st===0){blockStreet(m,v,0);return;}
  const mid=st>=2?1.60:0,top=mid+3.70;
  if(st>=2)drawer(m,v,0);
  m.local(0,mid,0,1,()=>{
    platform(m,0,0,7.84,3.27,0,C.plaster);
    powerPlant(m,-2.61,-.12,.76);pylon(m,-.49,-.07,.72);transformer(m,1.32,-.08,.02,1.15,true);
    m.box(2.83,.05,0,.76,1.29,.43,C.timber);meter(m,2.83,.62,.26);
    for(const x of [-3.52,3.52])m.post(x,.03,-1.31,.083,3.47,C.gold,9);
  });
  blockStreet(m,v,top);
}
function clock(m,x,y,z,h,col){
  m.rod([x,y,z],[x,y,z+.14],.46,C.green,20);m.rod([x,y,z+.145],[x,y,z+.161],.39,C.paper,20);
  for(let k=0;k<12;k++){const a=k*Math.PI/6;m.box(x+.32*Math.sin(a),y+.31*Math.cos(a)-.019,z+.17,.03,.04,.016,C.wood);}
  const a=(h%12)*Math.PI/6;m.rod([x,y,z+.184],[x+.24*Math.sin(a),y+.24*Math.cos(a),z+.184],.022,col,5);
  m.rod([x,y,z+.183],[x,y+.275,z+.183],.014,C.dark,5);
}
function hours(m,v,focus){
  const kind={lighting:'light',tailor:'tailor',coldroom:'ice'}[v.option]||'tailor';
  for(let i=0;i<2;i++){
    if((focus==='left'&&i===1)||(focus==='right'&&i===0))continue;
    const x=(i===0?-1:1)*2.43,lit=i?v.rightLit:v.leftLit,grid=i?v.rightGrid:v.leftGrid,start=i?v.rightStart:v.leftStart;
    m.local(x,0,0,1,()=>{
      platform(m,0,0,4.66,4.13,0,i?C.stone:C.soil);store(m,0,-.16,kind,lit,false);paving(m,0,1.39,4.47,.98);
      pole(m,-1.96,-1.22,3.44);clock(m,-1.76,2.93,1.05,start??(i?12:0),i?C.rust:C.green);
      m.box(1.74,.15,.91,.20,1.51,.20,C.deep);
      for(let j=0;j<6;j++)m.box(1.74,.27+j*.22,1.022,.14,.13,.027,grid?C.gold:C.wall);
      person(m,-.43,.88,i?C.rust:C.blue,'stand',.84);
      if(lit&&!grid)generator(m,1.26,1.37,true);
    });
  }
}
function fish(m,v){
  const equipmentView=!!v.equipmentPortrait;
  platform(m,0,0,9.17,6.00,0,C.soil);
  m.box(0,.025,1.86,9.05,.065,2.22,C.water);
  for(let i=0;i<14;i++){const x=-4+i*.6,z=1.25+(i%4)*.44;m.box(x,.093,z,.27+.10*(i%3),.007,.027,'#a6d4c8');}
  m.local(-1.68,.08,-.95,1.18,()=>store(m,0,0,'ice',!equipmentView&&v.lit,!!v.solar));
  if(v.insulated){
    for(let i=0;i<6;i++)m.box(-3.45,.34,-2.17+i*.34,.24,3.22,.29,C.mint);
    for(const x of [-3.24,-.12])m.box(x,.38,.02,.19,2.90,.18,C.mint);
  }
  if(v.battery)battery(m,.10,-.07,equipmentView?null:v.batteryLevel??1);
  generator(m,2.68,-1.16,!equipmentView&&(v.generator??v.option==='generator'));
  if(!equipmentView){
    if((v.panelKW||0)>=6)panel(m,1.39,.83,-2.03,1.72,.86);
    if((v.panelKW||0)>=9)panel(m,3.07,.84,-2.05,1.50,.87);
    if((v.capacityKwh||0)>=8)battery(m,.89,-1.40,v.batteryLevel??1);
    if((v.capacityKwh||0)>=12)battery(m,1.69,-1.42,v.batteryLevel??1);
  }
  m.box(1.53,.12,-1.62,1.54,.31,.93,C.wood);
  m.box(1.53,.30,-1.149,.18,.09,.024,!equipmentView&&v.iceOn?C.gold:C.metal);
  for(let j=0;j<4;j++)m.box(1.06+(j%2)*.64,.43,-1.86+Math.floor(j/2)*.44,.51,.30,.36,v.iceDay?C.glass:C.paper);
  m.post(1.49,.13,-.91,.045,1.28,C.wood,6);
  sign(m,1.49,1.15,-.91,1.86,v.iceDay?'ICE NOON':'ICE NIGHT');
  m.box(1.35,.10,.13,1.77,.78,.78,C.timber);
  for(let i=0;i<5;i++){const xx=.79+(i%3)*.44,zz=-.035+Math.floor(i/3)*.29;
    m.oval(xx,.92,zz,.21,.073,.095,C.glass,7);
    m.face([[xx+.14,.94,zz],[xx+.29,.94,zz-.09],[xx+.29,.94,zz+.09]],C.metal,[0,1,0]);}
  tree(m,3.51,-1.86,.81);person(m,2.54,.34,C.rust,'stand',.88);
  m.box(-2.38,.26,1.41,1.45,.13,2.40,C.wood);
  for(let j=0;j<10;j++)m.box(-2.38,.39,.37+j*.23,1.45,.043,.18,C.timber);
  for(const x of [-3.02,-1.7])for(const z of [.42,2.49])m.post(x,.096,z,.07,.40,C.wood);
  boat(m,.68,2.07);pole(m,3.73,.16,2.71);clock(m,3.73,2.57,.34,v.hour??12,C.rust);
}
function furnishedRoom(m,x,i,v){
  // The front elevation folds away; the hinged door remains attached to its jamb.
  m.box(x,.13,-.82,2.44,.07,2.33,C.plaster);m.box(x,.23,-2.00,2.41,2.44,.11,C.cream);
  m.box(x-1.15,.23,-.82,.10,2.44,2.33,C.wall);
  m.box(x+1.15,.23,-1.46,.10,2.44,1.08,C.wall);
  m.box(x,2.70,-1.62,2.52,.15,1.01,C.roof);
  m.box(x,.22,-.72,1.69,.02,1.58,[C.mint,C.rust,C.blue][i]);
  for(let j=0;j<5;j++)m.box(x,.242,-1.39+j*.28,1.60,.006,.040,C.paper);
  m.box(x-.38,.35,-1.42,1.13,.32,.65,C.wood);
  m.box(x-.38,.67,-1.42,1.13,.13,.61,[C.green,C.rust,C.blue][i]);
  m.box(x-.38,.79,-1.68,1.13,.41,.13,[C.green,C.rust,C.blue][i]);
  m.box(x-.59,.81,-1.54,.36,.20,.13,C.paper);
  m.post(x+.53,.22,-.81,.09,.57,C.wood);m.post(x+.53,.79,-.81,.37,.07,C.timber,12);
  if(i===0){m.post(x+.50,.86,-.82,.055,.28,C.wood);m.rod([x+.50,1.21,-.82],[x+.50,1.06,-.82],.07,C.gold,8,.16);}
  if(i===1){m.rod([x+.46,.87,-.84],[x+.46,1.15,-.84],.105,C.glass,8,.072);m.post(x+.72,.87,-.75,.061,.115,C.cream);}
  if(i===2){m.box(x+.55,.87,-.78,.33,.23,.12,C.deep);m.oval(x+.62,.99,-.716,.046,.045,.008,C.gold,8);}
  m.box(x,1.45,-1.91,.55,.48,.06,C.wood);m.box(x,1.48,-1.87,.46,.40,.025,[C.gold,C.rust,C.green][i]);
  const door=[C.green,C.blue,C.rust][i], front=.35, far=1.06, hinge=x+.89, tip=hinge+.28;
  m.face([[hinge,.21,front],[tip,.21,far],[tip,1.85,far],[hinge,1.85,front]],door,[.93,0,-.36]);
  m.rod([hinge,1.85,front],[tip,1.85,far],.025,C.timber,4);
  m.oval(tip-.04,1.01,far-.10,.045,.045,.045,C.gold,6);
  sign(m,x,2.35,.41,1.38,'OPEN',C.green);
}
function compound(m,v){
  platform(m,0,0,8.71,4.93);paving(m,0,.95,7.95,1.16);
  for(let i=0;i<3;i++){
    const x=(i-1)*2.44,grant=Number(v.doors?.[i]||0),selected=(v.selectedDoor??0)===i;
    if(selected)furnishedRoom(m,x,i,v);
    else {
      m.box(x,.09,-.83,2.44,2.60,2.38,C.wall);m.box(x,2.70,-.80,2.51,.15,2.53,C.roof);
      m.box(x,.19,.38,.86,1.77,.10,C.wood);m.box(x,.24,.435,.74,1.63,.035,[C.green,C.blue,C.rust][i]);
      m.box(x+.22,1.01,.467,.08,.09,.04,C.gold);
      m.box(x+.74,.84,.39,.47,.63,.065,C.wood);m.box(x+.74,.87,.436,.41,.55,.031,C.glass);
      for(let k=0;k<4;k++)m.box(x+.74,.9+k*.13,.452,.42,.027,.013,C.deep);
    }
    m.box(x,.158,1.49,1.08,.075,.57,selected?C.gold:C.stone);m.box(x,.24,1.51,.85,.023,.24,C.dark);
    if(grant>0)m.box(x-.425+grant*.425,.265,1.51,.85*clamp(grant),.016,.24,C.gold);
    person(m,x-.63,.94,[C.green,C.rust,C.blue][i],'stand',.78);
  }
  meter(m,-3.61,1.12,.40);pole(m,-4.06,-1.33,3.39);
  wire(m,[-4.07,3.36,-1.34],[-3.60,2.35,.43],.16);tree(m,3.73,1.57,.63);
}
function stacks(m,x,z,fraction){for(let k=0;k<Math.round(fraction*18);k++)m.post(x,.10+k*.075,z,.21,.08,C.gold,12);}
function plan(m,v){
  platform(m,0,0,8.74,5.72,0,C.green);
  const items=['invoices','plant','network','meters','support'],assets=[
    ()=>{for(let j=0;j<3;j++)m.box(0,.18+j*.05,0,1.11,.055,.85,C.paper);for(let i=0;i<4;i++)m.box(-.1,.34,-.28+i*.13,.60,.015,.025,C.wood);},
    ()=>powerPlant(m,0,0,.66),()=>transformer(m,0,0,.12,.88,!!v.network),
    ()=>{m.box(0,.18,0,.62,.82,.31,C.wood);meter(m,0,.39,.205,true);},
    ()=>house(m,0,0,1.35,v.lit,C.plaster)];
  for(let i=0;i<5;i++){
    const x=(i-2)*1.66,z=i%2?-.28:.11,f=v.allocations?.[items[i]]||0;
    m.local(x,0,z,1,()=>{
      m.box(0,.055,0,1.57,.10,2.11,f>0?C.timber:C.mint);m.local(0,0,-.30,.89,assets[i]);
      stacks(m,0,.75,f);sign(m,0,.12,1.09,1.42,items[i].toUpperCase());
    });
  }
  const level=clamp(v.level||0);
  for(let i=0;i<4;i++)m.box(-2.27+i*1.53,.06,2.01,1.40,.08,.40,i<=v.stage?C.gold:C.mint);
  m.box(0,.05,-2.17,6.67,.07,.10,C.deep);
  if(level>0)m.box(-3.33+3.33*level,.125,-2.17,6.67*level,.03,.10,C.gold);
}
function frame(m,x,z,w,h,d,col){
  const a=x-w/2,b=x+w/2,f=z+d/2,k=z-d/2;
  for(const xx of [a,b])for(const zz of [k,f])m.rod([xx,.12,zz],[xx,h,zz],.034,col,4);
  for(const yy of [.12,h]){for(const xx of [a,b])m.rod([xx,yy,k],[xx,yy,f],.034,col,4);
    for(const zz of [k,f])m.rod([a,yy,zz],[b,yy,zz],.034,col,4);}
}
function grant(m,v){
  platform(m,0,0,8.75,4.77,0,C.plaster);const st=v.stage||0,selected='#927a48',wireColor='#718982';
  m.box(-3.28,.09,.30,1.48,.11,1.98,C.deep);
  for(let j=0;j<3;j++)m.box(-3.28,.20+j*.06,.30,1.25,.06,1.67,C.paper);
  for(let k=0;k<5;k++)m.box(-3.36,.388,-.15+k*.18,.68-(k%2)*.20,.008,.030,C.stone);
  m.post(-3.01,.397,.79,.16,.037,C.rust,12);sign(m,-3.28,.20,1.30,1.32,'GRANT');
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){const x=-1.77+i*.98,z=-.73+j*.81;
    frame(m,x,z,.82,.75,.61,st===1?selected:wireColor);
    for(let k=0;k<3;k++)m.rod([x-.23+k*.23,.75,z-.29],[x-.23+k*.23,.75,z+.29],.019,wireColor,4);}
  frame(m,.49,-.60,1.33,1.25,1.05,st===2?selected:wireColor);
  frame(m,2.62,-.36,2.03,1.62,1.44,st===3?selected:wireColor);
  for(const zz of [-1.08,.36]){
    m.rod([1.6,1.62,zz],[2.62,2.23,zz],.035,wireColor,4);
    m.rod([2.62,2.23,zz],[3.64,1.62,zz],.035,wireColor,4);}
  m.rod([2.62,2.23,-1.08],[2.62,2.23,.36],.035,wireColor,4);
  const names=['SIGNED','INSTALL','TEST','SERVICE'];
  for(let i=0;i<4;i++){
    const x=-3.09+i*2.08;m.box(x,.084,1.89,1.77,.065,.31,i===st?C.gold:C.stone);
    sign(m,x,.095,2.03,1.66,names[i],i===0?C.green:C.metal);
  }
}
function futures(m,v,focus){
  const sides=v.sides||[v.left||v,v.right||v];
  for(let i=0;i<2;i++){
    if((focus==='left'&&i===1)||(focus==='right'&&i===0))continue;
    const s=sides[i]||{},x=(i===0?-1:1)*3.03,option=s.option||'baseline';
    m.local(x,0,0,1,()=>{
      platform(m,0,0,5.92,5.19,0,i?C.stone:C.soil);
      house(m,-1.26,-1.08,1.83,!!s.lit,C.plaster,!!s.solar&&option!=='renewables');house(m,.78,-1.06,1.70,!!s.lit,C.wall,!!s.solar&&option!=='renewables');
      tree(m,2.08,-1.25,.48);paving(m,0,-.02,5.42,.55);person(m,.4,.09,C.rust,'stand',.68);
      if(option==='gas-grid'||option==='combined')powerPlant(m,-1.56,1.00,.63);
      if(option==='local'){
        m.box(-1.16,.08,.97,1.20,.92,.84,C.green);m.box(-1.16,1.0,.97,1.34,.092,.98,C.cream);
        meter(m,-1.32,.35,1.42);sign(m,-1.16,.78,1.44,1.02,'LOCAL');
        for(const xx of [-1.26,.78]){
          meter(m,xx+.55,.81,-.285);wire(m,[-1.16,1.08,1.03],[xx+.55,1.34,-.285],.10);
        }
      }
      if(option==='renewables'||option==='combined'){
        const farms=option==='combined'?[.29,1.42]:[-1.37,-.13,1.10];
        for(const xx of farms){m.box(xx,.07,1.10,.17,.38,.52,C.metal);panel(m,xx,.46,1.10,1.05,.82);}
      }
      // Local supply hours do not determine a battery's state of charge.
      if(s.battery)battery(m,2.15,.63,null);
      if(s.network){pole(m,-2.42,-.98,2.73);transformer(m,1.44,.49,.06,.64,true);}
      if(option==='baseline'||option==='gradual')generator(m,-1.35,1.02,false);
      if(!v.equipmentPortrait)for(let j=0;j<8;j++)m.box(-1.95+j*.54,.065,2.21,.45,.055,.15,j<Math.round((s.localHours||0)/3)?C.gold:C.metal);
    });
  }
}
export const makeScenes={gudu,street,hours,fish,meter:compound,plan,grant,futures};
