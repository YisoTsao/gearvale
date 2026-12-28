import { DEFS, ITEMS, type Craft, type Item, type Kind } from './data'
import { ORDERS } from './orders'
import { TIERS } from './hall'
import { outCap, type Bld, type Sim } from './sim'
/** 物流總表：每種資源的產量、消耗、存量，以及現在是什麼卡住。只讀模擬的統計，不改任何東西 */
export interface Row { i: Item; make: number; use: number; have: number; room: number; /** 存在鎮公所倉庫；否則是各工坊手上的量 */ store: boolean; full: boolean }
/** give 庫存就夠交付、none 沒人做、cut 送不到、slow 全力生產仍不夠、men 送貨員不夠 */
export interface Neck { why: 'give' | 'none' | 'cut' | 'slow' | 'men'; i: Item; /** 做這樣東西的工坊 */ k: Kind; /** 地圖上看哪一棟，0 是沒有 */ b: number }
/** 優先的是支線或事件時，就看那張單子卡在哪裡 */
export interface Flow { rows: Row[]; necks: Neck[]; busy: number; men: number }
/** 倉庫到幾成算快滿 */
export const NEAR = 0.9
/** 缺料超過這個比例的時間才往上游追；送貨員平均忙到這個比例才算人手不足 */
const LACK = 0.2, BUSY = 0.85
export const makerOf = (i: Item) => Object.keys(DEFS).find((k) => DEFS[k as Kind].out === i) as Craft
const makers = (s: Sim, i: Item) => [...s.blds.values()].filter((b) => s.makes(b, i))
/** 做出 i 會用到的所有東西，包含自己 */
export function chainOf(i: Item, set = new Set<Item>()): Set<Item> { if (!set.has(i)) { set.add(i); for (const [j] of DEFS[makerOf(i)].in) chainOf(j, set) } return set }
/** 現在最想要的東西：委託要的，或升級鎮公所還缺最多的材料 */
export function goal(s: Sim): Item | null {
  const up = s.board.first; if (up) return up.item; const o = ORDERS[s.order]; if (o) return o.item; if (!s.geo.home) return null
  const L = (Object.entries(TIERS[s.tier]?.cost ?? {}) as [Item, number][]).map(([i, n]) => [i, s.stock[i] / n] as const).filter((q) => q[1] < 1).sort((a, b) => a[1] - b[1]); return L[0]?.[0] ?? null
}
/** 從想要的東西往上游追，停在第一個自己就有問題的地方 */
function trace(s: Sim, i: Item, seen: Item[] = []): Neck {
  const L = makers(s, i), k = makerOf(i), at = (why: Neck['why'], b: Bld | undefined = L[0]): Neck => ({ why, i, k, b: b?.id ?? 0 }); if (!L.length) return at('none')
  if (L.every((b) => s.trouble(b))) return { ...at('cut'), i: s.trouble(L[0]!)!.item ?? i }
  const q = s.spent(i), top = q.lack.find(([j]) => !seen.includes(j)); if (top && q.lack.reduce((a, p) => a + p[1], 0) >= LACK) return trace(s, top[0], [...seen, i])
  // 有人要卻堆著：沒人搬。送貨員都在忙才怪人手，否則還是產量的問題
  return at(q.full >= LACK && s.load >= BUSY ? 'men' : 'slow', [...L].sort((a, b) => a.floors.length - b.floors.length)[0])
}
export function necks(s: Sim): Neck[] {
  const i = goal(s); if (!i) return []; const o = s.board.first ? undefined : ORDERS[s.order], L: Neck[] = []; if (o && s.spare) L.push({ why: 'give', i, k: makerOf(i), b: s.hall.id })
  if (!o || s.spare < o.n - s.got) L.push(trace(s, i)); return L
}
export function flow(s: Sim): Flow {
  const o = ORDERS[s.order], want = new Set<Item>([o?.item, s.board.side?.on ? s.board.side.item : undefined, s.board.buying ? s.board.event!.item : undefined].flatMap((i) => (i ? [...chainOf(i)] : []))), rows: Row[] = []
  for (const i of ITEMS) {
    const L = makers(s, i), cap = s.store(i); if (!L.length && !want.has(i) && !(cap && s.stock[i])) continue; let have = 0, room = 0
    if (cap) { have = s.stock[i]; room = cap } else for (const b of s.blds.values()) { const c = s.cap(b, i); have += b.kind === 'hall' ? 0 : b.inv[i]; room += c + b.floors.filter((f) => DEFS[f].out === i).length * outCap(makerOf(i)) }
    rows.push({ i, make: s.rate(i), use: s.usage(i), have, room, store: cap > 0, full: cap > 0 && have >= cap })
  }
  return { rows, necks: necks(s), busy: s.busy, men: s.carriers.length }
}
