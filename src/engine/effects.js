// What the particles do: sparkles per keystroke, a crumble on delete, and the
// line-complete celebration. Step 4 of the plan adds more celebration variants here.
(() => {
  const SPK = globalThis.SPK;
  if (SPK.Effects) return;

  const C = SPK.config;
  const { rand, randInt, pick, chance, jitter, pickFresh, weightedPick } = SPK.random;
  const TAU = Math.PI * 2;

  class Effects {
    constructor(engine) {
      this.engine = engine;
      this.paletteIndex = randInt(0, C.palettes.length - 1);
      this.lastWord = null;
      this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    }

    get scale() {
      return this.reducedMotion.matches ? C.reducedMotionScale : 1;
    }

    count(min, max) {
      return Math.max(1, Math.round(randInt(min, max) * this.scale));
    }

    color() {
      const [h, s, l] = pick(C.palettes[this.paletteIndex].colors);
      return `hsl(${jitter(h, C.hueJitter).toFixed(0)} ${s}% ${l}%)`;
    }

    maybeChangePalette(p) {
      if (!chance(p)) return;
      const indices = C.palettes.map((_, i) => i);
      this.paletteIndex = pickFresh(indices, this.paletteIndex);
      SPK.log("palette →", C.palettes[this.paletteIndex].name);
    }

    // caret = { x, y, h }: sparkles start just outside the caret and drift away from the line.
    sparkle(caret) {
      const S = C.sparkle;
      const up = S.emitFrom !== "below";
      const dir = up ? -1 : 1;
      const y = up ? caret.y - S.gapPx : caret.y + caret.h + S.gapPx;
      const centre = dir * (Math.PI / 2); // straight up or straight down
      const spread = chance(S.wideChance) ? S.spreadWide : S.spreadNarrow;
      const size = weightedPick(S.counts);
      const room = S.maxAlive - this.engine.countTag("sparkle");
      const n = Math.min(room, this.count(size.min, size.max));
      for (let i = 0; i < n; i++) {
        // Spread angles evenly across the fan (with jitter) so a puff never bunches up.
        const slot = n === 1 ? rand(-1, 1) : (i / (n - 1)) * 2 - 1;
        const angle = centre + spread * Math.max(-1, Math.min(1, slot + rand(-0.3, 0.3)));
        const speed = rand(S.speedMin, S.speedMax);
        this.engine.spawn({
          tag: "sparkle",
          type: pick(S.shapes),
          x: caret.x + rand(-S.spawnJitterX, S.spawnJitterX),
          y: y + dir * rand(0, 3),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: dir * rand(S.driftMin, S.driftMax),
          drag: 0.93,
          life: rand(S.lifeMin, S.lifeMax),
          size: rand(S.sizeMin, S.sizeMax),
          rot: rand(0, TAU),
          vrot: rand(-6, 6),
          color: this.color(),
          twinkle: chance(0.5) ? rand(10, 25) : 0,
          phase: rand(0, TAU),
        });
      }
    }

    // Backspace: a few dull bits drop from the bottom of the caret.
    crumble(caret) {
      const n = this.count(2, 4);
      for (let i = 0; i < n; i++) {
        const [h] = pick(C.palettes[this.paletteIndex].colors);
        this.engine.spawn({
          type: chance(0.5) ? "dot" : "diamond",
          x: caret.x + rand(-3, 3),
          y: caret.y + caret.h + 2,
          vx: rand(-30, 30),
          vy: rand(0, 30),
          gravity: rand(350, 500),
          drag: 0.97,
          life: rand(350, 600),
          size: rand(1.2, 2.5),
          rot: rand(0, TAU),
          vrot: rand(-4, 4),
          color: `hsl(${h} 15% 65%)`,
        });
      }
    }

    // size: "big" (Enter) | "small" (soft wrap)
    celebrate(x, y, size) {
      const P = C.celebrate[size];
      const e = this.engine;
      const reduced = this.reducedMotion.matches;

      if (!reduced) {
        e.spawn({ type: "flash", x, y, r0: 4, r1: rand(P.ringMin * 0.6, P.ringMax * 0.8), life: 260, color: this.color() });
      }

      // The "bing": an expanding ring, sometimes a second one just after.
      const ringColor = this.color();
      e.spawn({ type: "ring", x, y, r0: 3, r1: rand(P.ringMin, P.ringMax), lineWidth: rand(3, 5), life: rand(480, 650), color: ringColor });
      if (chance(P.doubleRingChance)) {
        e.spawn({ type: "ring", x, y, r0: 3, r1: rand(P.ringMin * 1.2, P.ringMax * 1.4), lineWidth: rand(2, 3), life: rand(550, 750), delay: rand(70, 140), color: this.color() });
      }

      // Burst of stars, roughly evenly spaced with jitter.
      const n = this.count(P.burstMin, P.burstMax);
      const spin = rand(0, TAU);
      for (let i = 0; i < n; i++) {
        const angle = spin + (i / n) * TAU + rand(-0.25, 0.25);
        const speed = rand(110, 320) * (size === "big" ? 1 : 0.6);
        e.spawn({
          type: pick(["star4", "star4", "dot", "glyph", "diamond"]),
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: rand(180, 320),
          drag: 0.92,
          life: rand(600, 1100),
          size: rand(2.5, 5.5),
          rot: rand(0, TAU),
          vrot: rand(-8, 8),
          color: this.color(),
          twinkle: chance(0.4) ? rand(12, 24) : 0,
          phase: rand(0, TAU),
        });
      }

      // A word pops up.
      if (chance(P.wordChance)) {
        const word = pickFresh(C.words, this.lastWord);
        this.lastWord = word;
        e.spawn({
          type: "text",
          text: word,
          font: pick(C.fonts),
          x: x + rand(-10, 10),
          y: y - rand(14, 24),
          vy: -rand(40, 80),
          vx: rand(-15, 15),
          drag: 0.97,
          life: rand(1000, 1400),
          size: size === "big" ? rand(20, 30) : rand(14, 18),
          rot: rand(-0.25, 0.25),
          color: this.color(),
        });
      }

      this.maybeChangePalette(C.celebrate.paletteChangeChance);
    }
  }

  SPK.Effects = Effects;
})();
