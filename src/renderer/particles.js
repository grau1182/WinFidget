// Lightweight particle system: spark bursts (on bounce/collision) and a fading
// motion trail behind the ball.

export class ParticleSystem {
  constructor() {
    this.sparks = [];
    this.trail = [];
    this.maxTrail = 26;
  }

  burst(x, y, color, intensity = 1) {
    const count = Math.min(18, 4 + Math.round(intensity * 1.2));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (1 + Math.random() * 2.5) * (0.6 + intensity * 0.15);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.5,
        life: 1,
        decay: 0.02 + Math.random() * 0.03,
        size: 1.5 + Math.random() * 2,
        color,
      });
    }
  }

  pushTrail(x, y, color) {
    this.trail.push({ x, y, color });
    if (this.trail.length > this.maxTrail) this.trail.shift();
  }

  clearTrail() {
    this.trail.length = 0;
  }

  update() {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12; // gravity on sparks
      p.vx *= 0.98;
      p.life -= p.decay;
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
  }

  draw(ctx, ballRadius = 30) {
    // Trail (oldest -> newest), growing and fading.
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const f = (i + 1) / this.trail.length;
      ctx.globalAlpha = f * 0.35;
      ctx.beginPath();
      ctx.arc(t.x, t.y, ballRadius * 0.5 * f, 0, Math.PI * 2);
      ctx.fillStyle = t.color;
      ctx.fill();
    }

    // Sparks.
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }
}
