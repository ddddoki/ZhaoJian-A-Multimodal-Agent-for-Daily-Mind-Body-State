import {makeClock,motionPreference} from './playback.js';

let library;
function loadThree() {
  if(window.ZhaojianViewer)return Promise.resolve(window.ZhaojianViewer);
  if(!library)library=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src='/assets/xiaozhao/three.min.js';
    tag.onload=()=>resolve(window.ZhaojianViewer);
    tag.onerror=()=>{ library=null; reject(Error('小照渲染组件未加载')); };
    document.head.append(tag);
  });
  return library;
}

function buildScene(THREE,context,object,createRig) {
  const renderer=new THREE.WebGLRenderer({canvas:context.canvas,context,alpha:true,antialias:true});
  renderer.toneMapping=THREE.NeutralToneMapping;
  renderer.setSize(288,288,false);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(20,1,.1,30);
  camera.position.set(-.05,2.68,11.97);
  camera.lookAt(-.05,1.77,.12);
  scene.add(object);
  const pose=createRig(THREE,object);
  // No shadow pass on the small avatar. A low-resolution room reflection keeps
  // the highlights in the eye, gold star and jade water readable at 54–156 px.
  const room=new THREE.RoomEnvironment();
  const pmrem=new THREE.PMREMGenerator(renderer);
  const env=pmrem.fromScene(room,.04,.1,100,{size:64});
  scene.environment=env.texture;
  scene.environmentIntensity=.34;
  room.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfffaf2,0xd3e9e0,.75));
  function light(color,power,x,y,z){
    const lamp=new THREE.DirectionalLight(color,power);
    lamp.position.set(x,y,z);
    scene.add(lamp);
  }
  light(0xfff3de,2.5,-4.8,4.1,4.7);
  light(0xe0faff,.5,4,.8,3.8);
  light(0xfff1d9,2.2,2.9,3.5,-4);

  return {
    draw(time,input){
      pose(time,input);
      renderer.render(scene,camera);
    },
    dispose(){
      const resources=new Set();
      object.traverse(node=>{
        if(node.isMesh){resources.add(node.geometry);resources.add(node.material);}
      });
      for(const resource of resources)resource.dispose();
      env.dispose();
      renderer.dispose();
    }
  };
}

// The launcher, lake and drawer share a single scene, canvas and gesture clock.
// All three keep their original portrait and native buttons as a fallback.
export function createCompanion(root){
  const canvas=document.createElement('canvas');
  canvas.className='zj-live';
  canvas.setAttribute('aria-hidden','true');
  let fallback=null;
  const abort=new AbortController();
  const {signal}=abort;
  let host=null, scene=null, loading=false, failed=false, visible=false;
  let onStoryPage=false, scrollTimer=0;
  let targetX=0, targetY=0, actionAt=-10, lastGreeting=-10;
  const input={lookX:0,lookY:0,action:'',elapsed:0,mood:'calm'};
  const clock=makeClock(draw);
  const preference=motionPreference(sync);
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.target===host)visible=entry.isIntersecting;
    sync();
  });
  function draw(time,dt){
    const weight=1-Math.exp(-dt*7);
    input.lookX+=(targetX-input.lookX)*weight;
    input.lookY+=(targetY-input.lookY)*weight;
    input.elapsed=time-actionAt;
    if(input.elapsed>=1.4)input.action='';
    input.mood=root.firstElementChild?.dataset.mood || 'calm';
    scene.draw(time,input);
  }
  function play(action){
    if(!preference.enabled())return;
    input.action=action;
    actionAt=clock.time();
  }
  // Leave the last rendered pose on screen while the browser moves the story.
  // This keeps the GL context, gesture time and the user's pause setting intact.
  function scrolling(){
    if(!onStoryPage || failed || !visible)return;
    // Some wheel drivers end each individual step with scrollend. Wait for
    // a quiet interval so those steps don't keep restarting the renderer.
    if(!scrollTimer)clock.stop();
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(settled,150);
  }
  function settled(){
    scrollTimer=0;
    syncScene();
  }
  function fail(error){
    if(failed||signal.aborted)return;
    console.warn('小照使用预渲染动画',error);
    failed=true;
    clock.stop();
    canvas.remove();
    scene?.dispose();
    scene=null;
    // This transparent loop was rendered with the same 3D rig and camera.
    fallback=new Image();
    fallback.className='zj-live';
    fallback.alt='';
    fallback.draggable=false;
    fallback.addEventListener('load',sync,{once:true,signal});
    fallback.src='/media/xiaozhao-loop.webp';
    sync();
  }
  async function load(){
    if(loading||scene||failed)return;
    loading=true;
    try{
      // Prefer the existing animated render when WebGL would run in a slow
      // software context. The standalone 3D viewer remains available.
      const gl=canvas.getContext('webgl2',{
        alpha:true,antialias:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:true
      });
      if(!gl)throw Error('WebGL 2 不可用');
      const [THREE,bytes,{createRig}]=await Promise.all([
        loadThree(),
        fetch('/assets/xiaozhao/xiaozhao.glb',{signal}).then(res=>{
          if(!res.ok)throw Error('小照模型未加载');
          return res.arrayBuffer();
        }),
        import('./rig.js')
      ]);
      if(signal.aborted||failed)return;
      const gltf=await new THREE.GLTFLoader().parseAsync(bytes,'');
      if(signal.aborted||failed)return;
      scene=buildScene(THREE,gl,gltf.scene,createRig);
      if(!input.action && root.firstElementChild?.dataset.mood!=='sleepy'){
        play('wave');
        lastGreeting=clock.time();
      }
      sync();
    }catch(error){ fail(error); }
  }
  function sync(){
    const toggle=root.querySelector('[data-pet-motion]');
    if(toggle){
      toggle.hidden=false;
      toggle.textContent=preference.enabled()?'暂停动画':'开启动画';
    }
    if(signal.aborted)return;
    root.toggleAttribute('data-still',!preference.enabled());
    if(fallback){
      if(preference.enabled()&&host?.isConnected&&visible&&!document.hidden&&fallback.naturalWidth){
        if(host!==fallback.parentElement)host.append(fallback);
      }else fallback.remove();
      return;
    }
    syncScene();
  }
  function syncScene(){
    if(scrollTimer || signal.aborted || !host?.isConnected || !visible || document.hidden){
      clock.stop();
      return;
    }
    if(!scene){
      if(preference.enabled())load();
      return;
    }
    if(canvas.parentElement!==host){
      draw(clock.time(),0);
      host.append(canvas);
    }
    if(preference.enabled())clock.start();
    else clock.stop();
  }
  function refresh(){
    if(signal.aborted)return;
    const next=root.querySelector('.zj-pet-drawer:not([hidden]) .zj-specimen')
      || document.querySelector('.day-friend .zj-specimen')
      || root.querySelector('.zj-pet-launch .zj-specimen');
    if(next!==host){
      observer.disconnect();
      clearTimeout(scrollTimer);
      scrollTimer=0;
      visible=false;
      host=next;
      onStoryPage=!!host?.closest('.day-friend');
      targetX=targetY=0;
      if(host){
        // Transfer the live canvas in the same paint as a drawer or tab change.
        // Subsequent scrolling is handled by the observer without frame polling.
        const box=host.getBoundingClientRect();
        visible=box.width>0 && box.height>0 && box.bottom>0 && box.right>0
          && box.top<innerHeight && box.left<innerWidth;
        observer.observe(host);
      }
    }
    sync();
  }
  function resetLook(){targetX=targetY=0;}
  function track(event){
    if(failed||scrollTimer||!visible||!host?.isConnected||!preference.enabled()||event.pointerType==='touch'||event.buttons)return;
    const rect=host.getBoundingClientRect();
    const dx=event.clientX-rect.left-rect.width/2;
    const dy=rect.top+rect.height/2-event.clientY;
    const distance=Math.hypot(dx,dy);
    const influence=Math.min(1,Math.max(0,(500-distance)/185));
    targetX=Math.tanh(dx/105)*influence;
    targetY=Math.tanh(dy/92)*influence;
    if(distance<rect.width*.65 && clock.time()-lastGreeting>9 && !input.action){
      lastGreeting=clock.time();
      play('wave');
    }
  }
  window.addEventListener('pointermove',track,{passive:true,signal});
  window.addEventListener('blur',resetLook,{signal});
  document.documentElement.addEventListener('pointerleave',resetLook,{signal});
  document.addEventListener('visibilitychange',sync,{signal});
  document.addEventListener('scroll',scrolling,{passive:true,signal});
  canvas.addEventListener('webglcontextlost',()=>fail(Error('WebGL 上下文中断')),{signal});
  return {
    refresh,play,toggle:preference.toggle,
    dispose(){
      abort.abort();
      clearTimeout(scrollTimer);
      preference.dispose();
      observer.disconnect();
      clock.stop();
      canvas.remove();
      fallback?.remove();
      scene?.dispose();
      scene=host=null;
    }
  };
}
