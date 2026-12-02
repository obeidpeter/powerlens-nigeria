// The model is a teaching station. Its geometry and inputs do not describe Zungeru.
import { Mesh } from '../story-world-mesh.mjs';
import { pylon, transformer } from '../story-world-objects.mjs';

export const referenceView = { yaw: .48, pitch: .31 };
export const defaultFlow = 50;
export const head = 40;
export const efficiency = .9;
export function electricalPower(flow) {
  return (1_000 * 9.81 * flow * head * efficiency) / 1_000_000;
}

export const parts = [
  { id: 'intake', name: 'Intake gate', point: [-4.35, 3.02, .48] },
  { id: 'penstock', name: 'Penstock', point: [-2.16, 2.20, .47] },
  { id: 'runner', name: 'Turbine runner', point: [.60, 1.05, .50] },
  { id: 'generator', name: 'Generator', point: [.60, 3.17, .50] },
  { id: 'transformer', name: 'Transformer', point: [4.05, 1.70, -.76] },
  { id: 'tailrace', name: 'Tailrace', point: [3.21, .16, 1.55] },
];
const water = '#28ccdf', concrete = '#9fbbc3', steel = '#6d99a8', coal = '#233d50', brass = '#ffc272';
const penStart = [-4.46, 3.0, .5], penEnd = [-.12, 1.04, .5];
const along = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function section(mesh, points, front, back, color) {
  const face = z => points.map(([x, y]) => [x, y, z]);
  mesh.face(face(front), color, [0,0,1]);
  mesh.face(face(back).reverse(), color, [0,0,-1]);
  const a = face(front), b = face(back);
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    mesh.face([a[j], a[i], b[i], b[j]], color);
  }
}
function barrier(mesh, a, b) {
  for (let i = 0; i <= 4; i++) {
    const p = along(a, b, i / 4);
    mesh.rod(p, [p[0], p[1] + .39, p[2]], .029, '#efb970', 5);
  }
  for (const h of [.16,.38]) {
    mesh.rod([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], .021, brass, 5);
  }
}
function reservoir(mesh, fraction) {
  // The upstream block is sectioned to expose the water column and the sloping pipe.
  mesh.box(-6.28, -.03, -.72, 3.56, .24, 3.27, '#445d69');
  mesh.box(-6.28, .20, -.72, 3.52, 2.97, 3.22, '#217a94');
  mesh.box(-6.28, 3.16, -.72, 3.52, .055, 3.22, '#54dfde');
  for (let i = 0; i < 7; i++) {
    mesh.box(-7.52 + i * .43, 3.219, -1.71 + (i % 3) * .67, .45, .013, .029, '#b0ede2');
  }
  section(mesh, [[-4.66,0],[-3.62,0],[-4.03,3.51],[-4.65,3.51]], 1.20, -2.40, concrete);
  mesh.box(-4.43, 3.49, -.60, .73, .12, 3.8, steel);
  barrier(mesh, [-4.72,3.61,-2.25], [-4.72,3.61,1.18]);
  // Behind the cutaway pipe, the excavated rock remains visible in profile.
  section(mesh, [[-4.15,0],[-.24,0],[-.24,.82],[-4.15,2.94]], -.37, -2.3, '#60717a');
  mesh.box(-4.13, 2.16, .48, .50, 1.46, 1.04, coal);
  for (const z of [.05,.91]) mesh.box(-3.83, 2.23, z, .13, 1.46, .12, brass);
  mesh.box(-3.79, 2.30 + fraction * .50, .48, .15, .70, .81, steel);
  mesh.rod([-3.79,3.24,.48],[-3.79,3.86,.48],.065,brass);
  mesh.box(-3.8,3.84,.48,.41,.14,.36,coal);
}
function penstock(mesh, fraction) {
  mesh.rod(penStart, penEnd, .385, '#7098aa', 18);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    mesh.rod(along(penStart, penEnd, Math.max(0,t-.012)), along(penStart,penEnd,Math.min(1,t+.012)), .425, coal, 16);
  }
  for (const t of [.29,.62]) {
    const [x,y,z]=along(penStart, penEnd, t);
    mesh.box(x,.02,z,.45,y-.26,.69,concrete);
  }
  // A section stripe marks water inside the penstock. Its width tracks the scenario.
  if (fraction > 0) {
    const a = penStart.map((v,i) => v + (i === 2 ? .395 : 0));
    const b = penEnd.map((v,i) => v + (i === 2 ? .395 : 0));
    mesh.rod(a,b,.022+.045*fraction,water,6);
  }
}
function powerhouse(mesh, fraction) {
  const x = .60, z = .50;
  mesh.box(.99,0,-.52,3.61,.25,2.69,concrete);
  mesh.box(1.0,.25,-1.66,3.51,2.64,.15,'#5e7787');
  for (const px of [-.61,.48,1.58,2.53]) {
    mesh.box(px,.25,-1.54,.13,2.65,.24,concrete);
    mesh.box(px+.29,1.72,-1.55,.32,.68,.09,'#b7d2bf');
  }
  mesh.box(.98,2.91,-1.58,3.60,.14,.40,coal);
  mesh.post(x,.24,z,.84,.26,coal,20);
  mesh.post(x,.50,z,.69,.18,'#568997',22);
  // Visible curved runner vanes and shaft connect the hydraulic and electrical machines.
  for (let i=0; i<10; i++) {
    const a=i*Math.PI/5, b=a+.27;
    mesh.face([[x+.20*Math.cos(a),1.11,z+.20*Math.sin(a)],
      [x+.68*Math.cos(b),1.16,z+.68*Math.sin(b)],
      [x+.72*Math.cos(b+.20),.78,z+.72*Math.sin(b+.20)],
      [x+.25*Math.cos(a+.11),.78,z+.25*Math.sin(a+.11)]],brass);
  }
  mesh.post(x,.73,z,.24,.49,'#d68a53',16);
  mesh.post(x,1.18,z,.13,1.09,'#e9d9a8',12);
  mesh.post(x,2.19,z,.68,.15,coal,24);
  mesh.post(x,2.34,z,.57,.61,'#bb825c',24);
  for (let i=0;i<22;i++) {
    const angle=i*2*Math.PI/22;
    // Leave a window onto the rotor through the near half of the stator.
    if (Math.sin(angle) > .52) continue;
    mesh.post(x+.64*Math.cos(angle),2.35,z+.64*Math.sin(angle),.073,.60,'#ebbd7b',6);
  }
  mesh.post(x,2.96,z,.72,.13,'#edc88b',24);
  mesh.post(x,3.09,z,.29,.12,coal,16);
  for (const px of [-.34,1.58]) mesh.box(px,.25,-.08,.15,1.91,.20,steel);
  mesh.box(x,2.06,-.08,2.07,.12,.32,steel);
  mesh.rod([1.16,2.55,-.01],[2.19,2.55,-.60],.065,brass,8);
  mesh.rod([2.19,2.55,-.60],[3.56,1.88,-.75],.065,brass,8);
  // A draft tube and open channel carry water away below the runner.
  mesh.rod([x,.54,z],[x,.10,1.54],.23,steel,12,.30);
  mesh.box(3.80,-.08,1.57,6.99,.14,.91,'#2a5b6b');
  mesh.box(3.80,.055,1.57,6.99,.035,.83,'#27a8bf');
  for (const side of [1.03,2.10]) mesh.box(3.80,-.06,side,7.08,.26,.16,concrete);
  for (let i=0;i<Math.ceil(fraction*12);i++) mesh.box(1.0+i*.51,.096,1.52+(i%2)*.23,.29,.011,.041,'#a1f6e4');
}
export function stationMesh(flow = defaultFlow) {
  const mesh = new Mesh(), fraction = flow / 100;
  mesh.box(-.18,-.56,-.14,16.1,.41,4.90,'#385362');
  mesh.box(-.18,-.15,-.14,16.1,.15,4.90,'#637b80');
  reservoir(mesh,fraction);
  penstock(mesh,fraction);
  powerhouse(mesh,fraction);
  mesh.box(4.10,0,-.76,2.40,.20,1.85,concrete);
  transformer(mesh,4.05,-.76,.20,1.55,fraction>0);
  pylon(mesh,6.70,-1.26,1.23);
  for (const side of [-1,1]) {
    const a=[4.05+side*.53,1.85,-.76],b=[6.70+side*.83,3.07,-1.26],mid=along(a,b,.50);
    mid[1]-=.23;
    mesh.rod(a,mid,.033,brass,6); mesh.rod(mid,b,.033,brass,6);
  }
  return new Float32Array(mesh.vertices);
}

export function projection(vertices, width, height, view) {
  const sy=Math.sin(view.yaw), cy=Math.cos(view.yaw), sp=Math.sin(view.pitch), cp=Math.cos(view.pitch);
  const axes = [[cy,0,-sy],[-sy*sp,cp,-cy*sp],[sy*cp,sp,cy*cp]];
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(let i=0;i<vertices.length;i+=6) {
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
    const u=x*cy-z*sy, v=y*cp-(x*sy+z*cy)*sp;
    left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
  }
  const scale=Math.min(width*.91/(right-left),height*.76/(top-bottom));
  const mx=(left+right)/2, my=(bottom+top)/2;
  const frame = [mx,my,2*scale/width,2*scale/height];
  function screen(point) {
    const dot = axis => point.reduce((sum, n, i) => sum+n*axis[i],0);
    return [(dot(axes[0])-mx)*scale+width/2, (my-dot(axes[1]))*scale+height/2, dot(axes[2])];
  }
  return {axes,frame,screen};
}
