import {makeScenes} from './story-world-scenes.mjs';
import {drawWorld} from './story-world.mjs';
import {C,platform,paving,store,house,tree,person,battery,sign,meter} from './story-world-objects.mjs';

function documentStand(mesh,x,z,title,colour){
  mesh.box(x,.10,z,.62,.12,.55,C.timber);
  mesh.post(x,.21,z,.065,.70,C.wood);
  mesh.box(x,.87,z,.92,.65,.08,C.cream);
  sign(mesh,x,1.29,z+.052,.90,title,colour);
  for(let line=0;line<3;line++)mesh.box(x-.08,.99+line*.10,z+.051,.54-line*.055,.025,.014,C.metal);
}

function mysteryStreet(mesh,v){
  platform(mesh,0,0,9.75,5.1,0,C.soil);
  paving(mesh,0,1.42,9.45,.90);
  mesh.local(-1.81,0,-.30,1,()=>store(mesh,0,0,'tailor',v.shopLit));
  house(mesh,1.64,-.58,2.72,false,C.plaster);
  sign(mesh,1.64,1.93,.24,1.57,'HOME',C.rust);
  tree(mesh,3.70,-.47,.78);
  person(mesh,-1.78,-.28,C.green,'stand',.80);
  person(mesh,.25,1.34,C.blue,'stand',.78);
  mesh.box(0,-.004,2.04,9.38,.06,.35,C.stone);
  for(let i=0;i<5;i++)mesh.box(-3.67+i*1.76,.065,2.06,.67,.016,.05,C.paper);
  if(v.pavementLight){
    mesh.box(-.34,.12,1.08,.26,.25,.22,C.bulb);mesh.box(-.34,.38,1.08,.27,.05,.22,C.deep);
  }
  if(v.exhibits.includes('battery'))battery(mesh,-3.02,.93,.72);
  if(v.exhibits.includes('shop-diary'))documentStand(mesh,-3.10,1.1,'DIARY',C.green);
  if(v.exhibits.includes('lantern'))sign(mesh,-.34,.49,1.10,.89,'LAMP',C.green);
  if(v.exhibits.includes('receipt')){
    meter(mesh,2.66,1.08,.23,false);documentStand(mesh,2.62,1.47,'RECEIPT',C.rust);
  }
  if(v.exhibits.includes('diary'))documentStand(mesh,2.68,1.47,'DIARY',C.rust);
  const notice=v.exhibits.find(v=>['record','reply','message'].includes(v));
  if(notice)documentStand(mesh,4.10,1.77,notice.toUpperCase(),C.green);
}

makeScenes['street-mystery']=mysteryStreet;
export function renderMystery(canvas,evidence,yaw=0){
  return drawWorld(canvas,'street-mystery',evidence,{yaw,zoom:1});
}
