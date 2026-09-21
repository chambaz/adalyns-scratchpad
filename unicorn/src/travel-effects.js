import * as THREE from 'three';

export function createTravelEffects(scene) {
  // Scattered ground details provide a stable visual reference for forward motion.
  const stones = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: '#70705a', roughness: 1 }),
    160,
  );
  stones.receiveShadow = true;
  stones.frustumCulled = false;
  const transform = new THREE.Object3D();
  const patch = new THREE.Group();
  patch.add(stones);
  scene.add(patch);

  const count = 100;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.25, '#ffffffaa');
  gradient.addColorStop(1, '#ffffff00');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 32, 32);
  const map = new THREE.CanvasTexture(canvas);
  const particles = new THREE.Points(geometry, new THREE.PointsMaterial({ map, size: 0.12, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  particles.frustumCulled = false;
  scene.add(particles);
  let next = 0;
  let emission = 0;

  return {
    update(delta, pose, reducedMotion) {
      patch.position.x = pose.distance;
      for (let i = 0; i < stones.count; i++) {
        const seedX = ((i * 7.319) % 40) - 20;
        const x = THREE.MathUtils.euclideanModulo(seedX - pose.distance + 20, 40) - 20;
        const z = ((i * 3.717) % 24) - 12;
        const size = 0.016 + (i % 5) * 0.009;
        transform.position.set(x, size * 0.22, z);
        transform.scale.set(size * 1.6, size * 0.5, size);
        transform.rotation.y = i;
        transform.updateMatrix();
        stones.setMatrixAt(i, transform.matrix);
      }
      stones.instanceMatrix.needsUpdate = true;

      emission += reducedMotion ? 0 : delta * pose.speed * 7;
      while (emission >= 1) {
        emission--;
        const airborne = pose.altitude > 0.4;
        const index = next++ % count;
        positions[index * 3] = pose.distance - 1.6;
        positions[index * 3 + 1] = airborne ? pose.altitude + 2.1 : 0.12;
        positions[index * 3 + 2] = Math.sin(next * 2.4) * 0.30;
        life[index] = 1;
      }
      for (let i = 0; i < count; i++) {
        life[i] = Math.max(0, life[i] - delta * 0.7);
        positions[i * 3 + 1] += delta * 0.15;
        positions[i * 3 + 2] += Math.sin(i * 7) * delta * 0.12;
        colors.set([life[i] * 0.6, life[i] * 0.43, life[i] * 0.20], i * 3);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
  };
}
