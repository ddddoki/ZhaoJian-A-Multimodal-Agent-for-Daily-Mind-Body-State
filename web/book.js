// Illustrated directory shared by the student's contents, side rail and mobile bar.
const pictures = {
  student: '<path fill="#fff6dc" d="M5 11h14v10H5z"/><path fill="#f29b68" d="M2 11 12 2l10 9-2 2-8-7-8 7z"/><path fill="#8dcdbc" d="M10 21v-6h4v6"/><path d="M16 5V3h2v4"/>',
  journal: '<path fill="#9dd5ca" d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8q0-1 1-1Z"/><circle cx="12" cy="13" r="4.5" fill="#fff9e9"/><path d="M10 13q0-2 2-2M18 10h1"/>',
  plan: '<rect x="4" y="4" width="16" height="18" rx="2" fill="#fff9e9"/><path d="M9 2h6v4H9z" fill="#f5b951"/><path d="m7 13 2 2 4-5m1 4h3M8 18h9"/>',
  campus: '<rect x="3" y="5" width="18" height="16" rx="2" fill="#fffbea"/><path fill="#ee976f" d="M3 10V6q0-1 2-1h14q2 0 2 1v4Z"/><path d="M8 3v4m8-4v4M7 14h2m3 0h4M7 17h2"/>',
  vitals: '<path fill="#a1d4ac" d="M4 17 10 9l4 4 7-9v16H4Z"/><path d="M3 3v17h19M17 4h4v4"/>',
  care: '<circle cx="8" cy="8" r="3.5" fill="#f6c15b"/><circle cx="17" cy="9" r="3" fill="#a9d7bc"/><path d="M2 20q0-7 6-7t6 7Z" fill="#ffdc8c"/><path d="M14 14q7-2 8 6h-6" fill="#a9d7bc"/>',
  sharing: '<path fill="#acd5e4" d="M3 4h18v13h-8l-6 4v-4H3z"/><path fill="#fbac94" d="M12 14q-6-4-4-6 2-2 4 .5Q14 6 16 8q2 2-4 6Z"/>',
  data: '<path fill="#b8d9ce" d="M8 2h8l1 5H7ZM7 17h10l-1 5H8Z"/><rect x="5" y="6" width="14" height="12" rx="3" fill="#fff9e9"/><path d="M7 12h2l2-3 2 6 2-3h2"/>',
  privacy: '<path d="M7 11V7a5 5 0 0 1 10 0v4"/><rect x="4" y="9" width="16" height="12" rx="3" fill="#f5aa96"/><path d="M12 14v3"/><circle cx="12" cy="14" r="1"/>',
  profile: '<path fill="#fff9e9" d="M3 3h18v18H3z"/><circle cx="12" cy="10" r="3.4" fill="#f8c464"/><path d="M6 20q1-6 6-6t6 6" fill="#a4dacf"/>',
  more: '<path fill="#ffdc83" d="M2 5h8l2 3h10v12H2Z"/><path fill="#fff9e9" d="M2 10h20l-1 10H3Z"/><path d="M8 15h.3m3.5 0h.3m3.5 0h.3" stroke-width="2"/>'
};

export function bookIcon(page){
  return `<svg class="bk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pictures[page]}</svg>`;
}

const landscapes = {
  journal:'dusk',plan:'study',vitals:'meadow',care:'study',profile:'meadow',
  '行动':'study','成长卡':'meadow','周回顾':'dusk','个人线索':'study'
};
const titles = {'行动':'小行动','成长卡':'我的成长卡','周回顾':'周回顾','个人线索':'个人线索'};

// Only route constants and the local calendar date are passed here.
export function bookHeading(page,date,title=titles[page]){
  const group=Object.hasOwn(titles,page)?'今日':(['journal','plan'].includes(page)?'日常':'我的空间');
  return `<header class="bk-cover" data-land="${landscapes[page]}">
    <div class="bk-caption">
      <div class="bk-kicker"><i aria-hidden="true"></i>${group}</div>
      <h1>${title}</h1>
      <time>${date}</time>
    </div>
    <svg class="bk-flight" viewBox="0 0 202 82" stroke="#193543" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">
      <path stroke-dasharray="4 6" d="M4 63Q45 36 77 60C122 91 138 36 110 41S119 98 156 35"/>
      <g class="bk-airmail"><path fill="#fffbee" d="M123 21 198 4l-20 50-20-16-15 11-1-17Z"/><path fill="#a1d9cf" d="m143 49-1-17 56-28-48 32Z"/><path fill="#5b9c9a" d="m143 49 8-14 7 3Z"/></g>
    </svg>
  </header>`;
}

// Native dialogs preserve focus, Escape and the keyboard focus boundary. Keep
// event names and other user-provided content out of the HTML template.
function question(message,accept,cancel){
  return new Promise(resolve=>{
    const box=document.createElement('dialog');
    box.className='bk-confirm';
    box.setAttribute('aria-labelledby','bk-question');
    box.innerHTML=`<form method="dialog">
      <h2 id="bk-question"></h2>
      <div class="bk-choices">${cancel?'<button value="cancel" autofocus>取消</button>':''}<button value="ok" class="primary"></button></div>
    </form>`;
    box.querySelector('h2').textContent=message;
    box.querySelector('.primary').textContent=accept;
    const leave=()=>box.close('cancel');
    window.addEventListener('hashchange',leave,{once:true});
    box.addEventListener('close',()=>{
      window.removeEventListener('hashchange',leave);
      box.remove();
      resolve(box.returnValue==='ok');
    },{once:true});
    document.body.append(box);
    box.showModal();
  });
}
export const bookConfirm=(message,accept='确认')=>question(message,accept,true);
export const bookNotice=message=>question(message,'知道了',false);
