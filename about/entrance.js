// AI-assisted. Measure the actual heading after the display font loads.
// The same two lines travel from the stage to the reading column.
(() => {
  const html = document.documentElement;
  const title = document.querySelector('.lead h1');
  let timer, assemblyTimer, finishTimer, motions = [];
  function finish() {
    clearTimeout(timer);
    clearTimeout(assemblyTimer);
    restoreTitle();
    clearTimeout(finishTimer);
    html.classList.remove('opening','arriving');
    motions.forEach(animation => animation.cancel());
    title.style.visibility = '';
  }
  // Reassemble the two lines from independently moving scraps of the same type.
  function buildLine(line,row) {
    const text = line.textContent;
    line.classList.add('assembling');
    for(let i=0;i<32;i++){
      const piece=document.createElement('b');
      piece.className='fragment';
      piece.setAttribute('aria-hidden','true');
      piece.textContent=text;
      placePiece(piece.style,i%8,Math.floor(i/8),row);
      line.append(piece);
    }
  }
  function placePiece(style,x,y,row) {
    const top=y===0 ? -12 : y*25;
    const bottom=y===3 ? -12 : 75-y*25;
    style.clipPath='inset('+top+'% '+(87.5-x*12.5-.1)+'% '+bottom+'% '+(x*12.5-.1)+'%)';
    const sign=(x+y)%2 ? 1 : -1;
    style.setProperty('--dx',sign*(.6+Math.random()*2.4)+'em');
    style.setProperty('--dy',(Math.random()-.5)*1.4+'em');
    style.setProperty('--lag',(row*160+y*38+Math.random()*126)+'ms');
  }
  function restoreTitle() {
    title.querySelectorAll('.fragment').forEach(piece=>piece.remove());
    for(const line of title.children)line.classList.remove('assembling');
  }
  function begin() {
    if (!html.classList.contains('opening') || scrollY > 4) return finish();
    const box = title.getBoundingClientRect();
    const zoom = Math.min(innerWidth * .76 / box.width, innerHeight * .38 / box.height, 3.1);
    const x = (innerWidth - box.width) / 2 - box.left;
    const y = (innerHeight - box.height) / 2 - box.top;
    const from = 'translate('+x+'px,'+y+'px) scale('+zoom+')';
    const settings = {delay:2000,duration:840,easing:'cubic-bezier(.7,0,.18,1)',fill:'both'};
    title.style.visibility='visible';
    motions.push(title.animate([{transform:from},{transform:'none'}],settings));
    centerLines(box.width,settings);
    Array.from(title.children).forEach(buildLine);
    assemblyTimer=setTimeout(restoreTitle,1100);
    timer=setTimeout(()=>html.classList.add('arriving'),2710);
    finishTimer=setTimeout(finish,3220);
  }
  function centerLines(width,settings) {
    for(const line of title.children) {
      const offset = (width - line.offsetWidth) / 2;
      motions.push(line.animate([{transform:'translateX('+offset+'px)'},{transform:'none'}],settings));
    }
  }
  if(html.classList.contains('opening')) {
    for(const event of ['wheel','touchmove','keydown','resize','pagehide']) {
      window.addEventListener(event,finish,{once:true,passive:true});
    }
    document.fonts.load('40px Cyber').then(begin,finish);
  }
})();

// Use normal inline letters so text wraps at word boundaries and remains selectable.
(() => {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const watcher = new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting)entry.target.classList.add('writing');
      else entry.target.classList.remove('writing');
    }
  },{threshold:0.1});
  function write(element){
    if(element.matches("h2"))element.setAttribute("aria-label",element.textContent.trim());
    const letters=Array.from(element.textContent.trim());
    element.replaceChildren(...letters.map((letter,i)=>{
      if(letter===' ')return ' ';
      const glyph=document.createElement('span');
      glyph.className='glyph';
      glyph.style.setProperty('--delay', Math.round(900*i/letters.length)+'ms');
      glyph.textContent=letter;
      return glyph;
    }));
    element.classList.add('scan-copy');
    watcher.observe(element);
  }
  document.querySelectorAll('.goal-body h2,.research .section-head h2,.material-header h2,#vietnam h2,#world-title,#journey h2,.quote-note,.action-lead').forEach(write);
})();
