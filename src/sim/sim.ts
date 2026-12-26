import { CAB, CABLE, DEFS, DOCK, FREE_CABS, MAXS, MAX_CABS, POWER, STATION_TUBES, DX, DY, FLOOR_TUBES, HOUSE_INGOTS, ITEMS, LOAD, LOAD_SEC, MAXF, RIDE, TPS, WALK, upper, type Craft, type Item, type Kind } from './data'
import { AREA, FIX, HALL, N, SOIL, idx, inMt, inside, side, xOf, yOf } from './map'
import { msg, type Msg } from '../i18n'
import { Clusters, describe, doors, flood, type Cluster, type Door, type Land, type Lot } from './cluster'
import { MERGES } from './merge'
import { combos, fits, fuseOf, type FuseId, type FuseRecipe } from './fuse'
import { OPEN_MT, ORDERS, POWERED } from './orders'

export type Bag = Record<Item, number>
export const bag = (): Bag => Object.fromEntries(ITEMS.map((i) => [i, 0])) as Bag
export type FloorKind = Craft | 'house' | 'hall' | 'station'
/** on＝正在加工；st：0 運作中、1 缺料、2 成品堆滿 */
export interface Work { p: number; on: boolean; st: 0 | 1 | 2; miss: Item | null }
export interface Bld { id: number; kind: Kind; x: number; y: number; n: number; floors: FloorKind[]; work: Work[]; inv: Bag; res: Bag; inc: Bag; last: Bag; door: number; first: boolean; v: number; up: Bag; want: Bag; /** 正面朝向，每 1 是 90 度 */ rot: number; /** 玩家選擇不和鄰居融合 */ solo: boolean }
/** 一節車廂：p 0..1 繞一圈，0 是小鎮站、0.5 是礦山站 */
export interface Cab { id: number; p: number; item: Item; n: number; /** 搭這節車廂的人，0 是沒有 */ who: number }
/** 纜車線：a 小鎮站、b 礦山站 */
export interface Line { a: number; b: number; len: number; cabs: Cab[] }
/** 纜車站的 inv 是送達、等人來搬的貨；up 是等車廂載走的貨；want 是對岸還缺多少 */
export type CState = 'idle' | 'src' | 'load' | 'dst' | 'unload' | 'home' | 'board' | 'ride'
/** post：派駐的對岸纜車站，0 是住家這一岸；board 在站裡等車廂，ride 在車廂上 */
export interface Carrier { id: number; home: number; post: number; bike: boolean; a: number; b: number; p: number; d: number; st: CState; src: number; dst: number; item: Item; n: number; t0n: number; t: number; wait: boolean; v: number }
export type Ev = { t: 'wall'; a: number; b: number; item: Item } | { t: 'order'; i: number } | { t: 'bike'; c: number } | { t: 'cab'; line: number } | { t: 'got'; item: Item; n: number }
export interface Save { ver: 1 | 2 | 3 | 4 | 5; fuses?: { r: string; ids: number[] }[]; cabins?: number; lines?: [number, number][]; tick: number; road: number[]; blds: { id: number; kind: Kind; x: number; y: number; floors: FloorKind[]; inv: Bag; first: boolean; v: number; up?: Bag; rot?: number; solo?: boolean }[]; carriers: { home: number; bike: boolean; v: number; post?: number }[]; order: number; got: number; riders: number; made: Bag; seq: number; set?: Record<string, unknown> }
const FAR = 65535, newWork = (): Work => ({ p: 0, on: false, st: 1, miss: null })
/** 每層樓的原料存放上限 */
export const inCap = (k: Craft, q: number) => Math.max(8, Math.ceil(DEFS[k].rate * q * 0.4))
const outCap = (k: Craft) => Math.max(6, Math.ceil(DEFS[k].rate * 0.7))

/** 目前的存檔版本。改格式時加 1，並在 MIGRATE 補上從前一版轉過來的步驟 */
export const VER = 5
const MIGRATE: Record<number, (o: Save) => Save> = {
  1: (o) => ({ ...o, ver: 2, road: o.road.map((q) => idx(q % N, (q / N) | 0)) }), // 地圖加寬，街道換成新的格子編號
  2: (o) => ({ ...o, ver: 3, set: o.set ?? {} }), // 加入設定（語言、聲音、動態效果）
  3: (o) => ({ ...o, ver: 4, blds: o.blds.map((b) => ({ ...b, rot: 0, solo: false })) }), // 加入朝向與「不融合」；建築群由位置推算，不寫進存檔
  4: (o) => ({ ...o, ver: 5, fuses: [] }), // 加入工坊融合：這是玩家的決定，推算不出來，所以要存
}
export function migrate(o: Save): Save { if (!o || typeof o.ver !== 'number') throw new Error('bad save'); let q = o; while (q.ver !== VER) { const f = MIGRATE[q.ver]; if (!f) throw new Error(`save version ${q.ver}`); q = f(q) } return q }
/** 產線斷在哪裡。road 沒接街道、island 街道沒接到廣場、cut 有上游但送不過來；at 和 to 是要接起來的兩棟 */
export interface Issue { b: number; k: 'road' | 'island' | 'cut'; item: Item | null; at: number; to: number; path: number[] }

/** 住在這棟的送貨員：拆掉再復原時，腳踏車要還給他們 */
type Crew = Pick<Carrier, 'bike' | 'v'>[]
interface Act { undo: () => Msg | null; redo: () => Msg | null }
/** 搬到哪裡、朝哪一邊 */
export interface Spot { id: number; x: number; y: number; rot: number; v?: number }
/** 一組建築一起轉 90 度（q 次），左下角留在原地。占地都是正方形 */
export function spin(L: (Spot & { n: number })[], q: number): (Spot & { n: number })[] { const X = Math.min(...L.map((b) => b.x)), Y = Math.min(...L.map((b) => b.y)); let M = L; for (let k = 0; k < (q & 3); k++) M = M.map((b) => ({ ...b, x: -b.y - b.n, y: b.x, rot: (b.rot + 1) & 3 })); const mx = Math.min(...M.map((b) => b.x)), my = Math.min(...M.map((b) => b.y)); return M.map((b) => ({ ...b, x: b.x - mx + X, y: b.y - my + Y })) }

export class Sim {
  tick = 0; road = new Uint8Array(AREA); occ = new Int32Array(AREA); blds = new Map<number, Bld>(); carriers: Carrier[] = []; order = 0; got = 0; riders = 0; made = bag(); cabins = 0; lines: Line[] = []; ev: Ev[] = []
  topo = 0; private seq = 1; private cseq = 1; private hist = ITEMS.map(() => new Uint16Array(12)); private fields = new Map<number, Uint16Array>(); private crowd = new Uint8Array(AREA); private undoL: Act[] = []; private redoL: Act[] = []; private undoing = false; private limbo = new Map<number, { b: Bld; crew: Crew; fuse?: { r: FuseId; ids: number[] } }>()
  private land: Land = { at: (x, y) => (inside(x, y) ? this.occ[idx(x, y)]! : 0), get: (id) => this.blds.get(id) }; groups = new Clusters(this.land); private gates = new Map<number, number[]>(); /** 每一棟屬於哪一座融合工廠 */ private plant = new Map<number, Cluster>()
  static fresh(): Sim {
    const s = new Sim(); s.add('hall', HALL.x, HALL.y); s.hall.inv.ingot = 10; s.hall.inv.tube = 6
    for (let x = 9; x < 15; x++) s.road[idx(x, 19)] = 1; for (let x = 25; x < N; x++) s.road[idx(x, 19)] = 1
    s.add('house', 12, 20); s.add('house', 26, 20); s.add('house', 26, 17); for (const b of s.blds.values()) if (b.kind === 'house') { s.spawn(b.id); s.spawn(b.id) } s.undoL = []; s.regroup([...s.blds.keys()]); return s
  }
  get hall(): Bld { return this.blds.get(1)! }
  get stock(): Bag { return this.hall.inv }
  private regroup(ids: Iterable<number>) { this.groups.update(ids); this.touch() }
  touch() { this.topo++; this.fields.clear(); this.gates.clear() }

  // ---------- 建造 ----------
  /** 造價不夠時，回傳缺什麼、現有與需要多少 */
  short(k: Kind | 'floor', n = 1): Msg | null {
    const it = k === 'house' ? 'ingot' : 'tube', b = k === 'house' ? HOUSE_INGOTS : k === 'station' && this.order >= OPEN_MT ? STATION_TUBES : k === 'floor' ? FLOOR_TUBES * n : 0; return this.stock[it] < b ? msg(`e.short.${it}`, { a: this.stock[it], b }) : null
  }
  canPlace(k: Kind, x: number, y: number): Msg | null { return this.short(k) ?? this.fits(k, x, y) }
  /** 只看地點，不看造價。moving 是正要搬走的建築，不佔纜車站名額 */
  private fits(k: Kind, x: number, y: number, moving: ReadonlySet<number> = new Set()): Msg | null {
    const d = DEFS[k], n = d.size; let soil = 0; for (let j = y; j < y + n; j++) for (let i = x; i < x + n; i++) { if (!inside(i, j)) return i < 0 && i > -10 ? msg('e.valley') : msg('e.out'); if (inMt(i, j) && this.order < OPEN_MT) return msg('e.mtLocked'); const q = idx(i, j); if (FIX[q]) return msg('e.plaza'); if (this.occ[q]) return msg('e.occ'); if (this.road[q]) return msg('e.road'); if (d.soil && SOIL[q] === d.soil) soil++ }
    if (d.soil && soil < 5) return msg(`e.soil${d.soil}`)
    if (k === 'station') { if (this.order < OPEN_MT) return msg('e.stLocked'); if (this.stations(side(x)).filter((b) => !moving.has(b.id)).length >= MAXS) return msg('e.stMax', { n: MAXS }) }
    return null
  }
  private add(k: Kind, x: number, y: number, id = this.seq++): Bld {
    const n = DEFS[k].size, b: Bld = { id, kind: k, x, y, n, floors: [k as FloorKind], work: [newWork()], inv: bag(), res: bag(), inc: bag(), last: bag(), door: 0, first: false, v: (x * 7 + y * 3) & 3, up: bag(), want: bag(), rot: 0, solo: false }
    this.blds.set(id, b); this.mark(b, id); return b
  }
  private mark(b: Bld, v: number) { for (let j = b.y; j < b.y + b.n; j++) for (let i = b.x; i < b.x + b.n; i++) this.occ[idx(i, j)] = v; this.touch() }
  private spawn(home: number, bike = false, v = this.cseq % 4, post = 0) { const b = this.blds.get(post || home)!, t = this.access(b)[0] ?? -1; this.carriers.push({ id: this.cseq++, home, post, bike, a: t, b: t, p: 0, d: 0, st: 'idle', src: 0, dst: 0, item: 'ore', n: 0, t0n: 0, t: 0, wait: false, v }) }
  private push(undo: Act['undo'], redo: Act['redo']) { if (this.undoing) return; this.redoL = []; this.undoL.push({ undo, redo }); if (this.undoL.length > 60) this.undoL.shift() }
  get canUndo() { return this.undoL.length > 0 }
  get canRedo() { return this.redoL.length > 0 }
  private replay(from: Act[], to: Act[], k: keyof Act, none: Msg): Msg | null { const f = from.pop(); if (!f) return none; this.undoing = true; const e = f[k](); this.undoing = false; if (!e) to.push(f); return e }
  undo(): Msg | null { return this.replay(this.undoL, this.redoL, 'undo', msg('e.noUndo')) }
  redo(): Msg | null { return this.replay(this.redoL, this.undoL, 'redo', msg('e.noRedo')) }
  place(k: Kind, x: number, y: number, rot = 0): Msg | null {
    const e = this.canPlace(k, x, y); if (e) return e; if (k === 'house') this.stock.ingot -= HOUSE_INGOTS; if (k === 'station') this.stock.tube -= STATION_TUBES
    const b = this.add(k, x, y); b.rot = rot & 3; b.v = this.tone([b]) ?? b.v; this.regroup([b.id]); if (k === 'house') { this.spawn(b.id); this.spawn(b.id) } this.wire(); this.push(() => this.take(b.id), () => this.back(b.id)); return null
  }
  /** 新蓋或搬來的建築要跟著誰的顏色：會融合的鄰居裡最早蓋的那一棟 */
  tone(L: Lot[]): number | undefined { const ids = new Set(L.map((b) => b.id)), at = (x: number, y: number) => L.find((q) => x >= q.x && y >= q.y && x < q.x + q.n && y < q.y + q.n)?.id ?? (ids.has(this.land.at(x, y)) ? 0 : this.land.at(x, y)); return L[0] && flood({ at, get: (i) => L.find((q) => q.id === i) ?? this.blds.get(i) }, L[0]).filter((b) => !ids.has(b.id)).sort((a, b) => a.id - b.id)[0]?.v }
  canFloor(b: Bld, k: FloorKind): Msg | null {
    if (b.kind === 'hall' || b.kind === 'station') return msg('e.noFloor', { b: `@b.${b.kind}` }); if (b.floors.length >= MAXF) return msg('e.maxFloor', { n: MAXF })
    if (b.kind === 'house' ? k !== 'house' : !upper(b.kind).includes(k as Craft)) return msg('e.noFit', { b: `@b.${b.kind}`, k: `@b.${k}` })
    return this.short('floor')
  }
  addFloor(id: number, k: FloorKind): Msg | null { const e = this.raise(id, k); if (!e) this.push(() => this.lower(id), () => this.raise(id, k)); return e }
  dropFloor(id: number): Msg | null { const k = this.blds.get(id)?.floors.at(-1), e = this.lower(id); if (!e) this.push(() => this.raise(id, k!), () => this.lower(id)); return e }
  private raise(id: number, k: FloorKind): Msg | null {
    const b = this.blds.get(id); if (!b) return msg('e.gone'); const e = this.canFloor(b, k); if (e) return e
    this.stock.tube -= FLOOR_TUBES; b.floors.push(k); b.work.push(newWork()); this.regroup([id]); if (k === 'house') { this.spawn(id); this.spawn(id) } return null
  }
  private lower(id: number): Msg | null {
    const b = this.blds.get(id); if (!b || b.floors.length < 2) return msg('e.noDrop'); b.floors.pop(); b.work.pop(); this.stock.tube += FLOOR_TUBES
    if (b.kind === 'house') { const L = this.carriers.filter((c) => c.home === id).slice(-2); for (const c of L) this.fire(c) } this.regroup([id]); return null
  }
  // ---------- 融合後當成一棟來操作 ----------
  /** 同一棟大民宅的所有成員；沒有融合就是自己 */
  members(id: number): Bld[] { return (this.group(id)?.ids ?? [id]).map((i) => this.blds.get(i)).filter((b): b is Bld => !!b) }
  /** 往上加一層要動到哪幾棟：先把矮的補齊 */
  lows(id: number): Bld[] { const L = this.recipe(id) ? [this.blds.get(id)!] : this.members(id), m = Math.min(...L.map((b) => b.floors.length)); return L.filter((b) => b.floors.length === m) }
  /** 一起做完才算數，中途失敗就全部退回；復原也是一步 */
  private many(ids: number[], go: (id: number) => Msg | null, back: (id: number) => Msg | null): Msg | null {
    const run = (L: number[], f: typeof go, g: typeof go): Msg | null => { for (let k = 0; k < L.length; k++) { const e = f(L[k]!); if (e) { while (k--) g(L[k]!); return e } } return null }, R = [...ids].reverse(), e = run(ids, go, back); if (!e) this.push(() => run(R, back, go), () => run(ids, go, back)); return e
  }
  raiseAll(id: number): Msg | null { const L = this.lows(id); if (!L.length) return msg('e.gone'); return (L[0]!.floors.length < MAXF ? this.short('floor', L.length) : null) ?? this.many(L.map((b) => b.id), (i) => this.raise(i, 'house'), (i) => this.lower(i)) }
  lowerAll(id: number): Msg | null { const L = this.members(id), m = Math.max(...L.map((b) => b.floors.length)); return this.many(L.filter((b) => b.floors.length === m).map((b) => b.id), (i) => this.lower(i), (i) => this.raise(i, 'house')) }
  removeAll(id: number): Msg | null { return this.many(this.members(id).map((b) => b.id), (i) => this.take(i), (i) => this.back(i)) }
  rotateAll(id: number): Msg | null { const L = this.members(id); return L.length < 2 ? this.rotate(id) : this.relocate(spin(L.map((b) => ({ id: b.id, x: b.x, y: b.y, rot: b.rot, n: b.n })), 1)) }
  private fire(c: Carrier) { this.cancel(c); this.alight(c); this.carriers = this.carriers.filter((q) => q !== c) }
  remove(id: number): Msg | null { const e = this.take(id); if (!e) this.push(() => this.back(id), () => this.take(id)); return e }
  /** 造價：拆掉全數退還，放回去再付一次 */
  private price(b: Bld) { return { tube: (b.floors.length - 1) * FLOOR_TUBES + (b.kind === 'station' ? STATION_TUBES : 0), ingot: b.kind === 'house' ? HOUSE_INGOTS : 0 } }
  /** 拆下來，連同庫存和住戶先收著，復原時原樣放回 */
  private take(id: number): Msg | null {
    const b = this.blds.get(id); if (!b) return msg('e.gone'); if (b.kind === 'hall') return msg('e.hall')
    if (b.kind === 'house' && this.carriers.length - b.floors.length * 2 < 2) return msg('e.lastHouse')
    const crew = this.carriers.filter((c) => c.home === id).map(({ bike, v }) => ({ bike, v })); for (const c of [...this.carriers]) if (c.home === id) this.fire(c); else if (c.src === id || c.dst === id) this.cancel(c)
    const g = this.plant.get(id), fuse = g ? { r: g.recipe as FuseId, ids: g.ids } : undefined; this.unweld(id); const p = this.price(b); this.stock.tube += p.tube; this.stock.ingot += p.ingot; this.blds.delete(id); this.mark(b, 0); this.regroup([id]); this.wire(); this.limbo.set(id, { b, crew, fuse }); return null
  }
  private back(id: number): Msg | null {
    const q = this.limbo.get(id); if (!q) return msg('e.gone'); const { b, crew, fuse } = q, p = this.price(b), fr = fuse && fuseOf(fuse.r); if (fr) for (const k of ['ingot', 'tube'] as const) p[k] += fr.cost[k] ?? 0; for (const i of ['ingot', 'tube'] as const) if (this.stock[i] < p[i]) return msg(`e.short.${i}`, { a: this.stock[i], b: p[i] }); const e = this.fits(b.kind, b.x, b.y); if (e) return e
    this.stock.tube -= p.tube; this.stock.ingot -= p.ingot; b.res = bag(); b.inc = bag(); b.door = 0; this.limbo.delete(id); this.blds.set(id, b); this.mark(b, id); this.regroup([id]); this.wire(); for (const c of crew) this.spawn(id, c.bike, c.v); if (fr && fuse) this.weld(fr, fuse.ids, false); return null
  }

  // ---------- 搬移、轉向、融合與拆分 ----------
  /** 這幾棟能不能一起搬過去：彼此的舊位置不算擋路，有一棟放不下就全部不搬 */
  canMove(L: Spot[]): Msg | null { return this.shift(L, true) }
  private shift(L: Spot[], dry: boolean): Msg | null {
    const B = L.map((q) => this.blds.get(q.id)); if (!B.length || B.some((b) => !b)) return msg('e.gone'); const M = B as Bld[], ids = new Set(L.map((q) => q.id)), fill = (x: number, y: number, n: number, v: number) => { for (let j = y; j < y + n; j++) for (let i = x; i < x + n; i++) this.occ[idx(i, j)] = v }; let e: Msg | null = null, k = 0
    if (M.some((b) => b.kind === 'hall')) return msg('e.hallMove'); if (M.some((b) => this.plant.get(b.id)?.ids.some((i) => !ids.has(i)))) return msg('e.fusePart'); if (M.some((b, i) => b.kind === 'station' && side(b.x) !== side(L[i]!.x))) return msg('e.stSide')
    for (const b of M) fill(b.x, b.y, b.n, 0); for (; k < M.length && !e; k++) { const b = M[k]!, q = L[k]!; e = this.fits(b.kind, q.x, q.y, ids); if (e) break; fill(q.x, q.y, b.n, b.id) }
    if (e || dry) { for (let i = 0; i < k; i++) fill(L[i]!.x, L[i]!.y, M[i]!.n, 0); for (const b of M) fill(b.x, b.y, b.n, b.id); return e }
    for (const c of this.carriers) if (ids.has(c.src) || ids.has(c.dst)) this.cancel(c); M.forEach((b, i) => { const q = L[i]!; b.x = q.x; b.y = q.y; b.rot = q.rot & 3; if (q.v !== undefined) b.v = q.v }); if (L.every((q) => q.v === undefined)) { const v = this.tone(M); if (v !== undefined) for (const b of M) b.v = v }
    for (const l of this.lines) { const a = this.blds.get(l.a)!, b = this.blds.get(l.b)!; l.len = Math.hypot(a.x - b.x, a.y - b.y) } this.touch(); this.regroup(ids); return null
  }
  /** 搬到新位置，樓層、庫存、住戶和進度都跟著走。路上的貨先退回出貨的那一棟 */
  relocate(L: Spot[]): Msg | null { const old = L.flatMap((q) => { const b = this.blds.get(q.id); return b ? [{ id: b.id, x: b.x, y: b.y, rot: b.rot, v: b.v }] : [] }), e = this.shift(L, false); if (!e) this.push(() => this.shift(old, false), () => this.shift(L, false)); return e }
  /** 原地轉 90 度。目前只有民宅畫了四個方向 */
  rotate(id: number): Msg | null { const b = this.blds.get(id); if (!b) return msg('e.gone'); if (!this.turns(b.kind)) return msg('e.noTurn', { b: `@b.${b.kind}` }); const t = (d: number) => () => { const q = this.blds.get(id); if (!q) return msg('e.gone'); q.rot = (q.rot + d) & 3; this.regroup([id]); return null }; t(1)(); this.push(t(3), t(1)); return null }
  turns(k: Kind) { return k === 'house' }
  group(id: number): Cluster | undefined { return this.plant.get(id) ?? this.groups.get(id) }

  // ---------- 不同種類工坊的融合 ----------
  /** 所有融合工廠 */
  get plants(): Cluster[] { return [...new Set(this.plant.values())] }
  recipe(id: number): FuseRecipe | undefined { const g = this.plant.get(id); return g && fuseOf(g.recipe) }
  /** 這一棟做 it 的速度倍率 */
  boost(b: Bld, it: Item): number { return this.recipe(b.id)?.speed[it] ?? 1 }
  /** 整座工廠都選進去才能升級成更大的配方，一棟不會同時屬於兩座 */
  options(b: Bld): { r: FuseRecipe; ids: number[] }[] { const now = this.plant.get(b.id); return combos(b, this.land, () => true).filter(({ ids, r }) => r.id !== now?.recipe && ids.every((i) => { const g = this.plant.get(i); return !g || (g.ids.length < ids.length && g.ids.every((q) => ids.includes(q))) })) }
  /** 蓋在這裡之後可以做哪一種融合；給放置預覽用 */
  mayFuse(L: Lot): FuseRecipe | undefined { return combos(L, { at: (x, y) => (x >= L.x && y >= L.y && x < L.x + L.n && y < L.y + L.n ? L.id : this.land.at(x, y)), get: (i) => (i === L.id ? L : this.blds.get(i)) }, (q) => !this.plant.has(q.id), 1).find((q) => this.order >= q.r.after)?.r }
  /** 融合前先看成果 */
  draft(r: FuseRecipe, ids: number[]): Cluster { return { id: Math.min(...ids), ids: [...ids].sort((a, b) => a - b), shape: r.id, look: 'works', rot: 0, recipe: r.id, at: new Map(), v: r.color } }
  /** 要另外付多少：原本那座的費用可以折抵 */
  fee(r: FuseRecipe, ids: number[]) { const f = { ingot: r.cost.ingot ?? 0, tube: r.cost.tube ?? 0 }; for (const g of new Set(ids.map((i) => this.plant.get(i)))) { const o = g && fuseOf(g.recipe); if (o) for (const k of ['ingot', 'tube'] as const) f[k] -= Math.floor((o.cost[k] ?? 0) * o.refund) } return f }
  canFuse(r: FuseRecipe, ids: number[]): Msg | null {
    const L = ids.map((i) => this.blds.get(i)).filter((b): b is Bld => !!b); if (L.length !== ids.length || !fits(r, L, this.land)) return msg('e.fuseGone'); if (this.order < r.after) return msg('e.fuseLock', { n: r.after - this.order }); if (this.carriers.length < r.workers) return msg('e.fuseMen', { a: this.carriers.length, b: r.workers })
    if (r.road === 'any' && !L.some((b) => this.ring(b).some((i) => this.walk(i)))) return msg('e.fuseRoad'); const f = this.fee(r, ids); for (const k of ['ingot', 'tube'] as const) if (this.stock[k] < f[k]) return msg(`e.short.${k}`, { a: this.stock[k], b: f[k] }); return null
  }
  private weld(r: FuseRecipe, ids: number[], pay = true) { if (pay) { const f = this.fee(r, ids); this.stock.ingot -= f.ingot; this.stock.tube -= f.tube } for (const g of this.plants) if (g.ids.some((i) => ids.includes(i))) for (const i of g.ids) this.plant.delete(i); const c = this.draft(r, ids); for (const i of c.ids) this.plant.set(i, c); this.touch() }
  /** 解散，退還費用；各工坊的庫存和進度本來就各自保管，不用分配 */
  private unweld(id: number) { const g = this.plant.get(id), r = this.recipe(id); if (!g || !r) return; for (const i of g.ids) this.plant.delete(i); for (const k of ['ingot', 'tube'] as const) this.stock[k] += Math.floor((r.cost[k] ?? 0) * r.refund); this.touch() }
  fuse(id: FuseId, ids: number[]): Msg | null {
    const r = fuseOf(id); if (!r) return msg('e.gone'); const e = this.canFuse(r, ids); if (e) return e; const old = [...new Set(ids.map((i) => this.plant.get(i)))].filter((g): g is Cluster => !!g).map((g) => ({ r: fuseOf(g.recipe)!, ids: g.ids })), go = () => { const e2 = this.canFuse(r, ids); if (!e2) this.weld(r, ids); return e2 }
    this.weld(r, ids); this.push(() => { this.unweld(ids[0]!); for (const o of old) this.weld(o.r, o.ids); return null }, go); return null
  }
  /** 旁邊有沒有可以重新融合的鄰居 */
  canMerge(b: Bld): boolean { return MERGES.has(b.kind) && b.solo && flood(this.land, b, (p, q) => p.kind === q.kind).length > 1 }
  private flag(ids: number[], solo: boolean): Msg | null { const L = ids.map((i) => this.blds.get(i)); if (L.some((b) => !b)) return msg('e.gone'); for (const b of L) b!.solo = solo; this.regroup(ids); return null }
  /** 拆回一棟一棟，之後不會自動再融合，直到玩家要求 */
  split(id: number): Msg | null { const w = this.plant.get(id), wr = this.recipe(id); if (w && wr) { this.unweld(id); this.push(() => { const e = this.canFuse(wr, w.ids); if (!e) this.weld(wr, w.ids); return e }, () => { this.unweld(id); return null }); return null } const g = this.group(id); if (!g) return msg('e.noGroup'); const ids = [...g.ids]; this.flag(ids, true); this.push(() => this.flag(ids, false), () => this.flag(ids, true)); return null }
  merge(id: number): Msg | null { const b = this.blds.get(id); if (!b || !this.canMerge(b)) return msg('e.noGroup'); const ids = flood(this.land, b, (p, q) => p.kind === q.kind).filter((q) => q.solo).map((q) => q.id); this.flag(ids, false); this.push(() => this.flag(ids, true), () => this.flag(ids, false)); return null }
  /** 蓋在這裡（或搬到這裡）會和誰融合成什麼；沒有鄰居可以融合時是 null */
  preview(L: Lot[]): { c: Cluster; lots: Lot[] } | null {
    const ids = new Set(L.map((q) => q.id)), at = (x: number, y: number) => { for (const q of L) if (x >= q.x && y >= q.y && x < q.x + q.n && y < q.y + q.n) return q.id; const i = this.land.at(x, y); return ids.has(i) ? 0 : i }, get = (id: number): Lot | undefined => L.find((q) => q.id === id) ?? this.blds.get(id)
    const M = L[0] ? flood({ at, get }, L[0]) : []; return M.length > 1 ? { c: { ...describe(M), v: this.tone(L) ?? L[0]!.v }, lots: M } : null
  }
  /** 建築群每一扇對外的門；lots 可以傳預覽用的假建築 */
  doors(lots: Lot[]): Door[] { const own = (x: number, y: number) => lots.find((q) => x >= q.x && y >= q.y && x < q.x + q.n && y < q.y + q.n)?.id; return doors(lots, { at: (x, y) => own(x, y) ?? this.land.at(x, y), get: this.land.get }, (x, y) => inside(x, y) && this.walk(idx(x, y)) && own(x, y) === undefined) }
  walk(i: number) { return this.road[i] === 1 || FIX[i] === 1 }
  addRoad(L: number[]): Msg | null { const M = L.filter((i) => !this.road[i] && !this.occ[i] && !FIX[i] && (this.order >= OPEN_MT || xOf(i) >= 0)); if (!M.length) return null; for (const i of M) this.road[i] = 1; this.touch(); this.push(() => { this.delRoad(M); return null }, () => this.addRoad(M)); return null }
  delRoad(L: number[]): number { const M = L.filter((i) => this.road[i]); if (!M.length) return 0; for (const i of M) this.road[i] = 0; this.touch(); for (const c of this.carriers) if (c.a >= 0 && c.st !== 'ride' && (!this.walk(c.a) || !this.walk(c.b))) { this.cancel(c); this.toHome(c) } this.push(() => this.addRoad(M), () => { this.delRoad(M); return null }); return M.length }
  /** 規劃街道：少轉彎、繞開建築，沿用舊路最便宜。可以從建築拉到建築 */
  plan(a: number, b: number): number[] | null {
    const free = (i: number) => !this.occ[i] && FIX[i] !== 2, A = this.blds.get(this.occ[a]!), B = this.blds.get(this.occ[b]!)
    const st = A ? this.rim(A).filter(free) : free(a) ? [a] : [], en = new Set(B ? this.rim(B).filter(free) : free(b) ? [b] : []); if (!st.length || !en.size) return null
    const D = new Int32Array(AREA * 4).fill(1 << 29), P = new Int32Array(AREA * 4).fill(-1), Q: number[][] = []; const put = (k: number, c: number, p: number) => { if (c < D[k]!) { D[k] = c; P[k] = p; (Q[c] ??= []).push(k) } }
    const ax = A ? A.x + A.n / 2 : xOf(a), ay = A ? A.y + A.n / 2 : yOf(a), bx = xOf(b), by = yOf(b), first = Math.abs(bx - ax) >= Math.abs(by - ay) ? 0 : 1
    for (const i of st) for (let d = 0; d < 4; d++) put(i * 4 + d, (this.walk(i) ? 0 : 8) + (d % 2 === first ? 0 : 1) + (A ? Math.round(Math.abs(xOf(i) + 0.5 - ax) * Math.abs(yOf(i) + 0.5 - ay)) : 0), -1)
    for (let c = 0; c < Q.length; c++) { const q = Q[c]; if (!q) continue; for (let h = 0; h < q.length; h++) { const k = q[h]!; if (D[k] !== c) continue; const i = k >> 2, d = k & 3; if (en.has(i)) { const L: number[] = []; for (let e = k; e >= 0; e = P[e]!) if (L[L.length - 1] !== e >> 2) L.push(e >> 2); return L.reverse() } const x = xOf(i), y = yOf(i); for (let e = 0; e < 4; e++) { if (e === (d + 2) % 4) continue; const u = x + DX[e]!, v = y + DY[e]!; if (!inside(u, v)) continue; const j = idx(u, v); if (!free(j)) continue; put(j * 4 + e, c + (this.walk(j) ? 5 : 10) + (e === d ? 0 : 14), k) } } }
    return null
  }

  // ---------- 街道與距離 ----------
  ring(b: Bld): number[] { const L: number[] = []; for (let k = 0; k < b.n; k++) for (const [x, y] of [[b.x + k, b.y - 1], [b.x + b.n, b.y + k], [b.x + k, b.y + b.n], [b.x - 1, b.y + k]] as const) if (inside(x, y)) L.push(idx(x, y)); return L }
  /** 整個建築群的外圍，自己的排最前面 */
  private rim(b: Bld): number[] { const g = this.group(b.id); return g ? [...new Set([b.id, ...g.ids].flatMap((i) => this.ring(this.blds.get(i)!)))] : this.ring(b) }
  /** 出入口：融合後整群共用，裡面那棟沒臨街也能從鄰居的門進出 */
  access(b: Bld): number[] { const c = this.gates.get(b.id); if (c) return c; const L = this.rim(b).filter((i) => this.walk(i)); this.gates.set(b.id, L); return L }
  field(id: number): Uint16Array {
    const c = this.fields.get(id); if (c) return c; const f = new Uint16Array(AREA).fill(FAR), b = this.blds.get(id); const q: number[] = []; if (b) for (const i of this.access(b)) { f[i] = 0; q.push(i) }
    for (let h = 0; h < q.length; h++) { const i = q[h]!, x = xOf(i), y = yOf(i); for (let d = 0; d < 4; d++) { const u = x + DX[d]!, v = y + DY[d]!; if (!inside(u, v)) continue; const j = idx(u, v); if (f[j] === FAR && this.walk(j)) { f[j] = f[i]! + 1; q.push(j) } } }
    this.fields.set(id, f); return f
  }
  dist(a: Bld, b: Bld): number { const f = this.field(b.id); let m = FAR; for (const i of this.access(a)) m = Math.min(m, f[i]!); return m }
  /** 有街道可以走到鎮公所 */
  linked(b: Bld): boolean { if (this.dist(b, this.hall) < FAR) return true; const m = side(b.x); return this.lines.some((l) => { const s = this.blds.get(m ? l.b : l.a)!, o = this.blds.get(m ? l.a : l.b)!; return (s === b || this.touch2(s, b)) && (m ? this.touch2(o, this.hall) : false) }) }
  /** 走得到或緊貼著 */
  touch2(a: Bld, b: Bld) { return this.dist(a, b) < FAR || this.near(a).includes(b) }
  /** 街道走得到（60 步內送貨員才肯接）而且有送貨員住在同一片街道上，或緊貼著。斜角不算 */
  private reach(a: Bld, b: Bld): boolean { if (this.near(a).includes(b)) return true; if (this.dist(a, b) > 60) return false; const f = this.field(a.id); return [...this.blds.values()].some((h) => (h.kind === 'house' || (h.kind === 'hall' && this.carriers.some((c) => c.home === h.id)) || (h.kind === 'station' && this.carriers.some((c) => c.post === h.id))) && this.access(h).some((i) => f[i]! < FAR)) }
  /** a 的成品送得到 b；隔著河就要經過同一條纜車線 */
  feeds(a: Bld, b: Bld): boolean { if (side(a.x) === side(b.x)) return this.reach(a, b); const m = side(a.x); return this.lines.some((l) => this.reach(a, this.blds.get(m ? l.b : l.a)!) && this.reach(this.blds.get(m ? l.a : l.b)!, b)) }
  /** b 做得出 it：每一種原料都有上游一路接到這裡 */
  private runs(b: Bld, it: Item, seen: string[] = []): boolean { const key = `${b.id}${it}`; if (seen.includes(key)) return false; const S = [...seen, key]; return b.floors.some((k) => DEFS[k].out === it && DEFS[k].in.every(([i]) => (this.makes(b, i) && this.runs(b, i, S)) || [...this.blds.values()].some((a) => a !== b && this.makes(a, i) && this.feeds(a, b) && this.runs(a, i, S)))) }
  private memo = new Map<string, unknown>(); private memoAt = ''
  private once<T>(k: string, f: () => T): T { const at = `${this.topo},${this.carriers.length},${this.order}`; if (at !== this.memoAt) { this.memo.clear(); this.memoAt = at } if (!this.memo.has(k)) this.memo.set(k, f()); return this.memo.get(k) as T }
  /** 有工坊做得出 it，原料都送得到 */
  fed(it: Item): boolean { return this.once(`f${it}`, () => [...this.blds.values()].some((b) => this.makes(b, it) && this.runs(b, it))) }
  /** 從原料到鎮公所整條產線都接通 */
  ready(it: Item): boolean { return this.once(`r${it}`, () => [...this.blds.values()].some((b) => this.makes(b, it) && this.runs(b, it) && this.feeds(b, this.hall))) }
  /** 找出產線的斷點，並算出建議鋪的街道 */
  issues(): Issue[] { return this.once('issues', () => { const L: Issue[] = []; for (const b of this.blds.values()) { const q = this.issue(b); if (q) L.push(q) } return L }) }
  private issue(b: Bld): Issue | null {
    if (b.kind === 'hall' || b.kind === 'station') return null; const all = [...this.blds.values()], road = this.access(b).length > 0
    // 送貨員走得到的街道才有用：把沒接上的那一棟，接到另一棟旁邊通往廣場的街道；兩棟都沒接上就先接到鎮公所
    const c = (q: Bld) => idx(q.x + (q.n >> 1), q.y + (q.n >> 1)), net = (q: Bld) => { const f = this.field(1); return this.access(q).filter((i) => f[i]! < FAR) }, dry = (p: number[] | null) => (p ?? []).filter((i) => !this.walk(i))
    const gap = (a: Bld, t: Bld): number[] => { if (side(a.x) !== side(t.x)) return []; if (side(a.x)) return dry(this.plan(c(a), c(t))); const A = net(a), T = net(t), [from, to] = T.length ? [a, T] : A.length ? [t, A] : [t.kind === 'hall' ? a : t, net(this.hall)]; let best: number[] = []; for (const i of to) { const p = dry(this.plan(c(from), i)); if (p.length && (!best.length || p.length < best.length)) best = p } return best }
    const mk = (k: Issue['k'], item: Item | null, a: Bld, t: Bld): Issue => ({ b: b.id, k, item, at: a.id, to: t.id, path: gap(a, t) }), far = (a: Bld, t: Bld) => Math.hypot(a.x - t.x, a.y - t.y), close = (L: Bld[]) => L.sort((p, q) => far(p, b) - far(q, b))[0]
    if (b.kind === 'house') return road ? null : mk('road', null, b, this.hall)
    // 先看成品有沒有出路，再看每種原料有沒有來路
    const outs = ITEMS.filter((i) => this.makes(b, i)), self = outs.filter((i) => this.cap(b, i) > 0), out = outs.find((i) => !self.includes(i)) ?? outs[0]!, sinks = all.filter((t) => t !== b && (this.cap(t, out) > 0 || (t.kind === 'hall' && (out === ORDERS[this.order]?.item || out === 'ingot' || out === 'tube' || out === 'bike' || out === 'cabin'))))
    const stuck = !sinks.some((t) => this.feeds(b, t)), same = sinks.filter((t) => side(t.x) === side(b.x))
    if (stuck && !road && !this.near(b).some((q) => q.kind === 'station')) return mk('road', null, b, close(same.length ? same : side(b.x) ? this.stations(1) : [this.hall]) ?? this.hall)
    for (const f of b.floors) for (const [i] of DEFS[f].in) { if (this.makes(b, i)) continue; const src = all.filter((a) => a !== b && this.makes(a, i)); if (src.length && !src.some((a) => this.feeds(a, b))) { const a = close(src)!; return mk('cut', i, a, b) } }
    if (stuck && road && !side(b.x) && this.dist(b, this.hall) === FAR) return mk('island', null, b, this.hall); return null
  }
  near(b: Bld): Bld[] { const s = new Set<number>(); for (const i of this.ring(b)) if (this.occ[i]) s.add(this.occ[i]!); return [...s].map((i) => this.blds.get(i)!).filter(Boolean) }

  // ---------- 供需 ----------
  makes(b: Bld, it: Item) { return b.floors.some((k) => DEFS[k].out === it) }
  cap(b: Bld, it: Item): number { let c = 0; for (const k of b.floors) for (const [i, q] of DEFS[k].in) if (i === it) c += inCap(k as Craft, q); return c }
  /** 還想要幾個（扣掉路上的） */
  need(b: Bld, it: Item): number {
    if (b.kind === 'hall') { const o = ORDERS[this.order], want = o?.item === it ? o.n - this.got : 0, keep = it === 'ingot' ? 40 : it === 'tube' ? 36 : it === 'bike' ? 8 : it === 'cabin' ? Math.max(0, this.lines.length * (MAX_CABS - FREE_CABS) - this.cabins) : 0; return Math.max(0, want + Math.max(0, keep - b.inv[it]) - b.inc[it]) }
    if (b.kind === 'station') return Math.max(0, Math.min(DOCK, b.want[it]) - b.up[it] - b.inc[it])
    const c = this.cap(b, it); return c ? Math.max(0, (this.makes(b, it) ? c >> 1 : c) - b.inv[it] - b.inc[it]) : 0
  }
  extra(b: Bld, it: Item): number { return b.kind === 'station' ? Math.max(0, b.inv[it] - b.res[it]) : b.kind === 'hall' || !this.makes(b, it) ? 0 : Math.max(0, b.inv[it] - b.res[it] - this.cap(b, it)) }
  rate(it: Item): number { return this.hist[ITEMS.indexOf(it)]!.reduce((a, b) => a + b, 0) }
  private receive(b: Bld, it: Item, n: number) {
    if (b.kind === 'station') { b.up[it] += n; return } if (b.kind !== 'hall') { b.inv[it] += n; return } this.ev.push({ t: 'got', item: it, n }); const o = ORDERS[this.order]
    if (it === 'bike') for (let k = 0; k < n; k++) { const c = this.carriers.find((q) => !q.bike); if (c) { c.bike = true; this.ev.push({ t: 'bike', c: c.id }) } else this.riders++ }
    if (it === 'cabin') { this.cabins += n; this.ev.push({ t: 'cab', line: 0 }) } const vis = it === 'bike' || it === 'cabin'
    if (o?.item === it) { const u = Math.min(n, o.n - this.got); this.got += u; if (!vis) b.inv[it] += n - u; if (this.got >= o.n) this.finish() } else if (!vis) b.inv[it] += n
  }
  private finish() { this.ev.push({ t: 'order', i: this.order }); this.order++; this.got = 0; if (this.order === 1) { this.spawn(1); this.spawn(1) } }

  // ---------- 每步 ----------
  step() {
    this.tick++; if (this.tick % (5 * TPS) === 0) { const k = (this.tick / (5 * TPS)) % 12; for (const h of this.hist) h[k] = 0 }
    for (const b of this.blds.values()) if (b.kind !== 'house' && b.kind !== 'hall' && b.kind !== 'station') this.work(b)
    if (this.lines.length) { if (this.tick % 10 === 0) this.wants(); this.cable() }
    if (this.tick % 6 === 0) this.walls()
    this.crowd.fill(0); for (const c of this.carriers) if (c.a >= 0 && c.st !== 'idle' && c.st !== 'ride') this.crowd[c.b]!++
    for (const c of this.carriers) this.move(c)
  }
  private work(b: Bld) {
    for (let f = 0; f < b.floors.length; f++) {
      const k = b.floors[f] as Craft, d = DEFS[k], w = b.work[f]!, out = d.out!
      if (!w.on) {
        const cnt = b.floors.filter((q) => q === k).length; if (b.inv[out] - this.cap(b, out) >= outCap(k) * cnt) { w.st = 2; w.miss = null; continue }
        const m = d.in.find(([i, q]) => b.inv[i] < q); if (m) { w.st = 1; w.miss = m[0]; continue } for (const [i, q] of d.in) b.inv[i] -= q; w.on = true; w.st = 0; w.miss = null
      }
      w.p += (d.rate * this.power * this.boost(b, out)) / 60 / TPS; if (w.p >= 1) { w.p = 0; w.on = false; b.inv[out]++; this.made[out]++; this.hist[ITEMS.indexOf(out)]![Math.floor(this.tick / (5 * TPS)) % 12]!++ }
    }
  }
  private walls() {
    for (const a of this.blds.values()) { if (a.kind === 'house' || a.kind === 'hall') continue; const L = this.near(a); if (!L.length) continue
      for (const it of ITEMS) { if (this.extra(a, it) < 1) continue; let best: Bld | null = null, bs = 0; for (const b of L) { if (a.kind === 'station' && b.kind === 'station') continue; const n = this.need(b, it); if (!n) continue; const s = (b.first ? 100 : 0) + (b.kind === 'hall' ? 0.1 : b.kind === 'station' ? 0.5 : 1 + n / this.cap(b, it)); if (s > bs) { bs = s; best = b } } if (best) { a.inv[it]--; this.receive(best, it, 1); this.ev.push({ t: 'wall', a: a.id, b: best.id, item: it }) } } }
  }

  // ---------- 纜車 ----------
  get power() { return this.order >= POWERED ? POWER : 1 }
  stations(m: number) { return [...this.blds.values()].filter((b) => b.kind === 'station' && side(b.x) === m) }
  lineOf(id: number) { return this.lines.find((l) => l.a === id || l.b === id) }
  /** 兩岸還沒配對的纜車站依建造順序接成一條線 */
  private wire() {
    const ok = (l: Line) => this.blds.has(l.a) && this.blds.has(l.b); for (const l of this.lines) if (!ok(l)) for (const c of this.carriers) if (c.post === l.b || l.cabs.some((q) => q.who === c.id)) { this.cancel(c); this.alight(c); c.post = 0; this.toHome(c) } this.lines = this.lines.filter(ok); const free = (m: number) => this.stations(m).filter((b) => !this.lineOf(b.id)), A = free(0), B = free(1)
    for (let k = 0; k < Math.min(A.length, B.length); k++) { const a = A[k]!, b = B[k]!; this.lines.push({ a: a.id, b: b.id, len: Math.hypot(a.x - b.x, a.y - b.y), cabs: [] }) } for (const b of this.blds.values()) if (b.kind === 'station' && !this.lineOf(b.id)) b.want = bag()
  }
  /** 每條線該掛幾節車廂 */
  quota(k: number) { const n = this.lines.length; return Math.min(MAX_CABS, FREE_CABS + Math.floor(this.cabins / n) + (k < this.cabins % n ? 1 : 0)) }
  private wants() {
    for (const l of this.lines) for (const [s, o] of [[l.a, l.b], [l.b, l.a]] as const) {
      const S = this.blds.get(s)!, O = this.blds.get(o)!, w = bag(), fly = bag(); for (const c of l.cabs) if (c.n && (c.p < 0.5) === (s === l.a)) fly[c.item] += c.n
      for (const t of this.blds.values()) if (t.kind !== 'house' && t.kind !== 'station' && side(t.x) === side(O.x) && this.touch2(O, t)) for (const it of ITEMS) w[it] += this.need(t, it)
      for (const it of ITEMS) w[it] = Math.max(0, w[it] - fly[it] - (O.inv[it] - O.res[it])); S.want = w
    }
  }
  private cable() {
    this.lines.forEach((l, k) => {
      const want = this.quota(k), L = l.cabs; if (L.length < want && !L.some((c) => c.p < 0.06 || c.p > 0.98)) { L.push({ id: this.cseq++, p: 0.001, item: 'ore', n: 0, who: 0 }); L.sort((a, b) => a.p - b.p) } else if (L.length > want) { const j = L.findIndex((c) => !c.n && !c.who); if (j >= 0) L.splice(j, 1) }
      const v = (CABLE * this.power) / TPS / (2 * Math.max(6, l.len)), n = L.length, old = L.map((c) => c.p)
      for (let j = 0; j < n; j++) { const c = L[j]!, gap = n > 1 ? ((old[(j + 1) % n]! - old[j]! + 1) % 1) * n : 1, p = c.p + v * Math.max(0.6, Math.min(1.25, 0.5 + gap / 2)); if (c.p < 0.5 && p >= 0.5) this.dock(c, l.b); if (p >= 1) this.dock(c, l.a); c.p = p % 1 } L.sort((a, b) => a.p - b.p)
    })
  }
  private dock(c: Cab, id: number) { const b = this.blds.get(id)!, off = this.carriers.find((q) => q.id === c.who); c.who = 0; if (off) { const t = this.access(b)[0] ?? -1; off.st = 'idle'; off.a = off.b = t; off.p = 0; off.wait = false } const on = this.carriers.find((q) => q.st === 'board' && q.wait && q.src === id); if (on) { on.st = 'ride'; on.src = 0; on.wait = false; c.who = on.id } if (c.n) { b.inv[c.item] += c.n; c.n = 0 } let m: Item | null = null; for (const it of ITEMS) if (b.up[it] > (m ? b.up[m] : 0)) m = it; if (m) { c.item = m; c.n = Math.min(CAB, b.up[m]); b.up[m] -= c.n } }

  // ---------- 派人搭纜車到對岸 ----------
  /** 平常待命的地方：派駐的車站，或自己家 */
  base(c: Carrier) { return c.post || c.home }
  /** 這條線派到礦山的人 */
  crew(l: Line): Carrier[] { return this.carriers.filter((c) => c.post === l.b) }
  private ready2(l: Line): Carrier[] { const f = this.field(l.a), T = this.carriers.filter((c) => !c.post && c.a >= 0 && side(this.blds.get(c.home)!.x) === 0); return T.length < 3 ? [] : T.filter((c) => c.st !== 'ride' && f[c.b]! < FAR).sort((a, b) => +(a.st !== 'idle') - +(b.st !== 'idle') || +a.bike - +b.bike || f[a.b]! - f[b.b]!) }
  /** 派一個人過去；兩邊車站都要接街道，他才走得到、也搬得到東西 */
  send(l: Line): Msg | null {
    const a = this.blds.get(l.a), b = this.blds.get(l.b); if (!a || !b) return msg('e.gone'); if (!this.access(a).length) return msg('e.goTown'); if (!this.access(b).length) return msg('e.goHill'); const c = this.ready2(l)[0]; if (!c) return msg('e.goNone')
    if (c.st !== 'dst' && c.st !== 'unload') this.cancel(c); c.post = l.b; this.touch(); return null
  }
  /** 叫一個人回小鎮：還沒出發的先叫回來 */
  recall(l: Line): Msg | null { const L = this.crew(l), c = L.find((q) => q.st !== 'ride' && q.a >= 0 && side(xOf(q.b)) === 0) ?? L.find((q) => q.st === 'idle') ?? L[0]; if (!c) return msg('e.goBack'); if (c.st === 'board' || c.st === 'src' || c.st === 'load') this.cancel(c); c.post = 0; this.touch(); return null }
  private alight(c: Carrier) { for (const l of this.lines) for (const q of l.cabs) if (q.who === c.id) q.who = 0 }
  /** 人在錯的那一岸：走去這一岸的車站等車廂。沒有線可搭就留在原地 */
  private cross(c: Carrier): boolean { const m = side(xOf(c.b)); if (m === side(this.blds.get(this.base(c))?.x ?? 0)) return false; const l = this.lines.find((q) => (c.post ? q.b === c.post : this.field(m ? q.b : q.a)[c.b]! < FAR)), s = l && (m ? l.b : l.a); if (!s || this.field(s)[c.b] === FAR) return false; c.st = 'board'; c.src = s; return true }

  // ---------- 送貨員 ----------
  private cancel(c: Carrier) {
    const s = this.blds.get(c.src), d = this.blds.get(c.dst); for (const b of [s, d]) if (b?.door === c.id) b.door = 0
    if (c.st === 'src' || c.st === 'load') { if (s) s.res[c.item] -= c.t0n; if (d) d.inc[c.item] -= c.t0n } else if (c.st === 'dst' || c.st === 'unload') { if (d) d.inc[c.item] -= c.n; if (s && c.n) s.inv[c.item] += c.n }
    c.n = 0; c.t0n = 0; if (c.st !== 'ride') c.st = 'idle'; c.src = c.dst = 0; c.wait = false
  }
  private toHome(c: Carrier) { this.alight(c); c.st = 'idle'; const b = this.blds.get(this.base(c)), t = b ? this.access(b)[0] : undefined; c.a = c.b = t ?? -1; c.p = 0 }
  private job(c: Carrier): boolean {
    let bs = 0, S: Bld | null = null, T: Bld | null = null, I: Item = 'ore', A = 0
    for (const s of this.blds.values()) {
      if (s.kind === 'hall' || s.kind === 'house') continue; const d1 = this.field(s.id)[c.b]!; if (d1 === FAR) continue
      for (const it of ITEMS) {
        const e = this.extra(s, it); if (e < 1) continue
        for (const t of this.blds.values()) {
          if (t === s || t.kind === 'house' || (s.kind === 'station' && t.kind === 'station')) continue; const n = this.need(t, it); if (!n) continue; const q = Math.min(LOAD, e, n); if (e < Math.min(LOAD, n) && it !== 'bike' && this.tick - s.last[it] < 12 * TPS) continue
          const d2 = this.dist(s, t); if (d2 > 60) continue; const o = ORDERS[this.order]?.item === it && ORDERS[this.order]!.n - this.got - t.inc[it] > 0
          const pr = (t.kind === 'hall' ? (it === 'bike' ? 2.2 : o ? 1.5 : t.inv[it] + t.inc[it] < (it === 'tube' ? FLOOR_TUBES * 2 : HOUSE_INGOTS) ? 1.7 : 0.45) : t.kind === 'station' ? 1.4 : 1 + 1.5 * (1 - (t.inv[it] + t.inc[it]) / this.cap(t, it))) * (t.first ? 3 : 1), sc = (pr * q) / (d1 + d2 + 12); if (sc > bs) { bs = sc; S = s; T = t; I = it; A = q }
        }
      }
    }
    if (!S || !T) return false; S.res[I] += A; T.inc[I] += A; S.last[I] = this.tick; c.src = S.id; c.dst = T.id; c.item = I; c.t0n = A; c.n = 0; c.st = 'src'; return true
  }
  speed(c: Carrier) { const n = this.crowd[c.b]!; return (c.bike ? RIDE : WALK) * (this.order > 2 ? 1.25 : 1) * (n > 2 ? Math.max(0.4, 2 / n) : 1) }
  private move(c: Carrier) {
    if (c.st === 'ride') return; if (c.a < 0) { if ((this.tick + c.id) % 20 === 0) this.toHome(c); return }
    if (c.st === 'idle' || c.st === 'home') { if ((this.tick + c.id) % 8 === 0) { const h = this.base(c); if (!this.cross(c) && !this.job(c) && c.st === 'idle' && this.blds.has(h) && this.field(h)[c.b]! > 0 && this.field(h)[c.b]! < FAR) c.st = 'home' } if (c.st === 'idle') return }
    if (c.st === 'load' || c.st === 'unload') { if (--c.t > 0) return; const s = this.blds.get(c.src)!, d = this.blds.get(c.dst)!; if (c.st === 'load') { s.door = 0; c.n = c.t0n; s.inv[c.item] -= c.n; s.res[c.item] -= c.n; c.st = 'dst' } else { d.door = 0; d.inc[c.item] -= c.n; const n = c.n; c.n = 0; c.t0n = 0; c.st = 'idle'; this.receive(d, c.item, n) } return }
    const goal = c.st === 'src' ? c.src : c.st === 'dst' ? c.dst : c.st === 'board' ? c.src : this.base(c), f = this.field(goal); if (f[c.b] === FAR) { this.cancel(c); if (!this.walk(c.b)) this.toHome(c); return }
    c.wait = false
    if (c.a !== c.b) { c.p += this.speed(c) / TPS; if (c.p < 1) return; c.p -= 1; c.a = c.b }
    if (f[c.a] === 0) { c.p = 0; if (c.st === 'home') { c.st = 'idle'; return } if (c.st === 'board') { c.wait = true; return } const b = this.blds.get(goal)!; if (b.door) { c.wait = true; return } b.door = c.id; c.t = Math.round(LOAD_SEC * TPS); c.st = c.st === 'src' ? 'load' : 'unload'; return }
    const x = xOf(c.a), y = yOf(c.a); let nb = -1, nd = c.d; for (const e of [c.d, (c.d + 1) % 4, (c.d + 3) % 4, (c.d + 2) % 4]) { const u = x + DX[e]!, v = y + DY[e]!; if (inside(u, v) && f[idx(u, v)]! < f[c.a]!) { nb = idx(u, v); nd = e; break } } if (nb < 0) return; c.b = nb; c.d = nd
  }

  // ---------- 存檔 ----------
  save(): Save {
    return { ver: VER, cabins: this.cabins, lines: this.lines.map((l) => [l.a, l.b]), tick: this.tick, road: [...this.road.keys()].filter((i) => this.road[i]), order: this.order, got: this.got, riders: this.riders, made: { ...this.made }, fuses: this.plants.map((g) => ({ r: g.recipe, ids: g.ids })), seq: this.seq, carriers: this.carriers.map((c) => ({ home: c.home, bike: c.bike, v: c.v, ...(c.post ? { post: c.post } : {}) })),
      blds: [...this.blds.values()].map((b) => { const inv = { ...b.inv }; for (const c of this.carriers) if (c.src === b.id && c.n) inv[c.item] += c.n; for (let f = 0; f < b.floors.length; f++) if (b.work[f]!.on) for (const [i, q] of DEFS[b.floors[f]!].in) inv[i] += q; const up = { ...b.up }; for (const l of this.lines) for (const c of l.cabs) if (c.n && (c.p < 0.5 ? l.a : l.b) === b.id) up[c.item] += c.n; return { id: b.id, kind: b.kind, up, x: b.x, y: b.y, floors: [...b.floors], inv, first: b.first, v: b.v, rot: b.rot, solo: b.solo } }) }
  }
  static load(raw: Save): Sim {
    const o = migrate(raw); if (!Array.isArray(o.blds) || o.blds[0]?.kind !== 'hall') throw new Error('bad save'); const s = new Sim(); for (const q of o.road) { const i = q; if (inside(xOf(i), yOf(i))) s.road[i] = 1 }
    for (const q of o.blds) { if (!DEFS[q.kind]) throw new Error('unknown building'); const b = s.add(q.kind, q.x, q.y, q.id); b.floors = q.floors.slice(0, MAXF); b.work = b.floors.map(newWork); b.inv = { ...bag(), ...q.inv }; b.up = { ...bag(), ...q.up }; b.first = q.first; b.v = q.v; b.rot = (q.rot ?? 0) & 3; b.solo = !!q.solo }
    s.regroup([...s.blds.keys()]); for (const f of o.fuses ?? []) { const r = fuseOf(f.r), L = f.ids.map((i) => s.blds.get(i)); if (r && L.every((b) => b) && fits(r, L as Bld[], s.land)) s.weld(r, f.ids, false) }
    s.cabins = o.cabins ?? 0; for (const [a, b] of o.lines ?? []) { const A = s.blds.get(a), B = s.blds.get(b); if (A?.kind === 'station' && B?.kind === 'station') s.lines.push({ a, b, len: Math.hypot(A.x - B.x, A.y - B.y), cabs: [] }) } s.wire(); s.seq = o.seq; s.tick = o.tick; s.order = o.order; s.got = o.got; s.riders = o.riders; s.made = { ...bag(), ...o.made }; s.touch(); for (const c of o.carriers) if (s.blds.has(c.home)) s.spawn(c.home, c.bike, c.v, c.post && s.lines.some((l) => l.b === c.post) ? c.post : 0); return s
  }
  why(w: Work): Msg { return w.st === 0 ? msg('w.run') : w.st === 2 ? msg('w.full') : w.miss ? msg('w.miss', { i: `@i.${w.miss}` }) : msg('w.wait') }
}
