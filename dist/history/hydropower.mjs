import { defaultFlow, electricalPower, parts, projection, referenceView, stationMesh } from './hydropower-model.mjs';

function createGpu(canvas) {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: true, preserveDrawingBuffer: true});
  if (!gl) return null;
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, `attribute vec3 position; attribute vec3 color; varying vec3 tint;
      uniform vec3 horizontal, vertical, depth; uniform vec4 frame;
      void main() { vec2 uv=vec2(dot(position,horizontal),dot(position,vertical));
        gl_Position=vec4((uv-frame.xy)*frame.zw,-dot(position,depth)/20.,1.); tint=color; }`],
    [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}']
  ];
  for (const [kind, text] of shaders) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,text); gl.compileShader(shader); gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer(), axes = ['horizontal','vertical','depth'].map(n => gl.getUniformLocation(program,n));
  const frame = gl.getUniformLocation(program,'frame');
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for (const [name,offset] of [['position',0],['color',12]]) {
    const slot=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot,3,gl.FLOAT,false,24,offset);
  }
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  let current;
  return (vertices, projection) => {
    if(gl.isContextLost()) return false;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (current !== vertices) {
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      current = vertices;
    }
    axes.forEach((slot, i) => gl.uniform3fv(slot,projection.axes[i]));
    gl.uniform4fv(frame,projection.frame);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
    return true;
  };
}

// The software view preserves orbit controls on browsers without WebGL.
function createPainter(canvas) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  return (vertices, proj) => {
    const triangles=[];
    for (let i=0; i<vertices.length; i+=18) {
      const points = [0,6,12].map(j => proj.screen(vertices.subarray(i+j,i+j+3)));
      const color = Array.from(vertices.subarray(i+3,i+6),n => Math.round(n*255));
      triangles.push({points, depth: points.reduce((sum,p)=>sum+p[2],0),color:'rgb('+color.join(',')+')'});
    }
    triangles.sort((a,b)=>a.depth-b.depth);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    for (const {points,color} of triangles) {
      ctx.fillStyle=color; ctx.strokeStyle=color; ctx.lineWidth=.55;
      ctx.beginPath(); ctx.moveTo(...points[0].slice(0,2)); ctx.lineTo(...points[1].slice(0,2)); ctx.lineTo(...points[2].slice(0,2));
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    return true;
  };
}

const station=document.getElementById('station-view'), canvas=station.querySelector('canvas');
const marker=station.querySelector('.hyd-pin'),legend=document.getElementById('hyd-parts');
const flow=document.getElementById('hyd-flow'),flowLabel=document.getElementById('hyd-flow-value');
const power=document.getElementById('hyd-power'),energy=document.getElementById('hyd-energy');
const tools=document.getElementById('hyd-orbit'),staticNotice=document.getElementById('hyd-static');
const view = {...referenceView};
let mesh=stationMesh(defaultFlow), selected=parts[0], pointer=null, frame=0, draw;
try { draw=createGpu(canvas) || createPainter(canvas); } catch { draw=null; }

function orbit(dx,dy) {
  view.yaw += dx;
  view.pitch = Math.min(1.07, Math.max(.07,view.pitch+dy));
  queueRender();
}
function render() {
  frame=0;
  const pixelRatio=Math.min(window.devicePixelRatio || 1,1.6);
  const width=station.clientWidth, height=station.clientHeight;
  if (!width || !height) return;
  const w=Math.round(width*pixelRatio), h=Math.round(height*pixelRatio);
  if(canvas.width !== w) canvas.width=w;
  if(canvas.height !== h) canvas.height=h;
  const proj=projection(mesh,w,h,view);
  const ok=draw?.(mesh,proj) || false;
  canvas.hidden=!ok; canvas.tabIndex=ok?0:-1;
  tools.hidden=!ok; marker.hidden=!ok; staticNotice.hidden=ok;
  station.classList.toggle('hyd-rendered',ok);
  if(ok) {
    const [x,y]=proj.screen(selected.point);
    marker.style.left=(100*x/w)+'%'; marker.style.top=(100*y/h)+'%';
  }
}
function queueRender() { if (!frame) frame=requestAnimationFrame(render); }
function setFlow() {
  const q=Number(flow.value);
  flowLabel.textContent=q+' m³/s';
  flow.setAttribute('aria-valuetext',q+' cubic metres per second');
  const value=electricalPower(q).toFixed(1);
  power.textContent=value+' MW'; energy.textContent=value+' MWh';
  mesh=stationMesh(q); queueRender();
}
function inspect(id) {
  selected=parts.find(p=>p.id===id) || parts[0];
  for (const button of legend.querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.part===selected.id));
  for (const panel of document.querySelectorAll('.hyd-part-detail')) panel.hidden=panel.id!=='part-'+selected.id;
  marker.textContent=selected.name;
  queueRender();
}
legend.addEventListener('click',e=>{
  const button=e.target.closest('button[data-part]');
  if(button) inspect(button.dataset.part);
});
tools.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.orbit;
  if(action==='left') orbit(-Math.PI/9,0);
  if(action==='right') orbit(Math.PI/9,0);
  if(action==='higher') orbit(0,.16);
  if(action==='lower') orbit(0,-.16);
  if(action==='reset') {Object.assign(view,referenceView);queueRender();}
});
canvas.addEventListener('keydown',e=>{
  const delta={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];
  if (delta) {e.preventDefault();orbit(...delta);}
  if (e.key==='Home') {e.preventDefault();Object.assign(view,referenceView);queueRender();}
});
canvas.addEventListener('pointerdown',e=>{
  if (!e.isPrimary || (e.pointerType==='mouse' && e.button!==0)) return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY}; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(pointer?.id !== e.pointerId) return;
  orbit((pointer.x-e.clientX)*.009,(e.clientY-pointer.y)*.006);
  pointer.x=e.clientX; pointer.y=e.clientY;
});
canvas.addEventListener('lostpointercapture',()=>{pointer=null;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();queueRender();});
canvas.addEventListener('webglcontextrestored',()=>{try{draw=createGpu(canvas);}catch{draw=null;}queueRender();});
if ('ResizeObserver' in window) new ResizeObserver(queueRender).observe(station);
else window.addEventListener('resize',queueRender);
flow.addEventListener('input',setFlow);
flow.disabled=false; legend.hidden=false;
inspect(parts[0].id); setFlow();
