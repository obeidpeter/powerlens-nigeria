import {Mesh} from './story-world-mesh.mjs';
import {makeScenes} from './story-world-scenes.mjs';

const views = new WeakMap();
export function buildWorld(sceneId, visual={}, focus) {
  if(!Object.hasOwn(makeScenes,sceneId))throw new Error('Unknown PowerLens scene');
  const mesh=new Mesh();
  makeScenes[sceneId](mesh,visual,focus);
  return new Float32Array(mesh.vertices);
}
function shaderProgram(gl,vert,frag) {
  const shaders=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((kind,i)=>{
    const sh=gl.createShader(kind);gl.shaderSource(sh,i?frag:vert);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  });
  const p=gl.createProgram();shaders.forEach(s=>gl.attachShader(p,s));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  shaders.forEach(s=>gl.deleteShader(s));return p;
}
const sceneVertex=`
attribute vec3 position;
attribute vec3 color;
uniform vec3 axisX, axisY, axisD;
uniform vec4 frame;
varying vec3 tint;
void main() {
  vec2 projected=vec2(dot(position,axisX),dot(position,axisY));
  gl_Position=vec4((projected-frame.xy)*frame.zw,-dot(position,axisD)/35.,1.);
  tint=color;
}`;
const sceneFragment='precision mediump float; varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.0);}';
const bgVertex='attribute vec2 uv; varying vec2 p; void main(){p=uv;gl_Position=vec4(uv,0.,1.);}';
const bgFragment=`
precision mediump float;
varying vec2 p;
uniform float night;
void main(){
  vec3 glow=mix(vec3(.982,.956,.892),vec3(.900,.923,.882),night);
  vec3 edge=mix(vec3(.866,.832,.738),vec3(.694,.768,.721),night);
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*4375.5);
  vec3 c=mix(glow,edge,clamp(.16*dot(p,p)+.06*(1.-p.y),0.,1.));
  float shadow=exp(-dot(vec2(p.x*1.7,(p.y+.68)*8.),vec2(p.x*1.7,(p.y+.68)*8.)));
  gl_FragColor=vec4(c*(1.-.13*shadow)+(grain-.5)*.004,1.);
}`;
function glState(canvas) {
  let gl;
  try{gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});}catch{}
  if(!gl || typeof gl.createShader!=='function')return null;
  const prog=shaderProgram(gl,sceneVertex,sceneFragment), bg=shaderProgram(gl,bgVertex,bgFragment);
  const bgBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bgBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  return {gl,prog,bg,bgBuffer,buffer:gl.createBuffer(),
    pos:gl.getAttribLocation(prog,'position'),col:gl.getAttribLocation(prog,'color'),
    axes:['axisX','axisY','axisD'].map(n=>gl.getUniformLocation(prog,n)),
    frame:gl.getUniformLocation(prog,'frame'),bgPos:gl.getAttribLocation(bg,'uv'),night:gl.getUniformLocation(bg,'night')};
}
function cameraFor(vertices,aspect,id,yaw,zoom){
  const angle=.32+yaw,pitch=id==='plan'||id==='grant'?.50:id==='street'?.27:.35;
  const sx=Math.sin(angle),cx=Math.cos(angle),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const axes=[[cx,0,-sx],[-sx*sp,cp,-cx*sp],[sx*cp,sp,cx*cp]];
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(let k=0;k<vertices.length;k+=6){
    const x=vertices[k],y=vertices[k+1],z=vertices[k+2],u=x*cx-z*sx,v=(-x*sx-z*cx)*sp+y*cp;
    left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
  }
  const fit=Math.min(1.86/(right-left),1.81/(top-bottom)/aspect)*zoom;
  return {axes,frame:[(left+right)/2,(bottom+top)/2,fit,fit*aspect]};
}
function drawGpu(g,vertices,proj,night,upload){
  const {gl,prog,bg}=g;
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
  gl.disable(gl.DEPTH_TEST);gl.useProgram(bg);gl.bindBuffer(gl.ARRAY_BUFFER,g.bgBuffer);
  gl.disableVertexAttribArray(g.pos);gl.disableVertexAttribArray(g.col);
  gl.enableVertexAttribArray(g.bgPos);gl.vertexAttribPointer(g.bgPos,2,gl.FLOAT,false,0,0);
  gl.uniform1f(g.night,+night);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(g.bgPos);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
  if(upload)gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  for(const [idx,offset] of [[g.pos,0],[g.col,12]]){gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,3,gl.FLOAT,false,24,offset);}
  g.axes.forEach((slot,i)=>gl.uniform3fv(slot,proj.axes[i]));gl.uniform4fv(g.frame,proj.frame);
  gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
}
function drawPainter(ctx,vertices,proj,night,w,h){
  const gradient=ctx.createRadialGradient(w*.46,h*.34,1,w*.5,h*.39,Math.max(w,h)*.77);
  gradient.addColorStop(0,night?'#e4e9dc':'#faf3e3');gradient.addColorStop(1,night?'#bfcbbc':'#e3d9c4');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.translate(w/2,h*.83);ctx.scale(w*.42,h*.073);
  const shade=ctx.createRadialGradient(0,0,.1,0,0,1);
  shade.addColorStop(0,'rgba(68,58,40,.16)');shade.addColorStop(1,'rgba(68,58,40,0)');
  ctx.fillStyle=shade;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
  // The print/2D path uses the same visibility rule as the GPU. Sorting triangle
  // centroids hides doors and labels behind larger intersecting wall polygons.
  const [a,b,d]=proj.axes,[mx,my,fx,fy]=proj.frame;
  const im=ctx.getImageData(0,0,w,h),pixels=im.data;
  const depths=new Float32Array(w*h).fill(-Infinity);
  for(let k=0;k<vertices.length;k+=18){
    const xs=[],ys=[],ds=[];
    for(let j=0;j<3;j++){
      const i=k+j*6,x=vertices[i],y=vertices[i+1],z=vertices[i+2];
      xs.push(w*(1+(x*a[0]+y*a[1]+z*a[2]-mx)*fx)/2);
      ys.push(h*(1-(x*b[0]+y*b[1]+z*b[2]-my)*fy)/2);
      ds.push(x*d[0]+y*d[1]+z*d[2]);
    }
    const ux=xs[1]-xs[0],uy=ys[1]-ys[0],vx=xs[2]-xs[0],vy=ys[2]-ys[0];
    const area=ux*vy-uy*vx;
    if(Math.abs(area)<.01)continue;
    const x0=Math.max(0,Math.floor(Math.min(...xs))),x1=Math.min(w-1,Math.ceil(Math.max(...xs)));
    const y0=Math.max(0,Math.floor(Math.min(...ys))),y1=Math.min(h-1,Math.ceil(Math.max(...ys)));
    const red=vertices[k+3]*255,green=vertices[k+4]*255,blue=vertices[k+5]*255;
    const da=ds[1]-ds[0],db=ds[2]-ds[0], inv=1/area;
    for(let py=y0;py<=y1;py++){
      const dy=py+.5-ys[0],dx=x0+.5-xs[0];
      let s=(dx*vy-dy*vx)*inv,t=(ux*dy-uy*dx)*inv;
      for(let px=x0;px<=x1;px++,s+=vy*inv,t-=uy*inv){
        if(s<0||t<0||s+t>1)continue;
        const index=px+py*w,depth=ds[0]+s*da+t*db;
        if(depth<depths[index])continue;
        depths[index]=depth;const pos=index*4;
        pixels[pos]=red;pixels[pos+1]=green;pixels[pos+2]=blue;
      }
    }
  }
  ctx.putImageData(im,0,0);
}
export function drawWorld(canvas,sceneId,visual={},camera={}) {
  const density=Math.max(1,Math.min(1.75,globalThis.devicePixelRatio||1));
  const w=Math.max(1,Math.round((canvas.clientWidth||canvas.width)*density)),h=Math.max(1,Math.round((canvas.clientHeight||canvas.height)*density));
  let s=views.get(canvas);
  if(!s){
    s={};try{s.gpu=glState(canvas);}catch{s.gpu=null;}
    if(!s.gpu)s.context=canvas.getContext('2d');
    views.set(canvas,s);
    if(canvas.addEventListener){
      canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>{s.gpu=glState(canvas);s.key=null;
        if(s.last)drawWorld(canvas,...s.last);});
    }
  }
  s.last=[sceneId,visual,camera];
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  const focus=['hours','futures'].includes(sceneId)&&['left','right'].includes(camera.focus)?camera.focus:'';
  const key=sceneId+focus+JSON.stringify(visual),upload=key!==s.key;
  if(upload){s.vertices=buildWorld(sceneId,visual,focus);s.key=key;}
  const proj=cameraFor(s.vertices,w/h,sceneId,Number(camera.yaw)||0,Math.max(.55,Math.min(2,Number(camera.zoom)||1)));
  const night=visual.hour!==undefined&&(visual.hour<6||visual.hour>=19);
  if(s.gpu&&!s.gpu.gl.isContextLost())drawGpu(s.gpu,s.vertices,proj,night,upload);
  else if(s.context)drawPainter(s.context,s.vertices,proj,night,w,h);
  else return false;
  return true;
}
