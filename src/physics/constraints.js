// Low-level Verlet primitives: a point mass and a distance constraint.
// Positions are stored in CSS pixels. Velocity is implicit (current - previous
// position), which is the defining trait of Verlet integration.

export class Point {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    // Previous position. The implicit velocity is (x - ox, y - oy).
    this.ox = x;
    this.oy = y;
    // Accumulated acceleration for the current step.
    this.ax = 0;
    this.ay = 0;
    this.pinned = options.pinned || false;
    this.radius = options.radius || 0;
    this.mass = options.mass || 1;
  }

  get vx() {
    return this.x - this.ox;
  }

  get vy() {
    return this.y - this.oy;
  }

  applyForce(fx, fy) {
    // a = F / m
    this.ax += fx / this.mass;
    this.ay += fy / this.mass;
  }

  /**
   * Verlet integration step.
   * @param {number} dt   Time step in seconds.
   * @param {number} drag Velocity retention per step (air friction). 1 = none.
   */
  integrate(dt, drag) {
    if (this.pinned) {
      this.ax = 0;
      this.ay = 0;
      return;
    }
    const vx = (this.x - this.ox) * drag;
    const vy = (this.y - this.oy) * drag;
    this.ox = this.x;
    this.oy = this.y;
    this.x += vx + this.ax * dt * dt;
    this.y += vy + this.ay * dt * dt;
    this.ax = 0;
    this.ay = 0;
  }

  /** Set the implicit velocity directly (px per step). */
  setVelocity(vx, vy) {
    this.ox = this.x - vx;
    this.oy = this.y - vy;
  }

  /** Teleport without imparting velocity. */
  place(x, y) {
    this.x = x;
    this.y = y;
    this.ox = x;
    this.oy = y;
  }
}

export class DistanceConstraint {
  /**
   * @param {Point} p0
   * @param {Point} p1
   * @param {number|null} length    Rest length. Defaults to current distance.
   * @param {number} stiffness      0..1, how strongly the constraint is enforced per iteration.
   */
  constructor(p0, p1, length = null, stiffness = 1) {
    this.p0 = p0;
    this.p1 = p1;
    this.length = length ?? Math.hypot(p1.x - p0.x, p1.y - p0.y);
    this.stiffness = stiffness;
  }

  solve() {
    const { p0, p1 } = this;
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dist = Math.hypot(dx, dy) || 1e-6;
    // Positive when the constraint is stretched beyond its rest length.
    const diff = ((dist - this.length) / dist) * this.stiffness;

    const m0 = p0.pinned ? 0 : 1;
    const m1 = p1.pinned ? 0 : 1;
    const tm = m0 + m1;
    if (tm === 0) return;

    // Each point moves toward the other in proportion to its movable share.
    const f0 = m0 / tm;
    const f1 = m1 / tm;

    p0.x += dx * diff * f0;
    p0.y += dy * diff * f0;
    p1.x -= dx * diff * f1;
    p1.y -= dy * diff * f1;
  }
}

/**
 * Keep a point inside the rectangular bounds, reflecting velocity with
 * restitution (bounce) and tangential friction along the touched edge.
 * Returns the impact speed (px/step) when an edge was hit, otherwise 0.
 */
export function applyBounds(point, bounds, bounce, edgeFriction) {
  if (point.pinned) return 0;
  const r = point.radius || 0;
  let impact = 0;
  let vx = point.x - point.ox;
  let vy = point.y - point.oy;

  if (point.x < r) {
    impact = Math.max(impact, Math.abs(vx));
    point.x = r;
    point.ox = point.x + vx * bounce;
    point.oy = point.y - vy * edgeFriction;
  } else if (point.x > bounds.w - r) {
    impact = Math.max(impact, Math.abs(vx));
    point.x = bounds.w - r;
    point.ox = point.x + vx * bounce;
    point.oy = point.y - vy * edgeFriction;
  }

  vx = point.x - point.ox;
  vy = point.y - point.oy;

  if (point.y < r) {
    impact = Math.max(impact, Math.abs(vy));
    point.y = r;
    point.oy = point.y + vy * bounce;
    point.ox = point.x - vx * edgeFriction;
  } else if (point.y > bounds.h - r) {
    impact = Math.max(impact, Math.abs(vy));
    point.y = bounds.h - r;
    point.oy = point.y + vy * bounce;
    point.ox = point.x - vx * edgeFriction;
  }

  return impact;
}
