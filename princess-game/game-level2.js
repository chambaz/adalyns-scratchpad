const canvas = document.getElementById("game");
const screenFx = document.getElementById("screen-fx");
const adventure = RescueUI.mount(true);

const WORLD_SIZE = 260;
const input = new Set();
const clock = new THREE.Clock();
const pointer = new THREE.Vector2();

const state = {
  gameState: "playing",
  message: "Follow the marker to find the Moon Key.",
  messageTimer: 5,
  facing: 0,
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

const renderer = adventure.renderer();
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .96;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#b4c7e2");
scene.fog = new THREE.Fog("#b4c7e2", 80, 220);

const camera = new THREE.PerspectiveCamera(47, canvas.clientWidth / canvas.clientHeight, 0.1, 600);
camera.position.set(positions.player.x, 36, positions.player.z + 30);

const world = new THREE.Group();
scene.add(world);

const princess = RescueArt.models.princess();
const christoph = createChristoph();
const sven = createSven();
const unicorn = RescueArt.models.unicorn();
const dragon = RescueArt.models.dragon();
const giantHans = RescueArt.models.hans(true);
const sled = createSled();
const moonKey = createMoonKey();
const fireworks = createFireworksSystem();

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

const unicornCage = RescueScenery.cage(5.5, 5.6, 6.8);
unicornCage.position.set(positions.unicorn.x, 3, positions.unicorn.z);
world.add(unicornCage);

const dragonCage = RescueScenery.cage(5.6, 7.1, 7.4);
dragonCage.position.set(positions.dragon.x, 3, positions.dragon.z);
world.add(dragonCage);

const escapeGate = RescueScenery.gate(1.6);
escapeGate.position.copy(positions.exit);
world.add(escapeGate);

const blockedByScenery = (x, z) => hitsObstacle(x, z, 3.99);
const routes = RescuePlay.navigator({ left: -130, top: -130, cols: 52, rows: 52, step: 5 }, blockedByScenery);
const guard = RescuePlay.guard({ patrolSpeed: 8.7, chaseSpeed: 11.5, notice: 62, reach: 13.4, windup: .84, dashTime: .36, dashSpeed: 34, recovery: 1.16, grab: 5.8, cone: .67 }, routes);
const frostDash = RescuePlay.dash();
const warning = RescueScenery.aura(0xf68659, 13.4, .67);
const beacon = RescueScenery.beacon(0xffdf98);
const floating = RescueScenery.flakes(0, 0, 270, 270, true);
const followLight = RescueScenery.lights(scene, true);
world.add(warning.group, beacon.group, floating.dust);
buildMountainWorld();
adventure.connect({
  reset: resetLevel,
  interact: interact,
  ride: toggleUnicornRide,
  move: (key, held) => held ? input.add(key) : input.delete(key),
  clear: () => input.clear(),

});
new ResizeObserver(onResize).observe(canvas.parentElement);


window.addEventListener("resize", onResize);
document.addEventListener("keydown", onKeyDown);
document.addEventListener("keyup", onKeyUp);
window.addEventListener("pointermove", onPointerMove);

animate();

function onResize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.fov = camera.aspect < 1 ? 49 : 45;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function onPointerMove(event) {
  const bounds = canvas.getBoundingClientRect();
  pointer.x = clamp((event.clientX - bounds.left) / bounds.width - .5, -.5, .5);
  pointer.y = clamp((event.clientY - bounds.top) / bounds.height - .5, -.5, .5);
}

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  if (!adventure.keyboard(event, key)) return;
  input.add(key);
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  if (key === " ") interact();
  if (key === "f") toggleUnicornRide();
}

function onKeyUp(event) {
  input.delete(event.key.toLowerCase());
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.055);
  if (!adventure.active) return;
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
  followLight(playerAnchor.position);
  floating.tick(delta);
  updateHud(elapsed);
}

function updateStateTransitions(elapsed) {
  if (state.gameState === state.lastGameState) {
    return;
  }
  if (state.gameState === "lost") {
    effectsState.overlayMode = "defeat";
    effectsState.overlayTimer = 4.2;
    effectsState.cameraShake = .7;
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
  if (state.gameState !== "playing") adventure.show(state.gameState);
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
  const burst = frostDash.tick(delta, moving && !riding && input.has("shift"));
  const speed = riding ? 27 : (state.sledFound ? 20 : 15) * burst;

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
    princess.position.set(0, -.82, 0);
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

  if (!riding && playerAnchor.position.y < 2 && distanceXZ(playerAnchor.position, moonKey.position) < 4 && !state.keyCollected) {
    state.keyCollected = true;
    moonKey.visible = false;
    setMessage("The Moon Key is yours. Now hurry to the mountain prison.", 3.2);
  }

  if (
    state.unicornFreed &&
    state.dragonFreed &&
    !riding && playerAnchor.position.y < 2 &&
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
  RescueArt.animateUnicorn(unicorn, elapsed, state.unicornFreed || state.ridingUnicorn, state.ridingUnicorn);
  RescueArt.animateDragon(dragon, elapsed, state.dragonFreed);
}

function updateHans(delta, elapsed) {
  if (state.gameState !== "playing") {
    warning.group.visible = false;
    return;
  }

  const patrolTarget = state.keyCollected ? positions.unicorn : positions.sled;
  const rescues = Number(state.unicornFreed) + Number(state.dragonFreed);
  const grounded = !state.ridingUnicorn && playerAnchor.position.y < 2.5;
  const caught = guard.update(delta, hansAnchor.position, playerAnchor.position, patrolTarget, rescues, grounded,
    (x, z) => moveEnemyWithCollisions({x, z}, 3.75));

  giantHans.rotation.y = guard.facing;
  animateGiantHans(giantHans, elapsed, guard.moving);
  giantHans.userData.body.rotation.x = guard.phase === "lunge" ? .21 : guard.phase === "windup" ? -.13 : 0;
  warning.group.visible = guard.red;
  warning.group.position.set(hansAnchor.position.x, .10, hansAnchor.position.z);
  warning.group.rotation.y = guard.facing;
  warning.group.scale.setScalar(guard.phase === "lunge" ? .48 : 1);
  warning.mesh.material.opacity = guard.phase === "lunge" ? .58 : .28 + (.84 - guard.timer) * .26;
  if (caught) {
    state.gameState = "lost";
    state.message = "Giant Hans caught Adalyn.";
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
    const flash = 0.72 + Math.abs(Math.sin(elapsed * 2.1)) * 0.28;
    screenFx.style.opacity = String(flash);
    screenFx.style.background = `radial-gradient(circle at center, rgba(255,0,24,${0.18 + flash * 0.2}), rgba(70,0,0,${0.55 + flash * 0.18}), rgba(0,0,0,0.94))`;
    effectsState.cameraShake = .7;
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
    31 + flightLift + (Math.random() - 0.5) * shake * 0.8,
    playerAnchor.position.z + 22 + swayZ + flightLift * 0.4 + (Math.random() - 0.5) * shake
  );
  camera.position.lerp(target, 1 - Math.exp(-delta * 3.2));
  const lookTarget = playerAnchor.position.clone();
  lookTarget.y = state.ridingUnicorn ? 8 : 3.1;
  lookTarget.z -= 4.2;
  camera.lookAt(lookTarget);
}

function interact() {
  if (state.gameState !== "playing") return;
  if (playerAnchor.position.y > 2 || state.ridingUnicorn) {
    setMessage("Land before interacting.", 2);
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
  if (state.ridingUnicorn && hitsObstacle(playerAnchor.position.x, playerAnchor.position.z, 2.4)) {
    setMessage("Fly over clear ground before landing.", 2.2);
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
  guard.reset(Math.PI);
  frostDash.reset();
  warning.group.visible = false;
  giantHans.userData.body.rotation.x = 0;
  state.gameState = "playing";
  state.message = "Follow the marker to find the Moon Key.";
  state.messageTimer = 5;
  state.facing = 0;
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
  camera.position.set(playerAnchor.position.x, 32, playerAnchor.position.z + 23);
  resetFireworks();
  screenFx.style.opacity = "0";
}

function updateHud(elapsed) {
  const objective = !state.keyCollected ? {label: "Moon Key", position: moonKey.position} :
    !state.unicornFreed ? {label: "Unicorn", position: unicornAnchor.position} :
    !state.dragonFreed ? {label: "Dragon", position: dragonAnchor.position} :
    {label: "Castle Gate", position: escapeGate.position};
  beacon.group.visible = state.gameState === "playing";
  beacon.group.position.set(objective.position.x, .10, objective.position.z);
  beacon.ring.material.opacity = .56 + Math.sin(elapsed * 3.8) * .19;
  beacon.shard.position.y = 5.7 + Math.sin(elapsed * 2.7) * .32;
  beacon.shard.rotation.y = elapsed * 1.65;
  camera.updateMatrixWorld();
  adventure.update(state, objective, playerAnchor.position, camera, guard.red, frostDash.charge);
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

function buildMountainWorld() {
  RescueScenery.mountains(world, WORLD_SIZE);
  RescueScenery.trail(world, [[-117,100],[-112,89],[-102,82],[-94,75],[-86,60],[-72,45],[-56,36],
    [-35,29],[-12,13],[6,-8],[22,-18],[43,-34],[70,-36],[78,-45]], 3.1, true);
  RescueScenery.trail(world, [[72,-36],[63,-44],[33,-54],[9,-58],[-20,-70],[-46,-68],[-84,-76]], 2.7, true);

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
    const mountain = RescueScenery.peak(seed[2]);
    mountain.position.set(seed[0], 0, seed[1]);
    world.add(mountain);
    obstacles.push({ x: seed[0], z: seed[1], radius: seed[2] + 3 });
  }

  const pineSeeds = [
    [-84, 46], [-92, 32], [-70, 30], [-28, 44], [-6, 64], [8, 76], [26, 72], [44, 50], [58, 28],
    [88, 8], [98, -18], [86, -54], [52, -70], [26, -58], [-8, -70], [-36, -52], [-74, -40], [-96, -20]
  ];

  for (let index = 0; index < pineSeeds.length; index += 1) {
    const [x, z] = pineSeeds[index];
    for (let i=0;i<3;i+=1) {
      world.add(RescueScenery.treeAt(x+i*2.8,z+i*3.2, 1.12 + Math.sin(index+i)*.22, true, index+i*.6));
    }
  }
}

function createCastle() {
  const castle = new THREE.Group();
  const {part, material, panel} = RescueArt;
  const wall = 0x9baacb, stone = 0x7583a4, trim = 0xc2d7e8, roof = 0x8d83ba;
  part(castle, "square", stone, 0, 1.2, 0, 31, 2.4, 21);
  part(castle, "square", wall, 0, 8.4, 0, 27, 15.1, 17.2);
  part(castle, "square", trim, 0, 14.75, 0, 28.1, .61, 18.1);
  part(castle, "square", trim, 0, 16.4, 0, 28.4, .66, 18.15);
  part(castle, "square", wall, 0, 20.6, -1.2, 10, 12.3, 11);
  part(castle, "spike", roof, 0, 30.15, -1.2, 8.1, 12.1, 8.3);
  part(castle, "spike", trim, -.51, 31.98, -1.1, 5.5, 8.2, 5.6);
  part(castle, "gem", 0xf1c9b4, -.5, 36.8, -1.1, .51, 1.3, .51);
  for (const x of [-12.4,12.4]) {
    for (const z of [-7.4,7.4]) {
      const rise = z < 0 ? 2.8 : 0;
      part(castle, "cylinder", stone, x, 1.3, z, 4.24, 2.6, 4.24);
      part(castle, "taper", wall, x, 10.75, z, 3.85, 20.8, 3.85);
      part(castle, "cylinder", trim, x, 19.8 + rise*.3, z, 2.52, .80, 2.58);
      part(castle, "spike", roof, x, 23.5 + rise*.45, z, 3.18, 7.7 + rise, 3.18);
      part(castle, "spike", trim, x-.24, 25.6 + rise, z+.13, 1.86, 4.6, 1.87);
      part(castle, "gem", 0xf1c9b4, x-.24, 28.6 + rise, z+.13, .27, .86, .27);
      const pane = part(castle, "gem", 0xffd4a6, x, 13.1, z+2.72, .43, 1.5, .18);
      pane.material = material(0xffd4a6,.57);
    }
    for (let i = 0; i < 7; i += 1) {
      part(castle, "square", trim, x*.9, 3.23+i*1.17, 8.65, 2.3, .14, .43);
    }
  }
  for (const x of [-7,-3.6,3.6,7]) {
    const window = part(castle, "gem", 0xffdfb2, x, 11.1, 8.67, .66, 1.61, .19);
    window.material = material(0xffdfb2,.67);
  }
  part(castle, "square", 0x4e506d, 0, 3.73, 8.71, 4.96, 7.02, .4);
  part(castle, "facet", 0x4e506d, 0, 6.9, 8.78, 2.54, 2.39, .29);
  part(castle, "square", trim, 0, 7.96, 8.98, 5.49, .32, .41);
  panel(castle,[[-.55,37,.0],[-.55,35.45,.0],[1.97,36.0,.16],[3.29,36.87,.35]],
    [0,1,2,0,2,3],0xd083b0);
  return castle;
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
  group.userData.cape.rotation.x = moving ? .33 + Math.sin(elapsed * 9) * .11 : .08;
  group.userData.braid.rotation.z = moving ? Math.sin(elapsed * 9) * .09 : 0;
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
  body.rotation.set(0, 0, 0);
  if (arms.length >= 2) {
    arms[0].rotation.x = 0;
    arms[1].rotation.x = 0;
    arms[0].rotation.z = .16;
    arms[1].rotation.z = -.16;
  }
  if (legs.length >= 2) {
    legs[0].rotation.x = 0;
    legs[1].rotation.x = 0;
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
