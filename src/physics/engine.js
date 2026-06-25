import { applyBounds } from "./constraints.js";

const EDGE_EVENT_THRESHOLD = 1.2; // px/step
const COLLISION_EVENT_THRESHOLD = 0.8;

// The Verlet world: owns points and constraints, applies gravity, integrates,
// resolves constraints, handles edge + ball-ball collisions, and reports
// collision events (consumed by the renderer for particles/sound).
export class World {
  constructor(options = {}) {
    this.points = [];
    this.constraints = [];
    // Round, collidable bodies (the balls).
    this.collidables = [];
    // Collision events for the current step: { type, x, y, speed }.
    this.events = [];

    this.gravity = options.gravity ?? 2600;
    this.drag = options.drag ?? 0.992;
    this.bounce = options.bounce ?? 0.55;
    this.edgeFriction = options.edgeFriction ?? 0.92;
    this.iterations = options.iterations ?? 18;
    this.bounds = options.bounds ?? { w: 800, h: 600 };
  }

  addPoint(point) {
    this.points.push(point);
    return point;
  }

  addConstraint(constraint) {
    this.constraints.push(constraint);
    return constraint;
  }

  removePoint(point) {
    const i = this.points.indexOf(point);
    if (i !== -1) this.points.splice(i, 1);
  }

  removeConstraint(constraint) {
    const i = this.constraints.indexOf(constraint);
    if (i !== -1) this.constraints.splice(i, 1);
  }

  addCollidable(point) {
    this.collidables.push(point);
    return point;
  }

  removeCollidable(point) {
    const i = this.collidables.indexOf(point);
    if (i !== -1) this.collidables.splice(i, 1);
  }

  setBounds(w, h) {
    this.bounds.w = w;
    this.bounds.h = h;
  }

  step(dt) {
    this.events.length = 0;

    for (const p of this.points) {
      if (!p.pinned) p.applyForce(0, this.gravity * p.mass);
      p.integrate(dt, this.drag);
    }

    for (let i = 0; i < this.iterations; i++) {
      for (const c of this.constraints) c.solve();
    }

    // Edge collisions (once per step, with event reporting for the balls).
    for (const p of this.points) {
      const impact = applyBounds(p, this.bounds, this.bounce, this.edgeFriction);
      if (impact > EDGE_EVENT_THRESHOLD && (p.radius || 0) > 0) {
        this.events.push({ type: "edge", x: p.x, y: p.y, speed: impact });
      }
    }

    this._resolveCollisions();
  }

  _resolveCollisions() {
    const list = this.collidables;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1e-6;
        const min = (a.radius || 0) + (b.radius || 0);
        if (dist >= min) continue;

        const overlap = min - dist;
        const nx = dx / dist;
        const ny = dy / dist;

        const wa = a.pinned ? 0 : 1;
        const wb = b.pinned ? 0 : 1;
        const tm = wa + wb || 1;

        a.x -= nx * overlap * (wa / tm);
        a.y -= ny * overlap * (wa / tm);
        b.x += nx * overlap * (wb / tm);
        b.y += ny * overlap * (wb / tm);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const speed = Math.abs(rvx * nx + rvy * ny);
        if (speed > COLLISION_EVENT_THRESHOLD) {
          this.events.push({
            type: "collision",
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            speed,
          });
        }
      }
    }
  }
}
