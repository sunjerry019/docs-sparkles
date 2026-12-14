// Full-viewport overlay canvas + pooled particle system.
// The animation loop only runs while particles are alive.
(() => {
  const SPK = globalThis.SPK;
  if (SPK.Engine) return;

  const TAU = Math.PI * 2;

  const DEFAULTS = {
    tag: "", // optional group name, for countTag()
    type: "dot", // dot | star4 | diamond | glyph | confetti | ring | flash | text | edgeGlow
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gravity: 0,
    drag: 1, // velocity multiplier per 1/60 s
    life: 600, // ms
    delay: 0, // ms before it appears
    size: 3,
    rot: 0,
    vrot: 0,
    color: "#fff",
    twinkle: 0, // twinkle speed (0 = none)
    phase: 0,
    glow: 0.22, // star4: opacity of the soft halo
    // confetti
    flip: 0, // flip speed (the piece turns over as it falls)
    sway: 0, // side-to-side drift amplitude, px/s
    swaySpeed: 0,
    // ring / flash
    r0: 0,
    r1: 40,
    lineWidth: 3,
    // text
    text: "",
    font: "system-ui",
  };

  const easeOutCubic = (k) => 1 - Math.pow(1 - k, 3);
  const easeOutBack = (k) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
  };

  function starPath(ctx, s) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s : s * 0.32;
      const a = (i / 8) * TAU;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  }

  class Engine {
    constructor(maxParticles) {
      this.max = maxParticles;
      this.live = [];
      this.pool = [];
      this.running = false;
      this.last = 0;

      const c = document.createElement("canvas");
      c.setAttribute("aria-hidden", "true");
      c.dataset.sparkles = "overlay";
      Object.assign(c.style, {
        position: "fixed",
        left: "0",
        top: "0",
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: "2147483647",
      });
      document.documentElement.appendChild(c);
      this.canvas = c;
      this.ctx = c.getContext("2d");

      this.resize();
      window.addEventListener("resize", () => this.resize(), { passive: true });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.clear();
      });
      this.frame = this.frame.bind(this);
    }

    resize() {
      this.dpr = window.devicePixelRatio || 1;
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
    }

    spawn(props) {
      if (this.live.length >= this.max) return null;
      const p = this.pool.pop() || {};
      Object.assign(p, DEFAULTS, props);
      p.age = 0;
      this.live.push(p);
      if (!this.running) {
        this.running = true;
        this.last = performance.now();
        requestAnimationFrame(this.frame);
      }
      return p;
    }

    countTag(tag) {
      let n = 0;
      for (const p of this.live) if (p.tag === tag) n++;
      return n;
    }

    clear() {
      while (this.live.length) this.pool.push(this.live.pop());
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);

      const live = this.live;
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        if (p.delay > 0) {
          p.delay -= dt * 1000;
          continue;
        }
        p.age += dt * 1000;
        if (p.age >= p.life) {
          live[i] = live[live.length - 1];
          live.pop();
          this.pool.push(p);
          continue;
        }
        const d = Math.pow(p.drag, dt * 60);
        p.vx *= d;
        p.vy = p.vy * d + p.gravity * dt;
        p.x += p.vx * dt;
        if (p.sway) p.x += Math.sin(p.age * 0.001 * p.swaySpeed + p.phase) * p.sway * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        this.draw(ctx, p, p.age / p.life);
      }

      if (live.length) {
        requestAnimationFrame(this.frame);
      } else {
        this.running = false;
        ctx.clearRect(0, 0, this.w, this.h);
      }
    }

    draw(ctx, p, k) {
      let alpha = 1 - k * k;
      if (p.twinkle) alpha *= 0.6 + 0.4 * Math.sin(p.age * 0.001 * p.twinkle + p.phase);
      if (alpha <= 0.01) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      ctx.translate(p.x, p.y);

      switch (p.type) {
        case "star4": {
          ctx.rotate(p.rot);
          ctx.globalAlpha = alpha * Math.min(1, p.glow);
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 2, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = alpha;
          starPath(ctx, p.size * 1.6);
          ctx.fill();
          break;
        }
        case "diamond": {
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size * 0.7, -p.size * 0.7, p.size * 1.4, p.size * 1.4);
          break;
        }
        case "confetti": {
          ctx.rotate(p.rot);
          // Turning over: squash vertically; never fully flat so it doesn't vanish.
          ctx.scale(1, Math.max(0.15, Math.abs(Math.cos(p.age * 0.001 * p.flip + p.phase))));
          ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
          break;
        }
        case "edgeGlow": {
          // Full-window rainbow glow along the edges (jackpot). Ignores x/y.
          ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
          ctx.globalAlpha = Math.sin(Math.PI * k) * 0.5;
          const band = Math.min(this.w, this.h) * 0.12;
          const hue = p.phase + p.age * 0.24;
          const edges = [
            [0, 0, 0, band, 0, 0, this.w, band],
            [0, this.h, 0, this.h - band, 0, this.h - band, this.w, band],
            [0, 0, band, 0, 0, 0, band, this.h],
            [this.w, 0, this.w - band, 0, this.w - band, 0, band, this.h],
          ];
          edges.forEach(([x0, y0, x1, y1, rx, ry, rw, rh], i) => {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            g.addColorStop(0, `hsl(${((hue + i * 90) % 360).toFixed(0)} 100% 60%)`);
            g.addColorStop(1, "hsla(0, 0%, 100%, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(rx, ry, rw, rh);
          });
          break;
        }
        case "glyph": {
          ctx.rotate(p.rot);
          ctx.font = `${Math.round(p.size * 4)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("✦", 0, 0);
          break;
        }
        case "ring": {
          const e = easeOutCubic(k);
          ctx.globalAlpha = 1 - e;
          ctx.lineWidth = Math.max(0.5, p.lineWidth * (1 - e));
          ctx.beginPath();
          ctx.arc(0, 0, p.r0 + (p.r1 - p.r0) * e, 0, TAU);
          ctx.stroke();
          break;
        }
        case "flash": {
          const r = p.r0 + (p.r1 - p.r0) * easeOutCubic(k);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
          g.addColorStop(0, p.color);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = (1 - k) * 0.7;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.fill();
          break;
        }
        case "text": {
          const pop = easeOutBack(Math.min(1, k * 4));
          ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
          ctx.rotate(p.rot);
          ctx.scale(pop, pop);
          ctx.font = `800 ${Math.round(p.size)}px ${p.font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineJoin = "round";
          ctx.lineWidth = 4;
          ctx.strokeStyle = "rgba(255,255,255,0.95)";
          ctx.strokeText(p.text, 0, 0);
          ctx.fillText(p.text, 0, 0);
          break;
        }
        default: {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  SPK.Engine = Engine;
})();
