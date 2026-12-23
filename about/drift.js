// Original, AI-assisted depth renderer for the team's seven photogrammetry scans.
// Each vertex has three spatial coordinates then two texture coordinates.
(()=>{
const screen=document.getElementById('drift'), ctx=screen.getContext('2d');
const N=288,depth=new Float32Array(N*N),frame=ctx.createImageData(N,N);
const pixels=new Uint32Array(frame.data.buffer);
const tile=document.createElement('canvas'), pen=tile.getContext('2d');
tile.width=tile.height=N;
// Nine meshes, including three separately scanned objects in the same export.
const locations=[[.56,.27,-.54],[.87,.58,.4],[.68,.76,-.44],[.8,.22,.54],
 [.93,.81,-.55],[.62,.48,-.35],[.38,.86,.28],[.72,.49,.73],[.94,.24,-.72]];
const scans=[],reduce=matchMedia('(prefers-reduced-motion:reduce)');
let active=false,started=false,last=-100,offset=0;

async function loadScan(i){
  const image=new Image(),path='scans/'+i;
  image.src='scans/'+(i>6?4:i)+'.jpg';
  const data=await fetch(path+'.bin').then(r=>r.arrayBuffer());
  await image.decode();
  const map=document.createElement('canvas');
  map.width=map.height=768;
  const ink=map.getContext('2d');
  ink.drawImage(image,0,0,768,768);
  const tex=new Uint32Array(ink.getImageData(0,0,768,768).data.buffer);
  scans[i]={v:new Float32Array(data),p:new Float32Array(data.byteLength/4),tex};
  if(reduce.matches)paint(0);
}

// Rotate about the vertical axis and project into a small independent depth buffer.
function project({v,p},angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  for(let j=0;j<v.length;j+=5){
    const x=v[j]*c-v[j+1]*s,y=v[j]*s+v[j+1]*c;
    p[j]=N*(.5+.68*x);
    p[j+1]=N*(.5-.68*(v[j+2]*.956+y*.292));
    p[j+2]=v[j+2]*.292-y*.956;
    p[j+3]=v[j+3]*767;p[j+4]=v[j+4]*767;
  }
}

// Interpolate UVs only at visible pixels.
function triangle(p,j,tex){
  const x=p[j],y=p[j+1],a=p[j+5]-x,b=p[j+6]-y,c=p[j+10]-x,d=p[j+11]-y;
  const det=a*d-b*c;
  if(Math.abs(det)<.001)return;
  const x0=Math.max(0,Math.ceil(x+Math.min(0,a,c))),x1=Math.min(N-1,x+Math.max(0,a,c));
  const y0=Math.max(0,Math.ceil(y+Math.min(0,b,d))),y1=Math.min(N-1,y+Math.max(0,b,d));
  for(let r=y0;r<=y1;r++)for(let k=x0;k<=x1;k++){
    const u=((k-x)*d-(r-y)*c)/det,v=((r-y)*a-(k-x)*b)/det,w=1-u-v;
    if(u<0||v<0||w<0)continue;
    const id=r*N+k,z=w*p[j+2]+u*p[j+7]+v*p[j+12];
    if(z<=depth[id])continue;
    depth[id]=z;
    const tx=(w*p[j+3]+u*p[j+8]+v*p[j+13])|0;
    const ty=(w*p[j+4]+u*p[j+9]+v*p[j+14])|0;
    pixels[id]=tex[ty*768+tx];
  }
}
function drawScan(scan,i,t){
  const [x,y,tilt]=locations[i],beat=t*.64+i*2.34;
  pixels.fill(0);depth.fill(-2);
  project(scan,(i===0?1.55:0)+.48*Math.sin(beat*.56)+offset*.7);
  for(let j=0;j<scan.p.length;j+=15)triangle(scan.p,j,scan.tex);
  pen.putImageData(frame,0,0);
  const size=Math.min(screen.width*.44,screen.height*.37)*(i===5||i===6?.75:1);
  // Reuse each depth pass for distant objects drifting in parallel.
  stamp(x,y,tilt,beat,size,.82);
  stamp((x+.39)%1,(y+.35)%1,tilt-1,beat+3,size*.61,.51);
  stamp((x+.66)%1,(y+.68)%1,tilt+1,beat+1,size*.47,.36);
}
function stamp(x,y,tilt,beat,size,opacity){
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.translate(screen.width*(x+.009*Math.sin(beat*.42)),screen.height*(y+.034*Math.cos(beat)+offset*.06));
  ctx.rotate(tilt+.22*Math.sin(beat*.7));
  ctx.drawImage(tile,-size/2,-size/2,size,size);
  ctx.restore();
}
function paint(t){
  const ratio=Math.min(1.15,devicePixelRatio);
  if(screen.width!==Math.floor(screen.clientWidth*ratio))screen.width=screen.clientWidth*ratio;
  if(screen.height!==Math.floor(screen.clientHeight*ratio))screen.height=screen.clientHeight*ratio;
  ctx.clearRect(0,0,screen.width,screen.height);
  if(!reduce.matches)offset=.5-screen.getBoundingClientRect().top/innerHeight;
  scans.forEach((scan,i)=>drawScan(scan,i,t));
}
function tick(now){
  if(!active||reduce.matches)return;
  if(now-last>=32){paint(now/1000);last=now}
  requestAnimationFrame(tick);
}
new IntersectionObserver(([entry])=>{
  active=entry.isIntersecting;
  if(!active)return;
  if(!started){started=true;locations.forEach((_,i)=>loadScan(i))}
  requestAnimationFrame(tick);
},{rootMargin:'180px'}).observe(screen);
reduce.onchange=()=>{paint(0);requestAnimationFrame(tick)};
})();
