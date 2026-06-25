import { applyBounds } from "./constraints.js";

// The Verlet world: owns points and constraints, applies gravity, integrates,
// and resolves constraints with a fixed number of relaxation iterations.
export class World {
  constructor(options = {}) {
    this.points = [];
    this.constraints = [];
    // Gravity in px/s^2. Tunable later via the settings panel.
    this.gravity = options.gravity ?? 2600;
    // Air drag: fraction of velocity retained each step (1 = frictionless).
    this.drag = options.drag ?? 0.992;
    // Restitution against screen edges (0 = dead stop, 1 = perfect bounce).
    this.bounce = options.bounce ?? 0.55;
    // Tangential energy loss when sliding along an edge.
    this.edgeFriction = options.edgeFriction ?? 0.92;
    // Constraint relaxation iterations per step. More = stiffer rope.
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

  setBounds(w, h) {
    this.bounds.w = w;
    this.bounds.h = h;
  }

  step(dt) {
    for (const p of this.points) {
      if (!p.pinned) p.applyForce(0, this.gravity * p.mass);
      p.integrate(dt, this.drag);
    }

    for (let i = 0; i < this.iterations; i++) {
      for (const c of this.constraints) c.solve();
      for (const p of this.points) {
        applyBounds(p, this.bounds, this.bounce, this.edgeFriction);
      }
    }
  }
}
