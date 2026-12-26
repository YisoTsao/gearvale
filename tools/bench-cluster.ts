/** 分群演算法的規模測試（不含畫面）。bun tools/bench-cluster.ts */
import { Clusters, type Lot } from '../src/sim/cluster'
console.log('棟數 | 世界邊長 | 全部分群 ms | 新增一棟平均 µs | 最久 ms | 最大一群 300 棟時加一棟 ms')
for (const total of [100, 500, 1000, 5000, 10000]) {
  const N = total <= 500 ? 128 : total <= 1000 ? 256 : 512, grid = new Int32Array(N * N), B = new Map<number, Lot>(), land = { at: (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : grid[y * N + x]!), get: (i: number) => B.get(i) }
  const add = (id: number, x: number, y: number) => { B.set(id, { id, kind: 'house', x, y, n: 2, floors: [1], rot: 0, solo: false, v: 0 }); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) grid[(y + j) * N + x + i] = id }
  const c = new Clusters(land), w = Math.floor(N / 7); let id = 1; const spots: [number, number][] = []; for (let k = 0; id <= total; k++) { const x = (k % w) * 7, y = Math.floor(k / w) * 7; spots.push([x + 2, y + 2]); for (const [i, j] of [[0, 0], [1, 0], [0, 1]] as const) if (id <= total) add(id++, x + i * 2, y + j * 2) }
  let t = performance.now(); c.update(B.keys()); const full = performance.now() - t; let sum = 0, worst = 0, n = 0; for (const [x, y] of spots) { add(id, x, y); c.update([id++]); sum += c.ms; worst = Math.max(worst, c.ms); n++ }
  const big = new Clusters(land); grid.fill(0); B.clear(); for (let k = 0; k < 300; k++) add(k + 1, (k % 20) * 2, Math.floor(k / 20) * 2); big.update(B.keys()); add(999, 40, 0); big.update([999]); t = big.ms
  console.log([total, N, full.toFixed(2), ((sum / n) * 1000).toFixed(1), worst.toFixed(3), t.toFixed(2)].join(' | '))
}
