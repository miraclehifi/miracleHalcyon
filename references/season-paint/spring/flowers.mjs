// Hand-designed flowers. Angles in degrees, y points down (90 = down, -90 = up).
// tilt: how far the flower turns away from the viewer; az: screen direction it faces.
// Petals are painted in list order; the first one with front:true covers the stamens.

// Sunlit patches in petal space (u along, v across), s = side (-1 / 1)
const side = (s, u0 = .22, u1 = .86, v = .3, o = {}) => ({ pts: [[u1, 1.4 * s], [u1 - .02, .8 * s], [u1 - .07, (v + .12) * s], [lerp(u0, u1, .6), v * s], [lerp(u0, u1, .3), (v + .06) * s], [u0, .55 * s], [u0 + .1, 1.4 * s]], fade: [[u1 - .1, .8 * s], [u0, .2 * s]], hold: .5, ...o });
const tip = (u0 = .62, sl = .1, o = {}) => ({ pts: [[1.2, -1.3], [1.2, 1.3], [u0 + sl, 1.3], [u0 + sl * .7, .55], [u0 + .03, .12], [u0 - sl * .5, -.4], [u0 - sl, -1.3]], fade: [[.98, 0], [u0 - .16, 0]], hold: .55, ...o });
const most = (u1 = .92, u0 = .24, o = {}) => ({ pts: [[u1 + .04, -1.3], [u1 - .05, -.35], [u1 + .01, .4], [u1 - .1, 1.3], [u0 + .1, 1.2], [u0, .1], [u0 + .06, -1.3]], fade: [[.68, 0], [u0 - .05, 0]], hold: .5, ...o });
const spot = (u, v, a, b, o = {}) => ({ pts: [[u + a, v - b * .4], [u + a * .7, v + b * .6], [u - a * .1, v + b], [u - a, v + b * .4], [u - a * .6, v - b * .7], [u + a * .3, v - b]], fade: [[u + a, v], [u - a, v]], hold: .45, ...o });
const lerp = (a, b, t) => a + (b - a) * t;

export const FLOWERS = {
  // three-quarter, looking left
  f1: { seed: 3, tilt: 42, az: 200, phi0: 55, phi1: 6, tone: "rose", petals: [
    { a: -150, L: 345, W: 116, s: "shoulder", light: [side(1, .42, 1.1, .3)] },
    { a: -82, L: 345, W: 118, s: "broad", light: [side(1, .26, .78, .12)] },
    { a: 136, L: 335, W: 118, s: "teeth", tone: "pale", light: [tip(.46, -.05)] },
    { a: 62, L: 320, W: 118, s: "wavy", tone: "pale", light: [most(.95, .24)] },
    { a: -14, L: 330, W: 112, s: "point", tone: "salmon", twist: -16, light: [side(1, .2, .62, .4)] },
  ]},
  // almost frontal, calm salmon shade
  f2: { seed: 8, tilt: 30, az: 62, phi0: 40, phi1: 2, tone: "salmon", roll: 6, petals: [
    { a: -128, L: 330, W: 113, s: "teeth", light: [tip(.74, .12, { o: .8 })] },
    { a: 164, L: 325, W: 113, s: "broad", tone: "pale", light: [side(-1, .4, .9, .1)] },
    { a: 92, L: 335, W: 108, s: "point", tone: "lav", light: [side(-1, .3, .74, .25, { o: .8 })] },
    { a: 18, L: 325, W: 113, s: "shoulder", light: [tip(.6, -.14)] },
    { a: -54, L: 335, W: 113, s: "wavy", light: [side(1, .3, 1.1, .05)] },
  ]},
  // cup seen from the side, opening to the upper right
  f3: { seed: 14, tilt: 50, az: -58, phi0: 60, phi1: 34, tone: "rose", stamens: { len: 140, spread: 38 }, scale: 1.16, petals: [
    { a: -112, L: 335, W: 128, s: "broad", light: [side(1, .45, 1.1, -.1)] },
    { a: -40, L: 335, W: 128, s: "teeth", tone: "pale", light: [side(1, .3, 1.1, .0)] },
    { a: 180, L: 330, W: 120, s: "wavy", tone: "rose", phi1: 20, light: [side(1, .3, .9, .1)] },
    { a: 34, L: 325, W: 116, s: "broad", flip: true, tone: "salmon", phi1: 12, light: [side(-1, .3, .8, .2)] },
    { a: 108, L: 300, W: 124, s: "teeth", cup: .1, tone: "back", front: true, phi0: 66, phi1: 40, light: [tip(.5, -.16)] },
  ]},
  // nodding, looking down
  f4: { seed: 21, tilt: 58, scale: 1.08, az: 100, phi0: 58, phi1: 12, tone: "salmon", stamens: { len: 158, spread: 40 }, petals: [
    { a: 128, L: 335, W: 122, s: "wavy", tone: "lav", light: [side(1, .35, .8, .3, { o: .7 })] },
    { a: 62, L: 335, W: 118, s: "teeth", tone: "lav", light: [side(-1, .45, 1.0, .4, { o: .8 })] },
    { a: 194, L: 320, W: 118, s: "shoulder", light: [side(1, .3, 1.1, .3)] },
    { a: -8, L: 330, W: 118, s: "broad", light: [side(-1, .3, 1.1, .15)] },
    { a: -86, L: 262, W: 98, s: "teeth", cup: .1, phi0: 60, phi1: 26, tone: "back", front: true, light: [tip(.4, .1)] },
  ]},
  // seen from behind, dark calyx
  f5: { seed: 33, tilt: 128, az: -78, phi0: 48, phi1: 8, tone: "back", back: true, petals: [
    { a: 66, L: 325, W: 116, s: "broad", phi1: 20, light: [side(1, .4, .9, .2)] },
    { a: 134, L: 330, W: 120, s: "wavy", light: [side(-1, .5, 1.1, .2)] },
    { a: -14, L: 330, W: 120, s: "teeth", light: [tip(.6, .1)] },
    { a: 205, L: 330, W: 118, s: "point", light: [tip(.72, -.1)] },
    { a: -86, L: 335, W: 128, s: "shoulder", light: [tip(.6, -.15)] },
  ]},

  // ---- more angles, used on the branch only
  // three-quarter, looking to the lower right
  b1: { seed: 41, tilt: 40, az: 38, phi0: 52, phi1: 4, tone: "salmon", petals: [
    { a: -36, L: 335, W: 116, s: "wavy", light: [side(-1, .4, 1.1, .2)] },
    { a: 106, L: 330, W: 114, s: "broad", tone: "lav", light: [side(-1, .34, .9, .3, { o: .85 })] },
    { a: 32, L: 340, W: 116, s: "teeth", tone: "pale", light: [tip(.52, .08)] },
    { a: 180, L: 325, W: 116, s: "shoulder", tone: "rose", light: [side(1, .3, .86, .2)] },
    { a: -108, L: 325, W: 116, s: "broad", flip: true, light: [side(1, .26, 1.1, .1)] },
  ]},
  // half open, seen from the side, looking up
  b2: { seed: 52, tilt: 60, az: -112, phi0: 68, phi1: 46, tone: "rose", scale: 1.12, stamens: { len: 150, spread: 30 }, petals: [
    { a: -80, L: 320, W: 118, s: "wavy", light: [tip(.66, .1)] },
    { a: -150, L: 320, W: 116, s: "broad", tone: "pale", light: [side(1, .3, .9, .2)] },
    { a: -10, L: 320, W: 114, s: "teeth", light: [side(-1, .34, 1.1, .1)] },
    { a: 142, L: 315, W: 118, s: "shoulder", tone: "salmon", front: true, light: [side(-1, .5, 1.1, .3)] },
    { a: 62, L: 318, W: 126, s: "broad", tone: "back", light: [side(-1, .4, 1.1, -.05)] },
  ]},
  // three-quarter, looking down and left
  b3: { seed: 63, tilt: 44, az: 128, phi0: 54, phi1: 6, tone: "rose", petals: [
    { a: 196, L: 335, W: 114, s: "broad", light: [side(1, .4, 1.1, .1)] },
    { a: 122, L: 340, W: 118, s: "shoulder", tone: "lav", light: [side(-1, .36, .84, .3, { o: .85 })] },
    { a: 50, L: 335, W: 116, s: "wavy", tone: "salmon", light: [side(-1, .4, 1.1, .25)] },
    { a: -20, L: 322, W: 116, s: "teeth", tone: "salmon", light: [tip(.5, .15)] },
    { a: -92, L: 320, W: 118, s: "broad", flip: true, light: [most(.96, .4)] },
  ]},
  // seen from behind, turned to the left
  b4: { seed: 74, tilt: 122, az: -150, phi0: 50, phi1: 12, tone: "back", back: true, petals: [
    { a: 2, L: 300, W: 116, s: "wavy", phi1: 34, light: [side(1, .4, .9, .2)] },
    { a: 74, L: 325, W: 116, s: "broad", light: [tip(.66, .1)] },
    { a: -68, L: 330, W: 116, s: "teeth", light: [side(1, .44, 1.1, .1)] },
    { a: 146, L: 330, W: 118, s: "shoulder", light: [side(1, .5, .95, .1)] },
    { a: -142, L: 335, W: 124, s: "broad", light: [tip(.64, -.14)] },
  ]},
};

// Loose petals: one petal, its own bend and light
export const PETALS = {
  "petal-1": { tilt: 24, az: 60, phi0: 34, phi1: -8, seed: 7, petals: [{ a: -118, L: 330, W: 122, s: "broad", tone: "rose", light: [side(1, .34, 1.1, .1)] }] },
  "petal-2": { tilt: 50, az: 10, phi0: 50, phi1: -14, seed: 18, petals: [{ a: -52, L: 330, W: 122, s: "teeth", tone: "salmon", twist: 24, light: [tip(.56, .14)] }] },
  "petal-3": { tilt: 56, az: 96, phi0: 44, phi1: 0, seed: 29, petals: [{ a: 172, L: 330, W: 118, s: "shoulder", tone: "lav", twist: -20, light: [side(1, .3, .84, .1)] }] },
};
