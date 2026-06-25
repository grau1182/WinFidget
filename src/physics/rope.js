import { Point, DistanceConstraint } from "./constraints.js";

// A chain of Verlet points connecting a fixed anchor to the ball. Behaves like
// a pendulum/string. Supports cutting (ball detaches and falls) and
// reconnecting (rope is rebuilt from the anchor to the ball's current spot).
export class Rope {
  constructor(world, anchor, ballPoint, options = {}) {
    this.world = world;
    this.ballPoint = ballPoint;
    this.segments = options.segments ?? 16;
    this.stiffness = options.stiffness ?? 0.9;
    // Total rest length of the rope (sum of all segment lengths).
    this.length =
      options.length ??
      Math.hypot(ballPoint.x - anchor.x, ballPoint.y - anchor.y);

    this.anchor = new Point(anchor.x, anchor.y, { pinned: true });
    this.nodes = []; // anchor + intermediate points (the ball is separate)
    this.constraints = [];
    this.attached = true;

    this._build();
  }

  _build() {
    const a = this.anchor;
    const b = this.ballPoint;
    const n = this.segments;
    const segLen = this.length / n;

    const intermediate = [];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      intermediate.push(
        new Point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, { mass: 0.25 })
      );
    }

    this.nodes = [a, ...intermediate];
    for (const node of this.nodes) this.world.addPoint(node);

    const chain = [a, ...intermediate, b];
    for (let i = 0; i < chain.length - 1; i++) {
      const c = new DistanceConstraint(chain[i], chain[i + 1], segLen, this.stiffness);
      this.constraints.push(c);
      this.world.addConstraint(c);
    }
  }

  setLength(total) {
    this.length = Math.max(20, total);
    const segLen = this.length / this.segments;
    for (const c of this.constraints) c.length = segLen;
  }

  setStiffness(value) {
    this.stiffness = Math.max(0.05, Math.min(1, value));
    for (const c of this.constraints) c.stiffness = this.stiffness;
  }

  cut() {
    if (!this.attached) return;
    this.attached = false;
    for (const c of this.constraints) this.world.removeConstraint(c);
    for (const node of this.nodes) this.world.removePoint(node);
    this.constraints = [];
    this.nodes = [];
  }

  reconnect() {
    if (this.attached) return;
    this.attached = true;
    this._build();
  }

  setAnchor(x, y) {
    this.anchor.place(x, y);
  }

  // Points to draw, from anchor down to the ball. Null when cut.
  chain() {
    if (!this.attached) return null;
    return [...this.nodes, this.ballPoint];
  }
}
