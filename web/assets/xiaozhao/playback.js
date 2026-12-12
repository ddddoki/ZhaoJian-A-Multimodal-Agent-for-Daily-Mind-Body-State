// A choice in either the companion or the model viewer applies to both.
const key='zj-mascot-motion';

export function motionPreference(onChange) {
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let choice=null;
  try { choice=localStorage.getItem(key); } catch {}
  const enabled=()=>choice===null ? !media.matches : choice==='on';
  const update=()=>onChange(enabled());
  function read(event) {
    if(event.key!==key && event.key!==null)return;
    choice=event.newValue;
    update();
  }
  media.addEventListener('change',update);
  window.addEventListener('storage',read);
  return {
    enabled,
    toggle(){
      choice=enabled()?'off':'on';
      try { localStorage.setItem(key,choice); } catch {}
      update();
    },
    dispose(){
      media.removeEventListener('change',update);
      window.removeEventListener('storage',read);
    }
  };
}

// Time advances only while the mascot is actually visible. Pausing or switching
// tabs must not skip ahead in the middle of a gesture on the next frame.
export function makeClock(paint) {
  let raf=0, previous=0, time=0;
  const step=1000/30;
  function frame(now){
    raf=requestAnimationFrame(frame);
    if(previous && now-previous<step-1)return;
    const dt=previous ? Math.min((now-previous)/1000,.15) : 0;
    previous=now;
    time+=dt;
    paint(time,dt);
  }
  return {
    start(){ if(!raf)raf=requestAnimationFrame(frame); },
    stop(){
      cancelAnimationFrame(raf);
      previous=raf=0;
    },
    time:()=>time,
  };
}
