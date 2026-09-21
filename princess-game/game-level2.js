const canvas = document.getElementById("game");
const hud = document.getElementById("hud");
const screenFx = document.getElementById("screen-fx");

const WORLD_SIZE = 260;
const input = new Set();
const clock = new THREE.Clock();
const pointer = new THREE.Vector2();

const state = {
  gameState: "playing",
  message: "Find Christoph, Sven, the sled, and the Moon Key. Then free the unicorn and dragon.",
  messageTimer: 0,
  facing: 0,
  hansFacing: Math.PI,
  christophJoined: false,
  svenJoined: false,
  sledFound: false,
  keyCollected: false,
  unicornFreed: false,
  dragonFreed: false,
  ridingUnicorn: false,
  flightHeight: 0,
  lastGameState: "playing"
};

const effectsState = {
  overlayMode: "none",
  overlayTimer: 0,
  cameraShake: 0,
  fireworksStarted: false
};

const positions = {
  player: new THREE.Vector3(-112, 0, 92),
  christoph: new THREE.Vector3(-92, 0, 74),
  sven: new THREE.Vector3(-102, 0, 82),
  sled: new THREE.Vector3(-56, 0, 36),
  key: new THREE.Vector3(22, 4, -18),
  unicorn: new THREE.Vector3(44, 0, -34),
  dragon: new THREE.Vector3(72, 0, -36),
  hans: new THREE.Vector3(80, 0, 76),
  exit: new THREE.Vector3(-84, 0, -76),
  castle: new THREE.Vector3(-88, 0, -92)
};

const obstacles = [];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#a8d0ff");
scene.fog = new THREE.Fog("#a8d0ff", 120, 280);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 600);
camera.position.set(positions.player.x, 36, positions.player.z + 30);

const world = new THREE.Group();
scene.add(world);

const princess = createPrincess();
const christoph = createChristoph();
const sven = createSven();
const unicorn = createUnicorn();
const dragon = createDragon();
const giantHans = createGiantHans();
const sled = createSled();
const moonKey = createMoonKey();
const fireworks = createFireworksSystem();

canvas.focus();

const playerAnchor = new THREE.Object3D();
playerAnchor.position.copy(positions.player);
playerAnchor.add(princess);
world.add(playerAnchor);

const christophAnchor = new THREE.Object3D();
christophAnchor.position.copy(positions.christoph);
christophAnchor.add(christoph);
world.add(christophAnchor);

const svenAnchor = new THREE.Object3D();
svenAnchor.position.copy(positions.sven);
svenAnchor.add(sven);
world.add(svenAnchor);

const unicornAnchor = new THREE.Object3D();
unicornAnchor.position.copy(positions.unicorn);
unicornAnchor.add(unicorn);
world.add(unicornAnchor);

const dragonAnchor = new THREE.Object3D();
dragonAnchor.position.copy(positions.dragon);
dragonAnchor.add(dragon);
world.add(dragonAnchor);

const hansAnchor = new THREE.Object3D();
hansAnchor.position.copy(positions.hans);
hansAnchor.add(giantHans);
world.add(hansAnchor);

sled.position.copy(positions.sled);
world.add(sled);

moonKey.position.copy(positions.key);
world.add(moonKey);

world.add(fireworks.points);

const castle = createCastle();
castle.position.copy(positions.castle);
world.add(castle);

const unicornCage = createCage();
unicornCage.position.set(positions.unicorn.x, 3, positions.unicorn.z);
world.add(unicornCage);

const dragonCage = createCage();
dragonCage.position.set(positions.dragon.x, 3, positions.dragon.z);
world.add(dragonCage);

const escapeGate = createEscapeGate();
escapeGate.position.copy(positions.exit);
world.add(escapeGate);

setupLights();
buildMountainWorld();
updateHud();

window.addEventListener("resize", onResize);
document.addEventListener("keydown", onKeyDown);
document.addEventListener("keyup", onKeyUp);
window.addEventListener("pointermove", onPointerMove);
window.addEventListener("pointerdown", () => canvas.focus());

animate();

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function onPointerMove(event) {
  pointer.x = event.clientX / window.innerWidth - 0.5;
  pointer.y = event.clientY / window.innerHeight - 0.5;
}

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  input.add(key);
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
  }
  if (key === " ") {
    interact();
  }
  if (key === "f") {
    toggleUnicornRide();
  }
  if (key === "r") {
    resetLevel();
  }
}

function onKeyUp(event) {
  input.delete(event.key.toLowerCase());
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.033);
  const elapsed = clock.elapsedTime;
  update(delta, elapsed);
  renderer.render(scene, camera);
}

function update(delta, elapsed) {
  updateStateTransitions(elapsed);
  updateMessage(delta);
  updatePlayer(delta, elapsed);
  updateAllies(elapsed);
  updateHans(delta, elapsed);
  updateEnvironment(elapsed);
  updateOverlay(delta, elapsed);
  updateCamera(delta);
  updateHud();
}

function updateStateTransitions(elapsed) {
  if (state.gameState === state.lastGameState) {
    return;
  }
  if (state.gameState === "lost") {
    effectsState.overlayMode = "defeat";
    effectsState.overlayTimer = 4.2;
    effectsState.cameraShake = 2.3;
    screenFx.style.opacity = "1";
    screenFx.style.background = "radial-gradient(circle at center, rgba(255,0,0,0.28), rgba(0,0,0,0.86))";
  }
  if (state.gameState === "won") {
    effectsState.overlayMode = "victory";
    effectsState.overlayTimer = 8;
    effectsState.fireworksStarted = true;
    fireworks.lastSpawn = elapsed - 1;
  }
  state.lastGameState = state.gameState;
}

function updateMessage(delta) {
  if (state.messageTimer > 0) {
    state.messageTimer = Math.max(0, state.messageTimer - delta);
    if (state.messageTimer === 0 && state.gameState === "playing") {
      state.message = "";
    }
  }
}

function updatePlayer(delta, elapsed) {
  if (state.gameState !== "playing") {
    if (state.gameState === "lost") {
      posePrincessSad(princess);
    }
    return;
  }

  let moveX = 0;
  let moveZ = 0;
  if (input.has("arrowleft") || input.has("a")) moveX -= 1;
  if (input.has("arrowright") || input.has("d")) moveX += 1;
  if (input.has("arrowup") || input.has("w")) moveZ -= 1;
  if (input.has("arrowdown") || input.has("s")) moveZ += 1;

  const moving = moveX !== 0 || moveZ !== 0;
  const riding = state.ridingUnicorn;
  const speed = riding ? 28 : state.sledFound ? 20 : 14;

  if (moving) {
    const len = Math.hypot(moveX, moveZ);
    moveX /= len;
    moveZ /= len;
    const targetYaw = Math.atan2(moveX, moveZ);
    state.facing = rotateToward(state.facing, targetYaw, delta * 10);

    const next = playerAnchor.position.clone();
    next.x += moveX * speed * delta;
    next.z += moveZ * speed * delta;
    if (riding) {
      playerAnchor.position.x = clamp(next.x, -WORLD_SIZE / 2 + 8, WORLD_SIZE / 2 - 8);
      playerAnchor.position.z = clamp(next.z, -WORLD_SIZE / 2 + 8, WORLD_SIZE / 2 - 8);
    } else {
      movePlayerWithCollisions(next, 2.4);
    }
  }

  const targetHeight = riding ? 10 + Math.sin(elapsed * 4.2) * 0.8 : 0;
  state.flightHeight += (targetHeight - state.flightHeight) * Math.min(1, delta * 4);
  playerAnchor.position.y = state.flightHeight;

  if (riding) {
    princess.position.set(0, 5.3, -0.2);
    princess.rotation.x = -0.18;
    unicornAnchor.position.copy(playerAnchor.position).add(new THREE.Vector3(0, -2.3, 0));
    unicornAnchor.rotation.y = state.facing;
  } else {
    princess.position.set(0, 0.2, 0);
    princess.rotation.x = 0;
  }

  princess.rotation.y = state.facing;
  animatePrincess(princess, elapsed, moving, riding);
  if (state.sledFound && !riding) {
    sled.visible = false;
  }

  if (distanceXZ(playerAnchor.position, moonKey.position) < 4 && !state.keyCollected) {
    state.keyCollected = true;
    moonKey.visible = false;
    setMessage("The Moon Key is yours. Now hurry to the mountain prison.", 3.2);
  }

  if (
    state.unicornFreed &&
    state.dragonFreed &&
    distanceXZ(playerAnchor.position, positions.exit) < 7
  ) {
    state.gameState = "won";
    state.message = "Adalyn, Christoph, Sven, the unicorn, and the dragon escape into the mountain dawn!";
  }
}

function updateAllies(elapsed) {
  updateFollower(christophAnchor, state.christophJoined, 5, -5, elapsed, 0.06, state.facing);
  updateFollower(svenAnchor, state.svenJoined, -6, -6.5, elapsed, 0.08, state.facing);
  updateFollower(dragonAnchor, state.dragonFreed, 8, -10, elapsed, 0.14, state.facing);
  updateFollower(unicornAnchor, state.unicornFreed && !state.ridingUnicorn, -8, -10, elapsed, 0.12, state.facing);

  animateChristoph(christoph, elapsed, state.christophJoined && state.gameState === "playing");
  animateSven(sven, elapsed, state.svenJoined && state.gameState === "playing");
  animateUnicorn(unicorn, elapsed, state.unicornFreed || state.ridingUnicorn, state.ridingUnicorn);
  animateDragon(dragon, elapsed, state.dragonFreed);
}

function updateHans(delta, elapsed) {
  if (state.gameState !== "playing") {
    animateGiantHans(giantHans, elapsed, false);
    return;
  }

  const chaseDistance = state.dragonFreed || state.unicornFreed ? 82 : 58;
  const speed = 6.5;
  const chasing = distanceXZ(hansAnchor.position, playerAnchor.position) < chaseDistance;
  const patrolTarget = state.keyCollected ? positions.unicorn : positions.sled;
  const target = chasing ? playerAnchor.position : patrolTarget;
  const dx = target.x - hansAnchor.position.x;
  const dz = target.z - hansAnchor.position.z;
  const planarDistance = Math.hypot(dx, dz);

  if (planarDistance > 0.001) {
    const next = hansAnchor.position.clone();
    next.x += (dx / planarDistance) * speed * delta;
    next.z += (dz / planarDistance) * speed * delta;
    moveEnemyWithCollisions(next, 4.8);
    const targetYaw = Math.atan2(dx / planarDistance, dz / planarDistance);
    state.hansFacing = rotateToward(state.hansFacing, targetYaw, delta * 4);
  }

  giantHans.rotation.y = state.hansFacing;
  animateGiantHans(giantHans, elapsed, planarDistance > 0.001);

  if (!state.ridingUnicorn && distanceXZ(hansAnchor.position, playerAnchor.position) < 6.2) {
    state.gameState = "lost";
    state.message = "Giant Hans grabs Adalyn and throws her into the mountain jail. Press R to try again.";
    movePrincessToJail();
  }
}

function updateEnvironment(elapsed) {
  moonKey.rotation.y = elapsed * 1.4;
  moonKey.position.y = positions.key.y + Math.sin(elapsed * 2.5) * 0.5;
  escapeGate.userData.aura.material.opacity = 0.35 + Math.sin(elapsed * 2.4) * 0.1;
  escapeGate.userData.aura.scale.setScalar(1 + Math.sin(elapsed * 2.4) * 0.08);
  updateFireworks(elapsed);
}

function updateOverlay(delta, elapsed) {
  if (effectsState.overlayMode === "none") {
    screenFx.style.opacity = "0";
    screenFx.style.background = "rgba(0,0,0,0)";
    return;
  }

  effectsState.overlayTimer = Math.max(0, effectsState.overlayTimer - delta);

  if (effectsState.overlayMode === "defeat") {
    const flash = 0.72 + Math.abs(Math.sin(elapsed * 22)) * 0.28;
    screenFx.style.opacity = String(flash);
    screenFx.style.background = `radial-gradient(circle at center, rgba(255,0,24,${0.18 + flash * 0.2}), rgba(70,0,0,${0.55 + flash * 0.18}), rgba(0,0,0,0.94))`;
    effectsState.cameraShake = 2.1;
    if (effectsState.overlayTimer === 0) {
      effectsState.overlayMode = "defeat-hold";
    }
    return;
  }

  if (effectsState.overlayMode === "defeat-hold") {
    screenFx.style.opacity = "0.92";
    screenFx.style.background = "linear-gradient(180deg, rgba(0,0,0,0.94), rgba(88,0,10,0.52))";
    effectsState.cameraShake = 0.35;
    return;
  }

  if (effectsState.overlayMode === "victory") {
    const shimmer = 0.18 + (Math.sin(elapsed * 12) + 1) * 0.12;
    screenFx.style.opacity = String(shimmer);
    screenFx.style.background = "radial-gradient(circle at center, rgba(255,255,255,0.28), rgba(255,220,118,0.2), rgba(255,124,190,0.14))";
    if (effectsState.overlayTimer === 0) {
      effectsState.overlayMode = "none";
      effectsState.fireworksStarted = false;
    }
  }
}

function updateCamera(delta) {
  const swayX = pointer.x * 7;
  const swayZ = pointer.y * 6;
  const flightLift = state.ridingUnicorn ? 10 : 0;
  const shake = effectsState.cameraShake;
  const target = new THREE.Vector3(
    playerAnchor.position.x + swayX + (Math.random() - 0.5) * shake,
    38 + flightLift + (Math.random() - 0.5) * shake * 0.8,
    playerAnchor.position.z + 30 + swayZ + flightLift * 0.4 + (Math.random() - 0.5) * shake
  );
  camera.position.lerp(target, 1 - Math.exp(-delta * 3.2));
  const lookTarget = playerAnchor.position.clone();
  lookTarget.y = state.ridingUnicorn ? 10 : 6;
  camera.lookAt(lookTarget);
}

function interact() {
  if (state.gameState !== "playing") {
    return;
  }

  if (!state.christophJoined && distanceXZ(playerAnchor.position, christophAnchor.position) < 6) {
    state.christophJoined = true;
    setMessage("Prince Christoph joins Princess Adalyn.", 2.8);
    return;
  }

  if (!state.svenJoined && distanceXZ(playerAnchor.position, svenAnchor.position) < 7) {
    state.svenJoined = true;
    setMessage("Sven stomps forward and joins the rescue.", 2.8);
    return;
  }

  if (!state.sledFound && distanceXZ(playerAnchor.position, sled.position) < 6) {
    state.sledFound = true;
    setMessage("The sled is found. You can dash faster across the snow.", 3);
    return;
  }

  if (!state.keyCollected) {
    setMessage("The Moon Key is needed to open the prison cages.", 2.5);
    return;
  }

  if (!state.unicornFreed && distanceXZ(playerAnchor.position, unicornAnchor.position) < 7) {
    state.unicornFreed = true;
    unicornCage.visible = false;
    setMessage("The unicorn is free. Press F to ride and fly.", 3.4);
    return;
  }

  if (!state.dragonFreed && distanceXZ(playerAnchor.position, dragonAnchor.position) < 7) {
    state.dragonFreed = true;
    dragonCage.visible = false;
    setMessage("The dragon is free. Everyone to the castle gate!", 3.4);
  }
}

function toggleUnicornRide() {
  if (!state.unicornFreed || state.gameState !== "playing") {
    return;
  }
  state.ridingUnicorn = !state.ridingUnicorn;
  setMessage(
    state.ridingUnicorn
      ? "Adalyn climbs onto the unicorn and soars over the mountains."
      : "Adalyn lands beside her friends.",
    3
  );
}

function movePrincessToJail() {
  state.ridingUnicorn = false;
  state.flightHeight = 0;
  playerAnchor.position.set(positions.castle.x + 16, 0, positions.castle.z + 12);
  princess.position.set(0, 0.2, 0);
  princess.rotation.x = 0;
  princess.rotation.y = Math.PI;
}

function resetLevel() {
  state.gameState = "playing";
  state.message = "Find Christoph, Sven, the sled, and the Moon Key. Then free the unicorn and dragon.";
  state.messageTimer = 0;
  state.facing = 0;
  state.hansFacing = Math.PI;
  state.christophJoined = false;
  state.svenJoined = false;
  state.sledFound = false;
  state.keyCollected = false;
  state.unicornFreed = false;
  state.dragonFreed = false;
  state.ridingUnicorn = false;
  state.flightHeight = 0;
  state.lastGameState = "playing";

  effectsState.overlayMode = "none";
  effectsState.overlayTimer = 0;
  effectsState.cameraShake = 0;
  effectsState.fireworksStarted = false;

  playerAnchor.position.copy(positions.player);
  christophAnchor.position.copy(positions.christoph);
  svenAnchor.position.copy(positions.sven);
  unicornAnchor.position.copy(positions.unicorn);
  dragonAnchor.position.copy(positions.dragon);
  hansAnchor.position.copy(positions.hans);
  moonKey.position.copy(positions.key);
  moonKey.visible = true;
  unicornCage.visible = true;
  dragonCage.visible = true;
  sled.visible = true;
  princess.position.set(0, 0.2, 0);
  princess.rotation.set(0, 0, 0);
  resetPrincessPose(princess);
  resetFireworks();
  screenFx.style.opacity = "0";
}

function updateHud() {
  const goals = [
    state.christophJoined ? "Christoph joined" : "Find Christoph",
    state.svenJoined ? "Sven joined" : "Find Sven",
    state.sledFound ? "Sled found" : "Find the sled",
    state.keyCollected ? "Moon Key found" : "Find the Moon Key",
    state.unicornFreed ? "Unicorn rescued" : "Rescue the unicorn",
    state.dragonFreed ? "Dragon rescued" : "Rescue the dragon"
  ].join(" • ");

  const status = state.message || "Move with WASD or arrows. Space to interact. F to ride the unicorn after rescue. R to restart.";
  hud.innerHTML = [
    '<span class="hud__title">Princess Adalyn\'s Mountain Rescue</span>',
    `<span class="hud__goals">${goals}</span>`,
    `<span class="hud__status">${status}</span>`,
    '<span class="hud__hint">New level: snowy mountains, Adalyn\'s castle, Prince Christoph, Sven, sled speed boost, giant Hans, and unicorn flight.</span>'
  ].join("");
}

function setMessage(text, duration) {
  state.message = text;
  state.messageTimer = duration == null ? 2.8 : duration;
}

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function movePlayerWithCollisions(next, radius) {
  const testX = playerAnchor.position.clone();
  testX.x = next.x;
  if (!hitsObstacle(testX.x, testX.z, radius)) {
    playerAnchor.position.x = testX.x;
  }
  const testZ = playerAnchor.position.clone();
  testZ.z = next.z;
  if (!hitsObstacle(testZ.x, testZ.z, radius)) {
    playerAnchor.position.z = testZ.z;
  }
}

function moveEnemyWithCollisions(next, radius) {
  const testX = hansAnchor.position.clone();
  testX.x = next.x;
  if (!hitsObstacle(testX.x, testX.z, radius)) {
    hansAnchor.position.x = testX.x;
  }
  const testZ = hansAnchor.position.clone();
  testZ.z = next.z;
  if (!hitsObstacle(testZ.x, testZ.z, radius)) {
    hansAnchor.position.z = testZ.z;
  }
}

function hitsObstacle(x, z, radius) {
  if (x < -WORLD_SIZE / 2 + radius || x > WORLD_SIZE / 2 - radius || z < -WORLD_SIZE / 2 + radius || z > WORLD_SIZE / 2 - radius) {
    return true;
  }
  for (let index = 0; index < obstacles.length; index += 1) {
    const obstacle = obstacles[index];
    if (Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + radius) {
      return true;
    }
  }
  return false;
}

function updateFollower(anchor, enabled, sideOffset, backOffset, elapsed, hover, leaderFacing) {
  if (!enabled || state.gameState === "lost") {
    return;
  }
  const behind = new THREE.Vector3(Math.sin(leaderFacing), 0, Math.cos(leaderFacing));
  const side = new THREE.Vector3(Math.cos(leaderFacing), 0, -Math.sin(leaderFacing));
  const target = playerAnchor.position.clone()
    .add(behind.multiplyScalar(-backOffset))
    .add(side.multiplyScalar(sideOffset));
  anchor.position.lerp(target, 0.08);
  anchor.position.y = Math.sin(elapsed * 3 + hover * 12) * hover;
  anchor.rotation.y = rotateToward(anchor.rotation.y, leaderFacing, 0.12);
}

function rotateToward(current, target, amount) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, amount);
}

function setupLights() {
  const hemi = new THREE.HemisphereLight("#f0f7ff", "#5e708d", 1.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff6e6", 2.6);
  sun.position.set(90, 120, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -170;
  sun.shadow.camera.right = 170;
  sun.shadow.camera.top = 170;
  sun.shadow.camera.bottom = -170;
  scene.add(sun);
  const castleGlow = new THREE.PointLight("#ffb8d5", 1.2, 85, 2);
  castleGlow.position.set(positions.castle.x + 8, 20, positions.castle.z + 10);
  scene.add(castleGlow);
}

function buildMountainWorld() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
    new THREE.MeshStandardMaterial({ color: "#eef5ff", roughness: 0.98, metalness: 0.03 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  const path = new THREE.Mesh(
    new THREE.RingGeometry(38, 70, 48, 1, Math.PI * 0.2, Math.PI * 0.75),
    new THREE.MeshStandardMaterial({ color: "#d9ebff", roughness: 1, side: THREE.DoubleSide })
  );
  path.rotation.x = -Math.PI / 2;
  path.position.set(-30, 0.04, 20);
  world.add(path);

  const mountainSeeds = [
    [-98, -12, 14],
    [-72, 88, 16],
    [-20, 98, 18],
    [54, 96, 20],
    [100, 42, 15],
    [108, -34, 18],
    [76, -96, 22],
    [6, -108, 18],
    [-58, -96, 16],
    [-110, -72, 20],
    [26, 34, 11],
    [46, 14, 10]
  ];

  for (let index = 0; index < mountainSeeds.length; index += 1) {
    const seed = mountainSeeds[index];
    const mountain = createMountain(seed[2]);
    mountain.position.set(seed[0], 0, seed[1]);
    world.add(mountain);
    obstacles.push({ x: seed[0], z: seed[1], radius: seed[2] + 3 });
  }

  const pineSeeds = [
    [-84, 46], [-92, 32], [-70, 30], [-28, 44], [-6, 64], [8, 76], [26, 72], [44, 50], [58, 28],
    [88, 8], [98, -18], [86, -54], [52, -70], [26, -58], [-8, -70], [-36, -52], [-74, -40], [-96, -20]
  ];

  for (let index = 0; index < pineSeeds.length; index += 1) {
    const pine = createPineTree();
    pine.position.set(pineSeeds[index][0], 0, pineSeeds[index][1]);
    pine.rotation.y = (index / 7) * Math.PI;
    world.add(pine);
  }
}

function createMountain(radius) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.ConeGeometry(radius, radius * 2.8, 8),
    new THREE.MeshStandardMaterial({ color: "#7988a3", roughness: 0.98 })
  );
  base.position.y = radius * 1.4;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  const snow = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.56, radius * 1.05, 8),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.92 })
  );
  snow.position.y = radius * 2.3;
  snow.castShadow = true;
  group.add(snow);
  return group;
}

function createPineTree() {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.7, 4, 8),
    new THREE.MeshStandardMaterial({ color: "#64452d", roughness: 1 })
  );
  trunk.position.y = 2;
  trunk.castShadow = true;
  group.add(trunk);
  for (let index = 0; index < 3; index += 1) {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(3.4 - index * 0.7, 4.8, 8),
      new THREE.MeshStandardMaterial({ color: index === 0 ? "#26553e" : "#2e6647", roughness: 1 })
    );
    crown.position.y = 4.8 + index * 2.4;
    crown.castShadow = true;
    group.add(crown);
  }
  return group;
}

function createCastle() {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: "#d7d9ea", roughness: 0.95 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#f39ccc", roughness: 0.88 });
  const main = new THREE.Mesh(new THREE.BoxGeometry(28, 18, 18), wallMat);
  main.position.y = 9;
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 2), new THREE.MeshStandardMaterial({ color: "#6d5474", roughness: 0.94 }));
  gate.position.set(0, 4, 9.4);
  group.add(gate);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(12, 8, 4), roofMat);
  roof.position.y = 22;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);
  const towerOffsets = [[-12, -7], [12, -7], [-12, 7], [12, 7]];
  for (let index = 0; index < towerOffsets.length; index += 1) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 24, 10), wallMat);
    tower.position.set(towerOffsets[index][0], 12, towerOffsets[index][1]);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.8, 7, 8), roofMat);
    cap.position.set(towerOffsets[index][0], 27.5, towerOffsets[index][1]);
    cap.castShadow = true;
    group.add(cap);
  }
  return group;
}

function createCage() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#d4dbea", roughness: 0.42, metalness: 0.78 });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.2, 7.2), new THREE.MeshStandardMaterial({ color: "#445164", roughness: 0.95, transparent: true, opacity: 0.12 }));
  shell.castShadow = true;
  group.add(shell);
  for (let index = -2.4; index <= 2.4; index += 1.2) {
    const front = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6.3, 6), mat);
    front.position.set(index, 0, 3.4);
    front.castShadow = true;
    group.add(front);
    const back = front.clone();
    back.position.z = -3.4;
    group.add(back);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.2, 7.4), mat);
  roof.position.y = 3.15;
  group.add(roof);
  return group;
}

function createEscapeGate() {
  const group = new THREE.Group();
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 5.2, 12.5, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: "#ffe88c", transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  aura.position.y = 6;
  group.add(aura);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(5.4, 0.55, 18, 48),
    new THREE.MeshStandardMaterial({ color: "#fff3ba", emissive: "#ffd972", emissiveIntensity: 0.8, roughness: 0.35, metalness: 0.25 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 5.8;
  ring.castShadow = true;
  group.add(ring);
  group.userData.aura = aura;
  return group;
}

function createFireworksSystem() {
  const burstCount = 12;
  const particlesPerBurst = 96;
  const particleCount = burstCount * particlesPerBurst;
  const geometry = new THREE.BufferGeometry();
  const positionsArray = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  geometry.setAttribute("position", new THREE.BufferAttribute(positionsArray, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 1.8, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material);
  points.visible = false;
  const bursts = [];
  for (let index = 0; index < burstCount; index += 1) {
    bursts.push({ active: false, start: 0, center: new THREE.Vector3(), hue: 0 });
  }
  return { geometry, material, points, positionsArray, colors, bursts, particlesPerBurst, lastSpawn: -10 };
}

function resetFireworks() {
  fireworks.points.visible = false;
  fireworks.material.opacity = 0;
  for (let index = 0; index < fireworks.bursts.length; index += 1) {
    fireworks.bursts[index].active = false;
  }
}

function updateFireworks(elapsed) {
  if (!effectsState.fireworksStarted) {
    fireworks.material.opacity = 0;
    return;
  }
  if (elapsed - fireworks.lastSpawn > 0.24) {
    fireworks.lastSpawn = elapsed;
    const burst = fireworks.bursts.find((item) => !item.active) || fireworks.bursts[0];
    burst.active = true;
    burst.start = elapsed;
    burst.center.set(positions.exit.x - 18 + Math.random() * 36, 16 + Math.random() * 18, positions.exit.z - 12 + Math.random() * 22);
    burst.hue = Math.random();
    fireworks.points.visible = true;
  }
  let anyActive = false;
  for (let burstIndex = 0; burstIndex < fireworks.bursts.length; burstIndex += 1) {
    const burst = fireworks.bursts[burstIndex];
    const startIndex = burstIndex * fireworks.particlesPerBurst;
    if (!burst.active) {
      for (let index = 0; index < fireworks.particlesPerBurst; index += 1) {
        fireworks.positionsArray[(startIndex + index) * 3 + 1] = -999;
      }
      continue;
    }
    const age = elapsed - burst.start;
    if (age > 2) {
      burst.active = false;
      continue;
    }
    anyActive = true;
    const progress = age / 2;
    for (let index = 0; index < fireworks.particlesPerBurst; index += 1) {
      const particleIndex = startIndex + index;
      const angle = (index / fireworks.particlesPerBurst) * Math.PI * 2;
      const distance = (7 + (index % 10) * 0.9) * progress;
      const hsl = new THREE.Color().setHSL((burst.hue + (index % 8) * 0.035) % 1, 0.95, 0.68);
      fireworks.positionsArray[particleIndex * 3] = burst.center.x + Math.cos(angle) * distance + Math.cos(angle * 5) * 0.8;
      fireworks.positionsArray[particleIndex * 3 + 1] = burst.center.y + Math.sin(progress * Math.PI) * 10 - progress * progress * 9 + Math.sin(angle * 7) * 0.8;
      fireworks.positionsArray[particleIndex * 3 + 2] = burst.center.z + Math.sin(angle) * distance + Math.sin(angle * 4) * 0.8;
      fireworks.colors[particleIndex * 3] = hsl.r;
      fireworks.colors[particleIndex * 3 + 1] = hsl.g;
      fireworks.colors[particleIndex * 3 + 2] = hsl.b;
    }
  }
  fireworks.geometry.attributes.position.needsUpdate = true;
  fireworks.geometry.attributes.color.needsUpdate = true;
  fireworks.material.opacity = anyActive ? 0.98 : 0;
}

function createMoonKey() {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: "#f0c962", emissive: "#d09f22", emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.7 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.22, 16, 40), gold);
  ring.rotation.y = Math.PI / 2;
  ring.castShadow = true;
  group.add(ring);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.8, 10), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 1.6;
  shaft.castShadow = true;
  group.add(shaft);
  return group;
}

function createSled() {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: "#8a5632", roughness: 0.92 });
  const metal = new THREE.MeshStandardMaterial({ color: "#d5deeb", roughness: 0.5, metalness: 0.75 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(5, 0.7, 3.6), wood);
  seat.position.y = 1.7;
  seat.castShadow = true;
  group.add(seat);
  const railL = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 0.24), metal);
  railL.position.set(0, 0.5, -1.5);
  group.add(railL);
  const railR = railL.clone();
  railR.position.z = 1.5;
  group.add(railR);
  const front = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 8, 20, Math.PI), metal);
  front.rotation.z = Math.PI / 2;
  front.position.set(2.65, 0.9, -1.5);
  group.add(front);
  const front2 = front.clone();
  front2.position.z = 1.5;
  group.add(front2);
  return group;
}

function createPrincess() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#f6d0b0", roughness: 0.92 });
  const dress = new THREE.MeshStandardMaterial({ color: "#f483bd", roughness: 0.9 });
  const hair = new THREE.MeshStandardMaterial({ color: "#d9b04f", roughness: 0.9 });
  const crown = new THREE.MeshStandardMaterial({ color: "#f4d15c", roughness: 0.4, metalness: 0.7 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 3.8, 14), dress);
  body.position.y = 2.2;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 18), skin);
  head.position.y = 5.15;
  head.castShadow = true;
  group.add(head);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 18), hair);
  hairBack.position.set(0, 5.2, -0.16);
  hairBack.scale.set(1.05, 1, 0.9);
  hairBack.castShadow = true;
  group.add(hairBack);
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 10), crown);
  crownBand.position.y = 5.92;
  group.add(crownBand);
  [-0.28, 0, 0.28].forEach((x) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), crown);
    spike.position.set(x, 6.16, 0);
    group.add(spike);
  });
  addLimb(group, skin, new THREE.Vector3(-1.05, 3.45, 0), Math.PI / 14, 1.9, true);
  addLimb(group, skin, new THREE.Vector3(1.05, 3.45, 0), -Math.PI / 14, 1.9, true);
  addLimb(group, new THREE.MeshStandardMaterial({ color: "#f7c2dd", roughness: 0.95 }), new THREE.Vector3(-0.46, 0.72, 0), 0, 2.2, false);
  addLimb(group, new THREE.MeshStandardMaterial({ color: "#f7c2dd", roughness: 0.95 }), new THREE.Vector3(0.46, 0.72, 0), 0, 2.2, false);
  group.position.y = 0.2;
  group.userData.body = body;
  group.userData.arms = group.children.filter((child) => child.userData.limbType === "arm");
  group.userData.legs = group.children.filter((child) => child.userData.limbType === "leg");
  return group;
}

function createChristoph() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#efc59e", roughness: 0.92 });
  const tunic = new THREE.MeshStandardMaterial({ color: "#4472b1", roughness: 0.88 });
  const fur = new THREE.MeshStandardMaterial({ color: "#6b4d36", roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 4, 14), tunic);
  body.position.y = 2.25;
  body.castShadow = true;
  group.add(body);
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.9, 1.8, 14), fur);
  vest.position.y = 3.25;
  group.add(vest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 18, 18), skin);
  head.position.y = 5.3;
  head.castShadow = true;
  group.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#7a4d26", roughness: 0.95 }));
  hair.position.set(0, 5.62, 0);
  group.add(hair);
  addLimb(group, skin, new THREE.Vector3(-1.12, 3.55, 0), Math.PI / 10, 2.05, true);
  addLimb(group, skin, new THREE.Vector3(1.12, 3.55, 0), -Math.PI / 10, 2.05, true);
  addLimb(group, new THREE.MeshStandardMaterial({ color: "#3c5f98", roughness: 0.94 }), new THREE.Vector3(-0.5, 0.82, 0), 0, 2.25, false);
  addLimb(group, new THREE.MeshStandardMaterial({ color: "#3c5f98", roughness: 0.94 }), new THREE.Vector3(0.5, 0.82, 0), 0, 2.25, false);
  group.userData.body = body;
  group.userData.arms = group.children.filter((child) => child.userData.limbType === "arm");
  group.userData.legs = group.children.filter((child) => child.userData.limbType === "leg");
  return group;
}

function createSven() {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: "#8b5a37", roughness: 0.95 });
  const antler = new THREE.MeshStandardMaterial({ color: "#ddcaa5", roughness: 0.92 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 2.8, 8, 18), fur);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 2.8, 0);
  body.castShadow = true;
  group.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 1.5, 10), fur);
  neck.position.set(1.8, 3.6, 0);
  neck.rotation.z = -Math.PI / 5;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.05, 0.88), fur);
  head.position.set(2.65, 4.2, 0);
  head.castShadow = true;
  group.add(head);
  const antlerL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.1, 6), antler);
  antlerL.position.set(2.45, 5.35, 0.32);
  antlerL.rotation.z = -Math.PI / 6;
  group.add(antlerL);
  const antlerR = antlerL.clone();
  antlerR.position.z = -0.32;
  group.add(antlerR);
  addAnimalLeg(group, fur, -1.2, -0.55, 0.15, 2.5);
  addAnimalLeg(group, fur, -0.2, 0.55, 0.08, 2.5);
  addAnimalLeg(group, fur, 1, -0.55, -0.05, 2.5);
  addAnimalLeg(group, fur, 2, 0.55, 0.16, 2.5);
  group.userData.body = body;
  group.userData.legs = group.children.filter((child) => child.userData.animalLeg);
  return group;
}

function createUnicorn() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: "#fff8fb", roughness: 0.9 });
  const maneMat = new THREE.MeshStandardMaterial({ color: "#8bd9ff", roughness: 0.84, emissive: "#7cc9ff", emissiveIntensity: 0.08 });
  const hornMat = new THREE.MeshStandardMaterial({ color: "#f1d469", roughness: 0.3, metalness: 0.5 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.05, 2.25, 8, 18), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 2.2, 0);
  body.castShadow = true;
  group.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.5, 10), bodyMat);
  neck.position.set(1.55, 3.05, 0);
  neck.rotation.z = -Math.PI / 7;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 0.8), bodyMat);
  head.position.set(2.15, 3.7, 0);
  head.castShadow = true;
  group.add(head);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.95, 8), hornMat);
  horn.position.set(2.22, 4.45, 0);
  horn.rotation.z = -Math.PI / 2.8;
  group.add(horn);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.7, 0.3), maneMat);
  mane.position.set(1.3, 3.7, -0.42);
  mane.rotation.z = -Math.PI / 7;
  group.add(mane);
  addAnimalLeg(group, bodyMat, -1.1, -0.5, 0.2);
  addAnimalLeg(group, bodyMat, -0.25, 0.5, 0.08);
  addAnimalLeg(group, bodyMat, 0.8, -0.45, -0.05);
  addAnimalLeg(group, bodyMat, 1.45, 0.45, 0.18);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.45, 8), maneMat);
  tail.position.set(-2.3, 2.55, -0.1);
  tail.rotation.z = Math.PI / 3.8;
  group.add(tail);
  group.scale.setScalar(0.95);
  group.userData.body = body;
  group.userData.tail = tail;
  group.userData.legs = group.children.filter((child) => child.userData.animalLeg);
  return group;
}

function createDragon() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: "#6ed28e", roughness: 0.88 });
  const wingMat = new THREE.MeshStandardMaterial({ color: "#b6f0c6", roughness: 0.8, side: THREE.DoubleSide });
  const hornMat = new THREE.MeshStandardMaterial({ color: "#d7ef9a", roughness: 0.66 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 2.8, 8, 18), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 2.5, 0);
  body.castShadow = true;
  group.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.7, 10), bodyMat);
  neck.position.set(1.9, 3.4, 0);
  neck.rotation.z = -Math.PI / 5;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 1), bodyMat);
  head.position.set(2.8, 4.05, 0);
  head.castShadow = true;
  group.add(head);
  const wingL = createWing(wingMat);
  wingL.position.set(-0.4, 3.6, 1.15);
  group.add(wingL);
  const wingR = createWing(wingMat);
  wingR.position.set(-0.4, 3.6, -1.15);
  wingR.scale.z = -1;
  group.add(wingR);
  addAnimalLeg(group, bodyMat, -0.9, -0.62, 0.2, 2.2);
  addAnimalLeg(group, bodyMat, 0.15, 0.62, 0.12, 2.2);
  addAnimalLeg(group, bodyMat, 1.25, -0.65, -0.06, 2.2);
  addAnimalLeg(group, bodyMat, 2.15, 0.62, 0.16, 2.2);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.36, 3.8, 10), bodyMat);
  tail.position.set(-2.8, 2.6, 0);
  tail.rotation.z = Math.PI / 2.8;
  group.add(tail);
  for (let index = 0; index < 4; index += 1) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 6), hornMat);
    spike.position.set(-1.4 + index * 1.2, 4.15 + index * 0.1, 0);
    group.add(spike);
  }
  group.scale.setScalar(0.96);
  group.userData.body = body;
  group.userData.tail = tail;
  group.userData.wings = [wingL, wingR];
  group.userData.legs = group.children.filter((child) => child.userData.animalLeg);
  return group;
}

function createGiantHans() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#efc59e", roughness: 0.92 });
  const suit = new THREE.MeshStandardMaterial({ color: "#5d1f7f", roughness: 0.86 });
  const potion = new THREE.MeshStandardMaterial({ color: "#6cff9f", emissive: "#57ff89", emissiveIntensity: 0.18, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 9.2, 14), suit);
  body.position.y = 5;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.65, 18, 18), skin);
  head.position.y = 11.3;
  head.castShadow = true;
  group.add(head);
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.2, 2.2), suit);
  shoulders.position.y = 8.8;
  group.add(shoulders);
  addLimb(group, skin, new THREE.Vector3(-2.7, 8.1, 0), Math.PI / 7, 4.6, true);
  addLimb(group, skin, new THREE.Vector3(2.7, 8.1, 0), -Math.PI / 7, 4.6, true);
  addLimb(group, suit, new THREE.Vector3(-0.95, 1.9, 0), 0, 5.2, false);
  addLimb(group, suit, new THREE.Vector3(0.95, 1.9, 0), 0, 5.2, false);
  const potionOrb = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 12), potion);
  potionOrb.position.set(0, 9.4, 1.6);
  group.add(potionOrb);
  group.userData.body = body;
  group.userData.arms = group.children.filter((child) => child.userData.limbType === "arm");
  group.userData.legs = group.children.filter((child) => child.userData.limbType === "leg");
  return group;
}

function createWing(material) {
  const wing = new THREE.Group();
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.8, 6), new THREE.MeshStandardMaterial({ color: "#5fb67c", roughness: 0.9 }));
  bone.rotation.z = Math.PI / 4;
  bone.position.set(0.4, 0.4, 0);
  wing.add(bone);
  const membrane = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.7, 3, 1, true), material);
  membrane.rotation.z = -Math.PI / 2;
  membrane.rotation.y = Math.PI / 2;
  membrane.position.set(0.9, -0.25, 0);
  membrane.castShadow = true;
  wing.add(membrane);
  return wing;
}

function addLimb(group, material, position, rotationZ, length, isArm) {
  const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, length, 8), material);
  limb.position.copy(position);
  limb.rotation.z = rotationZ;
  limb.castShadow = true;
  limb.userData.limbType = isArm ? "arm" : "leg";
  group.add(limb);
}

function addAnimalLeg(group, material, x, z, rotationZ, length) {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, length == null ? 2.05 : length, 8), material);
  leg.position.set(x, 1.1, z);
  leg.rotation.z = rotationZ;
  leg.castShadow = true;
  leg.userData.animalLeg = true;
  group.add(leg);
}

function animatePrincess(group, elapsed, moving, mounted) {
  const body = group.userData.body;
  const arms = group.userData.arms;
  const legs = group.userData.legs;
  const stride = moving ? Math.sin(elapsed * 10) * 0.42 : 0;
  body.rotation.z = mounted ? -0.12 : moving ? Math.sin(elapsed * 10) * 0.03 : 0;
  if (arms.length >= 2) {
    arms[0].rotation.x = mounted ? -0.95 : stride;
    arms[1].rotation.x = mounted ? -0.95 : -stride;
  }
  if (legs.length >= 2) {
    legs[0].rotation.x = mounted ? 1.2 : -stride;
    legs[1].rotation.x = mounted ? 1.2 : stride;
  }
}

function animateChristoph(group, elapsed, moving) {
  animateHumanoid(group, elapsed, moving, 0.36);
}

function animateSven(group, elapsed, moving) {
  const body = group.userData.body;
  const legs = group.userData.legs;
  body.position.y = 2.8 + Math.sin(elapsed * 4.8) * (moving ? 0.16 : 0.06);
  for (let index = 0; index < legs.length; index += 1) {
    legs[index].rotation.x = Math.sin(elapsed * 7.5 + index) * (moving ? 0.26 : 0.08);
  }
}

function animateUnicorn(group, elapsed, moving, flying) {
  const body = group.userData.body;
  const tail = group.userData.tail;
  const legs = group.userData.legs;
  body.position.y = 2.2 + Math.sin(elapsed * 5.2) * (flying ? 0.28 : moving ? 0.12 : 0.06);
  tail.rotation.x = Math.sin(elapsed * 5) * 0.25;
  for (let index = 0; index < legs.length; index += 1) {
    legs[index].rotation.x = flying ? 1.25 : Math.sin(elapsed * 8 + index) * (moving ? 0.28 : 0.1);
  }
}

function animateDragon(group, elapsed, moving) {
  const body = group.userData.body;
  const tail = group.userData.tail;
  const wings = group.userData.wings;
  const legs = group.userData.legs;
  body.position.y = 2.5 + Math.sin(elapsed * 4.6) * (moving ? 0.16 : 0.08);
  tail.rotation.x = Math.sin(elapsed * 5.2) * 0.24;
  wings[0].rotation.y = Math.sin(elapsed * 7.2) * 0.18;
  wings[1].rotation.y = -Math.sin(elapsed * 7.2) * 0.18;
  for (let index = 0; index < legs.length; index += 1) {
    legs[index].rotation.x = Math.sin(elapsed * 7.6 + index * 0.8) * (moving ? 0.24 : 0.08);
  }
}

function animateGiantHans(group, elapsed, moving) {
  animateHumanoid(group, elapsed, moving, 0.24);
  group.userData.body.rotation.z += moving ? Math.sin(elapsed * 6.4) * 0.01 : 0;
}

function animateHumanoid(group, elapsed, moving, strideScale) {
  const body = group.userData.body;
  const arms = group.userData.arms;
  const legs = group.userData.legs;
  const stride = moving ? Math.sin(elapsed * 8.5) * strideScale : 0;
  body.rotation.z = moving ? Math.sin(elapsed * 8.5) * 0.02 : 0;
  if (arms.length >= 2) {
    arms[0].rotation.x = stride;
    arms[1].rotation.x = -stride;
  }
  if (legs.length >= 2) {
    legs[0].rotation.x = -stride;
    legs[1].rotation.x = stride;
  }
}

function posePrincessSad(group) {
  const body = group.userData.body;
  const arms = group.userData.arms;
  const legs = group.userData.legs;
  body.rotation.z = 0.26;
  if (arms.length >= 2) {
    arms[0].rotation.x = -1.1;
    arms[1].rotation.x = -0.7;
    arms[0].rotation.z = -0.35;
    arms[1].rotation.z = 0.18;
  }
  if (legs.length >= 2) {
    legs[0].rotation.x = 1.28;
    legs[1].rotation.x = 1.1;
  }
}

function resetPrincessPose(group) {
  const body = group.userData.body;
  const arms = group.userData.arms;
  const legs = group.userData.legs;
  body.rotation.z = 0;
  if (arms.length >= 2) {
    arms[0].rotation.x = 0;
    arms[1].rotation.x = 0;
    arms[0].rotation.z = Math.PI / 14;
    arms[1].rotation.z = -Math.PI / 14;
  }
  if (legs.length >= 2) {
    legs[0].rotation.x = 0;
    legs[1].rotation.x = 0;
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
