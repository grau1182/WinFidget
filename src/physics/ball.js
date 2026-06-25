import { Point } from "./constraints.js";

// The fidget ball. Backed by a single heavy Verlet point so it swings with
// satisfying inertia at the end of the rope.
export class Ball {
  constructor(x, y, radius = 34) {
    this.radius = radius;
    this.point = new Point(x, y, { radius, mass: 4 });
  }

  get x() {
    return this.point.x;
  }

  get y() {
    return this.point.y;
  }

  contains(px, py, pad = 6) {
    return Math.hypot(px - this.x, py - this.y) <= this.radius + pad;
  }
}
