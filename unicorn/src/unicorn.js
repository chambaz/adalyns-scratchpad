import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rigBody } from './rig.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

// Deterministic strands and coat markings keep the sculpture stable across visits.
function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ellipsoid(parent, material, position, scale, rotation = 0) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.z = rotation;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function strand(points, radius, segments = 28, sides = 5) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, segments, radius, sides, false);
  const position = geometry.attributes.position;
  for (let ring = 0; ring <= segments; ring++) {
    const t = ring / segments;
    const center = curve.getPointAt(t);
    const taper = Math.max(0.035, (1 - t) ** 0.4);
    for (let side = 0; side <= sides; side++) {
      const index = ring * (sides + 1) + side;
      position.setXYZ(index,
        center.x + (position.getX(index) - center.x) * taper,
        center.y + (position.getY(index) - center.y) * taper,
        center.z + (position.getZ(index) - center.z) * taper,
      );
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function mergedMesh(parent, geometries, material) {
  const geometry = mergeGeometries(geometries);
  for (const source of geometries) source.dispose();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function coatTexture() {
  const random = randomGenerator(27);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = '#b9b9b9';
  context.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 38000; i++) {
    const lightness = 140 + random() * 80;
    context.strokeStyle = `rgb(${lightness},${lightness},${lightness})`;
    const x = random() * 512;
    const y = random() * 512;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + random() * 1.4, y + 2 + random() * 4);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 3);
  return texture;
}

// Blend anatomical volumes into a single skin surface, rather than showing
// intersecting primitives. Coordinates are metres, with the horse facing +X.
function sculptBody(material) {
  const resolution = 150;
  const extent = 3.3;
  const centerY = 2.3;
  const field = new MarchingCubes(resolution, material, false, false, 160000);
  field.isolation = 0;
  field.field.fill(-10);
  const shapes = [
    // Barrel, haunches, pectorals, and withers.
    [[-0.20, 2.10, 0], [1.13, 0.61, 0.47], 0, 0.16],
    [[-0.89, 2.17, 0], [0.74, 0.62, 0.48], 0, 0.15],
    [[-1.24, 2.18, 0], [0.49, 0.57, 0.47], -0.12, 0.12],
    [[0.68, 2.18, 0], [0.53, 0.69, 0.43], -0.12, 0.15],
    [[0.53, 2.52, 0], [0.45, 0.31, 0.32], 0, 0.12],
    // An arched neck, a defined throat, and a long, tapered equine face.
    [[1.10, 2.95, 0], [0.41, 0.89, 0.30], -0.43, 0.14],
    [[1.02, 3.26, 0], [0.29, 0.59, 0.25], -0.56, 0.12],
    [[1.48, 3.25, 0], [0.24, 0.56, 0.225], -0.22, 0.09],
    [[1.63, 3.69, 0], [0.31, 0.36, 0.24], 0.48, 0.08],
    [[1.68, 3.46, 0], [0.26, 0.31, 0.24], 0.30, 0.065],
    [[2.02, 3.40, 0], [0.185, 0.54, 0.175], 0.76, 0.07],
    [[2.35, 3.06, 0], [0.22, 0.17, 0.19], 0.45, 0.06],
  ];

  for (const side of [-1, 1]) {
    const z = side * 0.33;
    const offset = side === -1 ? -0.24 : 0.12;
    shapes.push(
      [[0.70 + offset, 2.03, z], [0.29, 0.54, 0.22], -0.17, 0.10],
      [[0.88 + offset, 1.54, z], [0.145, 0.43, 0.135], -0.12, 0.065],
      [[0.96 + offset, 1.13, z], [0.12, 0.16, 0.11], 0, 0.045],
      [[0.94 + offset, 0.75, z], [0.074, 0.38, 0.073], -0.02, 0.035],
      [[0.94 + offset, 0.36, z], [0.109, 0.15, 0.10], 0.12, 0.035],
      [[1.00 + offset, 0.235, z], [0.095, 0.17, 0.092], -0.35, 0.035],
    );
    const rearOffset = side === -1 ? -0.20 : 0.05;
    shapes.push(
      [[-1.14 + rearOffset, 1.99, z], [0.36, 0.58, 0.26], -0.32, 0.10],
      [[-0.95 + rearOffset, 1.49, z], [0.19, 0.29, 0.17], -0.25, 0.06],
      [[-1.13 + rearOffset, 1.19, z], [0.115, 0.40, 0.12], -0.56, 0.055],
      [[-1.33 + rearOffset, 0.87, z], [0.11, 0.16, 0.10], 0.15, 0.035],
      [[-1.29 + rearOffset, 0.57, z], [0.073, 0.29, 0.074], -0.13, 0.035],
      [[-1.25 + rearOffset, 0.30, z], [0.105, 0.13, 0.095], 0, 0.035],
      [[-1.20 + rearOffset, 0.20, z], [0.095, 0.14, 0.09], -0.33, 0.035],
    );
  }

  const toGrid = (coordinate) => ((coordinate / extent + 1) * resolution) / 2;
  const step = (extent * 2) / resolution;
  for (const [position, radii, angle, blend] of shapes) {
    const [cx, cy, cz] = position;
    const [rx, ry, rz] = radii;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const boundX = Math.abs(cos * rx) + Math.abs(sin * ry) + blend * 2;
    const boundY = Math.abs(sin * rx) + Math.abs(cos * ry) + blend * 2;
    const minX = Math.max(1, Math.floor(toGrid(cx - boundX)));
    const maxX = Math.min(resolution - 2, Math.ceil(toGrid(cx + boundX)));
    const minY = Math.max(1, Math.floor(toGrid(cy - centerY - boundY)));
    const maxY = Math.min(resolution - 2, Math.ceil(toGrid(cy - centerY + boundY)));
    const minZ = Math.max(1, Math.floor(toGrid(cz - rz - blend * 2)));
    const maxZ = Math.min(resolution - 2, Math.ceil(toGrid(cz + rz + blend * 2)));
    const minRadius = Math.min(rx, ry, rz);
    for (let iz = minZ; iz <= maxZ; iz++) {
      const z = iz * step - extent - cz;
      for (let iy = minY; iy <= maxY; iy++) {
        const y = iy * step - extent + centerY - cy;
        for (let ix = minX; ix <= maxX; ix++) {
          const x = ix * step - extent - cx;
          const localX = (cos * x + sin * y) / rx;
          const localY = (-sin * x + cos * y) / ry;
          const localZ = z / rz;
          const distance = (1 - Math.sqrt(localX ** 2 + localY ** 2 + localZ ** 2)) * minRadius;
          const index = ix + iy * resolution + iz * resolution * resolution;
          const previous = field.field[index];
          const h = Math.max(blend - Math.abs(previous - distance), 0) / blend;
          field.field[index] = Math.max(previous, distance) + h * h * blend * 0.25;
        }
      }
    }
  }
  field.update();
  // Copy just the generated triangles; discard the large marching-cubes grid.
  const count = field.geometry.drawRange.count;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(field.geometry.attributes.position.array.slice(0, count * 3), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(field.geometry.attributes.normal.array.slice(0, count * 3), 3));
  const positions = geometry.attributes.position;
  const uv = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = positions.getX(i) * extent;
    const y = positions.getY(i) * extent + centerY;
    const z = positions.getZ(i) * extent;
    uv[i * 2] = x * 0.3;
    uv[i * 2 + 1] = y * 0.3;
    // Subtle dapples break up the coat; the legs naturally darken toward the hoof.
    const mottling = Math.sin(x * 24 + Math.sin(y * 18)) * Math.sin(y * 27 + Math.sin(z * 21)) * Math.sin(z * 23 + Math.sin(x * 19));
    const dapple = Math.max(0, mottling - 0.15) * 0.11;
    const lowerLeg = Math.max(0, 0.7 - y) * 0.18;
    colors.set([1 - dapple - lowerLeg, 1 - dapple - lowerLeg, 1 - dapple - lowerLeg], i * 3);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  field.geometry.dispose();
  const skin = material.clone();
  skin.vertexColors = true;
  const body = new THREE.Mesh(geometry, skin);
  body.scale.setScalar(extent);
  body.position.y = centerY;
  body.castShadow = true;
  body.receiveShadow = true;
  return body;
}

function createEar(parent, coat, inner, side) {
  const group = new THREE.Group();
  group.position.set(1.47, 3.91, side * 0.18);
  group.rotation.set(side * 0.20, 0, 0.19);
  group.scale.set(0.75, 0.76, 0.82);
  const shape = new THREE.Shape();
  shape.moveTo(-0.095, 0);
  shape.bezierCurveTo(-0.16, 0.20, -0.07, 0.43, 0.015, 0.50);
  shape.bezierCurveTo(0.12, 0.30, 0.15, 0.14, 0.075, 0);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.065, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.035, bevelThickness: 0.03, curveSegments: 16 });
  const ear = new THREE.Mesh(geometry, coat);
  ear.castShadow = true;
  group.add(ear);
  const lining = new THREE.Mesh(new THREE.ShapeGeometry(shape, 20), inner);
  lining.scale.set(0.62, 0.75, 1);
  lining.position.set(0.006, 0.05, side > 0 ? 0.10 : -0.032);
  group.add(lining);
  parent.add(group);
}

function createHorn(parent) {
  const group = new THREE.Group();
  group.position.set(1.87, 3.83, 0);
  group.rotation.z = -0.46;
  const length = 1.07;
  const points = [];
  for (let i = 0; i <= 64; i++) {
    const t = i / 64;
    points.push(new THREE.Vector2(0.097 * (1 - t) ** 0.84 + 0.001, t * length));
  }
  const material = new THREE.MeshPhysicalMaterial({ color: '#e3d2a0', metalness: 0.53, roughness: 0.27, clearcoat: 0.35 });
  const core = new THREE.Mesh(new THREE.LatheGeometry(points, 48), material);
  core.castShadow = true;
  group.add(core);
  const helix = [];
  for (let i = 0; i <= 360; i++) {
    const t = i / 360;
    const angle = t * Math.PI * 2 * 7.5;
    const radius = 0.097 * (1 - t) ** 0.84;
    helix.push(v(Math.cos(angle) * radius, t * length, Math.sin(angle) * radius));
  }
  // A tapering spiral ridge, including its width, all the way to the tip.
  const curve = new THREE.CatmullRomCurve3(helix);
  const ridgeGeometry = new THREE.TubeGeometry(curve, 360, 0.012, 7, false);
  const position = ridgeGeometry.attributes.position;
  for (let ring = 0; ring <= 360; ring++) {
    const t = ring / 360;
    const center = curve.getPointAt(t);
    for (let j = 0; j <= 7; j++) {
      const index = ring * 8 + j;
      const point = v(position.getX(index), position.getY(index), position.getZ(index));
      point.sub(center).multiplyScalar(1 - t * 0.95).add(center);
      position.setXYZ(index, point.x, point.y, point.z);
    }
  }
  ridgeGeometry.computeVertexNormals();
  const ridge = new THREE.Mesh(ridgeGeometry, new THREE.MeshStandardMaterial({ color: '#f7e6bb', metalness: 0.65, roughness: 0.3 }));
  ridge.castShadow = true;
  group.add(ridge);
  parent.add(group);
}

function createHair(parent) {
  const random = randomGenerator(193);
  const hair = new THREE.MeshPhysicalMaterial({ color: '#ece4d4', roughness: 0.39, metalness: 0.13, sheen: 1, sheenColor: '#fff4e2', sheenRoughness: 0.48 });
  const mane = [];
  for (let i = 0; i < 420; i++) {
    const t = random();
    const x = 0.47 + t * 0.99;
    const y = 2.65 + t * 1.30;
    const fall = 0.38 + random() * 0.43;
    const spread = random();
    const z = (random() - 0.5) * 0.12;
    mane.push(strand([
      v(x, y, z),
      v(x - 0.18, y + 0.07, 0.14 + spread * 0.07),
      v(x - 0.33 - spread * 0.13, y - fall * 0.25, 0.33),
      v(x - 0.32 - spread * 0.21, y - fall * 0.72, 0.39 + spread * 0.06),
      v(x - 0.21 - spread * 0.35, y - fall, 0.43 + spread * 0.10),
    ], 0.004 + random() * 0.005, 22));
  }
  // Forelock falls between the ears and frames the forehead without hiding the eyes.
  for (let i = 0; i < 95; i++) {
    const z = (random() - 0.5) * 0.30;
    const variation = random();
    mane.push(strand([
      v(1.46, 3.97, z),
      v(1.69, 4.01 + variation * 0.05, z),
      v(1.86, 3.84, z * 1.15),
      v(1.91 + variation * 0.14, 3.66 - variation * 0.10, z * 1.3),
    ], 0.004, 18));
  }
  mergedMesh(parent, mane, hair);

  const tail = new THREE.Group();
  tail.position.set(-1.55, 2.38, 0);
  const strands = [];
  for (let i = 0; i < 290; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    const offset = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const length = 1.65 + random() * 0.42;
    strands.push(strand([
      v(0, 0, z * 0.08),
      v(-0.34 + offset * 0.06, -0.20, z * 0.12),
      v(-0.49 + offset * 0.13, -0.66, z * 0.20),
      v(-0.53 + offset * 0.20, -1.23, z * 0.23),
      v(-0.81 + offset * 0.21, -length, z * 0.23 + 0.10),
      v(-0.99 + offset * 0.19, -length - 0.11, z * 0.21 + 0.17),
    ], 0.005 + random() * 0.006, 30));
  }
  mergedMesh(tail, strands, hair);
  parent.add(tail);
  return tail;
}

export function createUnicorn() {
  const root = new THREE.Group();
  root.name = 'Unicorn';
  const coat = new THREE.MeshPhysicalMaterial({ color: '#d1cec5', roughness: 0.57, metalness: 0, bumpMap: coatTexture(), bumpScale: 0.008, sheen: 0.45, sheenColor: '#fff0da', sheenRoughness: 0.7 });
  const muzzle = new THREE.MeshStandardMaterial({ color: '#a99b96', roughness: 0.78 });
  const dark = new THREE.MeshStandardMaterial({ color: '#29221e', roughness: 0.68 });
  const eye = new THREE.MeshPhysicalMaterial({ color: '#161311', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
  const iris = new THREE.MeshPhysicalMaterial({ color: '#765136', roughness: 0.22, clearcoat: 1 });
  const innerEar = new THREE.MeshStandardMaterial({ color: '#b8a39b', roughness: 0.9, side: THREE.DoubleSide });
  const rig = rigBody(sculptBody(coat));
  root.add(rig.body);

  for (const side of [-1, 1]) {
    createEar(root, coat, innerEar, side);
    // Eyelids surround small lateral eyes, as in an actual horse.
    ellipsoid(root, coat, [1.80, 3.68, side * 0.209], [0.090, 0.060, 0.045], -0.20);
    ellipsoid(root, dark, [1.812, 3.68, side * 0.245], [0.064, 0.040, 0.016], -0.20);
    ellipsoid(root, iris, [1.820, 3.68, side * 0.257], [0.040, 0.031, 0.013]);
    ellipsoid(root, eye, [1.826, 3.68, side * 0.266], [0.029, 0.021, 0.009]);
    ellipsoid(root, muzzle, [2.40, 3.07, side * 0.143], [0.105, 0.079, 0.042], -0.46);
    ellipsoid(root, dark, [2.41, 3.08, side * 0.177], [0.065, 0.032, 0.012], -0.55);
    const mouth = strand([v(2.15, 2.964, side * 0.10), v(2.30, 2.916, side * 0.145), v(2.47, 2.944, side * 0.105)], 0.006, 20);
    const lip = new THREE.Mesh(mouth, muzzle);
    root.add(lip);
  }

  const hoofMaterial = new THREE.MeshStandardMaterial({ color: '#605b51', roughness: 0.48 });
  const hooves = [];
  for (const [x, z] of [[1.12, 0.33], [0.76, -0.33], [-1.14, 0.33], [-1.39, -0.33]]) {
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.145, 0.19, 32), hoofMaterial);
    hoof.position.set(x, 0.115, z);
    hoof.scale.set(1.17, 1, 0.86);
    hoof.rotation.z = -0.13;
    hoof.castShadow = true;
    hoof.receiveShadow = true;
    root.add(hoof);
    rig.attachHoof(hoof, x > 0, Math.sign(z));
    hooves.push(hoof);
  }
  createHorn(root);
  const tail = createHair(root);
  const hoofBottom = new THREE.Vector3();

  return {
    root,
    update(pose, reducedMotion = false) {
      rig.update(pose);
      const idle = reducedMotion ? 0 : 1;
      root.position.x = pose.distance;
      root.position.y = pose.altitude + pose.gait * (0.10 + Math.sin(pose.phase * 2) * 0.07)
        + pose.flight * Math.sin(pose.time * 2.1) * 0.06;
      root.rotation.z = pose.pitch + pose.gait * Math.sin(pose.phase) * 0.035;
      tail.rotation.x = Math.sin(pose.time * 0.75) * (0.035 * idle + pose.gait * 0.06);
      tail.rotation.z = Math.sin(pose.time * 0.58) * 0.018 * idle - Math.min(pose.speed / 5, 1) * 0.62;
      // Check the animated hoof soles, including the body's pitch, before rendering.
      root.updateMatrixWorld(true);
      let lowest = 0;
      for (const hoof of hooves) {
        for (const x of [-0.14, 0.14]) {
          hoofBottom.set(x, -0.095, 0).applyMatrix4(hoof.matrixWorld);
          lowest = Math.min(lowest, hoofBottom.y);
        }
      }
      root.position.y -= lowest;
    },
  };
}
