// All tunables in one place. Loaded first; every other file reads globalThis.SPK.
(() => {
  if (globalThis.SPK) return; // already injected (e.g. extension reloaded)

  const config = {
    // Defaults only. Users change these through the settings page; src/settings.js
    // maps their saved choices onto this object at runtime.

    enabled: true,
    // Logs line-detection decisions to the console (never the text you type).
    debug: false,
    // Multiplies every particle count and sparkle.maxAlive. 1 = the tuned density.
    intensity: 1,
    // Which line endings celebrate.
    celebrateOn: { enter: true, wrap: true, compile: true },
    // Popup words ("yay!") in celebrations. Off also disables the wordPop variant.
    showWords: true,
    // Palette name to always use, or null to rotate.
    paletteLock: null,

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

    // Per-site changes. Overleaf: LaTeX is written like code, with many short lines, so
    // Enter is pressed far more often than in a Doc.
    sites: {
      overleaf: {
        // Merged over lineDone above.
        lineDone: { enterCooldownMs: 4000 },
        // Enter after a short line gets the small celebration, unless nothing has
        // celebrated for quietMs, in which case any finished line gets the big one.
        // "Short" = the caret moved left by less than shortLineRatio caret heights
        // (about 20 characters at Overleaf's default font; indentation doesn't count).
        enterTiers: { shortLineRatio: 10, quietMs: 60000 },
        // A successful compile that you started (Ctrl/Cmd+S, Ctrl/Cmd+Enter or the
        // Recompile button) celebrates. A compile counts as yours if it starts within
        // userWindowMs of that action, so the compile on opening a project and
        // auto-compile stay quiet.
        compile: { userWindowMs: 15000, pollMs: 300, words: ["compiled!", "it builds!", "no errors!", "📄✨", "ship it!"] },
      },
    },

    // Line-complete celebrations. "big" = Enter, "small" = soft wrap.
    celebrate: {
      // Weighted pick per celebration; the same variant never plays twice in a row.
      // Set a weight to 0 to disable a variant.
      variants: {
        big: { ringBing: 25, starburst: 25, wordPop: 20, confetti: 15, fireworks: 15 },
        small: { ringBing: 40, starburst: 40, wordPop: 20 },
      },
      // Chance an Enter celebration is replaced by the jackpot.
      jackpotChance: 0.02,
      jackpotWords: ["YAY!!", "WOOHOO!", "JACKPOT!", "✨✨✨", "AMAZING!"],
      big: {
        burstMin: 22, burstMax: 36, ringMin: 50, ringMax: 80, wordChance: 0.7, doubleRingChance: 0.5,
        confettiMin: 30, confettiMax: 45, fireworksMin: 2, fireworksMax: 3,
      },
      small: {
        burstMin: 8, burstMax: 14, ringMin: 26, ringMax: 40, wordChance: 0.2, doubleRingChance: 0.15,
        confettiMin: 12, confettiMax: 18, fireworksMin: 1, fireworksMax: 1,
      },
      // Chance the colour palette changes after a celebration.
      paletteChangeChance: 0.35,
    },

    // The palette also changes after a random number of typed characters in this range.
    palette: { changeEveryCharsMin: 200, changeEveryCharsMax: 400 },

    // Typing streak ("heat", 0..1): fast, sustained typing makes sparkles bigger and brighter
    // (not more numerous, by default). Held-down keys don't count.
    streak: {
      enabled: true,
      fastMs: 180, // a char within this long of the previous one (~65+ wpm) adds gainFast
      gainFast: 0.02, // ~50 fast chars to full heat
      slowMs: 350, // within this long (~35+ wpm) adds gainSlow
      gainSlow: 0.004, // ~250 chars of steady typing to full heat
      graceMs: 600, // pauses shorter than this don't cool down
      decayTauMs: 1500, // after the grace period, heat falls off exponentially
      // At full heat:
      sizeBoost: 0.3,
      speedBoost: 0.2,
      glowBoost: 0.35, // extra halo opacity on stars
      countBoost: 0, // extra sparkles per keystroke (0 = keep density as tuned above)
      maxAliveBoost: 0, // sparkle.maxAlive is raised by up to this much
      celebrationBoost: 0.5, // celebrations get up to 50% more particles
    },
    // A held-down key auto-repeats; only this fraction of repeats sparkle.
    repeatSparkleChance: 0.4,

    // For previewing: set to a variant name ("ringBing", "starburst", "wordPop",
    // "confetti", "fireworks", "jackpot") to play only that one. null = random.
    debugForceVariant: null,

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
