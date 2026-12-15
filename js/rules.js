/*
  ATURAN KOSAN 7 (tanpa Phaser, bisa diuji langsung di Node).
  - Karakter solid: # dinding, K sakelar, X pintu depan (terkunci), C lemari, S stopkontak.
  - Grid logika: array 2D berisi karakter peta. Pintu depan berubah jadi E (terbuka) saat listrik menyala.
*/
(function () {
  "use strict";

  const SOLID = "#KXCS";
  const isSolidChar = (c) => SOLID.includes(c);
  const walkableChar = (c) => !SOLID.includes(c);

  // Cari jalur terpendek di grid (BFS, 4 arah). Mengembalikan daftar [x, y] tanpa titik awal.
  function bfs(grid, sx, sy, tx, ty) {
    const rows = grid.length, cols = grid[0].length;
    if (tx < 0 || ty < 0 || ty >= rows || tx >= cols) return [];
    if (!walkableChar(grid[ty][tx])) return [];
    if (sx === tx && sy === ty) return [];
    const key = (x, y) => y * cols + x;
    const prev = new Map([[key(sx, sy), -1]]);
    const q = [[sx, sy]];
    let found = false;
    for (let qi = 0; qi < q.length; qi++) {
      const [x, y] = q[qi];
      if (x === tx && y === ty) { found = true; break; }
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (ny < 0 || ny >= rows || nx < 0 || nx >= cols) continue;
        if (!walkableChar(grid[ny][nx])) continue;
        const k = key(nx, ny);
        if (prev.has(k)) continue;
        prev.set(k, key(x, y));
        q.push([nx, ny]);
      }
    }
    if (!found) return [];
    const path = [];
    let cur = key(tx, ty);
    while (cur !== key(sx, sy)) {
      path.unshift([cur % cols, Math.floor(cur / cols)]);
      cur = prev.get(cur);
    }
    return path;
  }

  const fmtTime = (s) =>
    String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  window.KosanRules = { SOLID, isSolidChar, walkableChar, bfs, fmtTime, hash, clamp };
})();
