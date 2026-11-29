import { Chase, clamp } from './chase.js';

const byId = (id) => document.getElementById(id);
const host = byId('world'), splash = byId('splash'), hud = byId('hud');
const result = byId('result'), guide = byId('manual');
const marker = byId('marker'), markerText = byId('marker-text');
const message = byId('hud-message'), netStatus = byId('net-status'), netText = byId('net-text');
const held = new Set();
const movement = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftLeft','ShiftRight'];
const read = (...keys) => Number(keys.some((key) => held.has(key)));
const dt = 1 / 120;
let view = 'home', state, world, worldFactory, inFlight = false, previous = 0, accumulator = 0;
let audio, muted = true, best = null, hint = '', hintUntil = 0, frame = 0, resultTimer;
const bestKey = 'dino-dash.fern-hollow.best';
try {
  const saved = Number(localStorage.getItem(bestKey));
  if (saved > 0 && Number.isFinite(saved)) best = saved;
  muted = localStorage.getItem('dino-dash.muted') !== 'false';
} catch {}

function timeText(seconds) {
  const deciseconds = Math.floor(seconds * 10 + .00001);
  const minutes = Math.floor(deciseconds / 600);
  const part = String(Math.floor(deciseconds / 10) % 60).padStart(2,'0');
  return minutes + ':' + part + '.' + deciseconds % 10;
}

function updateBest() {
  byId('footer-best').hidden = best === null;
  if (best !== null) byId('best').textContent = timeText(best);
}
updateBest();

function soundIcon() {
  const button = byId('sound');
  const text = muted ? 'Unmute sound' : 'Mute sound';
  button.querySelector('use').setAttribute('href', muted ? '#mute' : '#volume');
  button.title = text;
  button.setAttribute('aria-label', text);
}
soundIcon();

function wakeAudio() {
  if (muted) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}

function tone(frequency, end, length, volume, shape = 'triangle', delay = 0) {
  if (muted || !audio || audio.state !== 'running') return;
  const t = audio.currentTime + delay, osc = audio.createOscillator(), amp = audio.createGain();
  osc.type = shape;
  osc.frequency.setValueAtTime(frequency, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + length);
  amp.gain.setValueAtTime(.001, t);
  amp.gain.linearRampToValueAtTime(volume, t + .022);
  amp.gain.exponentialRampToValueAtTime(.001, t + length);
  osc.connect(amp).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + .008);
}

function play(event) {
  switch (event) {
    case 'start':
      tone(330, 418, .12, .09);
      tone(494, 587, .21, .08, 'triangle', .09);
      break;
    case 'throw': tone(490, 105, .23, .10); break;
    case 'miss': tone(205, 91, .20, .065); break;
    case 'warning':
      tone(123, 68, .34, .085, 'sawtooth');
      tone(193, 104, .27, .065, 'triangle', .19);
      break;
    case 'bite': tone(110, 38, .24, .13, 'square'); break;
    case 'won':
      [392,494,587,784].forEach((f,i) => tone(f,f*1.02,.31,.075,'triangle',i*.085));
      break;
    case 'lost':
      [247,185,123].forEach((f,i) => tone(f,f*.88,.34,.09,'triangle',i*.115));
      break;
  }
}

byId('sound').addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem('dino-dash.muted', String(muted)); } catch {}
  soundIcon();
  if (muted) audio?.suspend().catch(() => {});
  else {
    wakeAudio();
    if (audio?.state === 'running') tone(430, 540, .14, .075);
  }
});

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function updateHUD(position) {
  const d = state.rex;
  const warning = d.phase === 'windup' || d.phase === 'bite';
  const catching = state.canCatch;
  setText(byId('time'),timeText(state.elapsed));
  setText(byId('distance'),Math.ceil(state.distance) + ' m');
  byId('stamina').style.transform = 'scaleX(' + state.player.stamina + ')';
  netStatus.classList.toggle('ready', catching);
  netStatus.classList.toggle('danger', warning);
  let netLabel = 'CLOSE THE GAP';
  if (catching) netLabel = 'THROW NOW!';
  else if (warning) netLabel = 'DODGE THE BITE';
  else if (state.reload) netLabel = 'RELOADING';
  else if (state.close) netLabel = 'GET BEHIND IT';
  setText(netText,netLabel);

  const width = host.clientWidth, height = host.clientHeight;
  const off = position.x < 55 || position.x > width-55 || position.y < 24 || position.y > height-34;
  const left = clamp(position.x,57,width-57);
  const top = clamp(position.y,28,height-42);
  marker.style.left = left + 'px';
  marker.style.top = top + 'px';
  marker.classList.toggle('danger', warning);
  const direction = position.x < 55 ? '◀' : position.x > width-55 ? '▶' : position.y < 24 ? '▲' : '▼';
  setText(markerText, warning ? 'BITE!' : off ? direction + ' T. REX' : 'T. REX');
  message.classList.toggle('danger', warning);
  setText(message,
    warning ? 'It’s lining up a bite. Dodge sideways!' :
    state.elapsed < hintUntil ? hint : '');
}

function prompt(text, seconds = 2.2) {
  hint = text;
  hintUntil = state.elapsed + seconds;
}

function launchLoop() {
  cancelAnimationFrame(frame);
  previous = 0;
  accumulator = 0;
  frame = requestAnimationFrame(tick);
}

function tick(now) {
  if (view !== 'playing') return;
  const delta = previous ? Math.min((now - previous) / 1000, .05) : 0;
  previous = now;
  accumulator += delta;
  const input = {
    x: read('KeyD','ArrowRight') - read('KeyA','ArrowLeft'),
    z: read('KeyS','ArrowDown') - read('KeyW','ArrowUp'),
    sprint: read('ShiftLeft','ShiftRight') > 0,
  };
  while (accumulator >= dt && !state.result) {
    state.step(dt, input);
    accumulator -= dt;
    if (state.event) {
      play(state.event);
      if (state.event === 'miss') prompt('Net missed. Wait for the green cue.');
    }
  }
  updateHUD(world.render(state,delta));
  if (state.result) finish(state.result);
  else frame = requestAnimationFrame(tick);
}

async function start() {
  if (inFlight || view === 'playing') return;
  inFlight = true;
  clearTimeout(resultTimer);
  wakeAudio();
  const button = byId('start');
  button.disabled = true;
  try {
    worldFactory ||= import('./world.js');
    if (!world) world = (await worldFactory).createWorld(host);
    state = new Chase();
    view = 'playing';
    held.clear();
    splash.hidden = true;
    result.hidden = true;
    hud.hidden = false;
    byId('stage').tabIndex = -1;
    byId('stage').focus({preventScroll:true});
    const touch = matchMedia('(pointer:coarse)').matches;
    prompt(touch ? 'Follow the T. rex. Hold Sprint to close the gap.' : 'Follow the T. rex. Hold Shift to close the gap.', 4.3);
    updateHUD(world.render(state,0,true));
    play('start');
    launchLoop();
  } catch (error) {
    console.error(error);
    worldFactory = null;
    host.replaceChildren();
    world = null;
    showResult('unavailable');
  } finally {
    button.disabled = false;
    inFlight = false;
  }
}

function finish(outcome) {
  view = 'ending';
  play(outcome);
  held.clear();
  hud.hidden = true;
  resultTimer = setTimeout(() => showResult(outcome), 340);
}

function showResult(kind) {
  view = kind === 'paused' ? 'paused' : 'finished';
  const label = byId('result-label').querySelector('b');
  const record = byId('result-record');
  record.hidden = true;
  const copy = {
    won:['CAPTURE SUCCESSFUL','REX CAUGHT!','You bagged the T. rex in ' + (state ? timeText(state.elapsed) : '') + '.'],
    lost:['CHASE FAILED','YOU GOT BIT!','Watch for the orange bite zone. Dodge to the side, then throw your net.'],
    paused:['CHASE PAUSED','TAKE A BREATHER','Your chase will pick up right where you left off.'],
    unavailable:['WEBGL UNAVAILABLE','CHASE ON HOLD','The 3D scene couldn’t start. Try a browser with WebGL and hardware acceleration enabled.'],
  }[kind];
  label.textContent = copy[0];
  byId('result-title').textContent = copy[1];
  byId('result-description').textContent = copy[2];
  if (kind === 'won') {
    const isBest = best === null || state.elapsed < best;
    if (isBest) {
      best = state.elapsed;
      try { localStorage.setItem(bestKey, String(best)); } catch {}
      updateBest();
    }
    record.textContent = (isBest ? 'NEW BEST  ' : 'BEST TIME  ') + timeText(best);
    record.hidden = false;
  }
  byId('again').querySelector('span').textContent = kind === 'paused' ? 'Resume Chase' :
    kind === 'unavailable' ? 'Try Again' : 'Chase Again';
  result.hidden = false;
  if (!guide.open) byId('again').focus({preventScroll:true});
}

function pause() {
  if (view !== 'playing') return;
  cancelAnimationFrame(frame);
  held.clear();
  hud.hidden = true;
  showResult('paused');
}

function resume() {
  if (view !== 'paused') return;
  view = 'playing';
  result.hidden = true;
  hud.hidden = false;
  held.clear();
  byId('stage').focus({preventScroll:true});
  wakeAudio();
  updateHUD(world.render(state,0));
  launchLoop();
}

function mainMenu() {
  clearTimeout(resultTimer);
  cancelAnimationFrame(frame);
  held.clear();
  view = 'home';
  result.hidden = true;
  hud.hidden = true;
  splash.hidden = false;
  byId('start').focus({preventScroll:true});
}

function throwNet() {
  if (view === 'playing' && state.throwNet()) play('throw');
}

byId('start').addEventListener('click', start);
byId('again').addEventListener('click', () => view === 'paused' ? resume() : start());
byId('home').addEventListener('click', mainMenu);
byId('pause').addEventListener('click', pause);
byId('guide').addEventListener('click', () => {
  if (view === 'playing') pause();
  guide.showModal();
});
byId('close-guide').addEventListener('click', () => guide.close());
byId('done-guide').addEventListener('click', () => guide.close());
guide.addEventListener('close', () => byId(view === 'paused' ? 'again' : 'guide').focus({preventScroll:true}));
window.addEventListener('keydown', (event) => {
  if (guide.open) return;
  const {code} = event;
  if (view === 'playing' && movement.includes(code)) {
    event.preventDefault();
    held.add(code);
  }
  if (code === 'Space' && view === 'playing' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    if (!event.repeat) throwNet();
  }
  if (event.repeat) return;
  if (code === 'Escape' || code === 'KeyP') {
    if (view === 'playing') pause();
    else if (view === 'paused') resume();
  } else if (code === 'Enter' && !(event.target instanceof HTMLButtonElement) && view === 'home') {
    event.preventDefault();
    start();
  }
});
window.addEventListener('keyup', (event) => held.delete(event.code));
window.addEventListener('blur', () => held.clear());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'playing') pause();
});
for (const button of document.querySelectorAll('[data-key]')) {
  const key = button.dataset.key;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (key === 'Space') throwNet();
    else held.add(key);
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(name, () => held.delete(key));
  }
  if (key === 'Space') button.addEventListener('click', (event) => {
    if (!event.detail) throwNet();
  });
}

const preload = () => { worldFactory ||= import('./world.js'); worldFactory.catch(() => {}); };
if ('requestIdleCallback' in window) requestIdleCallback(preload, {timeout: 1400});
else setTimeout(preload, 700);
