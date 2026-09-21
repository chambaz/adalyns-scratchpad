const canvas = document.getElementById("game");
const hud = document.getElementById("hud");
const screenFx = document.getElementById("screen-fx");

const TILE = 6;
const WALL_HEIGHT = 6.5;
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
  message: "Explore the enchanted forest and find the Moon Key.",
  messageTimer: 0,
  princessFacing: 0,
  hansFacing: Math.PI,
  hansPatrolIndex: 0,
  lastGameState: "playing",
  ridingUnicorn: false,
  flightHeight: 0
};

const initialSpawns = {
  player: new THREE.Vector3(3.5 * TILE, 0, 15.5 * TILE),
  hans: new THREE.Vector3(16.5 * TILE, 0, 14.5 * TILE),
  unicorn: new THREE.Vector3(22.5 * TILE, 0, 10.5 * TILE),
  dragon: new THREE.Vector3(25.5 * TILE, 0, 10.5 * TILE)
};

const patrolPoints = [
  new THREE.Vector3(16.5 * TILE, 0, 14.5 * TILE),
  new THREE.Vector3(24.5 * TILE, 0, 14.5 * TILE),
  new THREE.Vector3(24.5 * TILE, 0, 9.5 * TILE),
  new THREE.Vector3(18.5 * TILE, 0, 9.5 * TILE)
];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#8ec5ff");
scene.fog = new THREE.Fog("#8ec5ff", 85, 215);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(initialSpawns.player.x, 36, initialSpawns.player.z + 22);

const world = new THREE.Group();
scene.add(world);

const princess = createPrincess();
const hans = createHans();
const unicorn = createUnicorn();
const dragon = createDragon();
const moonKey = createMoonKey();
const moonGate = createMoonGate();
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

moonKey.position.set(16.5 * TILE, 3.2, 1.5 * TILE);
world.add(moonKey);

moonGate.position.set(28 * TILE, 0, 15.5 * TILE);
world.add(moonGate);
world.add(fireworks.points);
world.add(defeatJail);

setupLights();
buildWorld();
updateHud();

window.addEventListener("resize", onResize);
window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
window.addEventListener("pointermove", onPointerMove);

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
  audioState.unlock();
  input.add(key);
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
  }

  if (key === " ") {
    tryRescue("unicorn");
    tryRescue("dragon");
  }

  if (key === "f") {
    toggleUnicornRide();
  }

  if (key === "r") {
    resetGame();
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
    checkGoalTriggers();
  } else {
    updateCompanions(elapsed);
  }

  updateCamera(delta);
  updateHud();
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

  if (moving) {
    const length = Math.hypot(moveX, moveZ);
    moveX /= length;
    moveZ /= length;

    const speed = flying ? 24 : 16;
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
    princess.position.set(0, 4.9, -0.25);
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
  if (currentCell === "k" && !state.keyCollected) {
    state.keyCollected = true;
    moonKey.visible = false;
    setMessage("Princess Adalyn found the Moon Key.", 3);
    audioState.playKeyFanfare();
  }
}

function updateHans(delta, elapsed) {
  const rescueCount = Number(state.unicornFreed) + Number(state.dragonFreed);
  const chaseDistance = rescueCount > 0 ? 52 : 34;
  const speed = 9 + rescueCount * 2.3;
  const chasing = hansAnchor.position.distanceTo(playerAnchor.position) < chaseDistance;
  const target = chasing ? playerAnchor.position : patrolPoints[state.hansPatrolIndex];

  const toTarget = target.clone().sub(hansAnchor.position);
  const planarDistance = Math.hypot(toTarget.x, toTarget.z);

  if (!chasing && planarDistance < 2) {
    state.hansPatrolIndex = (state.hansPatrolIndex + 1) % patrolPoints.length;
  } else if (planarDistance > 0.001) {
    toTarget.normalize();
    const nextPosition = hansAnchor.position.clone();
    nextPosition.x += toTarget.x * speed * delta;
    nextPosition.z += toTarget.z * speed * delta;
    moveWithCollision(hansAnchor, nextPosition, 1.35);

    const targetYaw = Math.atan2(toTarget.x, toTarget.z);
    state.hansFacing = rotateToward(state.hansFacing, targetYaw, delta * 8);
  }

  hans.rotation.y = state.hansFacing;
  animateHans(hans, elapsed, planarDistance > 0.001);

  if (playerAnchor.position.y < 3 && hansAnchor.position.distanceTo(playerAnchor.position) < 2.2) {
    state.gameState = "lost";
    state.message = "Prince Hans caught Adalyn. Press R to try again.";
  }
}

function updateCompanions(elapsed) {
  updateFollower(unicornAnchor, -4.4, -3.2, elapsed, state.unicornFreed && !state.ridingUnicorn, 0.95);
  updateFollower(dragonAnchor, 4.2, -4.2, elapsed, state.dragonFreed, 1.1);

  animateUnicorn(unicorn, elapsed, state.unicornFreed || state.ridingUnicorn, state.ridingUnicorn);
  animateDragon(dragon, elapsed, state.dragonFreed);
}

function updateFollower(anchor, offsetX, offsetZ, elapsed, enabled, hoverAmount) {
  if (!enabled) {
    return;
  }

  const behind = new THREE.Vector3(Math.sin(state.princessFacing), 0, Math.cos(state.princessFacing));
  const side = new THREE.Vector3(Math.cos(state.princessFacing), 0, -Math.sin(state.princessFacing));
  const target = playerAnchor.position.clone()
    .add(behind.multiplyScalar(-offsetZ))
    .add(side.multiplyScalar(offsetX));

  anchor.position.lerp(target, 0.08);
  anchor.position.y = Math.sin(elapsed * 3.2 + hoverAmount) * 0.18;
  anchor.rotation.y = rotateToward(anchor.rotation.y, state.princessFacing, 0.14);
}

function checkGoalTriggers() {
  const gatePosition = new THREE.Vector3(28 * TILE, 0, 15.5 * TILE);
  if (state.unicornFreed && state.dragonFreed && playerAnchor.position.distanceTo(gatePosition) < 4.5) {
    state.gameState = "won";
    state.message = "Princess Adalyn escaped with her unicorn and dragon!";
  }
}

function updateCamera(delta) {
  const swayX = pointer.x * 5;
  const swayZ = pointer.y * 4;
  const flightBoost = state.ridingUnicorn ? 8 : 0;
  const target = new THREE.Vector3(playerAnchor.position.x + swayX, 34 + flightBoost, playerAnchor.position.z + 24 + swayZ + flightBoost * 0.4);
  if (effectsState.overlayMode === "defeat" || effectsState.overlayMode === "steady-defeat") {
    target.x += (Math.random() - 0.5) * effectsState.cameraShake;
    target.y += (Math.random() - 0.5) * effectsState.cameraShake * 0.7;
    target.z += (Math.random() - 0.5) * effectsState.cameraShake;
  }
  camera.position.lerp(target, 1 - Math.exp(-delta * 3.6));

  const lookAtTarget = playerAnchor.position.clone();
  lookAtTarget.y = state.ridingUnicorn ? 9.5 : 5.5;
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

  const waterTiles = world.userData.waterTiles || [];
  for (let index = 0; index < waterTiles.length; index += 1) {
    const water = waterTiles[index];
    water.material.emissiveIntensity = 0.35 + Math.sin(elapsed * 1.8 + water.position.x * 0.14) * 0.08;
  }

  updateFireworks(elapsed);
}

function tryRescue(target) {
  if (state.gameState !== "playing") {
    return;
  }

  if (!state.keyCollected) {
    setMessage("The Moon Key is hidden somewhere in the forest.", 2.5);
    return;
  }

  const anchor = target === "unicorn" ? unicornAnchor : dragonAnchor;
  const alreadyFreed = target === "unicorn" ? state.unicornFreed : state.dragonFreed;
  if (alreadyFreed || playerAnchor.position.distanceTo(anchor.position) > 5.2) {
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
  state.ridingUnicorn = !state.ridingUnicorn;
  if (state.ridingUnicorn) {
    setMessage("Princess Adalyn rides the unicorn. Fly over the forest.", 3.4);
    audioState.playRideCue();
  } else {
    setMessage("Princess Adalyn lands beside the unicorn.", 2.4);
  }
}

function resetGame() {
  state.keyCollected = false;
  state.unicornFreed = false;
  state.dragonFreed = false;
  state.gameState = "playing";
  state.message = "Explore the enchanted forest and find the Moon Key.";
  state.messageTimer = 0;
  state.princessFacing = 0;
  state.hansFacing = Math.PI;
  state.hansPatrolIndex = 0;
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
  hans.rotation.y = Math.PI;
  moonKey.visible = true;
  unicornAnchor.userData.cage.visible = true;
  dragonAnchor.userData.cage.visible = true;
  defeatJail.visible = false;
  resetFireworks();
  audioState.onReset();
  screenFx.style.opacity = "0";
}

function updateHud() {
  const goals = [
    state.keyCollected ? "Moon Key found" : "Find the Moon Key",
    state.unicornFreed ? "Unicorn rescued" : "Rescue the unicorn",
    state.dragonFreed ? "Dragon rescued" : "Rescue the dragon"
  ].join(" • ");

  const status = state.message || (state.gameState === "playing"
    ? "Move with WASD or arrows. Press Space beside the cages. Press F to ride the unicorn after rescue. Press R to restart."
    : state.message);

  hud.innerHTML = [
    '<span class="hud__title">Princess Adalyn\'s Enchanted Rescue V2</span>',
    `<span class="hud__goals">${goals}</span>`,
    `<span class="hud__status">${status}</span>`,
    '<span class="hud__hint">Three.js/WebGL 3D build with dynamic lighting, shadows, angled camera follow, and stylized 3D characters.</span>'
  ].join("");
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

function setupLights() {
  const hemi = new THREE.HemisphereLight("#d8f1ff", "#2f5f42", 1.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight("#fff2d9", 2.9);
  sun.position.set(45, 70, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -110;
  sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 110;
  sun.shadow.camera.bottom = -110;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 180;
  scene.add(sun);

  const fill = new THREE.PointLight("#ff9adf", 0.9, 90, 2);
  fill.position.set(18, 18, 20);
  scene.add(fill);

  const moonGlow = new THREE.PointLight("#ffe993", 1.8, 55, 2);
  moonGlow.position.set(moonGate.position.x, 7, moonGate.position.z);
  scene.add(moonGlow);
}

function buildWorld() {
  const groundGeometry = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_DEPTH, 1, 1);
  const groundMaterial = new THREE.MeshStandardMaterial({ color: "#5f9c65", roughness: 0.98, metalness: 0.02 });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD_WIDTH / 2, 0, WORLD_DEPTH / 2);
  ground.receiveShadow = true;
  world.add(ground);

  const waterTiles = [];
  world.userData.waterTiles = waterTiles;

  for (let row = 0; row < MAP.length; row += 1) {
    for (let col = 0; col < MAP[row].length; col += 1) {
      const cell = MAP[row][col];
      const x = col * TILE + TILE / 2;
      const z = row * TILE + TILE / 2;

      const base = createGroundPatch(cell, row, col);
      base.position.set(x, 0.01, z);
      world.add(base);

      if (cell === "#") {
        const wall = createWallBlock();
        wall.position.set(x, WALL_HEIGHT / 2, z);
        world.add(wall);
      }

      if (cell === "f") {
        const tree = createTree();
        tree.position.set(x + randomSpread(col, row, 1.1), 0, z + randomSpread(row, col, 1.1));
        tree.rotation.y = seeded(row, col) * Math.PI * 2;
        world.add(tree);
      }

      if (cell === "t") {
        const flowers = createFlowerPatch();
        flowers.position.set(x, 0.03, z);
        world.add(flowers);
      }

      if (cell === "~") {
        const water = createWaterTile();
        water.position.set(x, 0.06, z);
        world.add(water);
        waterTiles.push(water);
      }

      if (cell === "u") {
        unicornAnchor.userData.cage = createCage();
        unicornAnchor.userData.cage.position.set(0, 1.7, 0);
        unicornAnchor.add(unicornAnchor.userData.cage);
      }

      if (cell === "d") {
        dragonAnchor.userData.cage = createCage();
        dragonAnchor.userData.cage.position.set(0, 1.9, 0);
        dragonAnchor.add(dragonAnchor.userData.cage);
      }
    }
  }

  addForestEdges();
}

function createGroundPatch(cell, row, col) {
  const geometry = new THREE.BoxGeometry(TILE, 0.12, TILE);
  const color = cell === "#" ? "#798290" : (row + col) % 2 === 0 ? "#67a86d" : "#5a9a61";
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.98, metalness: 0.01 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function createWallBlock() {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(TILE, WALL_HEIGHT, TILE),
    new THREE.MeshStandardMaterial({ color: "#77809a", roughness: 0.92, metalness: 0.06 })
  );
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(TILE + 0.4, 0.5, TILE + 0.4),
    new THREE.MeshStandardMaterial({ color: "#9aa4b8", roughness: 0.82, metalness: 0.04 })
  );
  top.position.y = WALL_HEIGHT / 2 + 0.22;
  top.castShadow = true;
  group.add(top);

  return group;
}

function createTree() {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.65, 2.8, 8),
    new THREE.MeshStandardMaterial({ color: "#6a462b", roughness: 1 })
  );
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const leafMaterial = new THREE.MeshStandardMaterial({ color: "#2f8d47", roughness: 0.95 });
  const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 14), leafMaterial);
  const crown2 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 14), leafMaterial);
  const crown3 = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 14), new THREE.MeshStandardMaterial({ color: "#49a55f", roughness: 0.95 }));
  crown1.position.set(0, 3.7, 0);
  crown2.position.set(-0.9, 3.2, 0.5);
  crown3.position.set(0.9, 3.45, -0.3);
  crown1.castShadow = true;
  crown2.castShadow = true;
  crown3.castShadow = true;
  group.add(crown1, crown2, crown3);

  return group;
}

function createFlowerPatch() {
  const group = new THREE.Group();
  const positions = [[-1.1, 0.2], [0.2, -0.8], [0.9, 0.7], [-0.4, 1]];

  for (let index = 0; index < positions.length; index += 1) {
    const position = positions[index];
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.4, 5),
      new THREE.MeshStandardMaterial({ color: "#5fa35e", roughness: 1 })
    );
    stem.position.set(position[0], 0.2, position[1]);
    group.add(stem);

    const blossom = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: index % 2 === 0 ? "#ff90cc" : "#ffe27d", roughness: 0.85 })
    );
    blossom.position.set(position[0], 0.42, position[1]);
    blossom.castShadow = true;
    group.add(blossom);
  }

  return group;
}

function createWaterTile() {
  const material = new THREE.MeshStandardMaterial({
    color: "#72d9ff",
    emissive: "#65b8e3",
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.12,
    transparent: true,
    opacity: 0.92
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(TILE - 0.45, 0.22, TILE - 0.45), material);
  mesh.receiveShadow = true;
  return mesh;
}

function createCage() {
  const group = new THREE.Group();
  const barMaterial = new THREE.MeshStandardMaterial({ color: "#c8d1e2", roughness: 0.4, metalness: 0.8 });
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 3.8, 4.6),
    new THREE.MeshStandardMaterial({ color: "#4f5c70", roughness: 0.85, metalness: 0.15, transparent: true, opacity: 0.14 })
  );
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  for (let index = -1.6; index <= 1.6; index += 0.8) {
    const barA = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.9, 6), barMaterial);
    barA.position.set(index, 0, -2.25);
    barA.castShadow = true;
    group.add(barA);

    const barB = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.9, 6), barMaterial);
    barB.position.set(index, 0, 2.25);
    barB.castShadow = true;
    group.add(barB);
  }

  for (let index = -1.6; index <= 1.6; index += 0.8) {
    const sideA = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.9, 6), barMaterial);
    sideA.rotation.z = Math.PI / 2;
    sideA.position.set(-2.25, 0, index);
    sideA.castShadow = true;
    group.add(sideA);

    const sideB = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.9, 6), barMaterial);
    sideB.rotation.z = Math.PI / 2;
    sideB.position.set(2.25, 0, index);
    sideB.castShadow = true;
    group.add(sideB);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 4.8), barMaterial);
  roof.position.y = 1.95;
  roof.castShadow = true;
  group.add(roof);

  const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.2), new THREE.MeshStandardMaterial({ color: "#f1c55e", roughness: 0.4, metalness: 0.9 }));
  padlock.position.set(0, 0.5, 2.35);
  group.add(padlock);

  return group;
}

function createMoonGate() {
  const group = new THREE.Group();

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.9, 7.2, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: "#ffe67c", transparent: true, opacity: 0.34, side: THREE.DoubleSide })
  );
  aura.position.y = 3.6;
  group.add(aura);
  group.userData.aura = aura;

  const portal = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.35, 16, 48),
    new THREE.MeshStandardMaterial({ color: "#fff7bf", emissive: "#ffe076", emissiveIntensity: 0.75, roughness: 0.35, metalness: 0.25 })
  );
  portal.rotation.x = Math.PI / 2;
  portal.position.y = 3.4;
  portal.castShadow = true;
  group.add(portal);

  return group;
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

function createPrincess() {
  const group = new THREE.Group();

  const skin = new THREE.MeshStandardMaterial({ color: "#f6d0b0", roughness: 0.92 });
  const dress = new THREE.MeshStandardMaterial({ color: "#f483bd", roughness: 0.9 });
  const hair = new THREE.MeshStandardMaterial({ color: "#d9b04f", roughness: 0.9 });
  const crown = new THREE.MeshStandardMaterial({ color: "#f4d15c", roughness: 0.4, metalness: 0.7 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 3.8, 14), dress);
  body.position.y = 2.2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 1.45, 14), new THREE.MeshStandardMaterial({ color: "#ffd3e7", roughness: 0.88 }));
  bodice.position.y = 3.55;
  bodice.castShadow = true;
  group.add(bodice);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 18), skin);
  head.position.y = 5.15;
  head.castShadow = true;
  group.add(head);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 18), hair);
  hairBack.position.set(0, 5.2, -0.16);
  hairBack.scale.set(1.05, 1, 0.9);
  hairBack.castShadow = true;
  group.add(hairBack);

  const hairFront = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.8), hair);
  hairFront.position.set(0, 5.48, 0.42);
  hairFront.castShadow = true;
  group.add(hairFront);

  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 10), crown);
  crownBand.position.y = 5.92;
  crownBand.castShadow = true;
  group.add(crownBand);

  [-0.28, 0, 0.28].forEach((x) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), crown);
    spike.position.set(x, 6.16, 0);
    spike.castShadow = true;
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

function createHans() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#efc59e", roughness: 0.92 });
  const suit = new THREE.MeshStandardMaterial({ color: "#6d36a0", roughness: 0.86 });
  const cape = new THREE.MeshStandardMaterial({ color: "#6e1622", roughness: 0.88 });
  const hair = new THREE.MeshStandardMaterial({ color: "#3a251b", roughness: 0.92 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.22, 4.2, 14), suit);
  body.position.y = 2.35;
  body.castShadow = true;
  group.add(body);

  const capeBack = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.5, 4.5, 14, 1, true, Math.PI * 0.1, Math.PI * 0.8), cape);
  capeBack.position.set(0, 2.4, -0.54);
  capeBack.rotation.y = Math.PI;
  capeBack.castShadow = true;
  group.add(capeBack);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.84, 18, 18), skin);
  head.position.y = 5.32;
  head.castShadow = true;
  group.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), hair);
  hairCap.position.set(0, 5.56, 0);
  hairCap.castShadow = true;
  group.add(hairCap);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.78, 0.45, 12), new THREE.MeshStandardMaterial({ color: "#f0eaff", roughness: 0.82 }));
  collar.position.y = 4.15;
  group.add(collar);

  addLimb(group, skin, new THREE.Vector3(-1.18, 3.7, 0), Math.PI / 10, 2.05, true);
  addLimb(group, skin, new THREE.Vector3(1.18, 3.7, 0), -Math.PI / 10, 2.05, true);
  addLimb(group, new THREE.MeshStandardMaterial({ color: "#48256a", roughness: 0.94 }), new THREE.Vector3(-0.5, 0.8, 0), 0, 2.3, false);
  addLimb(group, new THREE.MeshStandardMaterial({ color: "#48256a", roughness: 0.94 }), new THREE.Vector3(0.5, 0.8, 0), 0, 2.3, false);

  group.position.y = 0.15;
  group.userData.body = body;
  group.userData.arms = group.children.filter((child) => child.userData.limbType === "arm");
  group.userData.legs = group.children.filter((child) => child.userData.limbType === "leg");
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
  neck.castShadow = true;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 0.8), bodyMat);
  head.position.set(2.15, 3.7, 0);
  head.castShadow = true;
  group.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 0.56), bodyMat);
  snout.position.set(2.75, 3.45, 0);
  snout.castShadow = true;
  group.add(snout);

  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.95, 8), hornMat);
  horn.position.set(2.22, 4.45, 0);
  horn.rotation.z = -Math.PI / 2.8;
  horn.castShadow = true;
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
  tail.castShadow = true;
  group.add(tail);

  group.scale.setScalar(0.9);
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
  neck.castShadow = true;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 1), bodyMat);
  head.position.set(2.8, 4.05, 0);
  head.castShadow = true;
  group.add(head);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.8), new THREE.MeshStandardMaterial({ color: "#88e1a5", roughness: 0.9 }));
  jaw.position.set(3.3, 3.68, 0);
  group.add(jaw);

  const wingL = createWing(wingMat);
  wingL.position.set(-0.4, 3.6, 1.15);
  wingL.rotation.z = Math.PI / 16;
  group.add(wingL);

  const wingR = createWing(wingMat);
  wingR.position.set(-0.4, 3.6, -1.15);
  wingR.rotation.z = -Math.PI / 16;
  wingR.scale.z = -1;
  group.add(wingR);

  addAnimalLeg(group, bodyMat, -0.9, -0.62, 0.2, 2.2);
  addAnimalLeg(group, bodyMat, 0.15, 0.62, 0.12, 2.2);
  addAnimalLeg(group, bodyMat, 1.25, -0.65, -0.06, 2.2);
  addAnimalLeg(group, bodyMat, 2.15, 0.62, 0.16, 2.2);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.36, 3.8, 10), bodyMat);
  tail.position.set(-2.8, 2.6, 0);
  tail.rotation.z = Math.PI / 2.8;
  tail.castShadow = true;
  group.add(tail);

  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 6), hornMat);
  tailTip.position.set(-4.2, 1.82, 0);
  tailTip.rotation.z = Math.PI / 2.8;
  tailTip.castShadow = true;
  group.add(tailTip);

  for (let index = 0; index < 4; index += 1) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 6), hornMat);
    spike.position.set(-1.4 + index * 1.2, 4.15 + index * 0.1, 0);
    spike.rotation.z = Math.PI / 9;
    spike.castShadow = true;
    group.add(spike);
  }

  group.scale.setScalar(0.92);
  group.userData.body = body;
  group.userData.tail = tail;
  group.userData.wings = [wingL, wingR];
  group.userData.legs = group.children.filter((child) => child.userData.animalLeg);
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

function animateUnicorn(group, elapsed, moving, flying) {
  const body = group.userData.body;
  const tail = group.userData.tail;
  const legs = group.userData.legs;
  body.position.y = 2.2 + Math.sin(elapsed * 5.2) * (flying ? 0.25 : moving ? 0.12 : 0.06);
  tail.rotation.x = Math.sin(elapsed * 5) * 0.25;

  legs.forEach((leg, index) => {
    leg.rotation.x = flying ? 1.3 : Math.sin(elapsed * 8 + index) * (moving ? 0.28 : 0.1);
  });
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

  legs.forEach((leg, index) => {
    leg.rotation.x = Math.sin(elapsed * 7.6 + index * 0.8) * (moving ? 0.24 : 0.08);
  });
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
  effectsState.cameraShake = 2.6;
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
  state.hansFacing = -Math.PI * 0.8;
  hans.rotation.y = state.hansFacing;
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
    const flash = 0.65 + Math.abs(Math.sin(elapsed * 23)) * 0.55;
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

function addForestEdges() {
  for (let index = 0; index < 36; index += 1) {
    const tree = createTree();
    const onHorizontal = index % 2 === 0;
    const x = onHorizontal ? (index / 36) * WORLD_WIDTH : (index % 4 < 2 ? 0 : WORLD_WIDTH);
    const z = onHorizontal ? (index % 4 < 2 ? 0 : WORLD_DEPTH) : (index / 36) * WORLD_DEPTH;
    tree.position.set(clamp(x + randomSpread(index, 1, 10), 3, WORLD_WIDTH - 3), 0, clamp(z + randomSpread(1, index, 10), 3, WORLD_DEPTH - 3));
    tree.scale.setScalar(1.2 + seeded(index, 4) * 0.9);
    world.add(tree);
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function seeded(a, b) {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function randomSpread(a, b, amount) {
  return (seeded(a, b) - 0.5) * amount;
}
