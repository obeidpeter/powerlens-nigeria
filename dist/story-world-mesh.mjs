// A small orthographic mesh builder. Coordinates are metres on the illustrative stage.
const light = [-.46, .79, .40];
const colorCache = new Map();
function rgb(color) {
  if (!colorCache.has(color)) {
    const n = parseInt(color.slice(1), 16);
    colorCache.set(color, [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]);
  }
  return colorCache.get(color);
}
const minus = (a,b) => a.map((n,i)=>n-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = a => a.map(v=>v/(Math.hypot(...a)||1));
export class Mesh {
  vertices = [];
  offset = [0,0,0];
  scale = 1;
  local(x,y,z,scale,draw) {
    const before = this.offset, prev=this.scale;
    this.offset=[before[0]+x*prev,before[1]+y*prev,before[2]+z*prev];
    this.scale*=scale;
    try {draw();} finally {this.offset=before;this.scale=prev;}
  }
  face(points, color, normal) {
    const unit=normal||norm(cross(minus(points[1],points[0]),minus(points[2],points[0])));
    const shade=.78+.28*Math.max(0,unit.reduce((n,v,i)=>n+v*light[i],0))+.04*unit[1];
    const ch=rgb(color).map(v=>Math.min(1,v*shade));
    for(let i=1;i<points.length-1;i++) for(const p of [points[0],points[i],points[i+1]]) {
      this.vertices.push(p[0]*this.scale+this.offset[0],p[1]*this.scale+this.offset[1],p[2]*this.scale+this.offset[2],...ch);
    }
  }
  box(x,y,z,w,h,d,c) {
    const a=x-w/2,b=x+w/2,f=z+d/2,k=z-d/2,t=y+h;
    this.face([[a,y,f],[b,y,f],[b,t,f],[a,t,f]],c,[0,0,1]);
    this.face([[b,y,k],[a,y,k],[a,t,k],[b,t,k]],c,[0,0,-1]);
    this.face([[b,y,f],[b,y,k],[b,t,k],[b,t,f]],c,[1,0,0]);
    this.face([[a,y,k],[a,y,f],[a,t,f],[a,t,k]],c,[-1,0,0]);
    this.face([[a,t,f],[b,t,f],[b,t,k],[a,t,k]],c,[0,1,0]);
    this.face([[a,y,k],[b,y,k],[b,y,f],[a,y,f]],c,[0,-1,0]);
  }
  rod(a,b,r,c,n=7,r2=r) {
    const dir=norm(minus(b,a)), u=norm(cross(dir,Math.abs(dir[1])>.86?[1,0,0]:[0,1,0])),v=cross(dir,u);
    const ring=(p,rad)=>Array.from({length:n},(_,i)=>p.map((q,j)=>q+rad*(u[j]*Math.cos(i*2*Math.PI/n)+v[j]*Math.sin(i*2*Math.PI/n))));
    const low=ring(a,r),high=ring(b,r2);
    for(let i=0;i<n;i++){const j=(i+1)%n;this.face([low[i],low[j],high[j],high[i]],c);}
    this.face(low.slice().reverse(),c,dir.map(x=>-x));this.face(high,c,dir);
  }
  post(x,y,z,r,h,c,n=8) { this.rod([x,y,z],[x,y+h,z],r,c,n); }
  oval(x,y,z,rx,ry,rz,c,n=9) {
    const m=5;
    const at=(i,j)=>{const a=Math.PI*i/m, b=j*Math.PI*2/n;
      return [x+rx*Math.sin(a)*Math.cos(b),y+ry*Math.cos(a),z+rz*Math.sin(a)*Math.sin(b)];};
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const pts=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];
      const normal=norm([Math.sin((i+.5)*Math.PI/m)*Math.cos((j+.5)*Math.PI*2/n),Math.cos((i+.5)*Math.PI/m),Math.sin((i+.5)*Math.PI/m)*Math.sin((j+.5)*Math.PI*2/n)]);
      this.face(pts,c,normal);
    }
  }
}
