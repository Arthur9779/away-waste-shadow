const still = matchMedia('(prefers-reduced-motion: reduce)');
// Reassemble documentary imagery from staggered vertical strips on entry.
function buildStrips(frame){
  const source=frame.querySelector('img');
  const strips=document.createElement('div');
  strips.className='strips'; strips.setAttribute('aria-hidden','true');
  for(let i=0;i<8;i++){
    const part=document.createElement('span');
    const picture=source.cloneNode();
    picture.alt=''; picture.style.left=-100*i+'%';
    part.style.setProperty('--wait',Math.abs(i-3)*75+'ms');
    part.append(picture); strips.append(part);
  }
  frame.append(strips);
}
document.querySelectorAll('.material figure .image-frame').forEach(buildStrips);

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
