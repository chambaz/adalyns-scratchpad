import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMotionController } from '../src/motion.js';
import { rigBody } from '../src/rig.js';

function advance(motion, seconds, hz = 60) {
  for (let i = 0; i < seconds * hz; i++) motion.update(1 / hz);
  return motion.pose;
}

test('gallops, stops smoothly, takes off, and lands at ground level', () => {
  const motion = createMotionController();
  motion.request('gallop');
  advance(motion, 2);
  assert.ok(motion.pose.gait > 0.99);
  assert.ok(motion.pose.distance > 5);
  assert.equal(motion.pose.altitude, 0);
  motion.request('stand');
  advance(motion, 3);
  assert.ok(motion.pose.speed < 0.001);
  assert.ok(motion.pose.gait < 0.001);
  motion.request('fly');
  advance(motion, 3);
  assert.equal(motion.pose.state, 'flying');
  assert.equal(motion.pose.altitude, 3.2);
  assert.ok(motion.pose.flight > 0.98);
  assert.equal(motion.request('gallop'), false);
  assert.equal(motion.request('stand'), false);
  motion.request('land');
  advance(motion, 5);
  assert.equal(motion.pose.state, 'standing');
  assert.equal(motion.pose.altitude, 0);
  assert.ok(motion.pose.flight < 0.001);
  assert.ok(motion.pose.speed < 0.001);
});

test('repeated inputs cannot restart or interrupt a takeoff or landing', () => {
  const motion = createMotionController();
  motion.request('fly');
  for (let i = 0; i < 180; i++) {
    motion.request('fly');
    motion.request('stand');
    motion.update(1 / 60);
  }
  assert.equal(motion.pose.state, 'flying');
  motion.request('land');
  assert.equal(motion.request('fly'), false);
  advance(motion, 3);
  assert.equal(motion.pose.state, 'standing');
});

test('flight trajectories stay finite, continuous, and frame-rate independent', () => {
  const heights = [];
  for (const hz of [20, 60, 120]) {
    const motion = createMotionController();
    motion.request('fly');
    let previous = 0;
    for (let i = 0; i < hz * 2; i++) {
      const pose = motion.update(1 / hz);
      assert.ok(pose.altitude >= previous);
      assert.ok(pose.altitude - previous < 0.18);
      assert.ok(Object.values(pose).every((value) => typeof value !== 'number' || Number.isFinite(value)));
      previous = pose.altitude;
    }
    heights.push(motion.pose.altitude);
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) < 0.00001);
});

test('skinning preserves the rest sculpture and bends legs without moving the face', () => {
  const geometry = new THREE.BufferGeometry();
  const points = [new THREE.Vector3(1.94, 3.68, 0.2), new THREE.Vector3(1.07, 0.6, 0.33), new THREE.Vector3(-1.2, 0.4, -0.33), new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0.4, 1.6, 0)];
  geometry.setFromPoints(points);
  const source = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  const rig = rigBody(source);
  rig.body.updateMatrixWorld(true);
  points.forEach((point, index) => {
    const transformed = rig.body.applyBoneTransform(index, point.clone());
    assert.ok(transformed.distanceTo(point) < 1e-6);
  });
  const weights = geometry.attributes.skinWeight;
  for (let i = 0; i < weights.count; i++) {
    assert.ok(Math.abs(weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i) - 1) < 1e-6);
  }
  rig.update({ phase: 1, gait: 1, flight: 0 });
  rig.body.updateMatrixWorld(true);
  assert.ok(rig.body.applyBoneTransform(0, points[0].clone()).distanceTo(points[0]) < 1e-6);
  assert.ok(rig.body.applyBoneTransform(1, points[1].clone()).distanceTo(points[1]) > 0.2);
  assert.ok(rig.body.applyBoneTransform(2, points[2].clone()).distanceTo(points[2]) > 0.2);
  assert.ok(rig.body.applyBoneTransform(3, points[3].clone()).distanceTo(points[3]) < 1e-6);
  assert.ok(rig.body.applyBoneTransform(4, points[4].clone()).distanceTo(points[4]) < 1e-6);
});
