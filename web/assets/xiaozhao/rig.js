// Xiao Zhao, in the GLB's original +Y up, +Z forward coordinates.
// Every pose is relative to the bind pose. No accumulating rotations or vertex uploads.
const {sin, cos, PI} = Math;
const TAU = 2 * PI;
const clamp = x => Math.max(0, Math.min(1, x));
function ramp(x, start, end) {
  const t = clamp((x - start) / (end - start));
  return t * t * (3 - 2 * t);
}
function beat(x, start, peak, release, end) {
  return ramp(x, start, peak) * (1 - ramp(x, release, end));
}

export function createRig(THREE, scene) {
  const parts = new Map();
  scene.traverse(node => {
    if (!node.isMesh) return;
    // GLTFLoader keeps the original node label but sanitizes mesh.name for tracks.
    const label = (node.userData.name || node.name).replaceAll('_', ' ').replace(/^\d+\s*\|\s*/, '');
    parts.set(label, node);
  });

  // Mesh positions are zero in the source. Reparent them once, keeping all
  // pivots in model coordinates so the caller may place the scene freely.
  const origins = new Map([[scene, new THREE.Vector3()]]);
  function joint(parent, label, x, y, z, pattern) {
    const bone = new THREE.Group();
    bone.name = 'Rig ' + label;
    const origin = new THREE.Vector3(x, y, z);
    bone.position.copy(origin).sub(origins.get(parent));
    origins.set(bone, origin);
    parent.add(bone);
    if (pattern) {
      for (const [key, mesh] of parts) {
        if (pattern.test(key)) {
          mesh.position.copy(origin).negate();
          bone.add(mesh);
        }
      }
    }
    return bone;
  }

  // The lake and the two feet stay planted. The whole head and its cream
  // front patch share one transform, including when leaning into a pet.
  const torso = joint(scene, 'breath', 0, .52, 0);
  const head = joint(torso, 'gaze', 0, 1.49, 0,
    /^(Mint coat|Custard bib|Peach cheek|Blush|Tuft |Forehead star|Wink)/);
  const arms = joint(head, 'cradle', 0, 1.49, 0);
  const sprout = joint(head, 'stem', 0, 2.57, 0, /^Sprout stem/);
  const star = joint(arms, 'star', 0, 1.185, 1.08, /^(Guiding star|Light inside|Glimmer)/);
  const heart = parts.get('Light inside').material;
  const amber = parts.get('Guiding star').material;
  const tail = joint(scene, 'tail', 1.02, .52, -.26, /^Mint tail/);
  const ripple = joint(scene, 'ripple', .18, .33, 1.19, /^(Ribbon|Water glint [45])/);

  // The source model winks. Mirror the full open eye, including its highlights,
  // about the head's centreline for the interactive companion only.
  parts.get('Wink').visible = false;
  const leftEye = joint(head, 'eye L', 0, 1.49, 0, /^(Left eye|Eye light|Eye pin light|Iris pin)/);
  const rightEye = leftEye.clone();
  rightEye.name = 'Rig eye R';
  rightEye.scale.x = -1;
  head.add(rightEye);

  // Compress the smile along the curved surface so the lip stays above it.
  const smile = joint(head, 'smile', 0, 1.856, .958);
  const lip = joint(smile, 'smile support', 0, 1.856, .958, /^(Smile|Little tongue)/);
  smile.rotation.x = -.27;
  lip.rotation.x = .27;

  function side(letter, sign) {
    const ear = joint(head, 'ear ' + letter, .725 * sign, 2.27, 0,
      new RegExp('^(Shell ear|Ear fluff|Cotton tuft) ' + letter));
    const leaf = joint(sprout, 'leaf ' + letter, 0, 2.88, 0, sign < 0
      ? /^Leaf (L|vein L)/ : /^(Leaf R|Leaf vein R|Leaf dew|Dew glint)/);
    const paw = joint(arms, 'paw ' + letter, .95 * sign, .977, .56,
      new RegExp('^(Hug|Paw pad|Paw thumb) ' + letter));
    const spark = joint(scene, 'glint ' + letter, sign * 1.383, 2.44 + sign * .039, .028,
      new RegExp('^Spark ' + letter));
    const rays = joint(scene, 'rays ' + letter, sign * 1.29, 2.737, .012,
      new RegExp('^Sparkle ' + letter));
    return { sign, ear, leaf, paw, spark, rays };
  }
  const sides = [side('L', -1), side('R', 1)];
  const tip = new THREE.Vector3();
  let last = -1;
  let happy = 0, curious = 0, sleepy = 0, quiet = 0;

  return function pose(time, { lookX = 0, lookY = 0, action = '', elapsed = 0, mood = 'calm' } = {}) {
    const dt = time - last;
    const mix = last < 0 || dt < 0 ? 1 : 1 - Math.exp(-dt * 6);
    last = time;
    happy += (Number(mood === 'happy') - happy) * mix;
    sleepy += (Number(mood === 'sleepy') - sleepy) * mix;
    quiet += (Number(mood === 'relaxed') - quiet) * mix;
    curious += (Number(mood === 'curious' || mood === 'listening') - curious) * mix;

    // All action envelopes release before the parent clears the action at 1.4 s.
    const t = elapsed;
    const wave = action === 'wave' ? beat(t, 0, .29, 1.04, 1.39) : 0;
    const pat = action === 'pat' ? beat(t, 0, .21, .99, 1.39) : 0;
    const stretch = action === 'stretch' ? beat(t, .085, .54, .88, 1.38) : 0;
    const rest = action === 'rest' ? beat(t, 0, .42, 1.04, 1.39) : 0;
    const listen = action === 'listen' ? beat(t, 0, .28, .97, 1.39) : 0;
    const squat = action === 'stretch' ? beat(t, 0, .1, .135, .31) : 0;
    const stroke = pat * sin(t * 9.15 - .8);
    const nod = listen * sin((t - .24) * TAU * 2.1);
    const swing = wave * sin((t - .29) * TAU * 2.65);
    const doze = Math.max(rest, sleepy * (1 - wave - pat - stretch - listen));
    const active = 1 - .62 * doze - .24 * quiet;
    const attention = 1 - .86 * doze - .83 * pat - .61 * stretch;
    const breath = sin(time * 2.46);
    const bob = sin(time * 4.92 - .67);
    const sway = sin(time * 1.72);
    const pep = .35 * happy + .64 * wave;
    const tilt = .029 * sway * active + .065 * curious + .223 * listen
      + .128 * stroke - .103 * rest + .085 * wave - .037 * swing;
    const yaw = (.255 + .064 * curious) * lookX * attention
      + .044 * sin(time * 1.36) * active + .117 * stroke + .073 * listen;
    const pitch = -.143 * lookY * attention + .026 * cos(time * 2.46)
      + .181 * doze + .077 * pat - .10 * stretch + .081 * nod;

    torso.position.y = .536 + (.030 * breath + (.010 + .034 * pep) * bob) * active
      - .051 * pat - .045 * rest + .036 * stretch - .039 * squat;
    const reach = .018 * breath + .04 * stretch - .049 * squat - .037 * pat - .035 * doze;
    torso.scale.set(1 - .46 * reach, 1 + reach, 1 - .26 * reach);
    head.rotation.set(pitch, yaw, tilt - .036 * lookX * attention, 'YXZ');
    // Stabilize the held star slightly while the face turns independently.
    arms.rotation.set(-.47 * Math.min(0, pitch), -.42 * yaw, -.47 * tilt, 'ZXY');
    star.position.y = -.327 + .013 * sin(time * 3.14) + .034 * stretch - .027 * wave - .012 * happy;
    star.position.z = 1.08 + .032 * stretch;
    star.rotation.z = .031 * sin(time * 2.25) - .061 * wave + .026 * stroke;
    const glow = .5 + .5 * sin(time * 3.17);
    star.scale.setScalar(.954 + .018 * glow - .069 * stretch);
    heart.emissiveIntensity = .62 + .63 * glow + .43 * (pat + wave + stretch);
    amber.emissiveIntensity = .73 + .38 * glow + .55 * (wave + pat + listen);

    smile.scale.set(1 + .13 * (wave + happy + pat),
      1 + .24 * wave + .15 * happy - .55 * doze - .33 * pat + .16 * nod, 1);

    sprout.rotation.z = .083 * sin(time * 3.1 - .54) * active - .21 * stroke
      - .095 * listen - .108 * swing - .045 * lookX;
    sprout.rotation.x = .095 * cos(time * 2.46) + .19 * doze + .17 * pat;
    tail.rotation.set(.14 * sin(time * 2.65) * active, .127 * cos(time * 2.65),
      .086 * sin(time * 2.65 - .42) * active + .127 * swing + .074 * stretch);
    ripple.rotation.z = .029 * sin(time * 2.65 - 1.17) + .027 * swing;
    for (const { sign, ear, leaf, paw, spark, rays } of sides) {
      const twinkle = .5 + .5 * sin(time * 4.15 + sign * 1.69);
      const cycle = (time + (sign > 0 ? .31 : 0)) % 5.91;
      const twitch = beat(cycle, 2.77, 2.87, 2.91, 3.24) * sin((cycle - 2.73) * 13);
      ear.rotation.z = -sign * (.039 * cos(time * 3.1 + sign) + .25 * twitch * active
        + .235 * doze + .255 * pat - .134 * listen + .095 * swing);
      ear.rotation.x = .14 * doze + .12 * pat + .038 * sin(time * 2.92 + sign);
      leaf.rotation.z = sign * (.054 * sin(time * 3.1 - 1.12 + sign * .53)
        - .092 * stretch - .118 * doze - .1 * pat + .061 * swing);
      leaf.rotation.x = .107 * sin(time * 2.67 + sign * .67);
      const lift = sign > 0 ? wave : 0;
      paw.rotation.set(-.018 * sin(time * 3.14) - .141 * stretch - .98 * lift,
        sign * (-.032 * pat - .06 * stretch), -.97 * lift + .397 * (sign > 0 ? swing : 0), 'ZYX');
      spark.position.y = 2.44 + .039 * sign + .072 * sin(time * 2.49 + sign);
      spark.rotation.z = .21 * cos(time * 2.61 + sign);
      spark.scale.setScalar((.65 + .45 * twinkle + .31 * (wave + pat + stretch)) * (1 - .5 * doze));
      rays.scale.setScalar((.79 + .27 * twinkle + .48 * listen + .26 * wave) * (1 - .77 * doze));
    }

    // A soft ceiling on the taller leaf keeps extreme, combined poses within
    // the square portrait. Project one crown landmark instead of scanning meshes.
    const leaf = sides[1].leaf;
    tip.set(.81, .65, -.087).applyEuler(leaf.rotation).add(leaf.position)
      .applyEuler(sprout.rotation).add(sprout.position)
      .applyEuler(head.rotation).add(head.position);
    const over = Math.max(0, torso.position.y + tip.y * torso.scale.y - 3.71);
    torso.scale.y -= over * over / ((over + .045) * tip.y);
  };
}
