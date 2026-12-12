// Ink details live above the printed landscape, independent of its aspect ratio.
export const plane=`<svg class="paper-plane" aria-hidden="true" viewBox="0 0 60 48" stroke="#213746" stroke-width="2" stroke-linejoin="round">
  <path d="M2 16L57 3L41 43L26 30L15 39L14 24Z" fill="#fff9de"/>
  <path d="M15 39L14 24L57 3L21 26Z" fill="#b7e1df"/>
  <path d="M15 39L21 26L26 30Z" fill="#40888b"/>
</svg>`;

const bird=`<svg viewBox="0 0 64 38" aria-hidden="true" stroke="#203747" stroke-width="1" fill="#203747" stroke-linejoin="round">
  <path d="M26 21Q17 5 4 4Q16 10 20 21L28 26Z"/>
  <path fill="#fff9e7" d="M4 30L23 23Q28 17 39 20Q45 16 48 20L54 21L46 23Q33 32 24 27L9 34L18 27Z"/>
  <path d="M26 22Q34 1 61 1Q44 6 37 22L33 20L32 23Z"/>
</svg>`;

export function wildlife(i) {
  const flock=i===2?'':`<div class="flock">${bird}${bird}${bird}</div>`;
  const flecks=Array.from({length:i===1?7:17},(_,n)=>{
    const x=(n*47+8)%97;
    const y=i===2?7+(n*17)%82:61+(n*11)%5;
    return `<i style="--x:${x}%;--y:${y}%;--d:-${n*.81}s"></i>`;
  }).join('');
  const leaves=i!==0?'':Array.from({length:6},(_,n)=>`
    <svg viewBox="0 0 30 20" class="drift" style="--d:-${n*2.33}s;left:${(n%3)*32+4}%" stroke="#374535" fill="${n%2?'#ffe47c':'#aacc65'}">
      <path d="M3 17Q4 3 28 2Q21 22 3 17Z"/><path d="M0 19L22 6M11 12L12 8" fill="none"/>
    </svg>`).join('');
  return `<div class="ink-world" aria-hidden="true">${flock}${leaves}${flecks}</div>`;
}

export function bindChapters(home){
  const scenes=[...home.querySelectorAll('.scene')];
  const steps=home.querySelectorAll('.story-rail button');
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  function select(i) {
    if(home.dataset.chapter===String(i))return;
    home.dataset.chapter=i;
    steps.forEach((el,n)=>n===i?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));
  }
  // Activate the chapter crossing the centre line, even if its contents are
  // taller than a phone screen. Stop offscreen animation separately.
  const observer=new IntersectionObserver(entries=>{
    if(!home.isConnected){ observer.disconnect(); return; }
    for(const entry of entries){
      entry.target.classList.toggle('in-view',entry.isIntersecting);
    }
  });
  const current=new IntersectionObserver(entries=>{
    if(!home.isConnected){ current.disconnect(); return; }
    for(const entry of entries)if(entry.isIntersecting)select(scenes.indexOf(entry.target));
  },{rootMargin:'-49.9% 0px -49.9% 0px'});
  select(0);
  scenes.forEach(el=>{observer.observe(el);current.observe(el)});
  home.addEventListener('click',event=>{
    const el=event.target.closest('button,a,dialog');
    if(!el)return;
    const {turn,sheet}=el.dataset;
    const dialog=el.closest('dialog');
    if(dialog && (el===dialog || el.matches('a,[data-shut],[data-cmd],[data-turn]'))) {
      if(el===dialog){
        if(event.target!==dialog)return;
        const b=el.getBoundingClientRect();
        if(event.clientX>=b.left && event.clientX<=b.right && event.clientY>=b.top && event.clientY<=b.bottom)return;
      }
      dialog.close();
    }
    if(el.dataset.cmd==='another' && !still.matches){
      // Release a paper plane from the actual fold on the recommendation page.
      const fold=el.querySelector('.paper-plane');
      const {top,left}=fold.getBoundingClientRect();
      const paper=fold.cloneNode(true);
      Object.assign(paper.style,{position:'fixed',top:top+'px',left:left+'px',pointerEvents:'none',zIndex:3});
      home.append(paper);
      const launch=paper.animate([
        {transform:'translate(0,0) rotate(0)'},
        {offset:.4,transform:'translate(7vw,-12vh) rotate(-21deg) scale(1.36)'},
        {offset:.74,transform:'translate(15vw,-17vh) rotate(12deg) scale(1.06)',opacity:1},
        {transform:'translate(24vw,-24vh) rotate(-16deg) scale(.45)',opacity:0}
      ],{duration:920,easing:'ease-out'});
      launch.onfinish=()=>paper.remove();
    }else if(sheet){
      home.querySelector('#'+sheet).showModal();
    }else if(turn!==undefined){
      const target=scenes[Number(turn)];
      select(Number(turn));
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start',behavior:still.matches?'instant':'smooth'});
    }
  });

  // Follow the breeze with the flock only. Leave the text, pointer and landscape still.
  const flock=home.querySelector('.flock');
  scenes[0].onpointermove=e=>{
    if(e.pointerType!=='mouse'||still.matches)return;
    flock.style.translate=`${(e.clientX/innerWidth-.5)*28}px ${(e.clientY/innerHeight-.5)*12}px`;
  };
  scenes[0].onpointerleave=()=>flock.style.translate='';
}
