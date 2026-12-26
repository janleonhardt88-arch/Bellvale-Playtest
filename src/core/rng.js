// Deterministic xorshift32 PRNG for reproducible tests and combat feel.
export function createRng(seed = 0x50be11a1) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 0x100000000;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
    state() {
      return s >>> 0;
    }
  };
}
