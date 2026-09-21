import { MathUtils } from 'three';

const TAKEOFF_DURATION = 2.4;
const LANDING_DURATION = 2.6;
const FLIGHT_HEIGHT = 3.2;

export function createMotionController() {
  const pose = { state: 'standing', time: 0, phase: 0, altitude: 0, pitch: 0, gait: 0, flight: 0, speed: 0, distance: 0 };
  let transitionTime = 0;

  function request(action) {
    const grounded = pose.state === 'standing' || pose.state === 'galloping';
    if (grounded && action === 'stand') pose.state = 'standing';
    else if (grounded && action === 'gallop') pose.state = 'galloping';
    else if (grounded && action === 'fly') pose.state = 'taking-off';
    else if (pose.state === 'flying' && action === 'land') pose.state = 'landing';
    else return false;
    transitionTime = 0;
    return true;
  }

  function update(delta) {
    pose.time += delta;
    transitionTime += delta;
    let targetGait = 0;
    let targetFlight = 0;
    let targetSpeed = 0;
    pose.pitch = 0;

    if (pose.state === 'galloping') {
      targetGait = 1;
      targetSpeed = 4.4;
    } else if (pose.state === 'taking-off') {
      const progress = Math.min(transitionTime / TAKEOFF_DURATION, 1);
      const lift = MathUtils.smootherstep(progress, 0.18, 1);
      pose.altitude = FLIGHT_HEIGHT * lift;
      pose.pitch = Math.sin(progress * Math.PI) * 0.22;
      targetGait = 1 - lift;
      targetFlight = lift;
      targetSpeed = 4.8;
      if (progress === 1) pose.state = 'flying';
    } else if (pose.state === 'flying') {
      pose.altitude = FLIGHT_HEIGHT;
      pose.pitch = 0.025;
      targetFlight = 1;
      targetSpeed = 5.2;
    } else if (pose.state === 'landing') {
      const progress = Math.min(transitionTime / LANDING_DURATION, 1);
      const descent = MathUtils.smootherstep(progress, 0, 1);
      pose.altitude = FLIGHT_HEIGHT * (1 - descent);
      pose.pitch = -Math.sin(progress * Math.PI) * 0.13;
      targetFlight = 1 - MathUtils.smoothstep(progress, 0.2, 0.8);
      targetGait = Math.sin(progress * Math.PI) * 0.35;
      targetSpeed = 5.2 * (1 - descent);
      if (progress === 1) pose.state = 'standing';
    }

    pose.gait = MathUtils.damp(pose.gait, targetGait, 7, delta);
    pose.flight = MathUtils.damp(pose.flight, targetFlight, 7, delta);
    pose.speed = MathUtils.damp(pose.speed, targetSpeed, 3, delta);
    pose.distance += pose.speed * delta;
    pose.phase += delta * (7 + pose.speed * 0.55);
    return pose;
  }

  return { pose, request, update };
}
