import { DX, DY, type Kind } from './data'
import type { FuseId } from './fuse'
import { MAX_LOTS, MERGES, PATTERNS, RECIPES, type Look, type Shape } from './merge'

/** 融合需要知道的建築資料。原本的建築都還在，建築群只是把它們的編號收在一起 */
export interface Lot { id: number; kind: Kind; x: number; y: number; n: number; floors: readonly unknown[]; rot: number; solo: boolean; /** 顏色 */ v: number }
export type XY = [number, number]
/** at：每一棟在樣板裡的位置（以棟為單位），沒有對齊時是空的 */
export interface Cluster { id: number; ids: number[]; shape: Shape | FuseId; look: Look | 'works'; rot: 0 | 1 | 2 | 3; recipe: string; at: Map<number, XY>; /** 整群的顏色：跟著最早蓋的那一棟 */ v: number }

// ---------- 形狀辨識 ----------
const turn = ([x, y]: XY): XY => [-y, x]
const norm = (L: XY[]): XY[] => { const mx = Math.min(...L.map((c) => c[0])), my = Math.min(...L.map((c) => c[1])); return L.map(([x, y]) => [x - mx, y - my]) }
const keyOf = (L: XY[]) => L.map((c) => c.join()).sort().join(' ')
const KNOWN = new Map<string, { shape: Shape; rot: 0 | 1 | 2 | 3 }>()
for (const p of PATTERNS) for (const flip of p.mirror ? [false, true] : [false]) {
  let L: XY[] = p.cells.map(([x, y]) => (flip ? [-x, y] : [x, y])); for (const rot of [0, 1, 2, 3] as const) { const k = keyOf(norm(L)); if (!KNOWN.has(k)) KNOWN.set(k, { shape: p.shape, rot }); L = L.map(turn) }
}
/** 中間有沒有被圍起來的空地：從外圍淹水，淹不到的空格就是庭院 */
function hollow(L: XY[]): boolean {
  const S = new Set(L.map((c) => c.join())), w = Math.max(...L.map((c) => c[0])) + 2, h = Math.max(...L.map((c) => c[1])) + 2, seen = new Set(['-1,-1']), q: XY[] = [[-1, -1]]
  for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) { const x = q[i]![0] + DX[d]!, y = q[i]![1] + DY[d]!, k = `${x},${y}`; if (x < -1 || y < -1 || x > w - 1 || y > h - 1 || S.has(k) || seen.has(k)) continue; seen.add(k); q.push([x, y]) }
  return seen.size + L.length < (w + 1) * (h + 1)
}
/** 只看排列，不看是哪一種建築。L 以棟為單位，左上角可以在任何地方 */
export function detect(L: XY[]): { shape: Shape; rot: 0 | 1 | 2 | 3 } {
  const C = norm(L), k = KNOWN.get(keyOf(C)); if (k) return k
  if (C.every((c) => c[1] === 0)) return { shape: 'long', rot: 0 }; if (C.every((c) => c[0] === 0)) return { shape: 'long', rot: 1 }
  return { shape: hollow(C) ? 'court' : 'mixed', rot: 0 }
}
/** 一組已經相連的建築會變成什麼。只由位置、樓層決定，所以讀檔後一定算出同樣的結果 */
export function describe(M: Lot[]): Cluster {
  const L = [...M].sort((a, b) => a.id - b.id), f = L[0]!, n = f.n, even = L.every((b) => b.n === n && (b.x - f.x) % n === 0 && (b.y - f.y) % n === 0), pos = even ? norm(L.map((b) => [(b.x - f.x) / n, (b.y - f.y) / n])) : [], C = even ? pos : norm(L.flatMap((b) => Array.from({ length: b.n * b.n }, (_, i): XY => [b.x + (i % b.n), b.y + Math.floor(i / b.n)])))
  const { shape, rot } = even ? detect(C) : { shape: hollow(C) ? 'court' as const : 'mixed' as const, rot: 0 as const }, level = L.every((b) => b.floors.length === f.floors.length)
  const r = RECIPES.filter((q) => q.kind === f.kind && (q.shape === '*' || q.shape === shape) && (level || !q.level)).sort((a, b) => b.priority - a.priority)[0]!
  return { id: f.id, v: f.v, ids: L.map((b) => b.id), shape, look: r.look, rot, recipe: r.id, at: new Map(pos.map((c, i) => [L[i]!.id, c])) }
}

// ---------- 建築群索引 ----------
/** 世界的查詢方式：格子上是哪一棟（0 是空的）、編號對應的建築 */
export interface Land { at(x: number, y: number): number; get(id: number): Lot | undefined }
export const canJoin = (a: Lot, b: Lot) => a.kind === b.kind && MERGES.has(a.kind) && !a.solo && !b.solo
/** 共享邊界的鄰居。只有角落碰到、或中間隔著街道的不算 */
export { beside as touching }
export function beside(land: Land, b: Lot): Lot[] {
  const s = new Set<number>(); for (let k = 0; k < b.n; k++) for (const i of [land.at(b.x + k, b.y - 1), land.at(b.x + b.n, b.y + k), land.at(b.x + k, b.y + b.n), land.at(b.x - 1, b.y + k)]) if (i && i !== b.id) s.add(i)
  return [...s].map((i) => land.get(i)).filter((q): q is Lot => !!q)
}
export function flood(land: Land, from: Lot, ok: (a: Lot, b: Lot) => boolean = canJoin): Lot[] { const L = [from], seen = new Set([from.id]); for (let i = 0; i < L.length; i++) for (const b of beside(land, L[i]!)) if (!seen.has(b.id) && ok(L[i]!, b)) { seen.add(b.id); L.push(b) } return L }

/** 相連的一大片分成每群最多 max 棟。從最早蓋的開始，先收編號小的鄰居：之後再加蓋，前面已經成形的不會變。
 *  還沒放下的（編號不是正數）排最後 */
export function portion(M: Lot[], land: Land, max = MAX_LOTS): Lot[][] {
  if (!max || M.length <= max) return [M]; const age = (b: Lot) => (b.id > 0 ? b.id : 1e9 - b.id), left = new Map([...M].sort((a, b) => age(a) - age(b)).map((b) => [b.id, b])), out: Lot[][] = []
  while (left.size) { const f = left.values().next().value!, L: Lot[] = [], edge = new Map([[f.id, f]]); while (edge.size && L.length < max) { let q: Lot | null = null; for (const b of edge.values()) if (!q || age(b) < age(q)) q = b; edge.delete(q!.id); left.delete(q!.id); L.push(q!); for (const n of beside(land, q!)) if (left.has(n.id)) edge.set(n.id, left.get(n.id)!) } out.push(L) } return out
}

export class Clusters {
  all = new Map<number, Cluster>(); private of = new Map<number, number>(); /** 最近一次重算的時間（毫秒）與碰到的棟數 */ ms = 0; touched = 0
  constructor(private land: Land) {}
  get(id: number): Cluster | undefined { const g = this.of.get(id); return g === undefined ? undefined : this.all.get(g) }
  /** 這幾棟有變動（新增、拆除、移動、轉向、加高、拆分）時重算它們碰得到的建築群，其他地方不動 */
  update(ids: Iterable<number>) {
    const t = performance.now(), seeds = new Set<number>(), done = new Set<number>(), drop = (id: number) => { const g = this.get(id); if (g) { this.all.delete(g.id); for (const m of g.ids) { this.of.delete(m); seeds.add(m) } } }
    for (const id of ids) { seeds.add(id); drop(id) }
    for (const id of seeds) { const b = this.land.get(id); if (!b || done.has(id)) continue; const M = flood(this.land, b); for (const m of M) { done.add(m.id); drop(m.id) } for (const P of portion(M, this.land)) if (P.length > 1) { const c = describe(P); this.all.set(c.id, c); for (const m of c.ids) this.of.set(m, c.id) } }
    this.touched = done.size; this.ms = performance.now() - t
  }
}

// ---------- 出入口 ----------
/** 門開在哪一格、朝哪一邊（DX、DY 的順序） */
export interface Door { x: number; y: number; side: number }
/** 正面朝向：0 朝 -Y，之後每轉 90 度 */
export const facing = (rot: number) => (rot + 3) % 4
/** 每一戶臨街就開一扇門，優先開在自己的正面；整群都沒有臨街時，留一扇在第一戶的外牆 */
export function doors(M: Lot[], land: Land, walk: (x: number, y: number) => boolean): Door[] {
  const own = new Set(M.map((b) => b.id)), side = (b: Lot, s: number): Door[] => Array.from({ length: b.n }, (_, k) => ({ x: s === 0 ? b.x + b.n - 1 : s === 2 ? b.x : b.x + k, y: s === 1 ? b.y + b.n - 1 : s === 3 ? b.y : b.y + k, side: s })), out: Door[] = []; let spare: Door | null = null
  for (const b of M) { let got: Door | undefined; for (const q of [0, 1, 3, 2]) { const L = side(b, (facing(b.rot) + q) % 4); got ??= L.find((d) => walk(d.x + DX[d.side]!, d.y + DY[d.side]!)); spare ??= L.find((d) => !own.has(land.at(d.x + DX[d.side]!, d.y + DY[d.side]!))) ?? null } if (got) out.push(got) }
  return out.length || !spare ? out : [spare]
}
