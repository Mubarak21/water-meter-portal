// mulberry32: a tiny seedable pseudo-random generator. The same seed always gives the
// same sequence, so the seed data is identical on every machine and every run.
export function createRandom(seed: number) {
    let state = seed >>> 0;
  
    const next = (): number => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  
    return {
      next,
      // A decimal number between min and max.
      between: (min: number, max: number) => min + next() * (max - min),
      // A whole number between min and max, both included.
      int: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
    };
  }
  
  export type Random = ReturnType<typeof createRandom>;