(() => {
  const SPK = globalThis.SPK;
  if (SPK.random) return;

  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const chance = (p) => Math.random() < p;
  const jitter = (value, amount) => value + rand(-amount, amount);

  // items: [{ weight, ... }]
  function weightedPick(items) {
    let r = Math.random() * items.reduce((sum, it) => sum + it.weight, 0);
    for (const it of items) {
      r -= it.weight;
      if (r < 0) return it;
    }
    return items[items.length - 1];
  }

  // Pick from arr, avoiding `previous` when there is a choice.
  function pickFresh(arr, previous) {
    if (arr.length < 2) return arr[0];
    let v;
    do v = pick(arr);
    while (v === previous);
    return v;
  }

  SPK.random = { rand, randInt, pick, chance, jitter, weightedPick, pickFresh };
})();
