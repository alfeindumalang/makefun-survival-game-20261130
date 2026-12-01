// A small seeded random number generator (xorshift32): the same seed always
// gives the same stream of numbers, which is what makes the screenshot scenes
// repeatable and the game deterministic for a given seed. Nothing in the
// simulation may call Math.random; everything random goes through this.

export function createRandom(seed) {
  // Keep the state non-zero: a zero state would stick at zero forever.
  let s = (seed >>> 0) || 0x9e3779b9;
  return function random() {
    s ^= (s << 13) >>> 0;
    s ^= s >>> 17;
    s ^= (s << 5) >>> 0;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** A whole number from 0 up to (but not including) `n`, from the stream. */
export function nextInt(random, n) {
  return Math.floor(random() * n);
}

/** A number between `lo` and `hi`, from the stream. */
export function nextRange(random, lo, hi) {
  return lo + random() * (hi - lo);
}
