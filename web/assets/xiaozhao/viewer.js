import {createRig} from './rig.js';
import {motionPreference,makeClock} from './playback.js';

(async function showSpirit(THREE) {
  const canvas=document.querySelector('canvas');
  const status=document.querySelector('p');
  const button=id=>document.getElementById(id);
  try{
    const response=await fetch('/assets/xiaozhao/xiaozhao.glb');
    if(!response.ok)throw Error('模型文件未能加载');
    const bytes=await response.arrayBuffer();
    const gltf=await new THREE.GLTFLoader().parseAsync(bytes,'');
    const object=gltf.scene;
    const bbox=new THREE.Box3().setFromObject(object,true);
    const size=bbox.getSize(new THREE.Vector3());
    const scale=2/Math.max(size.x,size.y,size.z);
    if(!Number.isFinite(scale))throw Error('Empty object');
    const scene=new THREE.Scene(), pivot=new THREE.Group();
    pivot.scale.setScalar(scale);
    object.position.sub(bbox.getCenter(new THREE.Vector3()));
    size.multiplyScalar(scale);
    const pose=createRig(THREE,object);
    pivot.add(object);
    scene.add(pivot);
    object.traverse(n=>{
      if(n.isMesh){n.castShadow=true;n.receiveShadow=true}
    });

    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    renderer.toneMapping=THREE.NeutralToneMapping;
    renderer.toneMappingExposure=1.0;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    // Update the shadow only for a new pose, not when orbiting a paused model.
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    const room=new THREE.RoomEnvironment();
    const pmrem=new THREE.PMREMGenerator(renderer);
    scene.environment=pmrem.fromScene(room,.08,.1,100,{size:128}).texture;
    scene.environmentIntensity=.29;
    room.dispose();pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xfffaf2,0xe2eae2,.76));
    function softbox(color,power,x,y,z) {
      const lamp=new THREE.DirectionalLight(color,power);
      lamp.position.set(x,y,z);
      scene.add(lamp);
      return lamp;
    }
    const key=softbox(0xfff7e6,2.46,-4.8,4.1,4.7);
    softbox(0xe0faff,.49,4,.8,3.8);
    softbox(0xfff1d9,2.10,2.9,3.5,-4);
    key.castShadow=true;
    const shadow=key.shadow;
    shadow.mapSize.set(768,768);
    Object.assign(shadow.camera,{left:-1.65,right:1.65,top:1.65,bottom:-1.65,near:3,far:12});
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias=.005;
    shadow.bias=-.00024;
    shadow.intensity=.49;

    // The diffuse pool of light catches just below the base of the character.
    const mat=document.createElement('canvas');
    mat.width=mat.height=256;
    const c=mat.getContext('2d');
    const fade=c.createRadialGradient(128,128,0,128,128,128);
    fade.addColorStop(0,'rgba(10,54,34,.55)');
    fade.addColorStop(.34,'rgba(20,78,52,.36)');
    fade.addColorStop(.68,'rgba(25,91,67,.10)');
    fade.addColorStop(1,'rgba(25,91,67,0)');
    c.fillStyle=fade;c.fillRect(0,0,256,256);
    const tex=new THREE.CanvasTexture(mat);
    tex.colorSpace=THREE.SRGBColorSpace;
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.19,size.z*1.06),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
    floor.rotation.x=-Math.PI/2;
    floor.position.set(.035,-size.y/2-.015,.06);
    scene.add(floor);

    const camera=new THREE.PerspectiveCamera(23,1,.025,150);
    const orbit=new THREE.OrbitControls(camera,canvas);
    orbit.enablePan=false;
    orbit.rotateSpeed=.72;
    orbit.zoomSpeed=.84;
    orbit.minPolarAngle=.14;
    orbit.maxPolarAngle=Math.PI-.14;
    orbit.enableDamping=false;
    let distance=0, drawId=0;
    const front=new THREE.Vector3(.073,.099,1).normalize();
    function draw(){
      drawId=0;
      button('out').disabled=camera.position.length()>=orbit.maxDistance-.0001;
      button('in').disabled=camera.position.length()<=orbit.minDistance+.0001;
      renderer.render(scene,camera);
    }
    function invalidate(){if(!drawId)drawId=requestAnimationFrame(draw)}
    function reset(){
      camera.position.copy(front).multiplyScalar(distance);
      orbit.target.set(0,0,0);orbit.update();invalidate();
    }
    function resize(){
      const w=window.innerWidth,h=window.innerHeight;
      const top=document.querySelector('header').getBoundingClientRect();
      const bar=document.querySelector('footer').getBoundingClientRect();
      const landscape=h<=510&&w>=600;
      const narrow=w<650;
      // Leave room for the contact shadow and the controls at every aspect ratio.
      const y1=landscape?h*.075:narrow?top.bottom+16:h*.082;
      const y2=landscape?h*.91:bar.top-Math.max(26,h*.069);
      const roomW=w*(landscape?.69:narrow?.855:.82);
      const roomH=Math.max(80,y2-y1);
      const zoom=distance?camera.position.length()/distance:1;
      const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
      distance=Math.max(size.x*h/roomW,size.y*h/roomH)/(2*tan)+.16*size.z;
      orbit.minDistance=Math.max(1.52,distance*.23);
      orbit.maxDistance=distance*1.72;
      if(camera.position.length()===0)camera.position.copy(front);
      camera.position.setLength(zoom*distance);
      camera.setViewOffset(w,h,0,(h-y2-y1)/2,w,h);
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,2,Math.sqrt(4400000/(w*h))));
      renderer.setSize(w,h);
      orbit.update();invalidate();
    }
    function turn(degrees,pitch=0) {
      const theta=orbit.getAzimuthalAngle()+THREE.MathUtils.degToRad(degrees);
      const phi=orbit.getPolarAngle()+THREE.MathUtils.degToRad(pitch);
      camera.position.setFromSphericalCoords(camera.position.length(),phi,theta);
      orbit.update();invalidate();
    }
    function zoom(factor){camera.position.multiplyScalar(factor);orbit.update();invalidate()}
    button('left').onclick=()=>turn(30);
    button('right').onclick=()=>turn(-30);
    button('in').onclick=()=>zoom(.8);
    button('out').onclick=()=>zoom(1.25);
    button('reset').onclick=reset;
    canvas.addEventListener('dblclick',reset);
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const keys={ArrowLeft:()=>turn(10),ArrowRight:()=>turn(-10),
        ArrowUp:()=>turn(0,-8),ArrowDown:()=>turn(0,8),
        '-':()=>zoom(1.12),'=':()=>zoom(.89),'+':()=>zoom(.89),Home:reset};
      if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]()}
    });
    const motion=button('motion');
    let waveAt=-.01;
    const clock=makeClock(time=>{
      const elapsed=time-waveAt;
      pose(time,{action:elapsed<1.4?'wave':'',elapsed});
      renderer.shadowMap.needsUpdate=true;
      if(!drawId)draw();
    });
    const preference=motionPreference(syncMotion);
    function syncMotion(){
      const playing=preference.enabled();
      motion.textContent=playing?'暂停动画':'开启动画';
      motion.classList.toggle('paused',!playing);
      if(playing&&!document.hidden)clock.start();
      else clock.stop();
    }
    motion.onclick=preference.toggle;
    document.addEventListener('visibilitychange',syncMotion);
    // A short tap greets the mascot. Drags still belong to the orbit controls.
    let down;
    canvas.addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null;});
    canvas.addEventListener('pointerup',e=>{
      if(down&&preference.enabled()&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6){
        waveAt=clock.time();
      }
      down=null;
    });
    document.querySelector('footer').hidden=false;
    window.addEventListener('resize',resize);
    orbit.addEventListener('change',invalidate);
    resize();reset();syncMotion();
    status.hidden=true;
    canvas.addEventListener('webglcontextlost',()=>clock.stop());
    canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true;invalidate();syncMotion()});
  }catch(error){
    console.error(error);
    status.hidden=false;
    canvas.hidden=true;
    document.querySelector('footer').hidden=true;
    status.textContent='当前无法显示交互模型，请使用支持 WebGL 2 的浏览器打开。';
    const portrait=new Image();
    portrait.src='/media/xiaozhao.webp';
    portrait.alt='小照捧星';
    status.prepend(portrait);
  }
})(ZhaojianViewer);
