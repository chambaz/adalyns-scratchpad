export const TAU = Math.PI * 2;
export const NET_RANGE = 5;
export const LIMITS = { x: 25, z: 20 };
export const ROUTE = [
  [-4, 0], [1, -10], [12, -12], [19, -4], [16, 8],
  [9, 14], [-5, 15], [-17, 9], [-19, -2], [-13, -10], [-6, -7],
];
export const ROCKS = [
  [-6.7, 1.5, 1.05], [5.7, 4, 1.25], [6.9, 5.1, .8], [1, 8, .8],
  [-10.5, -4, 1], [-11.6, -4.6, .75], [10.1, -3.9, 1.1], [-2, -12, 1.0],
  [16.2, 3, .8], [-14.5, 5, .95], [20.2, -9, 1.4],
];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (a, b, speed) => a + clamp(gap(a, b), -speed, speed);

export function routePoint(t) {
  const i = Math.floor(t);
  const f = t - i;
  const P = (n) => ROUTE[(n + ROUTE.length) % ROUTE.length];
  return P(i).map((b, axis) => {
    const a = P(i - 1)[axis], c = P(i + 1)[axis], d = P(i + 2)[axis];
    return .5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f +
      (-a + 3 * b - 3 * c + d) * f * f * f);
  });
}

const trail = Array.from({length: ROUTE.length * 12}, (_, i) => {
  const [x, z] = routePoint(i / 12);
  return {x, z};
});

function move(actor, speed, dt, radius) {
  actor.x += Math.sin(actor.heading) * speed * dt;
  actor.z += Math.cos(actor.heading) * speed * dt;
  constrain(actor, radius);
}

function constrain(actor, radius) {
  for (const [x, z, size] of ROCKS) {
    const dx = actor.x - x, dz = actor.z - z;
    const d = Math.hypot(dx, dz);
    const min = size + radius;
    if (d < min) {
      actor.x = x + (d ? dx / d : 1) * min;
      actor.z = z + (d ? dz / d : 0) * min;
    }
  }
  actor.x = clamp(actor.x, -LIMITS.x + radius, LIMITS.x - radius);
  actor.z = clamp(actor.z, -LIMITS.z + radius, LIMITS.z - radius);
}

export class Chase {
  constructor() {
    this.player = {x: -5, z: 11, heading: Math.PI, speed: 0, gait: 0, stamina: 1};
    this.rex = {x: -4, z: 0, heading: 2.7, speed: 0, gait: 0, phase: 'run', timer: 0, cooldown: 2.1, waypoint: 2};
    this.elapsed = 0;
    this.net = null;
    this.reload = 0;
    this.result = null;
    this.event = '';
    this.breathing = false;
  }

  get distance() { return distance(this.player, this.rex); }
  get close() { return this.distance <= NET_RANGE; }
  get safeAngle() {
    const dino = this.rex;
    return dino.phase === 'recover' || (dino.phase === 'run' &&
      Math.abs(gap(dino.heading, angleTo(dino, this.player))) > 1.23);
  }
  get canCatch() { return this.close && this.safeAngle && !this.reload && !this.net; }

  throwNet() {
    if (this.result || this.reload || this.net) return false;
    const hit = this.canCatch;
    this.net = {
      x: this.player.x,
      z: this.player.z,
      heading: this.player.heading,
      duration: .29,
      time: 0,
      hit,
    };
    this.reload = .75;
    this.event = 'throw';
    return true;
  }

  step(dt, control = {}) {
    if (this.result) return;
    this.event = '';
    this.elapsed += dt;
    const p = this.player, d = this.rex;
    const mx = control.x || 0, mz = control.z || 0;
    const moving = Math.hypot(mx, mz) > .01;
    if (p.stamina <= .001) this.breathing = true;
    if (!control.sprint && p.stamina > .18) this.breathing = false;
    const sprint = moving && control.sprint && !this.breathing;
    p.stamina = clamp(p.stamina + dt * (sprint ? -.41 : .27), 0, 1);
    p.speed = lerp(p.speed, moving ? (sprint ? 9.6 : 5.65) : 0, Math.min(1, 15 * dt));
    if (moving) {
      p.heading = turn(p.heading, Math.atan2(mx, mz), 19 * dt);
      const direction = Math.hypot(mx, mz);
      p.x += mx / direction * p.speed * dt;
      p.z += mz / direction * p.speed * dt;
      constrain(p, .44);
    } else {
      move(p, p.speed, dt, .44);
    }
    const bodyGap = distance(p, d);
    const bodyRadius = 1.24;
    if (bodyGap < bodyRadius) {
      const outward = bodyGap > .001 ? angleTo(d, p) : p.heading + Math.PI;
      p.x = d.x + Math.sin(outward) * bodyRadius;
      p.z = d.z + Math.cos(outward) * bodyRadius;
      constrain(p, .44);
    }
    p.gait += dt * p.speed * 1.75;

    d.timer = Math.max(0, d.timer - dt);
    d.cooldown = Math.max(0, d.cooldown - dt);
    this.reload = Math.max(0, this.reload - dt);
    if (d.phase === 'run') {
      this.runRex(dt);
    } else if (d.phase === 'windup') {
      if (d.timer > .47) d.heading = turn(d.heading, angleTo(d, p), dt * 9);
      d.speed = 0;
      if (d.timer === 0) {
        d.phase = 'bite';
        d.timer = .38;
        this.event = 'bite';
      }
    } else if (d.phase === 'bite') {
      d.speed = 11.7;
      move(d, d.speed, dt, .75);
      if (this.distance < 3 && Math.abs(gap(d.heading, angleTo(d, p))) < .69) {
        this.result = 'lost';
      } else if (d.timer === 0) {
        d.phase = 'recover';
        d.timer = 1.05;
      }
    } else {
      d.speed = 0;
      if (d.timer === 0) {
        d.phase = 'run';
        d.cooldown = 2.6;
        let nearest = 0;
        for (let i = 1; i < trail.length; i += 1) {
          if (distance(d, trail[i]) < distance(d, trail[nearest])) nearest = i;
        }
        d.waypoint = (nearest + 6) % trail.length;
      }
    }
    d.gait += dt * d.speed * 1.31;

    if (this.net && !this.result) {
      this.net.time += dt;
      if (this.net.time >= this.net.duration) {
        if (this.net.hit) this.result = 'won';
        else {
          this.event = 'miss';
          this.net = null;
        }
      }
    }
  }

  runRex(dt) {
    const d = this.rex;
    if (this.distance < 7.8 && !d.cooldown && !this.net?.hit) {
      d.phase = 'windup';
      d.timer = .96;
      this.event = 'warning';
      return;
    }
    let target = trail[d.waypoint];
    for (let i = 0; i < 5 && distance(d, target) < 2; i += 1) {
      d.waypoint = (d.waypoint + 1) % trail.length;
      target = trail[d.waypoint];
    }
    d.speed = 5.25 + Math.sin(this.elapsed * .77) * .43;
    d.heading = turn(d.heading, angleTo(d, target), dt * 5);
    move(d, d.speed, dt, .75);
  }
}
