import { DX, DY } from '../sim/data'
import { FIX, SOIL, idx, inMt, inside } from '../sim/map'
import type { Sim } from '../sim/sim'
/** 融合後的建築旁邊長出來的庭院：住宅是花園，工廠是後院。只是裝飾，不佔地，蓋東西時會讓開 */
export interface Yard { x: number; y: number; k: 'h' | 'w'; v: number; /** 哪幾邊有圍欄 */ fence: number[] }
const mod = (n: number, m: number) => ((n % m) + m) % m
export function yards(s: Sim): Map<number, Yard> {
  const M = new Map<number, Yard>(), own = new Map<number, number>()
  const free = (x: number, y: number) => inside(x, y) && !inMt(x, y) && !s.occ[idx(x, y)] && !s.walk(idx(x, y)) && !FIX[idx(x, y)] && !SOIL[idx(x, y)]
  for (const b of s.blds.values()) {
    const g = s.group(b.id); if (!g) continue; const w = !!s.recipe(b.id); if (!w && g.ids.length < 3) continue
    for (let k = 0; k < b.n; k++) for (const [x, y] of [[b.x + b.n, b.y + k], [b.x + k, b.y + b.n], [b.x - 1, b.y + k], [b.x + k, b.y - 1]] as const) {
      if (!free(x, y)) continue; const i = idx(x, y), n = (own.get(i) ?? 0) + 1; own.set(i, n)
      // 被兩面牆包住的角落一定有，其他地方疏疏地放
      if (n > 1 || mod(x * 5 + y * 3, 7) < 2) M.set(i, { x, y, k: w ? 'w' : 'h', v: mod(x * 3 + y * 5, 4), fence: [] })
    }
  }
  for (const q of M.values()) q.fence = [0, 1, 2, 3].filter((d) => { const x = q.x + DX[d]!, y = q.y + DY[d]!; if (!inside(x, y)) return true; const j = idx(x, y); return !M.has(j) && !s.occ[j] && !s.walk(j) })
  return M
}
