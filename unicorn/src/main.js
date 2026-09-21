import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createUnicorn } from './unicorn.js';
import { createMotionController } from './motion.js';
import { createTravelEffects } from './travel-effects.js';
import './style.css';

const container = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function createGroundTexture() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 7;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = 110 + (seed / 4294967296) * 60;
    pixels.set([value, value, value, 255], i * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.repeat.set(60, 60);
  texture.needsUpdate = true;
  return texture;
}

function createMotes(scene) {
  const positions = [];
  for (let i = 0; i < 85; i++) {
    const angle = i * 2.39996;
    const radius = 2.5 + (i % 9) * 0.4;
    positions.push(Math.cos(angle) * radius, 0.2 + ((i * 37) % 53) * 0.09, Math.sin(angle) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: '#dfc78f', size: 0.018, transparent: true, opacity: 0.42, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  return points;
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#242d2a');
  scene.fog = new THREE.FogExp2('#242d2a', 0.045);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 4.5;
  controls.maxDistance = 23;
  controls.maxPolarAngle = Math.PI / 2 - 0.015;
  controls.minPolarAngle = Math.PI * 0.15;
  controls.autoRotateSpeed = 0.40;
  controls.target.set(0, 2.25, 0);

  const environmentGenerator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = environmentGenerator.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.22;
  room.dispose();
  environmentGenerator.dispose();

  const ambient = new THREE.HemisphereLight('#dce5dc', '#383229', 0.45);
  scene.add(ambient);
  const key = new THREE.DirectionalLight('#fff0ce', 2.8);
  key.position.set(-3, 7, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -5;
  key.shadow.camera.right = key.shadow.camera.top = 5;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 20;
  key.shadow.normalBias = 0.025;
  key.shadow.bias = -0.0002;
  key.shadow.radius = 3;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#dae9ee', 3.0);
  rim.position.set(-3, 5, -4);
  scene.add(rim, rim.target);
  const fill = new THREE.DirectionalLight('#dfd9ca', 0.35);
  fill.position.set(5, 2, -1);
  scene.add(fill, fill.target);

  const groundTexture = createGroundTexture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: '#242c23', roughness: 0.93, bumpMap: groundTexture, bumpScale: 0.035 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Allow the loading state to paint before generating the detailed skin mesh.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const unicorn = createUnicorn();
  scene.add(unicorn.root);
  const motes = createMotes(scene);
  const motion = createMotionController();
  const travelEffects = createTravelEffects(scene);
  const standButton = document.querySelector('#stand');
  const gallopButton = document.querySelector('#gallop');
  const flyButton = document.querySelector('#fly');
  const motionStatus = document.querySelector('#motion-status');
  let displayedState;

  function updateMovementControls() {
    const state = motion.pose.state;
    if (state === displayedState) return;
    displayedState = state;
    const grounded = state === 'standing' || state === 'galloping';
    standButton.disabled = gallopButton.disabled = !grounded;
    standButton.setAttribute('aria-pressed', String(state === 'standing'));
    gallopButton.setAttribute('aria-pressed', String(state === 'galloping'));
    flyButton.disabled = state === 'taking-off' || state === 'landing';
    flyButton.textContent = state === 'flying' ? 'Land' : state === 'taking-off' ? 'Taking off…' : state === 'landing' ? 'Landing…' : 'Take off';
    motionStatus.textContent = { standing: 'Standing', galloping: 'Galloping', 'taking-off': 'Taking off', flying: 'Flying', landing: 'Landing' }[state];
    container.dataset.motion = state;
  }

  function move(action) {
    motion.request(action);
    updateMovementControls();
  }
  standButton.addEventListener('click', () => move('stand'));
  gallopButton.addEventListener('click', () => move('gallop'));
  flyButton.addEventListener('click', () => move(motion.pose.state === 'flying' ? 'land' : 'fly'));
  const movementKeys = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (!['g', 'f', 's'].includes(key)) return;
    event.preventDefault();
    move(key === 'g' ? 'gallop' : key === 's' ? 'stand' : motion.pose.state === 'flying' ? 'land' : 'fly');
  };
  document.addEventListener('keydown', movementKeys);
  updateMovementControls();
  let followedX = 0;
  let followedY = 0;

  function resetView() {
    const narrow = container.clientWidth / container.clientHeight < 1;
    followedX = motion.pose.distance;
    followedY = motion.pose.altitude;
    camera.position.set(followedX + (narrow ? 3.6 : 3.0), followedY + (narrow ? 4.1 : 3.6), narrow ? 19.5 : 11.6);
    controls.target.set(followedX, followedY + (narrow ? 2.55 : 2.30), 0);
    controls.autoRotate = false;
    document.querySelector('#orbit').setAttribute('aria-pressed', 'false');
    controls.update();
  }

  function resize() {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  resetView();

  document.querySelector('#reset').addEventListener('click', resetView);
  document.querySelector('#orbit').addEventListener('click', (event) => {
    controls.autoRotate = !controls.autoRotate;
    event.currentTarget.setAttribute('aria-pressed', String(controls.autoRotate));
  });
  for (const button of document.querySelectorAll('[data-light]')) {
    button.addEventListener('click', () => {
      const moon = button.dataset.light === 'moon';
      scene.background.set(moon ? '#111c26' : '#242d2a');
      scene.fog.color.copy(scene.background);
      ambient.color.set(moon ? '#91aecb' : '#dce5dc');
      ambient.intensity = moon ? 0.30 : 0.45;
      key.color.set(moon ? '#bed8ff' : '#fff0ce');
      key.intensity = moon ? 1.8 : 2.8;
      rim.color.set(moon ? '#b8c8fa' : '#dae9ee');
      rim.intensity = moon ? 3.8 : 3.0;
      ground.material.color.set(moon ? '#202a32' : '#242c23');
      scene.environmentIntensity = moon ? 0.17 : 0.22;
      motes.material.color.set(moon ? '#b9dafa' : '#dfc78f');
      for (const option of document.querySelectorAll('[data-light]')) {
        option.setAttribute('aria-pressed', String(option === button));
      }
    });
  }

  // OrbitControls handles pointers; make the same view accessible from a keyboard.
  container.addEventListener('keydown', (event) => {
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    switch (event.key) {
      case 'ArrowLeft': spherical.theta -= 0.08; break;
      case 'ArrowRight': spherical.theta += 0.08; break;
      case 'ArrowUp': spherical.phi -= 0.08; break;
      case 'ArrowDown': spherical.phi += 0.08; break;
      case '+': case '=': spherical.radius *= 0.92; break;
      case '-': spherical.radius *= 1.08; break;
      default: return;
    }
    event.preventDefault();
    spherical.phi = THREE.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
    spherical.radius = THREE.MathUtils.clamp(spherical.radius, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).add(offset.setFromSpherical(spherical));
    controls.update();
  });

  let previousTime = performance.now();
  function render(now) {
    const delta = Math.min((now - previousTime) / 1000, 0.1);
    previousTime = now;
    if (!document.hidden) {
      // Explicit movement remains available with reduced motion; ambient motion
      // and the particle wake are the optional decorative animations.
      const pose = motion.update(delta);
      unicorn.update(pose, reducedMotion.matches);
      updateMovementControls();
      travelEffects.update(delta, pose, reducedMotion.matches);
      const nextY = THREE.MathUtils.damp(followedY, pose.altitude, 4, delta);
      camera.position.x += pose.distance - followedX;
      controls.target.x += pose.distance - followedX;
      camera.position.y += nextY - followedY;
      controls.target.y += nextY - followedY;
      followedX = pose.distance;
      followedY = nextY;
      ground.position.x = pose.distance;
      groundTexture.offset.x = (pose.distance / 160 * 60) % 1;
      key.position.set(pose.distance - 3, pose.altitude + 7, 4);
      key.target.position.set(pose.distance, pose.altitude, 0);
      rim.position.set(pose.distance - 3, pose.altitude + 5, -4);
      rim.target.position.set(pose.distance, pose.altitude, 0);
      fill.position.set(pose.distance + 5, pose.altitude + 2, -1);
      fill.target.position.set(pose.distance, pose.altitude, 0);
      motes.position.set(pose.distance, pose.altitude, 0);
      if (!reducedMotion.matches) motes.rotation.y = pose.time * 0.012;
      controls.update(delta);
      renderer.render(scene, camera);
    }
  }
  renderer.setAnimationLoop(render);
  loading.hidden = true;
  container.dataset.ready = 'true';

  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    loading.textContent = 'The graphics connection was interrupted. Reload to return to the scene.';
    loading.hidden = false;
  });

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      document.removeEventListener('keydown', movementKeys);
      controls.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.skeleton?.dispose();
        const materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : [];
        for (const material of materials) {
          material.bumpMap?.dispose();
          material.map?.dispose();
          material.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    });
  }
}

start().catch((error) => {
  console.error(error);
  loading.textContent = 'The 3D scene could not start. Try reloading in a browser with WebGL 2 and hardware acceleration enabled.';
  loading.hidden = false;
});
