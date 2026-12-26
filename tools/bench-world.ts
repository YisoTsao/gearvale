/** 大地圖模擬實測：bun tools/bench-world.ts。只量規則運算，不含畫面 */
import { Geo } from '../src/sim/geo'
import { Sim } from '../src/sim/sim'
import { ck } from '../src/sim/map'
// @ts-expect-error 純 JS 工具
import { mega } from './mega.mjs'
const med = (L: number[]) => [...L].sort((a, b) => a - b)[L.length >> 1]!, p99 = (L: number[]) => [...L].sort((a, b) => a - b)[Math.floor(L.length * 0.99)]!, f = (n: number) => n.toFixed(2)
console.log('世界 | 棟數 | 送貨員 | 全部完整：每步中位／99% ms | 只看附近：每步中位／99% ms | 每分鐘總產量（完整／簡化） | 蓋一棟 ms | 存檔 ms／KB')
for (const [size, n] of [[4, 100], [4, 500], [4, 1000], [8, 5000], [16, 10000]] as const) {
  const run = (hot: boolean) => { const s = Sim.fresh(new Geo(7, true, size)), m = mega(s, n) as number; if (hot) s.watchAll(); else s.watch([ck(0, 0), ck(1, 0), ck(0, 1), ck(1, 1)]); const T: number[] = []; for (let k = 0; k < 600; k++) s.step(); const a = Object.values(s.made).reduce((x, y) => x + y, 0), N = hot && n > 1000 ? 300 : 1200; for (let k = 0; k < N; k++) { const t = performance.now(); s.step(); T.push(performance.now() - t) } s.ev = []; return { s, m, T, out: ((Object.values(s.made).reduce((x, y) => x + y, 0) - a) * 1200) / N } }
  const A = n > 5000 ? null : run(true), B = run(false), s = B.s; s.stock.ingot = 99; let t = performance.now(); s.place('house', 72 + 28, 4 + 30); const pl = performance.now() - t; t = performance.now(); const J = JSON.stringify(s.save()); const sv = performance.now() - t
  console.log([`${size * 32}²`, B.m, s.carriers.length, A ? `${f(med(A.T))}／${f(p99(A.T))}` : '不跑', `${f(med(B.T))}／${f(p99(B.T))}`, `${A?.out.toFixed(0) ?? '不跑'}／${B.out.toFixed(0)}`, f(pl), `${f(sv)}／${(J.length / 1024) | 0}`].join(' | '))
}
