// Draw in local coordinates so petals can turn independently of the stalk.
const flowers = [
  {name:'很低落', paper:'#9ed6fc', shade:'#689ecc', count:10, lean:-10, tip:14, x:45},
  {name:'不太好', paper:'#d2bcf0', shade:'#a48acb', count:9, lean:6, tip:5, x:54},
  {name:'一般', paper:'#ffdb56', shade:'#efa632', count:12, lean:-3, tip:10, x:49},
  {name:'还不错', paper:'#ffb467', shade:'#ed804a', count:10, lean:-6, tip:1, x:46},
  {name:'很开心', paper:'#ff98a0', shade:'#e6656c', count:9, lean:9, tip:9, x:55}
];
const eyes = '<g fill="currentColor" stroke="none"><ellipse cx="-12" cy="-3" rx="2.8" ry="5.2"/><ellipse cx="12" cy="-3" rx="2.8" ry="5.2"/></g>';
const expressions = [
  `<path d="M-18 -5Q-12 -4 -8 -10M8 -10Q12 -4 18 -5M-6 12Q0 5 6 12"/>
   <path d="M-16 -2C-19 2 -24 6 -20 10C-16 13 -12 11 -12 7Q-12 4 -16 -2Z" fill="#7dd8f1" stroke-width="1.5"/>
   <path d="M-19 6l1 -2" stroke="#fffdf6" stroke-width="2"/> `,
  `${eyes}<path d="M-18 -12q5 0 8 -4m20 0q3 4 8 4" stroke-width="2.5"/><path d="M-6 11Q0 6.5 6 11"/>`,
  `${eyes}<path d="M-5.5 9.5Q0 10 6 9.5"/>`,
  `${eyes}<path d="M-7 7Q0 16 7 7"/>`,
  `<path d="M-18 -3Q-12 -13 -7 -3M7 -3Q12 -13 18 -3"/>
   <path d="M-10 5Q0 7 10 5Q8 17 0 17Q-8 17 -10 5Z" fill="#712f39" stroke-width="2.3"/>
   <path d="M-6 12.5Q0 8 6 12.5Q0 19 -6 12.5" fill="#ff8c82" stroke="none"/>`
];

const petals = [
  'M-9 -20C-14 -30 -25 -50 -9 -56Q-4 -59 1 -56C13 -62 20 -51 16 -39Q14 -30 8 -21Z',
  'M-8 -22C-18 -34 -22 -52 -11 -56Q-3 -60 1 -56Q14 -62 17 -48C19 -39 14 -28 9 -21Z',
  'M-9 -19C-12 -28 -19 -40 -14 -51Q-9 -61 -1 -58Q7 -62 13 -53C19 -45 11 -27 8 -20Z'
];
function ray(f,i) {
  const shape=petals[i%3];
  const angle=i*360/f.count+(i%3-1)*1.7;
  const length=[1,.96,1.02,.93,.99][i%5];
  return `<g transform="rotate(${angle}) scale(${(10/f.count).toFixed(2)} ${length})">
    <path d="${shape}" fill="${f.paper}" stroke-width="1.65"/>
    <path d="M-11 -26Q-12 -29 -14 -41L-11 -37L-12 -44Q-6 -31 -5 -36L-4 -42Q-2 -35 9 -31L8 -24Z" fill="${f.shade}" stroke="none"/>
    <path d="M-7 -34l-3 -8m9 7l1 -10m5 11l3 -5" fill="none" stroke-width=".95" opacity=".72"/>
    <path d="M-11 -48Q-9 -55 -4 -54" stroke="#fffdf0" stroke-width="2.3" opacity=".85" fill="none"/>
    <path d="M5 -46h.2m2 3h.1" stroke-width="1.5" opacity=".65"/>
  </g>`;
}

function blossom(f,i) {
  const rays=Array.from({length:f.count},(_,j)=>ray(f,j));
  return `<svg class="bloom-head" viewBox="-64 -64 128 128" aria-hidden="true" stroke="currentColor">
    <g class="bloom-petals">
      ${rays.filter((_,j)=>j%2).join('')}${rays.filter((_,j)=>!(j%2)).join('')}
    </g>
    <path d="M-33 -4C-34 -22 -17 -34 1 -34C22 -34 34 -16 33 2C33 22 19 33 0 34C-21 35 -34 19 -33 -4Z" fill="#f4b54e" stroke-width="1.9"/>
    <path d="M-30 0C-30 -19 -16 -31 1 -31C20 -31 32 -15 31 -1Q29 23 6 28C-16 31 -30 17 -30 0" fill="#fff0b2" stroke="none"/>
    <path d="M-24 -14Q-19 -23 -10 -25M-5 -26h1" stroke="#fffdf1" stroke-width="3.5" fill="none"/>
    <path d="M19 20l3 -2m0 6l3 -3m-44 -1l2 1m-6 -4l.5 .6m44 -32h.3m3 5h.2" stroke="#98582e" fill="none" stroke-width="1.2"/>
    <g fill="#f29178" stroke="none"><ellipse cx="-19" cy="6.5" rx="6.2" ry="3.6"/><ellipse cx="19" cy="6.5" rx="6.2" ry="3.6"/></g>
    <g fill="none" stroke-width="3.8">${expressions[i]}</g>
  </svg>`;
}

function leaf(x,y,side,rotation) {
  return `<g transform="translate(${x} ${y}) scale(${side} 1) rotate(${rotation})">
    <path d="M1 0Q7 -6 9 -12Q17 -34 49 -30Q42 -26 40 -18Q36 -3 21 -4Q12 -6 1 1Z" fill="#67c699" stroke-width="1.6"/>
    <path d="M8 -5Q18 -17 42 -27Q36 -23 32 -14L32 -18L24 -9L25 -13Q18 -6 8 -5" fill="#379879" stroke="none"/>
    <path d="M2 0Q13 -17 44 -28M22 -17l4 -7M16 -12l8 -1M24 -19l5 1" fill="none" stroke-width="1.25"/>
    <path d="M16 -20l4 -3m4 -1l5 -2" stroke="#d1f2bc" stroke-width="2"/>
  </g>`;
}

function stalk(f,i) {
  const tip=f.x*1.36;
  const bow=68+[10,-9,5,9,-10][i];
  const stem=`M${tip} 0C${bow} 40 ${bow} 80 68 120`;
  // Place both leaves on the same cubic curve as the stem.
  function sprout(y,sign,angle) {
    const t=y/120;
    const x=tip*(1-t)**3+3*bow*(1-t)*t+68*t**3;
    return leaf(x.toFixed(2),y,sign,angle);
  }
  const side=i%2?-1:1;
  return `<svg class="bloom-stalk" viewBox="0 0 136 126" preserveAspectRatio="none" aria-hidden="true" stroke="currentColor">
    <path d="M24 119Q60 114 99 117L90 120L111 121Q71 126 38 123L51 121Z" stroke="none" fill="#26594c" opacity=".25"/>
    <path d="${stem}" fill="none" stroke-width="6.1"/>
    <path d="${stem}" fill="none" stroke="#73c98f" stroke-width="3.1"/>
    ${sprout(65+i*2,side,i%3*7-7)}
    ${sprout(92-i*2,-side,6-i*4)}
    <path d="M52 119l-3 -5m9 5l-2 -8m24 6l4 -5m0 7l4 -2M34 113l-2 -2m62 0l2 -2" stroke-width="1.3" fill="none"/>
  </svg>`;
}

function label(name) {
  return `<span class="bloom-label">
    <svg viewBox="0 0 90 36" preserveAspectRatio="none" aria-hidden="true">
      <path d="M4 5L89 4L87 34L5 35Z" fill="currentColor"/>
      <path d="M1 2.7L37 2L40 2.6L88 1.2L87 19L87.5 31.3L64 31L3 32.4Z" fill="#fff9e9" stroke="currentColor" stroke-width="1.6"/>
    </svg>${name}
  </span>`;
}

export const flowerRow=flowers.map((f,i)=>`
  <button type="button" class="bloom" data-cmd="snapshot" data-mood="${i+1}"
      aria-label="${f.name}，记录状态"
      style="--tip:${f.tip}cqh;--centre:${f.x}cqw;--lean:${f.lean}deg;--phase:${-1.3*i}s;--skew:${[1,-1.5,0,-1,1.5][i]}deg">
    <span class="bloom-art" aria-hidden="true">
      <span class="bloom-shape">${stalk(f,i)}${blossom(f,i)}</span>
    </span>
    ${label(f.name)}
  </button>`).join('');

// Keep every listener on the button itself. The student view replaces its DOM
// after each saved action, so no document-level pointer handlers are needed.
export function plantFlowers(lake) {
  for (const button of lake.querySelectorAll('.bloom')) {
    let drag, suppressClick=false;
    button.addEventListener('pointerdown',event=>{
      if(!event.isPrimary || event.button!==0) return;
      suppressClick=false;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,max:button.clientHeight*.3};
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove',event=>{
      if(event.pointerId!==drag?.id) return;
      const distance=drag.y-event.clientY;
      if(distance<=5 && !drag.pulled) return;
      drag.pulled=true;
      button.classList.add('is-pulling');
      button.style.setProperty('--pull',Math.max(0,Math.min(distance,drag.max))+'px');
    });
    function reset(event) {
      if(event.pointerId!==drag?.id) return;
      drag=null;
      button.classList.remove('is-pulling');
      button.style.removeProperty('--pull');
    }
    button.addEventListener('lostpointercapture',reset);
    button.addEventListener('pointercancel',reset);
    button.addEventListener('pointerup',event=>{
      if(event.pointerId!==drag?.id) return;
      const dy=drag.y-event.clientY;
      const dx=Math.abs(drag.x-event.clientX);
      reset(event);
      suppressClick=Math.max(Math.abs(dy),dx)>10;
      // Touch browsers may cancel the compatibility click after a long pull.
      // Dispatch one activation, suppressing a duplicate physical click only.
      if(dy>10 && dy>dx) button.click();
    });
    button.addEventListener('click',event=>{
      if(suppressClick && event.detail>0) event.stopPropagation();
    });
  }
}
