import * as THREE from 'three';

// Rest-pose joints match the sculpted leg volumes. Skinning preserves the
// continuous coat through the shoulders, knees, stifles, and hocks.
export function rigBody(source) {
  source.updateMatrix();
  const geometry = source.geometry;
  geometry.applyMatrix4(source.matrix);
  const body = new THREE.SkinnedMesh(geometry, source.material);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  const pelvis = new THREE.Bone();
  pelvis.name = 'body';
  body.add(pelvis);
  const bones = [pelvis];
  const legs = [];

  for (const side of [1, -1]) {
    const z = side * 0.33;
    const front = side === 1 ? 0.12 : -0.24;
    const rear = side === 1 ? 0.05 : -0.20;
    for (const [name, points] of [
      ['front', [[0.70 + front, 2.10, z], [0.96 + front, 1.13, z], [0.94 + front, 0.32, z]]],
      ['rear', [[-1.14 + rear, 2.12, z], [-0.95 + rear, 1.49, z], [-1.33 + rear, 0.87, z], [-1.25 + rear, 0.30, z]]],
    ]) {
      let parent = pelvis;
      const joints = points.map((point, index) => {
        const bone = new THREE.Bone();
        bone.name = `${name}-${side}-${index}`;
        bone.position.set(...point);
        if (index > 0) bone.position.sub(new THREE.Vector3(...points[index - 1]));
        parent.add(bone);
        parent = bone;
        bones.push(bone);
        return { bone, index: bones.length - 1, point };
      });
      legs.push({ name, side, joints });
    }
  }

  const positions = geometry.attributes.position;
  const indices = new Uint16Array(positions.count * 4);
  const weights = new Float32Array(positions.count * 4);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const side = positions.getZ(i) >= 0 ? 1 : -1;
    const leg = legs.find((candidate) => candidate.side === side && candidate.name === (x >= 0 ? 'front' : 'rear'));
    const hipX = leg.joints[0].point[0];
    const influence = (1 - THREE.MathUtils.smoothstep(y, 1.55, 2.55))
      * (1 - THREE.MathUtils.smoothstep(Math.abs(x - hipX), 0.40, 0.75))
      * THREE.MathUtils.smoothstep(Math.abs(positions.getZ(i)), 0, 0.12);
    let upper = leg.joints[0].index;
    let lower = upper;
    let blend = 0;
    for (let j = 1; j < leg.joints.length; j++) {
      const joint = leg.joints[j];
      const amount = 1 - THREE.MathUtils.smoothstep(y, joint.point[1] - 0.13, joint.point[1] + 0.13);
      if (amount > 0) {
        upper = leg.joints[j - 1].index;
        lower = joint.index;
        blend = amount;
      }
    }
    indices.set([0, upper, lower, 0], i * 4);
    weights.set([1 - influence, influence * (1 - blend), influence * blend, 0], i * 4);
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  body.bind(new THREE.Skeleton(bones));

  function attachHoof(hoof, front, side) {
    const leg = legs.find((candidate) => candidate.name === (front ? 'front' : 'rear') && candidate.side === side);
    body.updateMatrixWorld(true);
    leg.joints.at(-1).bone.attach(hoof);
  }

  function update(pose) {
    for (const leg of legs) {
      const front = leg.name === 'front';
      const phase = pose.phase + (leg.side === 1 ? 0 : 0.62) + (front ? 0 : 2.5);
      const swing = Math.sin(phase);
      const fold = Math.max(0, Math.sin(phase + 0.7));
      const gait = pose.gait * (1 - pose.flight);
      const flight = pose.flight;
      leg.joints[0].bone.rotation.z = swing * (front ? 0.68 : 0.58) * gait + (front ? 0.36 : 0.50) * flight;
      leg.joints[1].bone.rotation.z = (front ? -1.15 : 0.90) * fold * gait + (front ? -1.10 : 0.65) * flight;
      leg.joints[2].bone.rotation.z = (front ? 0.30 : -0.75) * fold * gait + (front ? 0.28 : -1.35) * flight;
      if (!front) leg.joints[3].bone.rotation.z = 0.20 * fold * gait + 0.60 * flight;
    }
  }

  return { body, attachHoof, update };
}
