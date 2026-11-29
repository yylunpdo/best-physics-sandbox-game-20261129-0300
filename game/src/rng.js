// Seeded random numbers for Gravity Forge: deterministic scenes for ?shot= captures.
// mulberry32 is a tiny, well-known PRNG; the seed comes from the URL (?seed=1) so the
// same shot always builds the same layout.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRng(rng, min, max) {
  return min + rng() * (max - min);
}

export function pickInt(rng, min, max) {
  return Math.floor(pickRng(rng, min, max + 1));
}

export function pickItem(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
