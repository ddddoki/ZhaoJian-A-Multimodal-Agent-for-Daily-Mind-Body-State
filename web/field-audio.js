// Keep the soundscape through an in-place repaint of Today, never across pages.
let playing = null;

function describe(button, enabled) {
  button.setAttribute('aria-pressed', String(enabled));
  button.title = enabled ? '关闭环境音' : '开启环境音';
  button.setAttribute('aria-label', button.title);
}

function soundscape(session) {
  const {audio, master} = session;
  // Slow swells of filtered noise under the occasional chime or pair of chirps.
  const water = audio.createBufferSource();
  water.buffer = audio.createBuffer(1, audio.sampleRate * 7, audio.sampleRate);
  const data = water.buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  water.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  filter.Q.value = .68;
  const breeze = audio.createGain();
  breeze.gain.value = .12;
  const swell = audio.createOscillator(), depth = audio.createGain();
  swell.frequency.value = .105;
  depth.gain.value = .036;
  swell.connect(depth).connect(breeze.gain);
  water.connect(filter).connect(breeze).connect(master);
  swell.start();
  water.start();

  function note(start, hz, volume, duration, birdsong = false) {
    const tone = audio.createOscillator(), level = audio.createGain();
    tone.frequency.setValueAtTime(hz, start);
    if (birdsong) {
      tone.frequency.exponentialRampToValueAtTime(hz * 1.33, start + .08);
      tone.frequency.exponentialRampToValueAtTime(hz * .91, start + duration);
    }
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(volume, start + (birdsong ? .04 : .025));
    level.gain.exponentialRampToValueAtTime(.0001, start + duration);
    tone.connect(level).connect(master);
    tone.start(start);
    tone.stop(start + duration);
  }
  const scale = [523.25, 587.33, 659.26, 784, 880];
  function phrase(first = false) {
    const t = audio.currentTime + (first ? .45 : .05);
    if (!first && Math.random() < .37) {
      note(t, 1560, .021, .24, true);
      note(t + .31, 1850, .016, .29, true);
    } else {
      const hz = scale[Math.floor(Math.random() * scale.length)];
      note(t, hz, .055, 3.2);
      note(t, hz * 2.008, .014, 1.9);
      note(t, hz * 4.12, .006, .75);
    }
    session.timer = setTimeout(phrase, 7000 + Math.random() * 9500);
  }
  phrase(true);
}

function toggle({currentTarget: button}) {
  if (playing) return playing.stop();
  let audio;
  try {
    audio = new AudioContext();
    const master = audio.createGain();
    master.connect(audio.destination);
    master.gain.value = 0;
    master.gain.setTargetAtTime(.31, audio.currentTime, .32);
    const session = playing = {button, audio, master, stop};
    const observer = new MutationObserver(() => { if (!session.button.isConnected) stop(); });
    observer.observe(document.body, {childList:true, subtree:true});
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', stop);
    function visibility() { if (document.hidden) stop(); }
    function stop() {
      if (playing !== session) return;
      playing = null;
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', stop);
      clearTimeout(session.timer);
      describe(session.button, false);
      master.gain.setTargetAtTime(0, audio.currentTime, .036);
      if (document.hidden || audio.state !== 'running') audio.close();
      else setTimeout(() => audio.close(), 220);
    }
    audio.resume().catch(stop);
    soundscape(session);
    describe(button, true);
  } catch {
    if (playing) playing.stop();
    else audio?.close();
    button.hidden = true;
  }
}

export function bindAmbience(button) {
  if (!button) return;
  if (!window.AudioContext) { button.hidden = true; return; }
  if (playing) playing.button = button;
  describe(button, !!playing);
  button.addEventListener('click', toggle);
}
