const still = matchMedia('(prefers-reduced-motion: reduce)');
// Emphasise the action nearest the pointer without reflowing the text.
function bendLine(title){
  const phrase=title.textContent;
  title.setAttribute('aria-label',phrase);
  title.textContent='';
  for(const word of phrase.split(' ')){
    const part=document.createElement('span');
    part.textContent=word; part.setAttribute('aria-hidden','true');
    title.append(part,' ');
  }
  title.parentElement.onpointermove=e=>{
    if(still.matches||e.pointerType!=='mouse')return;
    for(const part of title.children){
      const b=part.getBoundingClientRect();
      const weight=Math.max(0,1-Math.abs(e.clientX-b.left-b.width/2)/170);
      part.style.transform='translateY('+(-7*weight)+'px) rotate('+(-4*weight)+'deg)';
    }
  };
  title.parentElement.onpointerleave=()=>[...title.children].forEach(p=>p.style.transform='');
}
document.querySelectorAll('.choices h3').forEach(bendLine);

// AI-assisted kinetic type study. A shared 3D space lets letters pass behind the scan.
(()=>{
const stage=document.querySelector('.reactor');
const rotor=stage.firstElementChild;
const keys=[...document.querySelectorAll('.samples button')];
const pieces=[];
const orbit=document.createElement('span');
orbit.className='orbit';
rotor.append(orbit);
const line='REPAIR  +  REUSE  +  RECYCLE  +  ';
[...line.repeat(2)].forEach((letter,i)=>{
  const glyph=document.createElement('b');
  glyph.textContent=letter;
  glyph.style.transform='rotateY('+i*180/line.length+'deg) translateZ(43cqw)';
  orbit.append(glyph);
});

function makePiece(x,y,z){
  const piece=document.createElement('span');
  piece.className='voxel';
  ['Y0','Y90','Y180','Y270','X90','X-90'].forEach((side,i)=>{
    const face=document.createElement('i');
    face.style.transform='rotate'+side[0]+'('+side.slice(1)+'deg) translateZ(6.6cqw)';
    face.style.filter='brightness('+[1,.68,1,.68,1.36,.6][i]+')';
    face.style.setProperty('--u',50+23*(i%2?z:x)+'%');
    face.style.setProperty('--v',58+19*(i>3?z:y)+'%');
    piece.append(face);
  });
  rotor.append(piece);
  pieces.push({piece,x,y,z});
}
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)makePiece(x,y,z);

let selected=-1,start=0,tx=0,ty=0,rx=0,ry=0,visible=false;
function select(index){
  selected=index;
  start=performance.now();
  keys.forEach((key,i)=>key.setAttribute('aria-pressed',i===index));
  const name=keys[index].textContent.toLowerCase();
  rotor.querySelectorAll('i').forEach(face=>{
    face.style.backgroundImage='url(about-images/preview-'+name+'.webp)';
  });
  if(still.matches)draw(start);
}
keys.forEach((key,i)=>{
  key.onpointerenter=e=>{if(e.pointerType==='mouse'&&selected!==i)select(i)};
  key.onclick=()=>select(i);
});
stage.onclick=()=>select((selected+1)%keys.length);
stage.onpointermove=e=>{
  const box=stage.getBoundingClientRect();
  tx=(e.clientX-box.left)/box.width-.5;
  ty=(e.clientY-box.top)/box.height-.5;
};
stage.onpointerleave=()=>{tx=ty=0};

function place({piece,x,y,z},phase,scroll){
  const p=Math.min(1,Math.max(0,phase-.1*(y+1)));
  const burst=Math.sin(p*Math.PI);
  const step=14+5.5*burst+scroll*10;
  const turn=90*(1-Math.cos(p*Math.PI))*(y===0?-1:1);
  piece.style.transform='rotateY('+turn+'deg) translate3d('+x*step+'cqw,'+y*step+'cqw,'+z*step+'cqw)';
}
function draw(now){
  const time=still.matches?0:now/1000;
  const scroll=still.matches?0:Math.min(1,scrollY/innerHeight);
  rx+=(tx-rx)*.08;ry+=(ty-ry)*.08;
  rotor.style.transform='rotateX('+(-24-ry*32+scroll*34)+'deg) rotateY('+(-35+time*9+rx*95)+'deg)';
  orbit.style.transform='rotateY('+(-time*29-110*scroll)+'deg)';
  rotor.style.setProperty('--wash',.32+.31*Math.cos(time*1.6));
  pieces.forEach(item=>place(item,still.matches?2:(now-start)/1050,scroll));
}
let last=0;
function frame(now){
  if(!visible||still.matches)return;
  if(now-last>31){draw(now);last=now}
  requestAnimationFrame(frame);
}
select(0);
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible)requestAnimationFrame(frame);
}).observe(stage);
still.onchange=()=>{draw(performance.now());requestAnimationFrame(frame)};
})();

// Trigger the scanner when the actual photo enters the viewport, including the horizontal research track.
const scanner = new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(entry.intersectionRatio>.22)entry.target.classList.add('scanning');
    if(!entry.isIntersecting)entry.target.classList.remove('scanning');
  }
},{threshold:[0,.23]});
document.querySelectorAll('.material figure .image-frame,.field-grid .image-frame').forEach(frame=>scanner.observe(frame));
