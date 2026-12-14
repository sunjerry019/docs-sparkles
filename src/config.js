// All tunables in one place. Loaded first; every other file reads globalThis.SPK.
(() => {
  if (globalThis.SPK) return; // already injected (e.g. extension reloaded)

  const config = {
    // Logs line-detection decisions to the console (never the text you type).
    debug: true,

    maxParticles: 400,
    // Multiplier applied to particle counts when the OS asks for reduced motion.
    reducedMotionScale: 0.3,

    // Per-keystroke sparkles.
    sparkle: {
      // Keep the line you're typing clear: sparkles start just outside the caret
      // and drift away from the text. "above" rises, "below" falls.
      emitFrom: "above",
      gapPx: 3,
      // Per keystroke, pick one size of puff by weight: mostly tiny, sometimes a bigger one.
      counts: [
        { weight: 50, min: 1, max: 2 },
        { weight: 35, min: 2, max: 3 },
        { weight: 15, min: 4, max: 6 },
      ],
      // Never more than this many typing sparkles alive at once (fast typing thins out).
      maxAlive: 18,
      // Spawn spread along the line, px either side of the caret.
      spawnJitterX: 8,
      speedMin: 40,
      speedMax: 120,
      // Pulls away from the line (upward for "above", downward for "below"), px/s².
      driftMin: 20,
      driftMax: 90,
      lifeMin: 400,
      lifeMax: 800,
      sizeMin: 2,
      sizeMax: 5,
      // Duplicates act as weights.
      shapes: ["star4", "star4", "star4", "dot", "diamond", "glyph"],
      // Per keystroke: a narrow fountain or a wide fan (half-angle in radians).
      spreadNarrow: 0.75,
      spreadWide: 1.3,
      wideChance: 0.5,
    },

    // Backspace / Delete: a few dull bits that drop.
    deleteSparkles: true,

    // When is a line "done"?
    lineDone: {
      enterCooldownMs: 1500,
      wrapCooldownMs: 600,
      // Caret must drop by at least this fraction of its own height.
      minDropRatio: 0.6,
      // On a wrap the caret must also jump left by at least this many caret heights.
      wrapMinLeftJumpRatio: 1,
      // Enter on an empty line: caret x barely changes. Don't celebrate that.
      emptyLineXTolerancePx: 3,
    },

    celebrate: {
      big: { burstMin: 22, burstMax: 36, ringMin: 50, ringMax: 80, wordChance: 1, doubleRingChance: 0.5 },
      small: { burstMin: 8, burstMax: 14, ringMin: 26, ringMax: 40, wordChance: 0.25, doubleRingChance: 0.15 },
      // Chance the colour palette changes after a celebration.
      paletteChangeChance: 0.35,
    },

    words: ["yay!", "nice!", "woo!", "ding!", "bing!", "yes!", "ooh!", "✨", "🎉", "go go!", "sparkly!"],
    fonts: ["system-ui, sans-serif", "Georgia, serif", "ui-rounded, system-ui, sans-serif", "'Comic Sans MS', 'Chalkboard SE', cursive"],

    hueJitter: 12,
    // [hue, saturation %, lightness %]
    palettes: [
      { name: "gold", colors: [[45, 95, 55], [38, 100, 58], [50, 100, 65], [30, 95, 55]] },
      { name: "pastel", colors: [[330, 80, 72], [200, 80, 66], [270, 70, 74], [160, 60, 60]] },
      { name: "neon", colors: [[320, 100, 55], [180, 100, 42], [90, 100, 42], [280, 100, 60]] },
      { name: "aurora", colors: [[170, 80, 42], [200, 90, 52], [260, 70, 60], [140, 70, 45]] },
      { name: "sunset", colors: [[10, 90, 58], [340, 85, 58], [30, 100, 52], [280, 60, 58]] },
    ],
  };

  globalThis.SPK = {
    config,
    log: (...args) => config.debug && console.log("[sparkles]", ...args),
  };
})();
