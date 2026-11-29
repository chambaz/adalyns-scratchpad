const canvas = document.getElementById("game");
const screenFx = document.getElementById("screen-fx");
const adventure = RescueUI.mount(false);

const TILE = 6;
const MAP = [
  "##############################",
  "#..........#....k...........#",
  "#..fff.....#..~~~~..fff.....#",
  "#..f.f........~~~~...f......#",
  "#..fff..######~~~~####..#####",
  "#.......#....#....#..#......#",
  "#..~~~..#....#....#..#..t...#",
  "#..~~~..#....#....#..#......#",
  "#.......#....#....#..####.###",
  "#...t...#....#....#.........#",
  "######.##....######..u..d...#",
  "#....#......................#",
  "#....#....t...........~~~...#",
  "#....##########..#########..#",
  "#...............h...........#",
  "#..s.....................e..#",
  "##############################"
];

const WORLD_WIDTH = MAP[0].length * TILE;
const WORLD_DEPTH = MAP.length * TILE;
const input = new Set();
const clock = new THREE.Clock();
const pointer = new THREE.Vector2();
const audioState = createAudioSystem();
const effectsState = {
  overlayMode: "none",
  overlayTimer: 0,
  overlayStrength: 0,
  fireworksStarted: false,
  defeatTriggered: false,
  cameraShake: 0
};

const state = {
  keyCollected: false,
  unicornFreed: false,
  dragonFreed: false,
  gameState: "playing",
  message: "Follow the marker to find the Moon Key.",
  messageTimer: 5,
  princessFacing: 0,
  lastGameState: "playing",
  ridingUnicorn: false,
  flightHeight: 0
};

function forestPosition(marker) {
  const row = MAP.findIndex((line) => line.includes(marker));
  const col = MAP[row].indexOf(marker);
  return new THREE.Vector3((col + .5) * TILE, 0, (row + .5) * TILE);
}

const initialSpawns = {
  player: forestPosition("s"),
  hans: forestPosition("h"),
  unicorn: forestPosition("u"),
  dragon: forestPosition("d"),
};

let patrolIndex = 0;
const patrolPoints = [
  initialSpawns.hans,
  forestPosition("e"),
  new THREE.Vector3(27.5 * TILE, 0, 11.5 * TILE),
  new THREE.Vector3(20.5 * TILE, 0, 11.5 * TILE),
];

const renderer = adventure.renderer();
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#768daa");
scene.fog = new THREE.Fog("#768daa", 51, 145);

const camera = new THREE.PerspectiveCamera(47, canvas.clientWidth / canvas.clientHeight, 0.1, 500);
camera.position.set(initialSpawns.player.x, 36, initialSpawns.player.z + 22);

const world = new THREE.Group();
scene.add(world);

const princess = RescueArt.models.princess();
const hans = RescueArt.models.hans(false);
const unicorn = RescueArt.models.unicorn();
const dragon = RescueArt.models.dragon();
const moonKey = createMoonKey();
const moonGate = RescueScenery.gate(1);
const fireworks = createFireworksSystem();
const defeatJail = createDefeatJailScene();

const playerAnchor = new THREE.Object3D();
playerAnchor.position.copy(initialSpawns.player);
playerAnchor.add(princess);
world.add(playerAnchor);

const hansAnchor = new THREE.Object3D();
hansAnchor.position.copy(initialSpawns.hans);
hansAnchor.add(hans);
world.add(hansAnchor);

const unicornAnchor = new THREE.Object3D();
unicornAnchor.position.copy(initialSpawns.unicorn);
unicornAnchor.add(unicorn);
world.add(unicornAnchor);

const dragonAnchor = new THREE.Object3D();
dragonAnchor.position.copy(initialSpawns.dragon);
dragonAnchor.add(dragon);
world.add(dragonAnchor);

moonKey.position.copy(forestPosition("k")).setY(3.2);
world.add(moonKey);

moonGate.position.copy(forestPosition("e"));
world.add(moonGate);
world.add(fireworks.points);
world.add(defeatJail);

const blockedByScenery = (x, z) => hitsBlockingTile(x, z, 1.54);
const routes = RescuePlay.navigator({ left: 0, top: 0, cols: MAP[0].length, rows: MAP.length, step: TILE }, blockedByScenery);
const guard = RescuePlay.guard({ patrolSpeed: 8.5, chaseSpeed: 11.2, notice: 37, reach: 9.7, windup: .75, dashTime: .29, dashSpeed: 28, recovery: .95, grab: 2.95, cone: .64 }, routes);
const frostDash = RescuePlay.dash();
const warning = RescueScenery.aura(0xf68659, 9.7, .64);
const beacon = RescueScenery.beacon(0xffdf98);
const floating = RescueScenery.flakes(WORLD_WIDTH / 2, WORLD_DEPTH / 2, WORLD_WIDTH + 8, WORLD_DEPTH + 8, false);
const followLight = RescueScenery.lights(scene, false);
world.add(warning.group, beacon.group, floating.dust);
buildWorld();
adventure.connect({
  reset: resetGame,
  interact: interactAtCages,
  ride: toggleUnicornRide,
  move: (key, held) => held ? input.add(key) : input.delete(key),
  clear: () => input.clear(),
  start: () => audioState.unlock(),
});
new ResizeObserver(onResize).observe(canvas.parentElement);


window.addEventListener("resize", onResize);
window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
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
  audioState.unlock();
  input.add(key);
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  if (key === " ") interactAtCages();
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
  updateStateTransitions();
  animateEnvironment(elapsed);
  updateOverlay(delta, elapsed);

  if (state.gameState === "playing") {
    if (state.messageTimer > 0) {
      state.messageTimer = Math.max(0, state.messageTimer - delta);
      if (state.messageTimer === 0) {
        state.message = "";
      }
    }

    updatePlayer(delta, elapsed);
    updateHans(delta, elapsed);
    updateCompanions(elapsed);
    if (state.gameState === "playing") checkGoalTriggers();
  } else {
    updateCompanions(elapsed);
  }

  updateCamera(delta);
  followLight(playerAnchor.position);
  floating.tick(delta);
  updateHud(elapsed);
}

function updateStateTransitions() {
  if (state.gameState === state.lastGameState) {
    return;
  }

  if (state.gameState === "lost") {
    triggerDefeatSequence();
  }

  if (state.gameState === "won") {
    triggerVictorySequence();
  }

  state.lastGameState = state.gameState;
  if (state.gameState !== "playing") adventure.show(state.gameState);
}

function updatePlayer(delta, elapsed) {
  let moveX = 0;
  let moveZ = 0;

  if (input.has("arrowleft") || input.has("a")) moveX -= 1;
  if (input.has("arrowright") || input.has("d")) moveX += 1;
  if (input.has("arrowup") || input.has("w")) moveZ -= 1;
  if (input.has("arrowdown") || input.has("s")) moveZ += 1;

  const moving = moveX !== 0 || moveZ !== 0;
  const flying = state.ridingUnicorn;
  const burst = frostDash.tick(delta, moving && !flying && input.has("shift"));

  if (moving) {
    const length = Math.hypot(moveX, moveZ);
    moveX /= length;
    moveZ /= length;

    const speed = flying ? 24 : 16 * burst;
    const nextPosition = playerAnchor.position.clone();
    nextPosition.x += moveX * speed * delta;
    nextPosition.z += moveZ * speed * delta;

    if (flying) {
      playerAnchor.position.x = clamp(nextPosition.x, TILE, WORLD_WIDTH - TILE);
      playerAnchor.position.z = clamp(nextPosition.z, TILE, WORLD_DEPTH - TILE);
    } else {
      moveWithCollision(playerAnchor, nextPosition, 1.25);
    }

    const targetYaw = Math.atan2(moveX, moveZ);
    state.princessFacing = rotateToward(state.princessFacing, targetYaw, delta * 10);
  }

  const targetHeight = flying ? 9.5 + Math.sin(elapsed * 3.5) * 0.5 : 0;
  state.flightHeight += (targetHeight - state.flightHeight) * Math.min(1, delta * 4);
  playerAnchor.position.y = state.flightHeight;

  if (flying) {
    princess.position.set(0, -.83, 0);
    princess.rotation.x = -0.22;
    unicornAnchor.position.set(playerAnchor.position.x, playerAnchor.position.y - 2.2, playerAnchor.position.z);
    unicornAnchor.rotation.y = state.princessFacing;
  } else {
    princess.position.set(0, 0.2, 0);
    princess.rotation.x = 0;
  }

  princess.rotation.y = state.princessFacing;
  animatePrincess(princess, elapsed, moving, flying);

  const tile = tileAtWorld(playerAnchor.position.x, playerAnchor.position.z);
  const currentCell = MAP[tile.row] && MAP[tile.row][tile.col];
  if (currentCell === "k" && !state.keyCollected && !flying && playerAnchor.position.y < 2) {
    state.keyCollected = true;
    moonKey.visible = false;
    setMessage("Princess Adalyn found the Moon Key.", 3);
    audioState.playKeyFanfare();
  }
}

function updateHans(delta, elapsed) {
  if (state.gameState !== "playing") {
    warning.group.visible = false;
    return;
  }

  const patrolTarget = patrolPoints[patrolIndex];
  if (RescuePlay.distance(hansAnchor.position, patrolTarget) < 1.2) {
    patrolIndex = (patrolIndex + 1) % patrolPoints.length;
  }
  const rescues = Number(state.unicornFreed) + Number(state.dragonFreed);
  const grounded = !state.ridingUnicorn && playerAnchor.position.y < 2.5;
  const caught = guard.update(delta, hansAnchor.position, playerAnchor.position, patrolTarget, rescues, grounded,
    (x, z) => moveWithCollision(hansAnchor, {x, z}, 1.3));

  hans.rotation.y = guard.facing;
  animateHans(hans, elapsed, guard.moving);
  hans.userData.body.rotation.x = guard.phase === "lunge" ? .21 : guard.phase === "windup" ? -.13 : 0;
  warning.group.visible = guard.red;
  warning.group.position.set(hansAnchor.position.x, .10, hansAnchor.position.z);
  warning.group.rotation.y = guard.facing;
  warning.group.scale.setScalar(guard.phase === "lunge" ? .48 : 1);
  warning.mesh.material.opacity = guard.phase === "lunge" ? .58 : .28 + (.84 - guard.timer) * .26;
  if (caught) {
    state.gameState = "lost";
    state.message = "Prince Hans caught Adalyn.";
  }
}

function updateCompanions(elapsed) {
  updateFollower(unicornAnchor, -4.4, -3.2, elapsed, state.unicornFreed && !state.ridingUnicorn, 0.95);
  updateFollower(dragonAnchor, 4.2, -4.2, elapsed, state.dragonFreed, 1.1);

  RescueArt.animateUnicorn(unicorn, elapsed, state.unicornFreed || state.ridingUnicorn, state.ridingUnicorn);
  RescueArt.animateDragon(dragon, elapsed, state.dragonFreed);
}

function updateFollower(anchor, offsetX, offsetZ, elapsed, enabled, hoverAmount) {
  if (!enabled) {
    return;
  }

  const forward = new THREE.Vector3(Math.sin(state.princessFacing), 0, Math.cos(state.princessFacing));
  const side = new THREE.Vector3(Math.cos(state.princessFacing), 0, -Math.sin(state.princessFacing));
  const target = playerAnchor.position.clone()
    .add(forward.multiplyScalar(offsetZ))
    .add(side.multiplyScalar(offsetX));

  anchor.position.lerp(target, 0.08);
  anchor.position.y = Math.sin(elapsed * 3.2 + hoverAmount) * 0.18;
  anchor.rotation.y = rotateToward(anchor.rotation.y, state.princessFacing, 0.14);
}

function checkGoalTriggers() {
  if (state.unicornFreed && state.dragonFreed && playerAnchor.position.distanceTo(moonGate.position) < 4.5) {
    state.gameState = "won";
    state.message = "Princess Adalyn escaped with her unicorn and dragon!";
  }
}

function updateCamera(delta) {
  const swayX = pointer.x * 5;
  const swayZ = pointer.y * 4;
  const flightBoost = state.ridingUnicorn ? 8 : 0;
  const target = new THREE.Vector3(playerAnchor.position.x + swayX, 27 + flightBoost, playerAnchor.position.z + 19 + swayZ + flightBoost * 0.4);
  if (effectsState.overlayMode === "defeat" || effectsState.overlayMode === "steady-defeat") {
    target.x += (Math.random() - 0.5) * effectsState.cameraShake;
    target.y += (Math.random() - 0.5) * effectsState.cameraShake * 0.7;
    target.z += (Math.random() - 0.5) * effectsState.cameraShake;
  }
  camera.position.lerp(target, 1 - Math.exp(-delta * 3.6));

  const lookAtTarget = playerAnchor.position.clone();
  lookAtTarget.y = state.ridingUnicorn ? 8 : 2.6;
  lookAtTarget.z -= 3.9;
  lookAtTarget.x += swayX * 0.4;
  lookAtTarget.z += swayZ * 0.2;
  camera.lookAt(lookAtTarget);
}

function animateEnvironment(elapsed) {
  moonKey.rotation.y = elapsed * 1.2;
  moonKey.position.y = 3.2 + Math.sin(elapsed * 2.4) * 0.35;

  const aura = moonGate.userData.aura;
  if (aura) {
    const pulse = 1 + Math.sin(elapsed * 2.4) * 0.08;
    aura.scale.setScalar(pulse);
    aura.material.opacity = 0.33 + Math.sin(elapsed * 2.2) * 0.08;
  }

  const waterTiles = world.userData.waterTiles;
  for (let index = 0; index < waterTiles.length; index += 1) {
    const water = waterTiles[index];
    water.material.emissiveIntensity = 0.23 + Math.sin(elapsed * 1.8 + index * .41) * 0.045;
  }

  updateFireworks(elapsed);
}

function interactAtCages() {
  if (state.gameState !== "playing") return;
  if (playerAnchor.position.y > 2 || state.ridingUnicorn) {
    setMessage("Land beside a cage to open it.", 2);
    return;
  }
  if (!state.keyCollected) {
    setMessage("Find the Moon Key before opening the cages.", 2.5);
    return;
  }
  tryRescue("unicorn");
  tryRescue("dragon");
}

function tryRescue(target) {
  if (state.gameState !== "playing") {
    return;
  }

  const anchor = target === "unicorn" ? unicornAnchor : dragonAnchor;
  const alreadyFreed = target === "unicorn" ? state.unicornFreed : state.dragonFreed;
  if (alreadyFreed || playerAnchor.position.distanceTo(anchor.position) > 6.3) {
    return;
  }

  anchor.userData.cage.visible = false;
  if (target === "unicorn") {
    state.unicornFreed = true;
    setMessage("The unicorn is free. Press F to ride and fly.", 3.6);
    audioState.playRescueChime("high");
  } else {
    state.dragonFreed = true;
    setMessage("The dragon is free. Run for the glowing gate.", 3.2);
    audioState.playRescueChime("low");
  }
}

function toggleUnicornRide() {
  if (!state.unicornFreed || state.gameState !== "playing") {
    return;
  }
  if (state.ridingUnicorn && hitsBlockingTile(playerAnchor.position.x, playerAnchor.position.z, 1.25)) {
    setMessage("Fly over clear ground before landing.", 2.2);
    return;
  }
  state.ridingUnicorn = !state.ridingUnicorn;
  if (state.ridingUnicorn) {
    setMessage("Princess Adalyn rides the unicorn. Fly over the forest.", 3.4);
    audioState.playRideCue();
  } else {
    setMessage("Princess Adalyn lands beside the unicorn.", 2.4);
  }
}

function resetGame() {
  guard.reset(Math.PI);
  frostDash.reset();
  warning.group.visible = false;
  hans.userData.body.rotation.x = 0;
  state.keyCollected = false;
  state.unicornFreed = false;
  state.dragonFreed = false;
  state.gameState = "playing";
  state.message = "Follow the marker to find the Moon Key.";
  state.messageTimer = 5;
  state.princessFacing = 0;
  state.lastGameState = "playing";
  state.ridingUnicorn = false;
  state.flightHeight = 0;
  effectsState.overlayMode = "none";
  effectsState.overlayTimer = 0;
  effectsState.overlayStrength = 0;
  effectsState.fireworksStarted = false;
  effectsState.defeatTriggered = false;
  effectsState.cameraShake = 0;

  playerAnchor.position.copy(initialSpawns.player);
  playerAnchor.position.y = 0;
  hansAnchor.position.copy(initialSpawns.hans);
  hansAnchor.position.y = 0;
  unicornAnchor.position.copy(initialSpawns.unicorn);
  unicornAnchor.position.y = 0;
  dragonAnchor.position.copy(initialSpawns.dragon);
  dragonAnchor.position.y = 0;
  princess.rotation.y = 0;
  princess.rotation.x = 0;
  princess.position.set(0, 0.2, 0);
  resetPrincessPose(princess);
  camera.position.set(playerAnchor.position.x, 32, playerAnchor.position.z + 23);
  hans.rotation.set(0, Math.PI, 0);
  patrolIndex = 0;
  moonKey.visible = true;
  unicornAnchor.userData.cage.visible = true;
  dragonAnchor.userData.cage.visible = true;
  defeatJail.visible = false;
  resetFireworks();
  audioState.onReset();
  screenFx.style.opacity = "0";
}

function updateHud(elapsed) {
  const objective = !state.keyCollected ? {label: "Moon Key", position: moonKey.position} :
    !state.unicornFreed ? {label: "Unicorn", position: unicornAnchor.position} :
    !state.dragonFreed ? {label: "Dragon", position: dragonAnchor.position} :
    {label: "Moon Gate", position: moonGate.position};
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

function tileAtWorld(x, z) {
  return {
    col: Math.floor(x / TILE),
    row: Math.floor(z / TILE)
  };
}

function moveWithCollision(anchor, nextPosition, radius) {
  const testX = anchor.position.clone();
  testX.x = nextPosition.x;
  if (!hitsBlockingTile(testX.x, testX.z, radius)) {
    anchor.position.x = testX.x;
  }

  const testZ = anchor.position.clone();
  testZ.z = nextPosition.z;
  if (!hitsBlockingTile(testZ.x, testZ.z, radius)) {
    anchor.position.z = testZ.z;
  }
}

function hitsBlockingTile(x, z, radius) {
  const left = Math.floor((x - radius) / TILE);
  const right = Math.floor((x + radius) / TILE);
  const top = Math.floor((z - radius) / TILE);
  const bottom = Math.floor((z + radius) / TILE);

  for (let row = top; row <= bottom; row += 1) {
    for (let col = left; col <= right; col += 1) {
      const cell = MAP[row] && MAP[row][col];
      if (!cell || cell === "#" || cell === "~") {
        return true;
      }
    }
  }

  return false;
}

function rotateToward(current, target, amount) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, amount);
}

function buildWorld() {
  RescueScenery.forest(world, MAP, TILE);
  const paths = [
    [[1.6,15.1],[5,15],[11,15],[16,15],[16,13.6],[16,12.1],[19.2,12]],
    [[16,15],[21.5,15],[25,15],[26.2,14.3],[26.8,12],[26,11],[22.6,11],[20.5,11]],
    [[25.3,10.6],[25,8.7],[25,6.8],[23,6.8],[22,6.4],[22,3.35],[19,3.1],[18.5,1.8],[16.3,1]],
    [[2.6,3],[6,3],[9,3],[11,3],[12.7,2.6]],
  ];
  for (const path of paths) {
    RescueScenery.trail(world, path.map(([col,row])=>[(col+.5)*TILE,(row+.5)*TILE]), 1.65, false);
  }
  const waterTiles = [];
  world.userData.waterTiles = waterTiles;
  MAP.forEach((line, row) => {
    [...line].forEach((cell, col) => {
      if (cell !== "~") return;
      const {root, surface} = RescueScenery.water(TILE, (col + .5) * TILE, (row + .5) * TILE);
      world.add(root);
      waterTiles.push(surface);
    });
  });
  for (const [anchor, height, width, depth] of [[unicornAnchor, 5.5, 5.5, 6.4], [dragonAnchor, 5.5, 6.9, 7.3]]) {
    const cage = RescueScenery.cage(height, width, depth);
    cage.position.y = height / 2;
    anchor.userData.cage = cage;
    anchor.add(cage);
  }
}

function createCage() {
  return RescueScenery.cage(4.5, 4.9, 4.9);
}

function createFireworksSystem() {
  const burstCount = 10;
  const particlesPerBurst = 90;
  const particleCount = burstCount * particlesPerBurst;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 1.7,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geometry, material);
  points.visible = false;

  const bursts = [];
  for (let index = 0; index < burstCount; index += 1) {
    bursts.push({ active: false, start: 0, center: new THREE.Vector3(), color: new THREE.Color() });
  }

  return { points, geometry, material, positions, colors, bursts, particleCount, particlesPerBurst, lastSpawn: -10 };
}

function resetFireworks() {
  fireworks.points.visible = false;
  fireworks.material.opacity = 0;
  for (let index = 0; index < fireworks.bursts.length; index += 1) {
    fireworks.bursts[index].active = false;
  }
}

function launchFireworkBurst(elapsed) {
  const burst = fireworks.bursts.find((item) => !item.active) || fireworks.bursts[0];
  burst.active = true;
  burst.start = elapsed;
  burst.center.set(
    moonGate.position.x - 18 + Math.random() * 36,
    12 + Math.random() * 20,
    moonGate.position.z - 18 + Math.random() * 24
  );
  burst.color.setHSL(Math.random(), 0.85, 0.65);
  fireworks.points.visible = true;
  fireworks.material.opacity = 1;
  audioState.playFireworkBoom();
}

function updateFireworks(elapsed) {
  if (!effectsState.fireworksStarted) {
    fireworks.material.opacity = 0;
    return;
  }

  if (elapsed - fireworks.lastSpawn > 0.28) {
    fireworks.lastSpawn = elapsed;
    launchFireworkBurst(elapsed);
  }

  let anyActive = false;
  for (let burstIndex = 0; burstIndex < fireworks.bursts.length; burstIndex += 1) {
    const burst = fireworks.bursts[burstIndex];
    const startIndex = burstIndex * fireworks.particlesPerBurst;
    if (!burst.active) {
      for (let index = 0; index < fireworks.particlesPerBurst; index += 1) {
        const particleIndex = startIndex + index;
        fireworks.positions[particleIndex * 3 + 1] = -999;
      }
      continue;
    }

    const age = elapsed - burst.start;
    if (age > 1.8) {
      burst.active = false;
      continue;
    }

    anyActive = true;
    const progress = age / 1.8;
    for (let index = 0; index < fireworks.particlesPerBurst; index += 1) {
      const particleIndex = startIndex + index;
      const angle = (index / fireworks.particlesPerBurst) * Math.PI * 2;
      const spiral = 0.6 + (index % 8) * 0.12;
      const speed = 7 + (index % 11) * 0.78;
      const blast = speed * progress * spiral;
      const fall = progress * progress * 7.5;
      fireworks.positions[particleIndex * 3] = burst.center.x + Math.cos(angle) * blast + Math.cos(angle * 4) * 0.6;
      fireworks.positions[particleIndex * 3 + 1] = burst.center.y + Math.sin(progress * Math.PI) * 7.5 - fall + Math.sin(angle * 6) * 0.6;
      fireworks.positions[particleIndex * 3 + 2] = burst.center.z + Math.sin(angle) * blast + Math.sin(angle * 5) * 0.6;
      const sparkle = new THREE.Color().setHSL((burst.color.getHSL({}).h + (index % 6) * 0.03) % 1, 0.95, 0.7);
      fireworks.colors[particleIndex * 3] = sparkle.r;
      fireworks.colors[particleIndex * 3 + 1] = sparkle.g;
      fireworks.colors[particleIndex * 3 + 2] = sparkle.b;
    }
  }

  fireworks.geometry.attributes.position.needsUpdate = true;
  fireworks.geometry.attributes.color.needsUpdate = true;
  fireworks.material.opacity = anyActive ? 0.95 : 0;
}

function createMoonKey() {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: "#f0c962", emissive: "#d09f22", emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.7 });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.18, 16, 48), gold);
  ring.rotation.y = Math.PI / 2;
  ring.castShadow = true;
  group.add(ring);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 10), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 1.2;
  shaft.castShadow = true;
  group.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.18), gold);
  tooth1.position.set(1.9, -0.38, 0);
  tooth1.castShadow = true;
  group.add(tooth1);

  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.18), gold);
  tooth2.position.set(2.22, 0.12, 0);
  tooth2.castShadow = true;
  group.add(tooth2);

  return group;
}

function createDefeatJailScene() {
  const group = new THREE.Group();
  group.visible = false;
  group.position.set(7.5 * TILE, 0, 2.5 * TILE);

  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(6, 7.4, 0.8, 24),
    new THREE.MeshStandardMaterial({ color: "#454655", roughness: 0.96, metalness: 0.05 })
  );
  floor.position.y = 0.3;
  floor.receiveShadow = true;
  group.add(floor);

  const cage = createCage();
  cage.scale.setScalar(1.6);
  cage.position.set(0, 3.2, 0);
  group.add(cage);

  const torch = new THREE.PointLight("#b3001b", 2.8, 34, 2);
  torch.position.set(0, 10, 3);
  group.add(torch);

  group.userData.cage = cage;
  return group;
}

function animatePrincess(group, elapsed, moving, mounted) {
  const body = group.userData.body;
  const arms = group.userData.arms;
  const legs = group.userData.legs;
  group.userData.cape.rotation.x = moving ? .33 + Math.sin(elapsed * 9) * .11 : .08;
  group.userData.braid.rotation.z = moving ? Math.sin(elapsed * 9) * .09 : 0;
  const stride = moving ? Math.sin(elapsed * 10) * 0.45 : 0;
  body.rotation.z = mounted ? -0.14 : moving ? Math.sin(elapsed * 10) * 0.03 : 0;

  if (arms.length >= 2) {
    arms[0].rotation.x = mounted ? -0.95 : stride;
    arms[1].rotation.x = mounted ? -0.95 : -stride;
  }

  if (legs.length >= 2) {
    legs[0].rotation.x = mounted ? 1.2 : -stride;
    legs[1].rotation.x = mounted ? 1.2 : stride;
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

function animateHans(group, elapsed, moving) {
  const body = group.userData.body;
  const arms = group.userData.arms;
  const legs = group.userData.legs;
  const stride = moving ? Math.sin(elapsed * 9) * 0.38 : 0;
  body.rotation.z = moving ? Math.sin(elapsed * 9) * 0.025 : 0;

  if (arms.length >= 2) {
    arms[0].rotation.x = stride;
    arms[1].rotation.x = -stride;
  }

  if (legs.length >= 2) {
    legs[0].rotation.x = -stride;
    legs[1].rotation.x = stride;
  }
}

function triggerDefeatSequence() {
  if (effectsState.defeatTriggered) {
    return;
  }
  effectsState.defeatTriggered = true;
  effectsState.overlayMode = "defeat";
  effectsState.overlayTimer = 3.6;
  effectsState.overlayStrength = 1;
  effectsState.fireworksStarted = false;
  effectsState.cameraShake = .7;
  resetFireworks();
  state.ridingUnicorn = false;
  state.flightHeight = 0;
  defeatJail.visible = true;
  playerAnchor.position.copy(defeatJail.position).add(new THREE.Vector3(0, 0, 0));
  playerAnchor.position.y = 0;
  princess.position.set(0, 0.2, 0);
  princess.rotation.x = 0;
  princess.rotation.y = Math.PI;
  posePrincessSad(princess);
  hansAnchor.position.copy(defeatJail.position).add(new THREE.Vector3(7, 0, 4));
  hans.rotation.y = -Math.PI * .8;
  audioState.playDefeatCue();
}

function triggerVictorySequence() {
  effectsState.overlayMode = "victory";
  effectsState.overlayTimer = 8;
  effectsState.overlayStrength = 1;
  effectsState.fireworksStarted = true;
  fireworks.lastSpawn = -10;
  audioState.playVictoryCue();
}

function updateOverlay(delta, elapsed) {
  if (effectsState.overlayMode === "none") {
    screenFx.style.opacity = "0";
    screenFx.style.background = "rgba(0, 0, 0, 0)";
    return;
  }

  effectsState.overlayTimer = Math.max(0, effectsState.overlayTimer - delta);
  if (effectsState.overlayMode === "defeat") {
    const flash = 0.65 + Math.abs(Math.sin(elapsed * 2.1)) * 0.55;
    screenFx.style.opacity = String(Math.min(1, flash));
    screenFx.style.background = `radial-gradient(circle at center, rgba(255, 0, 28, ${0.08 + flash * 0.18}), rgba(90, 0, 10, ${0.35 + flash * 0.22}), rgba(0, 0, 0, ${0.78 + flash * 0.12}))`;
    if (effectsState.overlayTimer === 0) {
      effectsState.overlayMode = "steady-defeat";
    }
    return;
  }

  if (effectsState.overlayMode === "steady-defeat") {
    screenFx.style.opacity = "0.92";
    screenFx.style.background = "linear-gradient(180deg, rgba(0, 0, 0, 0.92), rgba(90, 0, 12, 0.52))";
    return;
  }

  if (effectsState.overlayMode === "victory") {
    const shimmer = 0.18 + (Math.sin(elapsed * 12) + 1) * 0.12;
    screenFx.style.opacity = String(shimmer);
    screenFx.style.background = "radial-gradient(circle at center, rgba(255, 255, 255, 0.24), rgba(255, 214, 103, 0.2), rgba(255, 120, 190, 0.12))";
    if (effectsState.overlayTimer === 0) {
      effectsState.overlayMode = "none";
    }
  }
}

function createAudioSystem() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const context = AudioContextClass ? new AudioContextClass() : null;
  const master = context ? context.createGain() : null;
  const music = context ? context.createGain() : null;
  const fx = context ? context.createGain() : null;

  if (master && music && fx) {
    master.gain.value = 0.9;
    music.gain.value = 1.25;
    fx.gain.value = 1.55;
    music.connect(master);
    fx.connect(master);
    master.connect(context.destination);
  }

  const system = {
    context,
    master,
    music,
    fx,
    unlocked: false,
    musicTimer: null,
    mode: null,
    unlock() {
      if (!this.context) {
        return;
      }
      if (this.context.state === "suspended") {
        this.context.resume();
      }
      if (this.unlocked) {
        return;
      }
      this.unlocked = true;
      this.startAmbientMusic();
    },
    onReset() {
      if (!this.context || !this.unlocked) {
        return;
      }
      this.startAmbientMusic();
    },
    clearMusicTimer() {
      if (this.musicTimer) {
        window.clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
    },
    startAmbientMusic() {
      if (!this.context || !this.unlocked || this.mode === "ambient") {
        return;
      }
      this.clearMusicTimer();
      this.mode = "ambient";
      const motif = [261.63, 329.63, 392, 523.25, 392, 329.63, 293.66, 349.23];
      const bass = [130.81, 146.83, 174.61, 196, 174.61, 146.83, 130.81, 196];
      const start = this.context.currentTime + 0.06;
      for (let index = 0; index < motif.length; index += 1) {
        this.playTone(motif[index], start + index * 0.46, 0.38, "triangle", 0.14, this.music);
        this.playTone(bass[index], start + index * 0.46, 0.45, "sine", 0.08, this.music);
        if (index % 2 === 0) {
          this.playTone(motif[index] * 2, start + index * 0.46 + 0.15, 0.24, "sine", 0.05, this.music);
        }
      }
      this.musicTimer = window.setTimeout(() => this.startAmbientMusic(), 3600);
    },
    playVictoryCue() {
      if (!this.context || !this.unlocked) {
        return;
      }
      this.clearMusicTimer();
      this.mode = "victory";
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      const start = this.context.currentTime + 0.02;
      for (let index = 0; index < notes.length; index += 1) {
        this.playTone(notes[index], start + index * 0.17, 0.62, "triangle", 0.18, this.music);
        this.playTone(notes[index] / 2, start + index * 0.17, 0.54, "sine", 0.12, this.music);
      }
      window.setTimeout(() => this.startAmbientMusic(), 2200);
    },
    playDefeatCue() {
      if (!this.context || !this.unlocked) {
        return;
      }
      this.clearMusicTimer();
      this.mode = "defeat";
      const notes = [174.61, 155.56, 130.81, 110, 87.31, 73.42];
      const start = this.context.currentTime + 0.01;
      for (let index = 0; index < notes.length; index += 1) {
        this.playTone(notes[index], start + index * 0.21, 0.6, "sawtooth", 0.19, this.music);
        this.playTone(notes[index] / 2, start + index * 0.21, 0.72, "square", 0.12, this.music);
      }
    },
    playRescueChime(type) {
      if (!this.context || !this.unlocked) {
        return;
      }
      const notes = type === "high" ? [523.25, 659.25, 783.99] : [392, 523.25, 659.25];
      const start = this.context.currentTime + 0.01;
      for (let index = 0; index < notes.length; index += 1) {
        this.playTone(notes[index], start + index * 0.12, 0.26, "triangle", 0.14, this.fx);
      }
    },
    playKeyFanfare() {
      if (!this.context || !this.unlocked) {
        return;
      }
      const notes = [659.25, 783.99, 1046.5, 1318.51];
      const start = this.context.currentTime + 0.01;
      for (let index = 0; index < notes.length; index += 1) {
        this.playTone(notes[index], start + index * 0.1, 0.24, "triangle", 0.16, this.fx);
      }
    },
    playRideCue() {
      if (!this.context || !this.unlocked) {
        return;
      }
      const notes = [392, 523.25, 659.25, 783.99];
      const start = this.context.currentTime + 0.01;
      for (let index = 0; index < notes.length; index += 1) {
        this.playTone(notes[index], start + index * 0.08, 0.2, "triangle", 0.13, this.fx);
      }
    },
    playFireworkBoom() {
      if (!this.context || !this.unlocked) {
        return;
      }
      const now = this.context.currentTime;
      const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.4, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < data.length; index += 1) {
        const fade = 1 - index / data.length;
        data[index] = (Math.random() * 2 - 1) * fade * fade;
      }
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(900, now);
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.45, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.fx);
      source.start(now);
      source.stop(now + 0.42);
    },
    playTone(frequency, start, duration, type, volume, output) {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(output || this.music);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }
  };

  return system;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
