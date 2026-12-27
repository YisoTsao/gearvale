import { flood, touching, type Land, type Lot } from './cluster'
import type { Item, Kind } from './data'

/** 不同種類工坊的融合配方。會改變產量、要花資源，所以一定由玩家確認。純資料，新增配方只改這裡和 i18n 的 c.<id>、cx.<id> */
export type FuseId = 'twin' | 'steel' | 'iron' | 'machine' | 'rubberworks' | 'service'
export interface FuseRecipe {
  id: FuseId
  /** 需要的建築與數量 */
  needs: Partial<Record<Kind, number>>
  /** touching：任兩棟之間都能沿著共享邊界走到；line：同大小、排成一直線 */
  pattern: 'touching' | 'line'
  /** 轉向、鏡像後也算符合 */
  rotate: boolean; mirror: boolean
  /** 完成第幾個委託後才能用 */
  after: number
  /** 同一群建築符合好幾個配方時，大的排前面，由玩家自己選 */
  priority: number
  /** 融合後各種成品的速度倍率 */
  speed: Partial<Record<Item, number>>
  /** 全鎮至少要有幾位送貨員 */
  workers: number
  /** any：整座工廠有一格臨街就好；none：不需要街道 */
  road: 'any' | 'none'
  cost: Partial<Record<'ingot' | 'tube', number>>
  /** 拆分時退還幾成費用 */
  refund: number
  /** 屋頂顏色，順序同民宅：0 紅、1 藍、2 黃、3 綠 */
  color: number
}
const base = { pattern: 'touching', rotate: true, mirror: true, road: 'any', refund: 1 } as const
export const FUSES: FuseRecipe[] = [
  { ...base, id: 'twin', needs: { smelt: 2 }, after: 2, priority: 10, speed: { ingot: 1.25 }, workers: 6, cost: { tube: 8 }, color: 0 },
  { ...base, id: 'steel', needs: { smelt: 3 }, after: 4, priority: 30, speed: { ingot: 1.5 }, workers: 10, cost: { tube: 20 }, color: 1 },
  { ...base, id: 'iron', needs: { mine: 1, smelt: 1 }, after: 2, priority: 20, speed: { ore: 1.25, ingot: 1.25 }, workers: 6, cost: { tube: 10 }, color: 3 },
  { ...base, id: 'machine', needs: { mine: 1, smelt: 1, gear: 1 }, after: 3, priority: 40, speed: { ore: 1.3, ingot: 1.3, gear: 1.3 }, workers: 8, cost: { tube: 16 }, color: 2 },
  { ...base, id: 'rubberworks', needs: { rubber: 1, tire: 1 }, after: 4, priority: 20, speed: { rubber: 1.25, tire: 1.25 }, workers: 8, cost: { tube: 10 }, color: 3 },
  { ...base, id: 'service', needs: { rubber: 1, tire: 1, bike: 1 }, after: 4, priority: 40, speed: { rubber: 1.3, tire: 1.3, bike: 1.3 }, workers: 10, cost: { tube: 18 }, color: 0 },
]
export const fuseOf = (id: string) => FUSES.find((r) => r.id === id)
/** 可能參與融合的種類 */
export const FUSIBLE = new Set(FUSES.flatMap((r) => Object.keys(r.needs)))
const inLine = (L: Lot[]) => L.every((b) => b.n === L[0]!.n) && (L.every((b) => b.x === L[0]!.x) || L.every((b) => b.y === L[0]!.y))

/** 這幾棟符不符合配方：種類和數量剛好，而且連成一片 */
export function fits(r: FuseRecipe, L: Lot[], land: Land): boolean {
  const n = new Map<Kind, number>(); for (const b of L) n.set(b.kind, (n.get(b.kind) ?? 0) + 1); const K = Object.entries(r.needs); if (K.length !== n.size || K.some(([k, c]) => n.get(k as Kind) !== c)) return false
  const ids = new Set(L.map((b) => b.id)); return flood(land, L[0]!, (_, b) => ids.has(b.id)).length === L.length && (r.pattern === 'touching' || inLine(L))
}
/** 從 b 出發找得到的所有組合。free 決定鄰居能不能加入；每個配方最多 max 組，只看 b 附近，不掃地圖 */
export function combos(b: Lot, land: Land, free: (q: Lot) => boolean, max = 3): { r: FuseRecipe; ids: number[] }[] {
  const out: { r: FuseRecipe; ids: number[] }[] = []; if (!FUSIBLE.has(b.kind)) return out
  for (const r of [...FUSES].sort((p, q) => q.priority - p.priority)) {
    if (!r.needs[b.kind]) continue; const total = Object.values(r.needs).reduce((p, q) => p + q, 0), seen = new Set<string>(), found: number[][] = []
    const grow = (L: Lot[]) => {
      if (found.length >= max) return; const key = L.map((q) => q.id).sort((p, q) => p - q).join(); if (seen.has(key)) return; seen.add(key); if (L.length === total) { if (fits(r, L, land)) found.push(L.map((q) => q.id).sort((p, q) => p - q)); return }
      for (const a of L) for (const q of touching(land, a)) if (!L.some((o) => o.id === q.id) && free(q) && L.filter((o) => o.kind === q.kind).length < (r.needs[q.kind] ?? 0)) grow([...L, q])
    }
    grow([b]); for (const ids of found) out.push({ r, ids })
  }
  return out
}
