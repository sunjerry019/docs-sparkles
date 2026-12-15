// What the particles do: sparkles per keystroke (boosted by the typing streak), a crumble
// on delete, and the line-complete celebrations (several variants, picked by weight).
(() => {
  const SPK = globalThis.SPK;
  if (SPK.Effects) return;

  const C = SPK.config;
  const { rand, randInt, pick, chance, jitter, pickFresh, weightedPick } = SPK.random;
  const TAU = Math.PI * 2;
  const BURST_SHAPES = ["star4", "star4", "dot", "glyph", "diamond"];
  const rainbow = (i, n, offset = 0) => `hsl(${(((i / n) * 360 + offset) % 360).toFixed(0)} 95% 58%)`;
  const randomRainbow = () => `hsl(${rand(0, 360).toFixed(0)} 95% 58%)`;

  // Celebration variants. Called with `this` = Effects instance.
  // (x, y): where the finished line ended. P: config.celebrate.big|small. boost: >= 1 from the streak.
  const VARIANTS = {
    ringBing(x, y, size, P, boost) {
      const r1 = rand(P.ringMin, P.ringMax) * Math.sqrt(boost);
      this.flash(x, y, r1 * 0.7);
      this.ring(x, y, r1);
      if (chance(P.doubleRingChance)) {
        this.ring(x, y, r1 * rand(1.2, 1.5), { lineWidth: rand(2, 3), life: rand(550, 750), delay: rand(70, 140) });
      }
      // A halo of dots riding outward with the ring.
      const n = this.count(8, 14, boost);
      const color = this.color();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rand(-0.1, 0.1);
        const speed = r1 * rand(5, 7);
        this.engine.spawn({
          type: "dot", x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          drag: 0.9, life: rand(500, 700), size: rand(1.5, 2.5), color,
        });
      }
      this.maybeWord(x, y, size, P);
    },

    starburst(x, y, size, P, boost) {
      const m = size === "big" ? 1 : 0.6;
      this.flash(x, y, rand(P.ringMin * 0.6, P.ringMax * 0.8));
      this.ring(x, y, rand(P.ringMin, P.ringMax) * 0.8);
      this.burst(x, y, this.count(P.burstMin, P.burstMax, boost), { speedMin: 110 * m, speedMax: 320 * m });
      this.maybeWord(x, y, size, P);
    },

    wordPop(x, y, size, P, boost) {
      this.ring(x, y, rand(P.ringMin, P.ringMax) * 0.6, { lineWidth: 2.5 });
      const wy = y - rand(16, 26);
      this.word(x, wy, (size === "big" ? rand(28, 38) : rand(16, 21)) * Math.sqrt(boost));
      this.burst(x, wy, this.count(6, 10, boost), {
        speedMin: 60, speedMax: 140, gravityMin: -40, gravityMax: 40,
        lifeMin: 500, lifeMax: 900, sizeMul: 0.8, shapes: ["star4", "glyph"],
      });
    },

    confetti(x, y, size, P, boost) {
      this.ring(x, y, rand(P.ringMin, P.ringMax) * 0.7);
      this.confettiPop(x, y, this.count(P.confettiMin, P.confettiMax, boost), size === "big" ? 1 : 0.7);
      this.maybeWord(x, y, size, P);
    },

    fireworks(x, y, size, P, boost) {
      const shells = randInt(P.fireworksMin, P.fireworksMax);
      let delay = 0;
      for (let s = 0; s < shells; s++) {
        const bx = x + rand(-120, 120);
        const by = Math.max(24, y - rand(50, 120));
        const travel = rand(220, 320);
        const color = this.color();
        // The rocket: a dot flying from the caret to the burst point.
        this.engine.spawn({
          type: "dot", x, y, vx: (bx - x) / (travel / 1000), vy: (by - y) / (travel / 1000),
          life: travel, delay, size: 1.8, color,
        });
        const t0 = delay + travel;
        this.ring(bx, by, rand(20, 34), { delay: t0, lineWidth: 2, color });
        this.burst(bx, by, this.count(14, 22, boost), {
          delay: t0, speedMin: 80, speedMax: 190, gravityMin: 90, gravityMax: 160, drag: 0.94,
          lifeMin: 700, lifeMax: 1000, shapes: ["dot", "dot", "star4"], color: () => color,
        });
        delay += rand(140, 280);
      }
      this.maybeWord(x, y, size, P);
    },

    jackpot(x, y) {
      const hue = rand(0, 360);
      this.flash(x, y, 120);
      for (let i = 0; i < 6; i++) {
        this.ring(x, y, 60 + i * 28, { delay: i * 70, lineWidth: 5 - i * 0.5, life: 800, color: rainbow(i, 6, hue) });
      }
      if (!this.reduced) this.engine.spawn({ type: "edgeGlow", life: 1400, phase: hue });
      this.burst(x, y, this.count(50, 70), { speedMin: 160, speedMax: 420, sizeMul: 1.2, color: (i, n) => rainbow(i, n, hue) });
      if (!this.reduced) this.confettiPop(x, y, this.count(35, 50), 1.1, randomRainbow);
      this.word(x, y - 30, 44, pick(C.celebrate.jackpotWords), rainbow(0, 1, hue));
    },
  };

  class Effects {
    constructor(engine) {
      this.engine = engine;
      this.paletteIndex = randInt(0, C.palettes.length - 1);
      this.charsUntilPalette = this.paletteInterval();
      this.lastWord = null;
      this.lastVariant = null;
      this.heat = 0;
      this.lastCharAt = 0;
      this.loggedHeatStep = 0;
      this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    }

    get reduced() {
      return this.reducedMotion.matches;
    }

    // Random count in [min, max], times boost, intensity and the reduced-motion scale. At least 1.
    count(min, max, boost = 1) {
      const scale = C.intensity * (this.reduced ? C.reducedMotionScale : 1);
      return Math.max(1, Math.round(randInt(min, max) * boost * scale));
    }

    // --- Colour -------------------------------------------------------------

    // Active palette: the locked one if the user picked one, otherwise the rotating one.
    palette() {
      if (C.paletteLock) {
        const locked = C.palettes.find((p) => p.name === C.paletteLock);
        if (locked) return locked;
      }
      return C.palettes[this.paletteIndex];
    }

    color() {
      const [h, s, l] = pick(this.palette().colors);
      return `hsl(${jitter(h, C.hueJitter).toFixed(0)} ${s}% ${l}%)`;
    }

    paletteInterval() {
      return randInt(C.palette.changeEveryCharsMin, C.palette.changeEveryCharsMax);
    }

    changePalette(reason) {
      if (C.paletteLock) return;
      const indices = C.palettes.map((_, i) => i);
      this.paletteIndex = pickFresh(indices, this.paletteIndex);
      this.charsUntilPalette = this.paletteInterval();
      SPK.log(`palette → ${C.palettes[this.paletteIndex].name} (${reason})`);
    }

    // --- Typing streak ------------------------------------------------------

    decay(idleMs) {
      const T = C.streak;
      return idleMs <= T.graceMs ? 1 : Math.exp(-(idleMs - T.graceMs) / T.decayTauMs);
    }

    currentHeat() {
      if (!C.streak.enabled) return 0;
      return this.heat * this.decay(performance.now() - this.lastCharAt);
    }

    bumpStreak() {
      const T = C.streak;
      const now = performance.now();
      const idle = now - this.lastCharAt;
      this.lastCharAt = now;
      if (!T.enabled) return (this.heat = 0);
      this.heat *= this.decay(idle);
      if (idle < T.fastMs) this.heat += T.gainFast;
      else if (idle < T.slowMs) this.heat += T.gainSlow;
      this.heat = Math.min(1, this.heat);

      const step = Math.floor(this.heat * 4); // log at 25/50/75/100 %
      if (step > this.loggedHeatStep) SPK.log(`streak heat ${(step * 25).toFixed(0)}%`);
      this.loggedHeatStep = step;
      return this.heat;
    }

    // --- Typing ---------------------------------------------------------------

    // caret = { x, y, h }: sparkles start just outside the caret and drift away from the line.
    // opts.repeat: the key is held down (auto-repeat). It is thinned out and doesn't build the streak.
    sparkle(caret, opts = {}) {
      if (opts.repeat && !chance(C.repeatSparkleChance)) return;
      const heat = opts.repeat ? this.currentHeat() : this.bumpStreak();
      if (--this.charsUntilPalette <= 0) this.changePalette("chars typed");

      const S = C.sparkle;
      const T = C.streak;
      const up = S.emitFrom !== "below";
      const dir = up ? -1 : 1;
      const y = up ? caret.y - S.gapPx : caret.y + caret.h + S.gapPx;
      const centre = dir * (Math.PI / 2); // straight up or straight down
      const spread = chance(S.wideChance) ? S.spreadWide : S.spreadNarrow;
      const puff = weightedPick(S.counts);
      const room = Math.round((S.maxAlive + T.maxAliveBoost * heat) * C.intensity) - this.engine.countTag("sparkle");
      const n = Math.min(room, this.count(puff.min, puff.max, 1 + heat * T.countBoost));
      const sizeMul = 1 + heat * T.sizeBoost;
      const speedMul = 1 + heat * T.speedBoost;

      for (let i = 0; i < n; i++) {
        // Spread angles evenly across the fan (with jitter) so a puff never bunches up.
        const slot = n === 1 ? rand(-1, 1) : (i / (n - 1)) * 2 - 1;
        const angle = centre + spread * Math.max(-1, Math.min(1, slot + rand(-0.3, 0.3)));
        const speed = rand(S.speedMin, S.speedMax) * speedMul;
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
          size: rand(S.sizeMin, S.sizeMax) * sizeMul,
          rot: rand(0, TAU),
          vrot: rand(-6, 6),
          color: this.color(),
          glow: 0.22 + heat * T.glowBoost,
          twinkle: chance(0.5) ? rand(10, 25) : 0,
          phase: rand(0, TAU),
        });
      }
    }

    // Backspace: a few dull bits drop from the bottom of the caret.
    crumble(caret) {
      const n = this.count(2, 4);
      for (let i = 0; i < n; i++) {
        const [h] = pick(this.palette().colors);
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

    // --- Celebrations -------------------------------------------------------

    // size: "big" (Enter) | "small" (soft wrap)
    // opts.word: use this text whenever the variant shows a word, and always show one.
    celebrate(x, y, size, opts = {}) {
      const heat = this.currentHeat();
      let name = C.debugForceVariant;
      if (!name || !VARIANTS[name]) {
        name = size === "big" && chance(C.celebrate.jackpotChance) ? "jackpot" : this.pickVariant(size);
      }
      this.lastVariant = name;
      SPK.log(`celebrate ${size}: ${name} (heat ${Math.round(heat * 100)}%)`);

      this.wordOverride = opts.word || null;
      this.wordShown = false;
      try {
        VARIANTS[name].call(this, x, y, size, C.celebrate[size], 1 + heat * C.streak.celebrationBoost);
        if (this.wordOverride && !this.wordShown) this.word(x, y - rand(14, 24), size === "big" ? rand(22, 30) : rand(14, 18));
      } finally {
        this.wordOverride = null;
      }

      if (name === "jackpot") this.changePalette("jackpot");
      else if (chance(C.celebrate.paletteChangeChance)) this.changePalette("celebration");
    }

    pickVariant(size) {
      const all = Object.entries(C.celebrate.variants[size]).filter(([n, w]) => w > 0 && (C.showWords || n !== "wordPop"));
      const fresh = all.filter(([n]) => n !== this.lastVariant);
      const items = (fresh.length ? fresh : all).map(([name, weight]) => ({ name, weight }));
      return items.length ? weightedPick(items).name : "starburst";
    }

    // --- Building blocks ----------------------------------------------------

    flash(x, y, r1, delay = 0) {
      if (this.reduced) return;
      this.engine.spawn({ type: "flash", x, y, r0: 4, r1, life: 260, delay, color: this.color() });
    }

    ring(x, y, r1, o = {}) {
      this.engine.spawn({
        type: "ring", x, y, r0: 3, r1,
        lineWidth: o.lineWidth ?? rand(3, 5),
        life: o.life ?? rand(480, 650),
        delay: o.delay ?? 0,
        color: o.color ?? this.color(),
      });
    }

    // Radial burst, angles evenly spaced with jitter. o.color(i, n) overrides the palette.
    burst(x, y, n, o = {}) {
      const spin = rand(0, TAU);
      for (let i = 0; i < n; i++) {
        const angle = spin + (i / n) * TAU + rand(-0.25, 0.25);
        const speed = rand(o.speedMin ?? 110, o.speedMax ?? 320);
        this.engine.spawn({
          type: pick(o.shapes ?? BURST_SHAPES),
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: rand(o.gravityMin ?? 180, o.gravityMax ?? 320),
          drag: o.drag ?? 0.92,
          life: rand(o.lifeMin ?? 600, o.lifeMax ?? 1100),
          delay: o.delay ?? 0,
          size: rand(2.5, 5.5) * (o.sizeMul ?? 1),
          rot: rand(0, TAU),
          vrot: rand(-8, 8),
          color: o.color ? o.color(i, n) : this.color(),
          twinkle: chance(0.4) ? rand(12, 24) : 0,
          phase: rand(0, TAU),
        });
      }
    }

    // Party-popper: confetti shoots up from (x, y), then flutters down.
    confettiPop(x, y, n, power = 1, colorFn = null) {
      for (let i = 0; i < n; i++) {
        const angle = -Math.PI / 2 + rand(-0.9, 0.9);
        const speed = rand(250, 480) * power;
        this.engine.spawn({
          type: "confetti", x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: rand(380, 520),
          drag: 0.95,
          life: rand(1300, 2000),
          size: rand(3, 5),
          rot: rand(0, TAU),
          vrot: rand(-5, 5),
          flip: rand(8, 16),
          sway: rand(20, 60),
          swaySpeed: rand(3, 6),
          phase: rand(0, TAU),
          color: colorFn ? colorFn(i, n) : this.color(),
        });
      }
    }

    word(x, y, px, text = null, color = null) {
      if (!C.showWords) return;
      this.wordShown = true;
      if (!text && this.wordOverride) text = this.wordOverride;
      if (!text) {
        text = pickFresh(C.words, this.lastWord);
        this.lastWord = text;
      }
      this.engine.spawn({
        type: "text", text,
        font: pick(C.fonts),
        x: x + rand(-10, 10),
        y,
        vy: -rand(40, 80),
        vx: rand(-15, 15),
        drag: 0.97,
        life: rand(1000, 1400),
        size: px,
        rot: rand(-0.25, 0.25),
        color: color ?? this.color(),
      });
    }

    maybeWord(x, y, size, P) {
      if (chance(P.wordChance)) this.word(x, y - rand(14, 24), size === "big" ? rand(20, 30) : rand(14, 18));
    }
  }

  SPK.Effects = Effects;
  SPK.celebrationVariants = Object.keys(VARIANTS);
})();
