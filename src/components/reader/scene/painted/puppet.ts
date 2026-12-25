// 居民的分片变形（season-scenes.md"插画版"）：一张图裁成几块，每块铺在小网格上，由各居民给出每个点挪到哪里。
// 和枝叶用同一种顶点（x, y, 明暗, 不透明度），所以同一个着色器就能画，也一起受夜色与暖光影响
import type { Point } from "./kitten-rig";

// 贴着一张图集的一组四边形，painter.ts 能直接画
export interface Sheet {
  readonly quads: number;
  readonly uv: Float32Array;
  readonly vertices: Float32Array;
  write(): void;
}
export interface Piece {
  from: number[]; // 图集里的 x, y, 宽, 高
  art: number[]; // 在原画里的 x, y, 宽, 高；变形用原画坐标
  cols: number;
  rows: number;
}
export type Shape = (x: number, y: number) => Point; // 原画坐标 → 稿坐标

export interface Puppet extends Sheet {
  // 这一帧怎么摆；shape 为 null 时不画
  pose(piece: number, shape: Shape | null, light?: number, alpha?: number): void;
}

export function createPuppet(size: number[], pieces: Piece[]): Puppet {
  const firsts: number[] = [];
  let quads = 0;
  for (const { cols, rows } of pieces) {
    firsts.push(quads);
    quads += cols * rows;
  }
  const uv = new Float32Array(quads * 8);
  const vertices = new Float32Array(quads * 16);
  const grids = pieces.map(({ cols, rows }) => new Float32Array((cols + 1) * (rows + 1) * 2));
  const poses = pieces.map(() => ({ shape: null as Shape | null, light: 1, alpha: 1 }));
  // 四个角的顺序与枝叶相同：左上、左下、右上、右下
  const corners = ({ cols, rows }: Piece, put: (quad: number, corner: number, u: number, v: number) => void) => {
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        for (let corner = 0; corner < 4; corner++) put(row * cols + col, corner, (col + (corner >> 1)) / cols, (row + (corner & 1)) / rows);
  };
  pieces.forEach((piece, i) => {
    const [x, y, w, h] = piece.from;
    corners(piece, (quad, corner, u, v) => {
      uv[(firsts[i] + quad) * 8 + corner * 2] = (x + u * w) / size[0];
      uv[(firsts[i] + quad) * 8 + corner * 2 + 1] = (y + v * h) / size[1];
    });
  });
  return {
    quads,
    uv,
    vertices,
    pose(piece, shape, light = 1, alpha = 1) {
      poses[piece] = { shape, light, alpha };
    },
    write() {
      pieces.forEach((piece, i) => {
        const { shape, light, alpha } = poses[i];
        const { art, cols, rows } = piece;
        const start = firsts[i] * 16;
        if (!shape || !alpha) {
          for (let at = start + 3; at < start + cols * rows * 16; at += 4) vertices[at] = 0;
          return;
        }
        // 相邻格子共用的点只算一次，再抄到各格的四个角
        const [x, y, w, h] = art;
        const grid = grids[i];
        for (let row = 0, at = 0; row <= rows; row++)
          for (let col = 0; col <= cols; col++, at += 2) {
            const point = shape(x + (col / cols) * w, y + (row / rows) * h);
            grid[at] = point[0];
            grid[at + 1] = point[1];
          }
        for (let row = 0, at = start; row < rows; row++)
          for (let col = 0; col < cols; col++)
            for (let corner = 0; corner < 4; corner++, at += 4) {
              const from = ((row + (corner & 1)) * (cols + 1) + col + (corner >> 1)) * 2;
              vertices[at] = grid[from];
              vertices[at + 1] = grid[from + 1];
              vertices[at + 2] = light;
              vertices[at + 3] = alpha;
            }
      });
    },
  };
}
