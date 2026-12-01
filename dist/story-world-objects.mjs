export const C={plaster:'#ead7af',stone:'#bf9a75',cream:'#fff1c6',wall:'#d0ae83',roof:'#67847a',green:'#295d50',mint:'#8cae9a',deep:'#23453d',ink:'#394449',rust:'#b26441',wood:'#916343',timber:'#b68052',gold:'#ddaf55',bulb:'#fff7c0',glass:'#add5cc',water:'#61a9a6',blue:'#406f89',soil:'#c69368',shadow:'#94765b',paper:'#e9dfc0',metal:'#757d77',dark:'#324441',leaf:'#648460',paleLeaf:'#9ca779'};

const glyphs={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'010101101101010',P:'110101110100100',Q:'010101101011001',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',' ':'000000000000000'};
export function sign(m,x,y,z,width,text,bg=C.green) {
  const px=Math.min(.077,width/(text.length*4+2)),h=px*7.4;
  m.box(x,y,z,width,h,.065,bg);
  for(let i=0;i<text.length;i++){let g=glyphs[text[i]];if(!g)continue;
    for(let j=0;j<15;j++)if(g[j]==='1'){const x0=x-(text.length*4-1)*px/2+(i*4+j%3)*px, y0=y+(5-Math.floor(j/3))*px;
      m.face([[x0,y0,z+.035],[x0+px,y0,z+.035],[x0+px,y0+px,z+.035],[x0,y0+px,z+.035]],C.paper,[0,0,1]);}}
}
export function platform(m,x,z,width,depth,y=0,top=C.soil) {
  m.box(x,y-.58,z,width,.21,depth,C.deep);m.box(x,y-.39,z,width+.08,.10,depth+.08,C.timber);
  m.box(x,y-.29,z,width,.29,depth,C.wood);m.box(x,y-.05,z,width-.10,.07,depth-.1,top);
}
export function paving(m,x,z,w,d){
  m.box(x,.015,z,w,.09,d,C.stone); m.box(x,.105,z,w,.04,d,C.plaster);
  for(let t=-w/2+.6;t<w/2;t+=1.2)m.box(x+t,.147,z,.018,.005,d,C.stone);
}
export function tree(m,x,z,scale=1){
  m.local(x,0,z,scale,()=>{
    m.post(0,0,0,.17,2.48,C.wood);
    m.rod([0,1.52,0],[-.57,2.42,.12],.085,C.wood,7,.035);m.rod([0,1.55,0],[.54,2.6,-.28],.10,C.wood,7,.035);
    for(const [dx,dy,dz,r,c] of [[-.6,2.58,.04,.76,C.leaf],[.55,2.78,-.18,.84,C.leaf],[0,3.05,.04,.77,C.paleLeaf],[-.13,2.74,.25,.69,C.leaf]])
      m.oval(dx,dy,dz,r,r*.69,r*.78,c,7);
  });
}
export function person(m,x,z,shirt=C.blue,pose='stand',scale=1){
  m.local(x,.16,z,scale,()=>{
    const skin='#81543c', trousers=C.deep;
    for(const dx of [-.12,.12]){m.rod([dx,.04,.04],[dx,.64,0],.075,trousers);m.box(dx,0,.065,.16,.085,.24,C.dark);}
    m.rod([0,.57,0],[0,1.05,0],.21,shirt,8,.25);
    m.oval(0,1.23,0,.15,.19,.15,skin,8);m.oval(0,1.35,-.015,.147,.085,.14,C.dark,8);
    m.rod([-.19,.96,0],[-.25,.62,.04],.072,shirt);
    m.rod([-.25,.62,.04],[-.23,.51,.09],.052,skin);
    const reach=pose==='point';m.rod([.19,.96,0],[reach?.36:.27,reach?.87:.66,.03],.071,shirt);
    m.rod([reach?.36:.27,reach?.87:.66,.03],[reach?.53:.24,reach?1.04:.52,.09],.055,skin);
  });
}
export function panel(m,x,y,z,w=1.75,d=1.14){
  m.box(x,y,z,w,.105,d,C.metal);m.box(x,y+.106,z,w-.10,.035,d-.1,'#294c64');
  for(let i=1;i<5;i++)m.box(x-w/2+w*i/5,y+.145,z,.018,.008,d-.11,'#a5b9ba');
  for(let j=1;j<3;j++)m.box(x,y+.146,z-d/2+d*j/3,w-.11,.009,.016,'#a5b9ba');
}
export function battery(m,x,z,level=1,y=.12) {
  m.box(x,y,z,.73,.89,.52,C.cream);m.box(x,y+.69,z+.267,.54,.12,.025,C.dark);
  if(level!==null)for(let i=0;i<4;i++)m.box(x-.20+i*.13,y+.72,z+.287,.087,.054,.012,(i+.5)/4<=level?C.gold:C.metal);
  for(let i=0;i<4;i++)m.box(x,y+.16+i*.095,z+.268,.44,.027,.02,C.metal);
}
export function generator(m,x,z,active=false) {
  m.box(x,.09,z,.87,.12,.52,C.dark);m.box(x,.20,z,.78,.43,.46,active?C.gold:C.rust);
  m.box(x,.39,z+.24,.34,.13,.018,C.dark);
  for(let i=0;i<4;i++)m.box(x-.30+i*.07,.23,z+.247,.03,.12,.016,C.dark);
  m.rod([x-.26,.61,z],[x+.26,.61,z],.038,C.dark);m.post(x+.28,.61,z-.11,.045,.17,C.metal);
}
export function meter(m,x,y,z,active=true){
  m.box(x,y,z,.33,.48,.13,C.cream);m.box(x,y+.25,z+.075,.22,.13,.018,C.green);
  for(let i=0;i<3;i++)m.box(x-.07+i*.067,y+.29,z+.09,.023,.05,.008,active?C.bulb:C.mint);
}
export function pole(m,x,z,h=3.75) {
  m.post(x,.08,z,.10,h,C.wood);m.box(x,h-.33,z,1.00,.11,.14,C.timber);
  for(const dx of [-.37,0,.37]){m.post(x+dx,h-.20,z,.075,.18,C.cream,6);m.post(x+dx,h-.16,z,.102,.04,C.metal,6);}
}
export function wire(m,a,b,sag=.13) {
  let p=a;
  for(let k=1;k<=8;k++){const t=k/8,q=a.map((v,i)=>v+(b[i]-v)*t-(i===1?4*sag*t*(1-t):0));m.rod(p,q,.017,C.dark,4);p=q;}
}
export function chandelier(m,x,z,base,lit){
  const brass=lit?'#ffca55':'#927749', pendant=lit?'#ffffd7':'#95abab', radius=.63;
  m.post(x,base+.43,z,.029,1.11,brass,6);
  m.oval(x,base+.34,z,.16,.115,.16,brass,9);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=(i+1)*Math.PI/6,point=(ang,r,y)=>[x+Math.cos(ang)*r,y,z+Math.sin(ang)*r];
    m.rod(point(a,radius,base+.43),point(b,radius,base+.43),.032,brass,6);
    m.rod(point(a,radius,base+.39),point(a,radius,base+.055),.032,pendant,6,.046);
    m.rod(point(a,radius*.74,base+.39),point(a,radius*.74,base-.080),.035,pendant,5,.046);
    if(i%3===0){m.rod([x,base+.74,z],point(a,radius,base+.43),.023,brass,5);
      m.oval(x+.30*Math.cos(a),base+.32,z+.30*Math.sin(a),.09,.13,.09,pendant,7);}
  }
}
function awning(m,x,z,w,y,c){
  m.face([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y-.15,z+.62],[x-w/2,y-.15,z+.62]],c,[0,1,.24]);
  m.box(x,y-.3,z+.62,w,.16,.075,c);
  for(let i=-w/2+.06;i<w/2;i+=.27)m.rod([x+i,y+.01,z],[x+i,y-.14,z+.62],.016,C.mint,5);
}
export function store(m,x,z,kind='light',lit=false,solar=false){
  m.local(x,0,z,1,()=>{
    const w=kind==='light'?3.6:2.95,d=2.46,h=2.95,wall=kind==='tailor'?'#b8c4a4':C.plaster;
    m.box(0,.09,0,w,.16,d,C.wall);
    m.box(0,.23,-d/2,w,h,.15,wall);
    m.box(-w/2+.04,.23,0,.11,h,d,wall);
    m.box(w/2-.04,.23,-.46,.11,h,d-.92,wall);
    m.box(0,3.04,-.60,w+.12,.16,d*.54,C.roof);
    m.box(0,3.10,.71,w+.12,.11,.19,C.wood);
    for(const side of [-1,1]){
      m.box(side*(w/2-.10),.25,.70,.14,2.66,.22,kind==='tailor'?C.green:C.rust);
      for(let y=.42;y<2.76;y+=.16)m.box(side*(w/2-.10),y,.815,.133,.018,.015,C.wood);
    }
    for(let zz=-1.01;zz<1.15;zz+=.36)m.box(0,.249,zz,w-.17,.005,.014,C.stone);
    m.box(w/2-.04,.23,.70,.12,2.92,.12,C.wood);
    awning(m,0,-.1,w+.13,3.29,kind==='tailor'?C.green:C.rust);
    sign(m,0,2.80,.90,w-.22,kind==='light'?'LIGHTING':kind==='tailor'?'TAILOR':'COLD ROOM');
    if(lit)m.oval(0,.255,.16,w*.35,.011,.66,'#e1bb74',14);
    if(kind==='light'){
      chandelier(m,-.19,.36,1.80,lit);
      for(let i=0;i<5;i++){
        const xx=-1.41+i*.63;
        m.box(xx,1.62,-1.09,.38,.52,.055,C.wood);
        m.oval(xx,1.90,-1.02,.13,.14,.10,lit?C.bulb:C.glass,7);
        m.box(xx,.69,-.74,.42,.25,.37,i%2?C.paper:C.stone);
      }
      m.box(-1.01,.31,-.77,1.31,.63,.45,C.timber);m.box(-1.00,.95,-.74,1.50,.08,.54,C.cream);
      m.box(1.17,1.14,-1.08,.20,.21,.04,C.cream);
      m.box(.88,.56,-.9,1.18,.07,.51,C.wood);
      for(let i=0;i<3;i++){const xx=.44+i*.33;m.post(xx,.63,-.83,.055,.24,C.gold,6);
        m.rod([xx,.99,-.83],[xx,.83,-.83],.08,i===1?C.rust:C.green,8,.14);}
      m.box(-1.32,1.04,-.74,.20,.34,.13,C.deep);m.box(-1.32,1.23,-.67,.14,.10,.022,C.glass);
    }else if(kind==='tailor'){
      m.box(0,.91,.15,1.53,.10,.77,C.wood);
      for(const xx of [-.6,.6])for(const zz of [-.1,.39])m.box(xx,.24,zz,.07,.69,.07,C.dark);
      m.box(-.14,1.02,.12,.69,.09,.31,C.dark);m.box(.08,1.1,.13,.18,.28,.17,C.deep);
      m.box(-.13,1.35,.13,.58,.11,.16,C.deep);
      for(let j=0;j<4;j++){
        const xx=-.96+j*.43;
        m.box(xx,1.15,-1.08,.31,.80,.07,[C.blue,C.rust,C.gold,C.green][j]);
        for(let k=0;k<4;k++)m.box(xx,1.22+k*.17,-1.04,.31,.029,.01,j%2?C.paper:C.gold);
      }
      m.box(-.45,1.014,.31,.41,.025,.36,C.rust);
      for(let k=0;k<3;k++)m.box(-.58+k*.13,1.041,.31,.033,.01,.33,C.gold);
      m.rod([0,2.28,.01],[0,3.08,0],.018,C.dark,5);m.rod([0,2.28,0],[0,2.1,0],.055,lit?C.bulb:C.green,9,.24);
    }else{
      m.box(.05,.27,.20,1.48,.77,.82,C.cream);m.box(.05,1.04,.20,1.52,.09,.85,C.mint);
      m.box(.05,.84,.626,.25,.04,.022,C.ink);m.box(0,1.83,-1.08,1.29,.64,.14,C.metal);
      for(let j=0;j<6;j++)m.box(-.49+j*.19,1.88,-1.0,.065,.49,.025,C.dark);
    }
    if(solar)panel(m,.04,3.22,-.72,w-.43,.78);
  });
}
export function house(m,x,z,w=2.1,lit=true,col=C.plaster,solar=false){
  const h=2.00;m.box(x,.1,z,w,h,1.52,col);
  m.box(x,.14,z+.77,.42,1.28,.065,C.green);
  for(const dx of [-.30*w,.30*w]){
    m.box(x+dx,.79,z+.78,.48,.65,.055,C.wood);m.box(x+dx,.83,z+.818,.39,.55,.03,lit?C.bulb:C.glass);
    m.box(x+dx,.84,z+.835,.032,.54,.014,C.green);
  }
  const side=.89;
  for(const zz of [-1,1])m.face([[x-w/2-.12,2.08,z+zz*side],[x+w/2+.12,2.08,z+zz*side],[x+w/2+.12,2.49,z],[x-w/2-.12,2.49,z]],C.roof,[0,.9,zz*.4]);
  if(solar)panel(m,x,2.49,z,w*.68,.72);
}
export function powerPlant(m,x,z,scale=1){
  m.local(x,0,z,scale,()=>{
    m.box(0,.11,0,2.28,1.15,1.42,C.stone);m.box(0,1.27,0,2.43,.12,1.53,C.green);
    for(const dx of [-.66,.05]){m.rod([dx,1.39,-.25],[dx,2.67,-.25],.17,C.metal,10,.13);
      m.post(dx,2.25,-.25,.15,.155,C.cream,10);}
    for(let i=0;i<4;i++)m.box(-.86+i*.39,.62,.722,.26,.35,.04,C.blue);
    m.rod([-.52,.40,1.06],[.52,.40,1.06],.32,C.metal,12); 
  });
}
export function transformer(m,x,z,y=0,scale=1,active=false){
  m.local(x,y,z,scale,()=>{
    m.box(0,.05,0,1.13,.70,.64,active?C.green:C.metal);
    for(let i=0;i<7;i++)m.box(-.46+i*.153,.13,.34,.055,.55,.12,active?C.mint:C.dark);
    m.box(0,.75,0,1.24,.084,.74,C.ink);
    for(const dx of [-.34,0,.34]){m.post(dx,.83,0,.06,.3,C.cream,6);for(let j=0;j<3;j++)m.post(dx,.84+j*.09,0,.093,.034,C.glass,8);}
  });
}
export function pylon(m,x,z,scale=1){
  m.local(x,0,z,scale,()=>{
    for(const dx of [-1,1])for(const dz of [-1,1])m.rod([dx*.72,.1,dz*.50],[dx*.12,3.34,dz*.12],.05,C.metal,5);
    for(const s of [-1,1])for(let j=0;j<3;j++){
      const y=.15+j*.91,w=.72-j*.16,d=.50-j*.11;
      m.rod([-w,y,s*d],[w-.16,y+.91,s*(d-.11)],.034,C.metal,5);m.rod([w,y,s*d],[-w+.16,y+.91,s*(d-.11)],.034,C.metal,5);
    }
    for(const [yy,w] of [[2.54,2.02],[3.08,1.53]]){m.box(0,yy,0,w,.095,.19,C.metal); for(const dx of [-1,1])m.post(w*dx*.43,yy-.18,0,.06,.17,C.glass,6);}
  });
}
export function boat(m,x,z){
  const a=[[x-1.2,.12,z],[x-.74,.12,z-.34],[x+.72,.12,z-.33],[x+1.20,.12,z],[x+.67,.12,z+.34],[x-.76,.12,z+.35]];
  m.face(a,C.wood,[0,1,0]);
  for(let i=0;i<a.length;i++){let j=(i+1)%a.length;m.face([a[i],a[j],[a[j][0],.36,a[j][2]],[a[i][0],.36,a[i][2]]],C.green);}
  for(const dx of [-.52,.25])m.box(x+dx,.32,z,.13,.05,.56,C.timber);
}
