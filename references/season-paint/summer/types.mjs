// designed poses
export const POSES = {
  open: { pitch: 8, roll: 8, ph0: 18, ph1: -30, fold: 16, cup: 38, form: "oval" },
  openB: { pitch: -18, roll: -14, ph0: 26, ph1: -38, fold: 12, cup: 46, form: "round", bend: .1 },
  turn: { pitch: 10, roll: 40, ph0: 22, ph1: -34, fold: 22, cup: 30, form: "oval", bend: -.08 },
  turnB: { pitch: -10, roll: -42, ph0: 20, ph1: -40, fold: 24, cup: 34, form: "slim", bend: .1 },
  fore: { pitch: 48, roll: 14, ph0: 6, ph1: -60, fold: 20, cup: 40, form: "round" },
  curl: { pitch: -12, roll: 26, ph0: 30, ph1: -66, fold: 20, cup: 40, form: "slim", bend: .12 },
  side: { pitch: 4, roll: 72, ph0: 26, ph1: -50, fold: 34, cup: 20, form: "oval", bend: -.12 },
  below: { pitch: 12, roll: 160, ph0: -10, ph1: 34, fold: 14, cup: 30, form: "oval", glow: 1 },
};
export const TEST = [
  { ...POSES.open, a: 70, seed: 1 }, { ...POSES.turn, a: 110, seed: 2 }, { ...POSES.openB, a: 30, seed: 3 }, { ...POSES.below, a: 100, seed: 4 },
  { ...POSES.fore, a: 80, seed: 5 }, { ...POSES.curl, a: 60, seed: 6 }, { ...POSES.side, a: 130, seed: 7 }, { ...POSES.turnB, a: 150, seed: 8 },
  { ...POSES.open, a: -40, seed: 9, dim: .8 }, { ...POSES.turnB, a: 60, seed: 10, glow: 1 }, { ...POSES.open, a: 200, seed: 11 }, { ...POSES.openB, a: 95, seed: 12, glow: .8 },
];
