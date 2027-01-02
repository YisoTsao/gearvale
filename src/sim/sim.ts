import { CAB, CABLE, DEFS, DOCK, VANS, VAN_LOAD, FREE_CABS, MAXS, MAX_CABS, POWER, STATION_TUBES, DX, DY, FLOOR_TUBES, HOUSE_INGOTS, ITEMS, LOAD, LOAD_SEC, MAXF, RIDE, TPS, WALK, maxOf, isMark, isPort, LATE, type Use, type Craft, type Item, type Kind } from './data'
import { AREA, BRIDGE, CH, CN, CW, HALL, N, ck, ckAt, ckx, cky, idx, inMt, side, xOf, yOf } from './map'
import { Geo, type Bio } from './geo'
import { msg, type Msg } from '../i18n'
import { FOCUS, MARK_PACE, MARK_PROD, MARK_VAN, REACH, SHARE, ZONE_PACE, ZONE_PROD, findZones, gapOf, policyOf, type PolicyId, type SavedZone, type Zone } from './zone'
import { Clusters, describe, doors, flood, portion, type Cluster, type Door, type Land, type Lot } from './cluster'
import { MERGES } from './merge'
import { combos, fits, fuseOf, type FuseId, type FuseRecipe } from './fuse'
import { ORDERS, POWERED } from './orders'
import { HILL, WIDE, areaTier, boundsOf, capTier, floorFee, needOf, tierOf, TIERS } from './hall'
import { BRISK, Board, ROOM, type SavedBoard } from './board'
import { DECORS, type Decor } from './decor'
import type { Feat, FeatId } from './goal'
import { Folk, TRIP, WANTS, WANT_IDS, isWant, type SavedFolk } from './folk'
import type { Gift } from './board'
import type { MarkId } from './marks'
import type { SavedWorld } from './world'

export type Bag = Record<Item, number>
export const bag = (): Bag => Object.fromEntries(ITEMS.map((i) => [i, 0])) as Bag
export type FloorKind = Craft | 'house' | 'hall' | 'station' | 'depot'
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
export interface Carrier { id: number; home: number; post: number; bike: boolean; a: number; b: number; p: number; d: number; st: CState; src: number; dst: number; item: Item; n: number; t0n: number; t: number; wait: boolean; v: number; /** 貨運站的貨車：屬於哪一站，0 是送貨員 */ van: number; /** 視野外用：什麼時候走到 */ eta: number }
export type Ev = { t: 'wall'; a: number; b: number; item: Item } | { t: 'order'; i: number } | { t: 'bike'; c: number } | { t: 'cab'; line: number } | { t: 'got'; item: Item; n: number } | { t: 'zone'; id: number; up: boolean; use?: Use; name?: string } | { t: 'news'; m: Msg; good: boolean } | { t: 'mark'; m: MarkId; g: Gift } | { t: 'folk' }
import { Valley } from './valley'
export interface Save { valley?: ReturnType<Valley['save']>; ver: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10; /** 鎮公所等級 */ tier?: number; /** 改版前就蓋過的種類 */ kept?: Kind[]; /** 支線訂單、事件和日夜的時鐘；舊存檔沒有就從頭開始 */ board?: SavedBoard; /** 居民的幸福度和送貨的先後；舊存檔沒有就從 0 開始 */ folk?: SavedFolk; /** 沙盒擺的裝飾 */ decor?: [number, Decor][]; /** 自由沙盒開著 */ free?: boolean; /** 完成的成就；舊存檔沒有就在讀檔時補上 */ feats?: Partial<Record<FeatId, Feat>>; /** 地貌；沒寫是綠地 */ bio?: Bio; /** 世界工程完成了幾期 */ phase?: number; /** 其他城市、航線和運送單（world.ts） */ world?: SavedWorld; zones?: SavedZone[]; zseq?: number; seed?: number; home?: boolean; size?: number; /** 開墾過的區塊 */ open?: number[]; fuses?: { r: string; ids: number[] }[]; cabins?: number; lines?: [number, number][]; tick: number; road: number[]; blds: { id: number; kind: Kind; x: number; y: number; floors: FloorKind[]; inv: Bag; first: boolean; v: number; up?: Bag; rot?: number; solo?: boolean }[]; carriers: { home: number; bike: boolean; v: number; post?: number }[]; order: number; got: number; riders: number; made: Bag; seq: number; set?: Record<string, unknown> }
/** 前幾個委託算教學 */
export const LEARN = 3
const NIL = new Uint16Array(0), sum = (L: ArrayLike<number>) => { let n = 0; for (let k = 0; k < L.length; k++) n += L[k]!; return n }
const FAR = 65535, newWork = (): Work => ({ p: 0, on: false, st: 1, miss: null })
/** 每層樓的原料存放上限 */
export const inCap = (k: Craft, q: number) => Math.max(8, Math.ceil(DEFS[k].rate * q * 0.4))
export const outCap = (k: Craft) => Math.max(6, Math.ceil(DEFS[k].rate * 0.7))

/** 目前的存檔版本。改格式時加 1，並在 MIGRATE 補上從前一版轉過來的步驟 */
export const VER = 10
/** 舊存檔的進度等於第幾級：已經做到的、蓋好的都要算進去 */
function earned(o: Save): number {
  if (o.order >= 9) return 3 + Math.max(1, (o.world as { stage?: number } | undefined)?.stage ?? 1); if (o.order >= 6) return 3; let n = o.order >= 3 ? 2 : 1
  for (const b of o.blds) if (b.x >= 0) { const s = DEFS[b.kind]?.size ?? 1; n = Math.max(n, needOf(b.kind), areaTier(b.x, b.y), areaTier(b.x + s - 1, b.y + s - 1), capTier(b.floors.length)) } return Math.min(2, n)
}
const MIGRATE: Record<number, (o: Save) => Save> = {
  1: (o) => ({ ...o, ver: 2, road: o.road.map((q) => ((q / N) | 0) * 74 + (q % N) + 34) }), // 地圖加寬，街道換成新的格子編號
  2: (o) => ({ ...o, ver: 3, set: o.set ?? {} }), // 加入設定（語言、聲音、動態效果）
  3: (o) => ({ ...o, ver: 4, blds: o.blds.map((b) => ({ ...b, rot: 0, solo: false })) }), // 加入朝向與「不融合」；建築群由位置推算，不寫進存檔
  4: (o) => ({ ...o, ver: 5, fuses: [] }), // 加入工坊融合：這是玩家的決定，推算不出來，所以要存
  5: (o) => ({ ...o, ver: 6, road: o.road.map((q) => idx((q % 74) - 34, (q / 74) | 0)), seed: 7, home: true, open: [] }), // 世界變大：街道換成新的格子編號，加入地形種子和開墾過的區塊
  6: (o) => ({ ...o, ver: 7, zones: [], zseq: 1 }), // 加入分區的名稱與政策
  7: (o) => ({ ...o, ver: 8 }), // 加入其他城市；沒有就是只有起始的小鎮
  9: (o) => ({ ...o, ver: 10, valley: new Valley().save() }),
  8: (o) => ({ ...o, ver: 9, tier: earned(o), kept: [...new Set(o.blds.map((b) => b.kind))].filter((k) => needOf(k) > earned(o)) }), // 加入鎮公所等級：依進度換算，已經蓋好的東西全部照常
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

/** 收貨、出貨分開放的轉運點：纜車站和貨運站 */
export const dock = (b: { kind: Kind }) => b.kind === 'station' || b.kind === 'depot' || isPort(b.kind)
/** 超過這個棟數才啟用分區塊的簡化模擬，小鎮的行為完全不變 */
export const BIG = 320
/** 纜車站和貨運站之間不用人搬；港站可以和它們、和別的港站轉運 */
const pass = (a: { kind: Kind }, b: { kind: Kind }) => dock(a) && dock(b) && !isPort(a.kind) && !isPort(b.kind)
const STEP = [1, 640, -1, -640], NONE: readonly never[] = []
const RINGS = new Map<number, number[]>()
const ringOf = (k: number, r: number): number[] => { const q = k * 4 + r, c = RINGS.get(q); if (c) return c; const L: number[] = [], x = k % CW, y = (k / CW) | 0; for (let d = 0; d <= r; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (Math.max(Math.abs(i), Math.abs(j)) === d && x + i >= 0 && x + i < CW && y + j >= 0 && (y + j) * CW < CN) L.push((y + j) * CW + x + i); RINGS.set(q, L); return L }

export class Sim {
  valley = new Valley()
  townRoad(path: number[]) {
    const town = new Set(this.access(this.hall).map(i => this.net(i)))
    return path.some(i => this.walk(i) && town.has(this.net(i)) ||
      STEP.some(d => this.walk(i + d) && town.has(this.net(i + d))))
  }
  readonly geo: Geo; constructor(geo = new Geo()) { this.geo = geo }
  // ---------- 給世界地圖用（world.ts） ----------
  /** 沒在看的城市：全部用簡化模擬 */ cold = false; /** 還不能蓋的東西和原因 */ gate: Partial<Record<Kind, Msg>> = {}; /** 這座城市專精的用途，那種分區再多一成 */ focus: Use | null = null; /** 世界工程這一期還要的材料，和完成了幾期 */ task: Partial<Bag> | null = null; phase = 0
  /** 鎮公所的等級（hall.ts）；其他城市跟著起始小鎮 */ tier = 1; /** 改版前就蓋過的種類，等級不夠也能繼續蓋 */ kept = new Set<Kind>()
  /** 升級條件都到了，只差材料：鎮公所優先收，工坊會先留一趟的量給送貨員，才推給緊貼的鄰居 */ ask = false
  /** 礦山開放了 */ get hill() { return this.tier >= HILL } /** 過了橋，新大陸和世界地圖開放 */ get wide() { return this.tier >= WIDE }
  /** 這種建物現在能不能蓋；不能就說原因 */
  lock(k: Kind): Msg | null { const g = this.gate[k]; if (g) return g; const f = this.folk.lock(k); if (f) return f; const n = needOf(k); return this.tier >= n || this.kept.has(k) ? null : msg('e.tier', { n, b: `@b.${k}` }) }
  /** 這種建物現在最高能升到幾級 */
  top(k: Kind) { return Math.min(maxOf(k), tierOf(this.tier).cap) }
  /** 通關後的自由沙盒：蓋什麼都不花材料，沒有支線和事件 */ free = false; /** 沙盒裡擺的裝飾：格子 → 哪一種。擺在草地上，蓋東西時自動讓開 */ readonly decor = new Map<number, Decor>()
  /** 支線訂單和鎮上的事件 */ readonly board = new Board(this); /** 民宅的需求和幸福度 */ readonly folk = new Folk(this); /** 壞掉、暫時不能走的那格街道 */ broken = -1
  tick = 0; readonly road = new Uint8Array(AREA); /** 鋪了街道的格子 */ readonly paved = new Set<number>(); /** 開墾過的區塊 */ readonly open = new Set<number>(); vans: Carrier[] = []; occ = new Int32Array(AREA); blds = new Map<number, Bld>(); carriers: Carrier[] = []; order = 0; got = 0; riders = 0; made = bag(); cabins = 0; lines: Line[] = []; ev: Ev[] = []
  topo = 0; private seq = 1; private cseq = 1; private hist = ITEMS.map(() => new Uint16Array(12)); private crowd = new Uint8Array(AREA); private crowded: number[] = []; private undoL: Act[] = []; private redoL: Act[] = []; private undoing = false; private limbo = new Map<number, { b: Bld; crew: Crew; fuse?: { r: FuseId; ids: number[] } }>()
  private land: Land = { at: (x, y) => (this.geo.inside(x, y) ? this.occ[idx(x, y)]! : 0), get: (id) => this.blds.get(id) }; groups = new Clusters(this.land); private gates = new Map<number, number[]>(); /** 每一棟屬於哪一座融合工廠 */ private plant = new Map<number, Cluster>()
  static fresh(geo?: Geo): Sim {
    const s = new Sim(geo); s.add('hall', HALL.x, HALL.y); s.hall.inv.ingot = 10; s.hall.inv.tube = 6
    for (let x = 9; x < 15; x++) s.pave(idx(x, 19), 1); for (let x = 25; x < N; x++) s.pave(idx(x, 19), 1)
    s.add('house', 12, 20); s.add('house', 26, 20); s.add('house', 26, 17); for (const b of s.blds.values()) if (b.kind === 'house') { s.spawn(b.id); s.spawn(b.id) } s.undoL = []; s.regroup([...s.blds.keys()]); return s
  }
  get hall(): Bld { return this.blds.get(1)! }
  get stock(): Bag { return this.hall.inv }
  private regroup(ids: Iterable<number>) { this.groups.update(ids); this.touch() }
  touch() { this.topo++; this.gates.clear(); this.nears.clear() }
  private pave(i: number, v: 0 | 1) { this.road[i] = v; if (v) { this.paved.add(i); this.decor.delete(i) } else { this.paved.delete(i); if (i === this.broken) this.broken = -1 } this.roadV++ }

  // ---------- 建造 ----------
  /** 造價不夠時，回傳缺什麼、現有與需要多少 */
  short(k: Kind | 'floor', n = 1, lv = 2): Msg | null {
    const c = k === 'floor' ? { ingot: 0, tube: this.lift(lv) * n } : k === 'station' && !this.hill ? { ingot: 0, tube: 0 } : this.cost(k); for (const it of ['ingot', 'tube'] as const) if (this.stock[it] < c[it]) return msg(`e.short.${it}`, { a: this.stock[it], b: c[it] }); return null
  }
  /** 升到第 n 級要幾根鋼管 */
  lift(n: number) { return this.free ? 0 : floorFee(n) }
  /** 造價 */
  cost(k: Kind): { ingot: number; tube: number } { if (this.free) return { ingot: 0, tube: 0 }; const c = DEFS[k].cost; return { ingot: k === 'house' ? HOUSE_INGOTS : c?.ingot ?? 0, tube: k === 'station' ? STATION_TUBES : c?.tube ?? 0 } }
  canPlace(k: Kind, x: number, y: number): Msg | null { return this.lock(k) ?? this.short(k) ?? this.fits(k, x, y) }
  /** 只看地點，不看造價。moving 是正要搬走的建築，不佔纜車站名額 */
  private fits(k: Kind, x: number, y: number, moving: ReadonlySet<number> = new Set()): Msg | null {
    const d = DEFS[k], n = d.size; let soil = 0; for (let j = y; j < y + n; j++) for (let i = x; i < x + n; i++) { const q = idx(i, j); if (!this.geo.inside(i, j)) return i < 0 && i > -10 ? msg('e.valley') : this.geo.wild(i, j) ? msg('e.water') : msg('e.out'); if (this.geo.home && inMt(i, j) && !this.hill) return msg('e.mtLocked'); if (this.shut(i, j)) return this.geo.wild(i, j) ? msg('e.wild') : msg('e.area', { n: areaTier(i, j) }); const fix = this.geo.fix[q]; if (fix) return msg(fix === 3 ? 'e.road' : 'e.plaza'); if (this.occ[q]) return msg('e.occ'); if (this.road[q]) return msg('e.road'); if (d.soil && this.geo.soil[q] === d.soil) soil++ }
    if (d.soil && soil < 5) return msg(`e.soil${d.soil}`)
    const no = moving.size ? null : this.lock(k); if (no) return no
    if (k === 'station') { if (!this.geo.home) return msg('e.stHome'); if (!this.hill) return msg('e.stLocked'); if (this.stations(side(x)).filter((b) => !moving.has(b.id)).length >= MAXS) return msg('e.stMax', { n: MAXS }) } if (LATE.includes(k) && (!this.wide || side(x))) return msg('e.depot', { b: `@b.${k}` }); if (k === 'harbor' && !this.shore(x, y, n)) return msg('e.shore')
    if (isMark(k)) { const u = DEFS[k].use!, near = this.zones(true).filter((z) => z.use === u && z.ids.some((i) => { const b = this.blds.get(i); return b && !moving.has(i) && gapOf({ x, y, n }, b) <= REACH })); if (!near.length) return msg('e.mark', { b: `@b.${k}`, z: `@u.${u}`, n: REACH }); if (near.every((z) => z.mark && !moving.has(z.mark))) return msg('e.markOne', { b: `@b.${k}` }) }
    return null
  }
  /** 碼頭在圖的左下邊（y 較小的那一側）：那一排至少兩格是水 */
  shore(x: number, y: number, n: number): boolean { let w = 0; for (let i = 0; i < n; i++) if (this.wet(x + i, y - 1)) w++; return w >= 2 }
  wet(x: number, y: number) { return !this.geo.inside(x, y) && this.geo.wild(x, y) && this.geo.kind[idx(x, y)] === 2 }
  private add(k: Kind, x: number, y: number, id = this.seq++): Bld {
    const n = DEFS[k].size, b: Bld = { id, kind: k, x, y, n, floors: [k as FloorKind], work: [newWork()], inv: bag(), res: bag(), inc: bag(), last: bag(), door: 0, first: false, v: (x * 7 + y * 3) & 3, up: bag(), want: bag(), rot: 0, solo: false }
    this.blds.set(id, b); this.mark(b, id); return b
  }
  private mark(b: Bld, v: number) { for (let j = b.y; j < b.y + b.n; j++) for (let i = b.x; i < b.x + b.n; i++) { this.occ[idx(i, j)] = v; if (v) this.decor.delete(idx(i, j)) } this.touch() }
  private spawn(home: number, bike = false, v = this.cseq % 4, post = 0) { const b = this.blds.get(post || home)!, t = this.access(b)[0] ?? -1; this.carriers.push({ id: this.cseq++, home, post, bike, a: t, b: t, p: 0, d: 0, st: 'idle', src: 0, dst: 0, item: 'ore', n: 0, t0n: 0, t: 0, wait: false, v, van: 0, eta: 0 }) }
  private push(undo: Act['undo'], redo: Act['redo']) { if (this.undoing) return; this.redoL = []; this.undoL.push({ undo, redo }); if (this.undoL.length > 60) this.undoL.shift() }
  get canUndo() { return this.undoL.length > 0 }
  get canRedo() { return this.redoL.length > 0 }
  private replay(from: Act[], to: Act[], k: keyof Act, none: Msg): Msg | null { const f = from.pop(); if (!f) return none; this.undoing = true; const e = f[k](); this.undoing = false; if (!e) to.push(f); return e }
  undo(): Msg | null { return this.replay(this.undoL, this.redoL, 'undo', msg('e.noUndo')) }
  redo(): Msg | null { return this.replay(this.redoL, this.undoL, 'redo', msg('e.noRedo')) }
  place(k: Kind, x: number, y: number, rot = 0): Msg | null {
    const e = this.canPlace(k, x, y); if (e) return e; const f = this.cost(k); this.stock.ingot -= f.ingot; this.stock.tube -= f.tube
    const b = this.add(k, x, y); b.rot = rot & 3; b.v = this.tone([b]) ?? b.v; this.regroup([b.id]); if (k === 'house') { this.spawn(b.id); this.spawn(b.id) } this.wire(); this.push(() => this.take(b.id), () => this.back(b.id)); return null
  }
  /** 新蓋或搬來的建築要跟著誰的顏色：會融合的鄰居裡最早蓋的那一棟 */
  tone(L: Lot[]): number | undefined { const ids = new Set(L.map((b) => b.id)), at = (x: number, y: number) => L.find((q) => x >= q.x && y >= q.y && x < q.x + q.n && y < q.y + q.n)?.id ?? (ids.has(this.land.at(x, y)) ? 0 : this.land.at(x, y)); return L[0] && flood({ at, get: (i) => L.find((q) => q.id === i) ?? this.blds.get(i) }, L[0]).filter((b) => !ids.has(b.id)).sort((a, b) => a.id - b.id)[0]?.v }
  canFloor(b: Bld, k: FloorKind): Msg | null {
    const m = maxOf(b.kind), n = b.floors.length + 1; if (m < 2) return msg('e.noFloor', { b: `@b.${b.kind}` }); if (n > m) return msg('e.maxFloor', { n: m }); if (k !== b.kind) return msg('e.noFit', { b: `@b.${b.kind}` })
    if (n > this.top(b.kind)) return msg('e.cap', { n: capTier(n), m: n }); return this.short('floor', 1, n)
  }
  /** 升一級：只會加高自己這一種 */
  addFloor(id: number, k = this.blds.get(id)?.kind as FloorKind): Msg | null { const e = this.raise(id, k); if (!e) this.push(() => this.lower(id), () => this.raise(id, k)); return e }
  dropFloor(id: number): Msg | null { const k = this.blds.get(id)?.floors.at(-1), e = this.lower(id); if (!e) this.push(() => this.raise(id, k!), () => this.lower(id)); return e }
  private raise(id: number, k: FloorKind): Msg | null {
    const b = this.blds.get(id); if (!b) return msg('e.gone'); const e = this.canFloor(b, k); if (e) return e
    this.stock.tube -= this.lift(b.floors.length + 1); b.floors.push(k); this.specs.delete(b); b.work.push(newWork()); this.regroup([id]); if (b.kind === 'depot') this.wire(); if (k === 'house') { this.spawn(id); this.spawn(id) } return null
  }
  private lower(id: number): Msg | null {
    const b = this.blds.get(id); if (!b || b.floors.length < 2) return msg('e.noDrop'); this.stock.tube += this.lift(b.floors.length); const w = b.work.pop()!; if (w.on) for (const [i, q] of DEFS[b.floors.at(-1)!].in) b.inv[i] += q; b.floors.pop(); this.specs.delete(b)
    if (b.kind === 'depot') { const V = this.vans.filter((c) => c.van === id); for (const c of V.slice(b.floors.length + VANS - 1)) { this.cancel(c); this.vans = this.vans.filter((q) => q !== c) } }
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
  raiseAll(id: number): Msg | null { const L = this.lows(id); if (!L.length) return msg('e.gone'); return (L[0]!.floors.length < this.top('house') ? this.short('floor', L.length, L[0]!.floors.length + 1) : null) ?? this.many(L.map((b) => b.id), (i) => this.raise(i, 'house'), (i) => this.lower(i)) }
  lowerAll(id: number): Msg | null { const L = this.members(id), m = Math.max(...L.map((b) => b.floors.length)); return this.many(L.filter((b) => b.floors.length === m).map((b) => b.id), (i) => this.lower(i), (i) => this.raise(i, 'house')) }
  removeAll(id: number): Msg | null { return this.many(this.members(id).map((b) => b.id), (i) => this.take(i), (i) => this.back(i)) }
  rotateAll(id: number): Msg | null { const L = this.members(id); return L.length < 2 ? this.rotate(id) : this.relocate(spin(L.map((b) => ({ id: b.id, x: b.x, y: b.y, rot: b.rot, n: b.n })), 1)) }
  private fire(c: Carrier) { this.cancel(c); this.alight(c); this.carriers = this.carriers.filter((q) => q !== c) }
  remove(id: number): Msg | null { const e = this.take(id); if (!e) this.push(() => this.back(id), () => this.take(id)); return e }
  /** 造價：拆掉全數退還，放回去再付一次 */
  private price(b: Bld) { const c = this.cost(b.kind); return { tube: b.floors.reduce((a, _, i) => a + (i ? this.lift(i + 1) : 0), 0) + c.tube, ingot: c.ingot } }
  /** 拆下來，連同庫存和住戶先收著，復原時原樣放回 */
  private take(id: number): Msg | null {
    const b = this.blds.get(id); if (!b) return msg('e.gone'); if (b.kind === 'hall') return msg('e.hall')
    if (b.kind === 'house' && this.carriers.length - b.floors.length * 2 < 2) return msg('e.lastHouse')
    const crew = this.carriers.filter((c) => c.home === id).map(({ bike, v }) => ({ bike, v })); for (const c of [...this.carriers]) if (c.home === id) this.fire(c); else if (c.src === id || c.dst === id) this.cancel(c); for (const c of [...this.vans]) if (c.src === id || c.dst === id || c.van === id) this.cancel(c)
    const g = this.plant.get(id), fuse = g ? { r: g.recipe as FuseId, ids: g.ids } : undefined; this.unweld(id); const p = this.price(b); this.stock.tube += p.tube; this.stock.ingot += p.ingot; this.blds.delete(id); this.mark(b, 0); this.regroup([id]); this.wire(); this.limbo.set(id, { b, crew, fuse }); return null
  }
  private back(id: number): Msg | null {
    const q = this.limbo.get(id); if (!q) return msg('e.gone'); const { b, crew, fuse } = q, p = this.price(b), fr = fuse && fuseOf(fuse.r); if (fr && !this.free) for (const k of ['ingot', 'tube'] as const) p[k] += fr.cost[k] ?? 0; for (const i of ['ingot', 'tube'] as const) if (this.stock[i] < p[i]) return msg(`e.short.${i}`, { a: this.stock[i], b: p[i] }); const e = this.fits(b.kind, b.x, b.y); if (e) return e
    this.stock.tube -= p.tube; this.stock.ingot -= p.ingot; b.res = bag(); b.inc = bag(); b.door = 0; this.limbo.delete(id); this.blds.set(id, b); this.mark(b, id); this.regroup([id]); this.wire(); for (const c of crew) this.spawn(id, c.bike, c.v); if (fr && fuse) this.weld(fr, fuse.ids, false); return null
  }

  // ---------- 沙盒的裝飾 ----------
  canDecor(i: number): Msg | null { const x = xOf(i), y = yOf(i); if (!this.free) return msg('e.decorFree'); if (!this.geo.inside(x, y)) return msg('e.out'); if (this.shut(x, y)) return msg('e.wild'); if (this.geo.fix[i]) return msg('e.plaza'); if (this.occ[i]) return msg('e.occ'); return this.road[i] ? msg('e.road') : null }
  putDecor(i: number, k: Decor): Msg | null { const e = this.canDecor(i); if (e) return e; const was = this.decor.get(i); this.setDecor([[i, k]]); this.push(() => { this.setDecor([[i, was]]); return null }, () => { this.setDecor([[i, k]]); return null }); return null }
  delDecor(L: number[]) { const M = L.flatMap((i): [number, Decor][] => { const k = this.decor.get(i); return k ? [[i, k]] : [] }), off = M.map(([i]): [number, undefined] => [i, undefined]); if (!M.length) return; this.setDecor(off); this.push(() => { this.setDecor(M); return null }, () => { this.setDecor(off); return null }) }
  /** 復原時格子可能已經蓋了東西，就不放回去 */
  private setDecor(L: [number, Decor | undefined][]) { for (const [i, k] of L) if (k && !this.occ[i] && !this.road[i]) this.decor.set(i, k); else this.decor.delete(i); this.touch() }

  // ---------- 搬移、轉向、融合與拆分 ----------
  /** 這幾棟能不能一起搬過去：彼此的舊位置不算擋路，有一棟放不下就全部不搬 */
  canMove(L: Spot[]): Msg | null { return this.shift(L, true) }
  private shift(L: Spot[], dry: boolean): Msg | null {
    const B = L.map((q) => this.blds.get(q.id)); if (!B.length || B.some((b) => !b)) return msg('e.gone'); const M = B as Bld[], ids = new Set(L.map((q) => q.id)), fill = (x: number, y: number, n: number, v: number) => { for (let j = y; j < y + n; j++) for (let i = x; i < x + n; i++) this.occ[idx(i, j)] = v }; let e: Msg | null = null, k = 0
    if (M.some((b) => b.kind === 'hall')) return msg('e.hallMove'); if (M.some((b) => this.plant.get(b.id)?.ids.some((i) => !ids.has(i)))) return msg('e.fusePart'); if (M.some((b, i) => b.kind === 'station' && side(b.x) !== side(L[i]!.x))) return msg('e.stSide')
    for (const b of M) fill(b.x, b.y, b.n, 0); for (; k < M.length && !e; k++) { const b = M[k]!, q = L[k]!; e = this.fits(b.kind, q.x, q.y, ids); if (e) break; fill(q.x, q.y, b.n, b.id) }
    if (e || dry) { for (let i = 0; i < k; i++) fill(L[i]!.x, L[i]!.y, M[i]!.n, 0); for (const b of M) fill(b.x, b.y, b.n, b.id); return e }
    for (const c of [...this.carriers, ...this.vans]) if (ids.has(c.src) || ids.has(c.dst)) this.cancel(c); M.forEach((b, i) => { const q = L[i]!; b.x = q.x; b.y = q.y; b.rot = q.rot & 3; if (q.v !== undefined) b.v = q.v }); if (L.every((q) => q.v === undefined)) { const v = this.tone(M); if (v !== undefined) for (const b of M) b.v = v }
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
  boost(b: Bld, it: Item): number { const f = this.recipe(b.id)?.speed[it] ?? 1, z = this.zoneOf.get(b.id); return z ? f * this.zoneProd(z) : f }
  /** 整座工廠都選進去才能升級成更大的配方，一棟不會同時屬於兩座 */
  options(b: Bld): { r: FuseRecipe; ids: number[] }[] { const now = this.plant.get(b.id); return combos(b, this.land, () => true).filter(({ ids, r }) => r.id !== now?.recipe && ids.every((i) => { const g = this.plant.get(i); return !g || (g.ids.length < ids.length && g.ids.every((q) => ids.includes(q))) })) }
  /** 蓋在這裡之後可以做哪一種融合；給放置預覽用 */
  mayFuse(L: Lot): FuseRecipe | undefined { return combos(L, { at: (x, y) => (x >= L.x && y >= L.y && x < L.x + L.n && y < L.y + L.n ? L.id : this.land.at(x, y)), get: (i) => (i === L.id ? L : this.blds.get(i)) }, (q) => !this.plant.has(q.id), 1).find((q) => this.order >= q.r.after)?.r }
  /** 融合前先看成果 */
  draft(r: FuseRecipe, ids: number[]): Cluster { return { id: Math.min(...ids), ids: [...ids].sort((a, b) => a - b), shape: r.id, look: 'works', rot: 0, recipe: r.id, at: new Map(), v: r.color } }
  /** 要另外付多少：原本那座的費用可以折抵 */
  fee(r: FuseRecipe, ids: number[]) { if (this.free) return { ingot: 0, tube: 0 }; const f = { ingot: r.cost.ingot ?? 0, tube: r.cost.tube ?? 0 }; for (const g of new Set(ids.map((i) => this.plant.get(i)))) { const o = g && fuseOf(g.recipe); if (o) for (const k of ['ingot', 'tube'] as const) f[k] -= Math.floor((o.cost[k] ?? 0) * o.refund) } return f }
  canFuse(r: FuseRecipe, ids: number[]): Msg | null {
    const L = ids.map((i) => this.blds.get(i)).filter((b): b is Bld => !!b); if (L.length !== ids.length || !fits(r, L, this.land)) return msg('e.fuseGone'); if (this.order < r.after) return msg('e.fuseLock', { n: r.after - this.order }); if (this.carriers.length < r.workers) return msg('e.fuseMen', { a: this.carriers.length, b: r.workers })
    if (r.road === 'any' && !L.some((b) => this.ring(b).some((i) => this.walk(i)))) return msg('e.fuseRoad'); const f = this.fee(r, ids); for (const k of ['ingot', 'tube'] as const) if (this.stock[k] < f[k]) return msg(`e.short.${k}`, { a: this.stock[k], b: f[k] }); return null
  }
  private weld(r: FuseRecipe, ids: number[], pay = true) { if (pay) { const f = this.fee(r, ids); this.stock.ingot -= f.ingot; this.stock.tube -= f.tube } for (const g of this.plants) if (g.ids.some((i) => ids.includes(i))) for (const i of g.ids) this.plant.delete(i); const c = this.draft(r, ids); for (const i of c.ids) this.plant.set(i, c); this.touch() }
  /** 解散，退還費用；各工坊的庫存和進度本來就各自保管，不用分配 */
  private unweld(id: number) { const g = this.plant.get(id), r = this.recipe(id); if (!g || !r) return; for (const i of g.ids) this.plant.delete(i); if (!this.free) for (const k of ['ingot', 'tube'] as const) this.stock[k] += Math.floor((r.cost[k] ?? 0) * r.refund); this.touch() }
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
    const M = L[0] ? portion(flood({ at, get }, L[0]), { at, get }).find((P) => P.includes(L[0]!)) ?? [] : []; return M.length > 1 ? { c: { ...describe(M), v: this.tone(L) ?? L[0]!.v }, lots: M } : null
  }
  /** 建築群每一扇對外的門；lots 可以傳預覽用的假建築 */
  doors(lots: Lot[]): Door[] { const own = (x: number, y: number) => lots.find((q) => x >= q.x && y >= q.y && x < q.x + q.n && y < q.y + q.n)?.id; return doors(lots, { at: (x, y) => own(x, y) ?? this.land.at(x, y), get: this.land.get }, (x, y) => this.geo.inside(x, y) && this.walk(idx(x, y)) && own(x, y) === undefined) }
  walk(i: number) { const f = this.geo.fix[i]; return (this.road[i] === 1 && i !== this.broken) || f === 1 || (f === 3 && this.wide) }
  /** 街道壞了一格，-1 是修好；經過那格的人先把貨退回去，再重新找路 */
  crack(i: number) { if (i === this.broken) return; this.broken = i; this.roadV++; this.touch(); if (i >= 0) this.stray() }
  /** 腳下的路沒了：退回手上的貨，回家重新出發 */
  private stray() { for (const c of [...this.carriers, ...this.vans]) if (c.a >= 0 && c.st !== 'ride' && (!this.walk(c.a) || !this.walk(c.b))) { this.cancel(c); this.toHome(c) } }
  addRoad(L: number[]): Msg | null { const M = L.filter((i) => !this.road[i] && !this.occ[i] && !this.geo.fix[i] && (this.hill || xOf(i) >= 0) && !this.shut(xOf(i), yOf(i))); if (!M.length) return null; for (const i of M) this.pave(i, 1); this.touch(); this.push(() => { this.delRoad(M); return null }, () => this.addRoad(M)); return null }
  delRoad(L: number[]): number { const M = L.filter((i) => this.road[i]); if (!M.length) return 0; for (const i of M) this.pave(i, 0); this.touch(); this.stray(); this.push(() => this.addRoad(M), () => { this.delRoad(M); return null }); return M.length }
  /** 規劃街道：少轉彎、繞開建築，沿用舊路最便宜。可以從建築拉到建築 */
  plan(a: number, b: number): number[] | null {
    const free = (i: number) => !this.occ[i] && i !== this.broken && this.geo.fix[i] !== 2 && !this.shut(xOf(i), yOf(i)), A = this.blds.get(this.occ[a]!), B = this.blds.get(this.occ[b]!)
    const ends = (i: number, Q?: Bld) => (Q ? this.rim(Q).filter(free) : free(i) ? [i] : this.geo.fix[i] === 2 ? this.geo.paths.filter((j) => this.geo.fix[j] === 1 && Math.abs(xOf(i) - xOf(j)) + Math.abs(yOf(i) - yOf(j)) < 3) : []), st = ends(a, A), en = new Set(ends(b, B)); // 拉到噴水池上，就接到池邊的廣場
    if (!st.length || !en.size) return null
    // 只在兩端附近的範圍找，世界再大也一樣快
    const X = [...st, ...en].map(xOf), Y = [...st, ...en].map(yOf), x0 = Math.min(...X) - 42, y0 = Math.min(...Y) - 42, w = Math.max(...X) + 43 - x0, h1 = Math.max(...Y) + 43 - y0, at = (i: number) => (yOf(i) - y0) * w + xOf(i) - x0; if (w > 260 || h1 > 260) return null
    const D = new Int32Array(w * h1 * 4).fill(1 << 29), P = new Int32Array(w * h1 * 4).fill(-1), Q: number[][] = []; const put = (k: number, c: number, p: number) => { if (c < D[k]!) { D[k] = c; P[k] = p; (Q[c] ??= []).push(k) } }, un = (k: number) => idx((k % w) + x0, ((k / w) | 0) + y0)
    const ax = A ? A.x + A.n / 2 : xOf(a), ay = A ? A.y + A.n / 2 : yOf(a), bx = xOf(b), by = yOf(b), first = Math.abs(bx - ax) >= Math.abs(by - ay) ? 0 : 1
    for (const i of st) for (let d = 0; d < 4; d++) put(at(i) * 4 + d, (this.walk(i) ? 0 : 8) + (d % 2 === first ? 0 : 1) + (A ? Math.round(Math.abs(xOf(i) + 0.5 - ax) * Math.abs(yOf(i) + 0.5 - ay)) : 0), -1)
    for (let c = 0; c < Q.length; c++) { const q = Q[c]; if (!q) continue; for (let h = 0; h < q.length; h++) { const k = q[h]!; if (D[k] !== c) continue; const i = un(k >> 2), d = k & 3; if (en.has(i)) { const L: number[] = []; for (let e = k; e >= 0; e = P[e]!) if (L[L.length - 1] !== un(e >> 2)) L.push(un(e >> 2)); return L.reverse() } const x = xOf(i), y = yOf(i); for (let e = 0; e < 4; e++) { if (e === (d + 2) % 4) continue; const u = x + DX[e]!, v = y + DY[e]!; if (u < x0 || v < y0 || u >= x0 + w || v >= y0 + h1 || !this.geo.inside(u, v)) continue; const j = idx(u, v); if (!free(j)) continue; put(at(j) * 4 + e, c + (this.walk(j) ? 5 : 10) + (e === d ? 0 : 14), k) } } }
    return null
  }

  /** plan 找不到路的原因 */
  noPath(a: number, b: number): Msg {
    const at = (i: number): [number, number] => [xOf(i), yOf(i)], [ax] = at(a), [bx, by] = at(b); if (!this.geo.inside(bx, by)) return msg(this.geo.wild(bx, by) ? 'e.water' : bx < 0 && bx > -10 ? 'e.roadCross' : 'e.out'); if (side(ax) !== side(bx)) return msg('e.roadCross')
    for (const i of [b, a]) { const [x, y] = at(i); if (this.shut(x, y)) return this.geo.wild(x, y) ? msg('e.wild') : msg('e.area', { n: areaTier(x, y) }) }
    const free = (i: number) => !this.occ[i] && this.geo.fix[i] !== 2 && !this.shut(...at(i)), from = (i: number) => { const q = this.blds.get(this.occ[i]!); return q ? this.rim(q).filter(free) : [i] }, Q = from(a), seen = new Set(Q); if (!Q.length || !from(b).length) return msg('e.roadShut')
    let wet = 0, bld = 0, land = 0; for (let h = 0; h < Q.length && h < 6000; h++) for (const e of STEP) { const j = Q[h]! + e, [x, y] = at(j); if (seen.has(j)) continue; seen.add(j); if (!this.geo.inside(x, y)) { if (this.wet(x, y)) wet++ } else if (this.occ[j]) bld++; else if (this.shut(x, y)) land++; else if (free(j)) Q.push(j) }
    return msg(wet > bld && wet >= land ? 'e.roadWater' : land > bld ? 'e.roadLand' : 'e.roadBld')
  }

  // ---------- 街道與距離 ----------
  ring(b: Bld): number[] { const L: number[] = []; for (let k = 0; k < b.n; k++) for (const [x, y] of [[b.x + k, b.y - 1], [b.x + b.n, b.y + k], [b.x + k, b.y + b.n], [b.x - 1, b.y + k]] as const) if (this.geo.inside(x, y)) L.push(idx(x, y)); return L }
  /** 整個建築群的外圍，自己的排最前面 */
  private rim(b: Bld): number[] { const g = this.group(b.id); return g ? [...new Set([b.id, ...g.ids].flatMap((i) => this.ring(this.blds.get(i)!)))] : this.ring(b) }
  /** 出入口：融合後整群共用，裡面那棟沒臨街也能從鄰居的門進出 */
  access(b: Bld): number[] { const c = this.gates.get(b.id); if (c) return c; let L = this.rim(b).filter((i) => this.walk(i)); if (!L.length && b.kind === 'house' && this.beside(b)) L = this.access(this.hall); this.gates.set(b.id, L); return L }
  /** 民宅緊貼鎮公所：大門前就是廣場，算接上了 */
  private beside(b: Bld): boolean { return this.members(b.id).some((q) => this.near(q).some((t) => t.kind === 'hall')) }
  /** 走得到的格子編成一串連號，距離表只記這些格子，世界再大也不會變慢 */
  private roadV = 0; private laneV = -1; private lanes: number[] = []; private rid = new Int32Array(AREA).fill(-1); private comp = new Int32Array(0); private fields = new Map<number, { f: Uint16Array; src: number[]; topo: number; full: boolean }>(); private nears = new Map<number, Bld[]>()
  private survey() {
    const v = this.roadV * 2 + (this.wide ? 1 : 0); if (v === this.laneV) return; this.laneV = v; this.fields.clear(); for (const i of this.lanes) this.rid[i] = -1; const L = (this.lanes = [...this.paved].filter((i) => i !== this.broken)); for (const i of this.geo.paths) if (this.walk(i) && !this.road[i]) L.push(i)
    L.forEach((i, k) => { this.rid[i] = k }); this.comp = new Int32Array(L.length).fill(-1); let n = 0; for (let k = 0; k < L.length; k++) { if (this.comp[k]! >= 0) continue; const q = [k]; this.comp[k] = n; for (let h = 0; h < q.length; h++) for (const e of STEP) { const j = this.rid[L[q[h]!]! + e]!; if (j >= 0 && this.comp[j]! < 0) { this.comp[j] = n; q.push(j) } } n++ }
  }
  /** 格子屬於哪一片相連的街道，-1 是走不到 */
  net(i: number): number { this.survey(); const k = i < 0 ? -1 : this.rid[i]!; return k < 0 ? -1 : this.comp[k]! }
  /** 建築很多時，距離表只算 90 步以內 */
  /** 街道改過幾次；畫面用來判斷要不要重畫 */
  get roads() { return this.roadV }
  /** 所有可以走的格子 */
  ways(): readonly number[] { this.survey(); return this.lanes }
  get big() { return this.cold || this.blds.size > BIG }
  private field(id: number, full = !this.big): Uint16Array {
    this.survey(); const c = this.fields.get(id), b = this.blds.get(id), A = b ? this.access(b) : []; if (c && (c.full || !full)) { if (c.topo === this.topo) return c.f; if (c.src.length === A.length && c.src.every((i, k) => i === A[k])) { c.topo = this.topo; return c.f } }
    const f = new Uint16Array(this.lanes.length + 1).fill(FAR), q: number[] = [], lim = full ? FAR : 90; for (const i of A) { const k = this.rid[i]!; if (f[k] === FAR) { f[k] = 0; q.push(k) } }
    for (let h = 0; h < q.length; h++) { const k = q[h]!, n = f[k]! + 1; if (n > lim) break; const i = this.lanes[k]!; for (const e of STEP) { const j = this.rid[i + e]!; if (j >= 0 && f[j] === FAR) { f[j] = n; q.push(j) } } }
    if (this.fields.size > 2500) for (const k of this.fields.keys()) { this.fields.delete(k); if (this.fields.size < 2200) break } this.fields.set(id, { f, src: A, topo: this.topo, full }); return f
  }
  /** 從格子 i 走到這一棟要幾步；走不到是 FAR */
  steps(id: number, i: number, full = false): number { const f = this.field(id, full || !this.big), k = i < 0 ? -1 : this.rid[i]!; return k < 0 ? FAR : f[k]! }
  dist(a: Bld, b: Bld): number { const f = this.field(b.id); let m = FAR; for (const i of this.access(a)) m = Math.min(m, f[this.rid[i]!]!); return m }
  /** 在同一片街道上，不管多遠 */
  joined(a: Bld, b: Bld): boolean { const S = new Set(this.access(a).map((i) => this.net(i))); return this.access(b).some((i) => S.has(this.net(i))) }
  /** 有街道可以走到鎮公所 */
  linked(b: Bld): boolean { if (this.joined(b, this.hall)) return true; const m = side(b.x); return this.lines.some((l) => { const s = this.blds.get(m ? l.b : l.a)!, o = this.blds.get(m ? l.a : l.b)!; return (s === b || this.touch2(s, b)) && (m ? this.touch2(o, this.hall) : false) }) }
  /** 走得到或緊貼著 */
  touch2(a: Bld, b: Bld) { return this.joined(a, b) || this.near(a).includes(b) }
  /** 街道走得到（60 步內送貨員才肯接）而且有送貨員住在同一片街道上，或緊貼著。斜角不算 */
  private reach(a: Bld, b: Bld): boolean { if (this.near(a).includes(b)) return true; if (this.dist(a, b) > 60) return false; const S = this.once('crew', () => { const L = new Set<number>(), H = new Set(this.carriers.map((c) => c.home)), P = new Set(this.carriers.map((c) => c.post)); for (const h of this.blds.values()) if (h.kind === 'house' || (h.kind === 'hall' && H.has(h.id)) || (h.kind === 'station' && P.has(h.id))) for (const i of this.access(h)) L.add(this.net(i)); return L }); return this.access(a).some((i) => S.has(this.net(i))) }
  /** a 的成品送得到 b；隔著河就要經過同一條纜車線 */
  feeds(a: Bld, b: Bld): boolean { if (side(a.x) === side(b.x)) return this.reach(a, b); const m = side(a.x); return this.lines.some((l) => this.reach(a, this.blds.get(m ? l.b : l.a)!) && this.reach(this.blds.get(m ? l.a : l.b)!, b)) }
  /** b 做得出 it：每一種原料都有上游一路接到這裡 */
  private runs(b: Bld, it: Item, seen: string[] = []): boolean { const key = `${b.id}${it}`; if (seen.includes(key)) return false; const S = [...seen, key]; return b.floors.some((k) => DEFS[k].out === it && DEFS[k].in.every(([i]) => (this.makes(b, i) && this.runs(b, i, S)) || [...this.blds.values()].some((a) => a !== b && this.makes(a, i) && this.feeds(a, b) && this.runs(a, i, S)))) }
  private memo = new Map<string, unknown>(); private memoAt = ''
  private once<T>(k: string, f: () => T): T { const at = `${this.topo},${this.carriers.length},${this.order},${this.board.v}`; if (at !== this.memoAt) { this.memo.clear(); this.memoAt = at } if (!this.memo.has(k)) this.memo.set(k, f()); return this.memo.get(k) as T }
  /** 有工坊做得出 it，原料都送得到 */
  fed(it: Item): boolean { return this.once(`f${it}`, () => [...this.blds.values()].some((b) => this.makes(b, it) && this.runs(b, it))) }
  /** 從原料到鎮公所整條產線都接通 */
  ready(it: Item): boolean { return this.once(`r${it}`, () => [...this.blds.values()].some((b) => this.makes(b, it) && this.runs(b, it) && this.feeds(b, this.hall))) }
  /** 找出產線的斷點，並算出建議鋪的街道 */
  issues(): Issue[] { if (this.big) return []; return this.once('issues', () => { const L: Issue[] = []; for (const b of this.blds.values()) { const q = this.issue(b); if (q) L.push(q) } return L }) }
  /** 單獨看一棟；建築很多時只查看得到的 */
  trouble(b: Bld): Issue | null { return this.once(`t${b.id}`, () => this.issue(b)) }
  private issue(b: Bld): Issue | null {
    if (b.kind === 'hall' || dock(b) || (b.kind !== 'house' && !DEFS[b.kind].out)) return null; const all = this.big ? this.around(b.x, b.y, 2) : [...this.blds.values()], road = this.access(b).length > 0
    // 送貨員走得到的街道才有用：把沒接上的那一棟，接到另一棟旁邊通往廣場的街道；兩棟都沒接上就先接到鎮公所
    const c = (q: Bld) => idx(q.x + (q.n >> 1), q.y + (q.n >> 1)), net = (q: Bld) => { const H = new Set(this.access(this.hall).map((i) => this.net(i))); return this.access(q).filter((i) => H.has(this.net(i))) }, dry = (p: number[] | null) => (p ?? []).filter((i) => !this.walk(i))
    const gap = (a: Bld, t: Bld): number[] => { if (side(a.x) !== side(t.x)) return []; if (side(a.x)) return dry(this.plan(c(a), c(t))); const A = net(a), T = net(t), [from, to] = T.length ? [a, T] : A.length ? [t, A] : [t.kind === 'hall' ? a : t, net(this.hall)]; let best: number[] = []; for (const i of to) { const p = dry(this.plan(c(from), i)); if (p.length && (!best.length || p.length < best.length)) best = p } return best }
    const mk = (k: Issue['k'], item: Item | null, a: Bld, t: Bld): Issue => ({ b: b.id, k, item, at: a.id, to: t.id, path: gap(a, t) }), far = (a: Bld, t: Bld) => Math.hypot(a.x - t.x, a.y - t.y), close = (L: Bld[]) => L.sort((p, q) => far(p, b) - far(q, b))[0]
    if (b.kind === 'house') return road ? null : mk('road', null, b, this.hall)
    // 先看成品有沒有出路，再看每種原料有沒有來路
    const outs = ITEMS.filter((i) => this.makes(b, i)), self = outs.filter((i) => this.cap(b, i) > 0), out = outs.find((i) => !self.includes(i)) ?? outs[0]!, sinks = all.filter((t) => t !== b && (this.cap(t, out) > 0 || (t.kind === 'hall' && (this.asked(out) || out === 'ingot' || out === 'tube' || out === 'bike' || out === 'cabin' || out === 'food' || out === 'post' || out === 'chip')) || ((isPort(t.kind) || t.kind === 'wonder') && this.need(t, out) + t.up[out] > 0)))
    const stuck = !sinks.some((t) => this.feeds(b, t)), same = sinks.filter((t) => side(t.x) === side(b.x))
    if (stuck && !road && !this.near(b).some((q) => dock(q))) return mk('road', null, b, close(same.length ? same : side(b.x) ? this.stations(1) : [this.hall]) ?? this.hall)
    for (const f of b.floors) for (const [i] of DEFS[f].in) { if (this.makes(b, i)) continue; const src = all.filter((a) => a !== b && this.makes(a, i)); if (src.length && !src.some((a) => this.feeds(a, b))) { const a = close(src)!; return mk('cut', i, a, b) } }
    if (stuck && road && !side(b.x) && !this.joined(b, this.hall)) return mk('island', null, b, this.hall); return null
  }
  near(b: Bld): Bld[] { const c = this.nears.get(b.id); if (c) return c; const s = new Set<number>(); for (const i of this.ring(b)) if (this.occ[i]) s.add(this.occ[i]!); const L = [...s].map((i) => this.blds.get(i)!).filter(Boolean); this.nears.set(b.id, L); return L }

  // ---------- 供需 ----------
  /** 這棟做的東西 */
  outs(b: Bld): Item[] { return [...new Set(b.floors.flatMap((k) => DEFS[k].out ?? []))] }
  makes(b: Bld, it: Item) { return this.spec(b).out[it] > 0 }
  cap(b: Bld, it: Item): number { return this.spec(b).in[it] }
  /** 每種原料能放多少、做哪些東西；樓層變了才重算 */
  private specs = new WeakMap<Bld, { n: number; in: Bag; out: Bag }>()
  private spec(b: Bld) { let q = this.specs.get(b); if (!q || q.n !== b.floors.length) { q = { n: b.floors.length, in: bag(), out: bag() }; for (const k of b.floors) { for (const [i, c] of DEFS[k].in) q.in[i] += inCap(k as Craft, c); const o = DEFS[k].out; if (o) q.out[o]++; if (k === 'house') for (const w of WANT_IDS) q.in[w] += WANTS[w].cap } this.specs.set(b, q) } return q }
  /** 鎮公所急著要幾個（扣掉路上的）：升級的材料，還有蓋一棟民宅的鐵錠 */
  /** 鎮公所倉庫這種貨最多放幾個，0 是不存放。上限跟著鎮公所等級（hall.ts 的 store） */
  store(it: Item): number { return it === 'ingot' || it === 'tube' ? tierOf(this.tier).store[it] + ROOM * this.board.gifts.store : it === 'food' || it === 'post' || it === 'chip' ? Math.max(12, this.saving[it] ?? 0) : 0 }
  /** 主線委託 */
  get main() { return ORDERS[this.order] }
  /** 有沒有單子正在收這種東西 */
  asked(it: Item): boolean { return this.main?.item === it || this.board.need(it) > 0 }
  /** 同時有好幾張單子時，優先的那張要的東西先送：和鎮公所急著要的材料一樣，工坊會留一趟的量。只有主線時照平常的步調 */
  rush(it: Item): boolean { const q = this.board.first ?? (this.board.busy ? this.main && { ...this.main, got: this.got } : null); return !!q && q.item === it && q.n - q.got - this.hall.inc[it] > 0 }
  /** 現在能從庫存直接交付幾個給委託。前三個委託是教學：產線要先接通、庫存要一次夠，才不會跳過教學 */
  get spare(): number { const o = ORDERS[this.order]; if (!o || (o.tier ?? 1) > this.tier) return 0; const have = this.stock[o.item]; return this.order < LEARN && (have < o.n || !this.ready(o.item)) ? 0 : Math.max(0, Math.min(have, o.n - this.got)) }
  /** 從庫存交付：扣掉庫存、推進委託，不夠的等送貨員送來 */
  give(): Msg | null { const n = this.spare, o = ORDERS[this.order]; if (!n || !o) return msg('e.giveNone'); this.stock[o.item] -= n; this.got += n; if (this.got >= o.n) this.finish(); return null }
  /** 成品堆著沒人要的原因：store 是鎮公所倉庫的 i 滿了（可能在更下游），sated 是下游都還夠用，null 是有人要、只是還沒搬走 */
  jam(b: Bld, seen: number[] = []): { k: 'store' | 'sated'; i: Item } | null {
    const at = `${this.topo},${this.order},${this.board.v},${Math.floor(this.tick / 10)}`; if (at !== this.jamAt) { this.jamAt = at; this.jams.clear() } if (!seen.length && this.jams.has(b.id)) return this.jams.get(b.id)!
    const out = DEFS[b.kind].out; if (!out) return null; let r: { k: 'store' | 'sated'; i: Item } | null = { k: 'sated', i: out }; const ask = this.asked(out)
    for (const t of this.big ? this.around(b.x, b.y, 2) : this.blds.values()) {
      if (t === b || seen.includes(t.id)) continue; if (t.kind === 'hall') { const cap = this.store(out); if (!cap && !ask && !this.need(t, out)) continue; if (!this.feeds(b, t)) continue; if (ask || !cap || t.inv[out] < cap) { r = null; break } r = { k: 'store', i: out }; continue }
      const c = this.cap(t, out); if (!c && !dock(t) && t.kind !== 'wonder') continue; if (!this.feeds(b, t) && !this.near(b).includes(t)) continue; if (this.need(t, out) > 0) { r = null; break } if (c && r.k === 'sated' && t.work.every((w) => w.st === 2)) { const q = this.jam(t, [...seen, b.id]); if (q?.k === 'store') r = q }
    }
    if (!seen.length) this.jams.set(b.id, r); return r
  }
  private jams = new Map<number, { k: 'store' | 'sated'; i: Item } | null>(); private jamAt = ''
  private owed(it: Item) { const n = Math.max(this.ask ? this.saving[it] ?? 0 : 0, it === 'ingot' && this.tier > 1 ? HOUSE_INGOTS : 0); return n && n - this.hall.inv[it] - this.hall.inc[it] }
  /** 鎮公所下一級要的材料，先替它備著 */
  private get saving(): Partial<Bag> { return this.geo.home ? TIERS[this.tier]?.cost ?? {} : {} }
  /** 還想要幾個（扣掉路上的） */
  need(b: Bld, it: Item): number {
    if (b.kind === 'hall') { const o = ORDERS[this.order], want = (o?.item === it ? o.n - this.got : 0) + this.board.need(it), keep = it === 'bike' ? 8 : it === 'cabin' ? Math.max(0, this.lines.length * (MAX_CABS - FREE_CABS) - this.cabins) : this.store(it); return Math.max(0, want + Math.max(0, keep - b.inv[it]) - b.inc[it]) }
    if (b.kind === 'wonder') return Math.max(0, (this.task?.[it] ?? 0) - b.inv[it] - b.inc[it])
    if (dock(b)) return Math.max(0, (isPort(b.kind) ? b.want[it] : Math.min(DOCK, b.want[it])) - b.up[it] - b.inc[it])
    if (b.kind === 'house' && !(isWant(it) && this.folk.counts(b))) return 0; const c = this.cap(b, it); return c ? Math.max(0, (this.makes(b, it) ? c >> 1 : c) - b.inv[it] - b.inc[it]) : 0
  }
  extra(b: Bld, it: Item): number { return dock(b) ? Math.max(0, b.inv[it] - b.res[it]) : b.kind === 'hall' || !this.makes(b, it) ? 0 : Math.max(0, b.inv[it] - b.res[it] - this.cap(b, it)) }
  rate(it: Item): number { return sum(this.hist[ITEMS.indexOf(it)]!) }
  // ---------- 最近一分鐘的統計，給物流面板用（flow.ts），不存檔 ----------
  private useH = ITEMS.map(() => new Uint16Array(12)); /** 每種產品的工坊各花多少時間在：生產、成品堆滿 */ private runH = ITEMS.map(() => new Uint16Array(12)); private fullH = ITEMS.map(() => new Uint16Array(12)); /** 做 a 缺 b 的時間 */ private lackH = new Map<string, Uint16Array>(); private busyH = new Float32Array(12); private seenH = new Uint16Array(12)
  private get slot() { return Math.floor(this.tick / (5 * TPS)) % 12 }
  used(it: Item, n: number) { this.useH[ITEMS.indexOf(it)]![this.slot]! += n }
  /** 每分鐘用掉幾個：工坊的原料，加上交給委託的 */
  usage(it: Item): number { return sum(this.useH[ITEMS.indexOf(it)]!) }
  get busy(): number { return this.carriers.filter((c) => c.st !== 'idle' && c.st !== 'home').length }
  /** 送貨員平均有幾成在忙 */
  get load(): number { const n = sum(this.seenH); return n ? sum(this.busyH) / n : this.busy / Math.max(1, this.carriers.length) }
  /** 做 it 的工坊，生產、堆滿、缺各種料的時間各占幾成 */
  spent(it: Item): { run: number; full: number; lack: [Item, number][] } { const k = ITEMS.indexOf(it), run = sum(this.runH[k]!), full = sum(this.fullH[k]!), lack = ITEMS.map((i): [Item, number] => [i, sum(this.lackH.get(it + i) ?? NIL)]).filter((q) => q[1] > 0), all = Math.max(1, run + full + lack.reduce((a, q) => a + q[1], 0)); return { run: run / all, full: full / all, lack: lack.map(([i, n]): [Item, number] => [i, n / all]).sort((a, b) => b[1] - a[1]) } }
  private sample() { const k = this.slot; for (const b of this.shops()) b.floors.forEach((f, j) => { const w = b.work[j]!, o = DEFS[f].out; if (!o) return; const i = ITEMS.indexOf(o); if (w.on) this.runH[i]![k]!++; else if (w.st === 2) this.fullH[i]![k]!++; else if (w.miss) { let L = this.lackH.get(o + w.miss); if (!L) this.lackH.set(o + w.miss, (L = new Uint16Array(12))); L[k]!++ } }); this.busyH[k]! += this.busy / Math.max(1, this.carriers.length); this.seenH[k]!++ }
  private receive(b: Bld, it: Item, n: number) {
    if (dock(b)) { b.up[it] += n; return } if (b.kind !== 'hall') { b.inv[it] += n; return } this.ev.push({ t: 'got', item: it, n }); const o = ORDERS[this.order]
    if (it === 'bike') for (let k = 0; k < n; k++) { const c = this.carriers.find((q) => !q.bike); if (c) { c.bike = true; this.ev.push({ t: 'bike', c: c.id }) } else this.riders++ }
    if (it === 'cabin') { this.cabins += n; this.ev.push({ t: 'cab', line: 0 }) } const vis = it === 'bike' || it === 'cabin'; if (vis) this.used(it, n)
    // 主線優先時，先補滿倉庫的保留量再給支線；不然保留量永遠不滿，送貨員會一直只送這一種
    let left = n; const main = () => { if (o?.item === it) { const u = Math.min(left, o.n - this.got); this.got += u; left -= u } }, side = () => { left -= this.board.take(it, left) }
    if (this.board.first) { side(); main() } else { main(); const keep = vis ? 0 : Math.min(left, Math.max(0, this.owed(it), it === 'tube' ? FLOOR_TUBES * 2 - b.inv.tube : 0)); left -= keep; side(); left += keep } if (!vis) { this.used(it, n - left); b.inv[it] += left } if (o?.item === it && this.got >= o.n) this.finish()
  }
  private finish() { this.ev.push({ t: 'order', i: this.order }); this.folk.thank(); if (this.geo.home) this.board.note(`o${this.order}`); this.order++; this.got = 0; if (this.order === 1) this.hire(2) }
  /** 鎮公所多請幾位送貨員 */
  hire(n: number) { while (n--) this.spawn(1) }

  // ---------- 每步 ----------
  step() {
    this.tick++; this.settle(); this.valley.step(this); this.board.step(); this.folk.step(); if (this.zoneAt !== this.topo && this.tick % 20 === 0) this.zones(true); if (this.tick % (5 * TPS) === 0) { const k = (this.tick / (5 * TPS)) % 12; for (const h of [...this.hist, ...this.useH, ...this.runH, ...this.fullH, ...this.lackH.values(), this.busyH, this.seenH]) h[k] = 0 } if (!this.cold && this.tick % TPS === 0) this.sample()
    const big = this.big; for (const b of this.shops()) if (!big || this.hot[ckAt(b.x, b.y)]) this.work(b); else if ((this.tick + b.id) % 20 === 0) this.batch(b, 20)
    if (this.lines.length) { if (this.tick % 10 === 0) this.wants(); this.cable() }
    if (this.vans.length && this.tick % 10 === 0) this.freight()
    if (this.tick % 6 === 0) this.walls(); if (big && this.tick % 8 === 0) this.notice()
    for (const i of this.crowded) this.crowd[i] = 0; this.crowded = []; this.quest = 30; this.tries = 200; const L = [this.carriers, this.vans]; for (const M of L) for (const c of M) if (c.b >= 0 && c.st !== 'idle' && c.st !== 'ride' && !c.eta && this.crowd[c.b]!++ === 0) this.crowded.push(c.b)
    for (const M of L) for (const c of M) if (this.valley.holds(c)) continue; else if (!big || c.b < 0 || this.hot[ckAt(xOf(c.b), yOf(c.b))]) { if (c.eta) this.wake(c); this.move(c) } else if (this.tick >= c.eta) this.glide(c)
  }
  // ---------- 視野外的簡化模擬 ----------
  /** 哪些區塊要完整模擬。畫面會告訴這裡鏡頭看著哪裡；沒說的時候全部完整 */
  private hot = new Uint8Array(CN).fill(1); private quest = 0; /** 一步最多讓幾位看不到的送貨員找工作，免得大家同時找而卡住 */ private tries = 0
  watch(ks: Iterable<number>) { this.hot.fill(0); for (const k of ks) this.hot[k] = 1 }
  watchAll() { this.hot.fill(1) }
  private list<T>(k: string, f: () => T): T { const c = this.lists.get(k); if (c && c.at === this.topo) return c.v as T; const v = f(); this.lists.set(k, { at: this.topo, v }); return v }
  private lists = new Map<string, { at: number; v: unknown }>()
  /** 有在生產的建築 */
  shops(): Bld[] { return this.list('shops', () => [...this.blds.values()].filter((b) => !!DEFS[b.kind].out)) }
  /** 每個區塊有哪些建築（以左下角為準） */
  byChunk(): Map<number, Bld[]> { return this.list('chunk', () => { const M = new Map<number, Bld[]>(); for (const b of this.blds.values()) { const k = ckAt(b.x, b.y), L = M.get(k); if (L) L.push(b); else M.set(k, [b]) } return M }) }
  /** 附近幾個區塊內的建築 */
  around(x: number, y: number, r: number): Bld[] { const M = this.byChunk(), L: Bld[] = []; for (const k of ringOf(ckAt(x, y), r)) { const q = M.get(k); if (q) L.push(...q) } return L }
  /** 一次結算 k 步的生產。結果和一步一步做相同，只是不必每步都算 */
  private batch(b: Bld, k: number) {
    for (let f = 0; f < b.floors.length; f++) {
      const kd = b.floors[f] as Craft, d = DEFS[kd], w = b.work[f]!, out = d.out!, v = (d.rate * this.power * this.boost(b, out)) / 60 / TPS, room = outCap(kd) * b.floors.filter((q) => q === kd).length; let left = v * k
      while (left > 0) { if (!w.on) { if (b.inv[out] - this.cap(b, out) >= room) { w.st = 2; w.miss = null; break } const m = d.in.find(([i, q]) => b.inv[i] < q); if (m) { w.st = 1; w.miss = m[0]; break } for (const [i, q] of d.in) { b.inv[i] -= q; this.used(i, q) } w.on = true; w.st = 0; w.miss = null } const u = Math.min(left, 1 - w.p); w.p += u; left -= u; if (w.p >= 1 - 1e-9) { w.p = 0; w.on = false; b.inv[out]++; this.made[out]++; this.hist[ITEMS.indexOf(out)]![Math.floor(this.tick / (5 * TPS)) % 12]!++ } }
    }
  }
  /** 看不到的送貨員不必一格一格走：算好什麼時候到，時間到了直接換下一個動作。貨物的帳和一般送貨完全一樣 */
  private glide(c: Carrier) {
    if (c.st === 'ride') return; if (c.a < 0) { this.toHome(c); c.eta = this.tick + 20; return } const was = c.eta, go = (id: number, st: CState) => { const h = this.blds.get(id), n = !h ? FAR : st === 'home' ? (this.access(h).some((i) => this.net(i) === this.net(c.b)) ? Math.round((Math.abs(h.x - xOf(c.b)) + Math.abs(h.y - yOf(c.b))) * 1.2) : FAR) : st === 'dst' && !c.van && was ? this.dist(h, this.blds.get(c.src)!) : this.steps(id, c.b, !!c.van); if (n === FAR) return false; c.st = st; c.eta = this.tick + 1 + Math.round((n * TPS) / this.speed(c)); return true }, stay = (id: number) => { const b = this.blds.get(id), t = b && this.access(b)[0]; if (t !== undefined) c.a = c.b = t; c.p = 0 }
    if (!was) { // 剛離開畫面：把走到一半的路換成到達時間
      if (c.st === 'load' || c.st === 'unload') { c.eta = this.tick + Math.max(1, c.t); return } if (c.st !== 'idle') { const id = c.st === 'dst' ? c.dst : c.st === 'home' ? this.base(c) : c.src; if (!go(id, c.st)) { this.cancel(c); c.eta = this.tick + 20 } return } }
    if (c.st === 'src' || c.st === 'dst') { stay(c.st === 'src' ? c.src : c.dst); c.st = c.st === 'src' ? 'load' : 'unload'; c.eta = this.tick + Math.round(LOAD_SEC * TPS); return }
    if (c.st === 'board') { stay(c.src); c.wait = true; c.eta = this.tick + 20; return } if (c.st === 'home') { stay(this.base(c)); c.st = 'idle'; c.eta = this.tick + 30; return }
    if (c.st === 'load') { this.pickup(c); if (!go(c.dst, 'dst')) { this.cancel(c); c.eta = this.tick + 20 } return } if (c.st === 'unload') { this.handoff(c); c.eta = this.tick + 8; return }
    // 閒著：找工作。每步最多找 30 個，其他人排到之後
    if (this.quest-- <= 0) { c.eta = this.tick + 1 + (c.id % 7); return } if (this.cross(c)) { if (!go(c.src, 'board')) c.st = 'idle'; return }
    if (this.tries-- <= 0) { c.eta = this.tick + 1 + (c.id % 5); return }
    if (this.job(c)) { if (!go(c.src, 'src')) { this.cancel(c); c.eta = this.tick + 20 } return } c.eta = this.tick + 40 + (c.id % 13); const h = this.base(c), hb = this.blds.get(h); if (hb && !this.access(hb).includes(c.b)) go(h, 'home')
  }
  /** 回到畫面裡：依剩下的時間，把人放在路上該到的位置 */
  private wake(c: Carrier) {
    const left = Math.max(1, c.eta - this.tick); c.eta = 0; c.t = left; if (c.st !== 'src' && c.st !== 'dst' && c.st !== 'home') return
    const g = c.st === 'src' ? c.src : c.st === 'dst' ? c.dst : this.base(c), n = (left / TPS) * this.speed(c); let i = c.b, h = this.steps(g, i, !!c.van || c.st === 'home'); if (h === FAR) return
    while (h > n && h > 0) { let k = -1; for (let e = 0; e < 4; e++) if (this.steps(g, i + STEP[e]!, !!c.van || c.st === 'home') < h) { k = e; break } if (k < 0) break; i += STEP[k]!; c.d = k; h-- } c.a = c.b = i; c.p = 0
  }
  private pickup(c: Carrier) { const s = this.blds.get(c.src)!; if (s.door === c.id) s.door = 0; c.n = c.t0n; if (!c.van) { s.inv[c.item] -= c.n; s.res[c.item] -= c.n } c.st = 'dst' }
  private handoff(c: Carrier) { const d = this.blds.get(c.dst)!; if (d.door === c.id) d.door = 0; const n = c.n; c.n = 0; c.t0n = 0; c.st = 'idle'; if (c.van) { d.inv[c.item] += n; c.src = c.dst = 0 } else { d.inc[c.item] -= n; this.receive(d, c.item, n) } }
  /** 佈告欄：哪裡有貨、哪裡缺貨，依區塊分好，送貨員只看附近 */
  private offers = new Map<number, [Bld, Item][]>(); private asks = new Map<number, Bld[]>()
  private notice() {
    this.offers.clear(); this.asks.clear(); const L = this.list('goods', () => [...this.blds.values()].filter((b) => b.kind !== 'house' || !side(b.x)).map((b) => { const all = b.kind === 'hall' || b.kind === 'wonder' || dock(b); return { b, k: ckAt(b.x, b.y), out: b.kind === 'hall' || b.kind === 'wonder' ? [] : all ? [...ITEMS] : ITEMS.filter((i) => this.makes(b, i)), in: all ? [...ITEMS] : ITEMS.filter((i) => this.cap(b, i) > 0) } }))
    for (const q of L) { for (const it of q.out) if (this.extra(q.b, it) >= LOAD || (this.extra(q.b, it) > 0 && this.tick - q.b.last[it] >= 12 * TPS)) { const c = this.offers.get(q.k); if (c) c.push([q.b, it]); else this.offers.set(q.k, [[q.b, it]]) } for (const it of q.in) if (this.need(q.b, it) > 0) { const n = q.k * 16 + ITEMS.indexOf(it), c = this.asks.get(n); if (c) c.push(q.b); else this.asks.set(n, [q.b]) } }
  }

  // ---------- 貨運站：區塊之間的長途運輸 ----------
  depots(): Bld[] { return this.list('depot', () => [...this.blds.values()].filter((b) => b.kind === 'depot')) }
  /** 每一站負責最近的鄰居（60 步內） */
  private areas(): Map<number, Bld[]> { return this.list('areas', () => { const M = new Map<number, Bld[]>(this.depots().map((d) => [d.id, []])); for (const b of this.blds.values()) { if (b.kind === 'depot') continue; let best = 0, bd = 61; for (const d of this.depots()) { if (Math.abs(d.x - b.x) + Math.abs(d.y - b.y) > 70) continue; const n = this.near(d).includes(b) ? 0 : this.dist(b, d); if (n < bd) { bd = n; best = d.id } } if (best) M.get(best)!.push(b) } return M }) }
  private lack = new Map<number, Bag>()
  private freight() {
    const A = this.areas(), D = this.depots(); for (const d of D) { const w = bag(); for (const b of A.get(d.id)!) for (const it of b.kind === 'house' ? WANT_IDS : ITEMS) w[it] += this.need(b, it); for (const it of ITEMS) w[it] = Math.max(0, w[it] - Math.max(0, d.inv[it] - d.res[it])); this.lack.set(d.id, w) }
    for (const c of this.vans) if (c.dst && (c.n || c.t0n)) { const w = this.lack.get(c.dst); if (w) w[c.item] = Math.max(0, w[c.item] - (c.n || c.t0n)) }
    for (const d of D) { const w = bag(); for (const e of D) if (e !== d && this.joined(d, e)) for (const it of ITEMS) w[it] += this.lack.get(e.id)![it]; d.want = w }
  }
  /** 貨車只跑自己的站到別的站：缺最多的先送，少量的貨等湊多一點 */
  private haul(c: Carrier): boolean {
    const s = this.blds.get(c.van); if (!s) return false; let bs = 0, T = 0, I: Item = 'ore'; for (const d of this.depots()) { if (d === s || !this.joined(s, d)) continue; const w = this.lack.get(d.id); if (!w) continue; for (const it of ITEMS) { const n = Math.min(this.vanLoad(s), s.up[it], w[it]); if (n < 1 || (n < 4 && this.tick - s.last[it] < 20 * TPS)) continue; if (n > bs) { bs = n; T = d.id; I = it } } }
    if (!T) return false; s.up[I] -= bs; s.last[I] = this.tick; this.lack.get(T)![I] -= bs; c.src = s.id; c.dst = T; c.item = I; c.t0n = bs; c.n = 0; c.st = 'src'; return true
  }

  // ---------- 分區 ----------
  private zoneL: Zone[] = []; private zoneOf = new Map<number, Zone>(); private zoneAt = -1; private zseq = 1; /** 分區改過幾次 */ zoneV = 0
  /** 目前的分區。建築有變動時重新辨識；now 是馬上要最新的，否則一秒內更新 */
  zones(now = false): Zone[] {
    if (!this.hill || !now || this.zoneAt === this.topo) return this.zoneL; this.zoneAt = this.topo; const old = this.zoneL, L = findZones(this.blds.values(), (b) => { const a = this.access(b as Bld)[0]; return a === undefined ? -1 : this.net(a) }, old, () => this.zseq++)
    if (JSON.stringify(L) === JSON.stringify(old)) return old; this.zoneL = L; this.zoneOf.clear(); for (const z of L) for (const i of z.ids) this.zoneOf.set(i, z); this.zoneV++; for (const z of L) if (!old.some((q) => q.id === z.id)) this.ev.push({ t: 'zone', id: z.id, up: true }); for (const z of old) if (!L.some((q) => q.id === z.id)) this.ev.push({ t: 'zone', id: z.id, up: false, use: z.use, name: z.name }); return L
  }
  zone(id: number): Zone | undefined { return this.zoneL.find((z) => z.id === id) }
  zoneFor(b: number): Zone | undefined { return this.zoneOf.get(b) }
  setZone(id: number, p: { name?: string; policy?: PolicyId }) { const z = this.zone(id); if (!z) return; if (p.name !== undefined) z.name = p.name.replace(/^[@\s]+/, '').trim().slice(0, 16); if (p.policy) z.policy = p.policy; this.zoneV++ }
  /** 這一區的統計：每分鐘能做多少、住了幾位送貨員、幾台貨車 */
  zoneStats(z: Zone) { const make = bag(), own = new Set(z.ids); for (const i of z.ids) { const b = this.blds.get(i); if (b) for (const f of b.floors) { const d = DEFS[f], o = d.out; if (o) make[o] += d.rate * this.power * this.boost(b, o) } } return { make, folk: z.use === 'res' ? this.carriers.filter((c) => own.has(c.home)).length : 0, vans: this.vans.filter((c) => own.has(c.van)).length } }
  zoneProd(z: Zone): number { return ZONE_PROD * (z.mark && z.use !== 'res' && z.use !== 'log' ? MARK_PROD : 1) * (policyOf(z.policy).prod ?? 1) * (z.use === this.focus ? FOCUS : 1) }
  /** 同一區裡合併配送，一趟多載幾個 */
  share(s: Bld, t: Bld): number { const z = this.zoneOf.get(s.id); return z && z === this.zoneOf.get(t.id) ? policyOf(z.policy).load ?? SHARE : 0 }
  private eager(t: Bld): number { const z = this.zoneOf.get(t.id); return z ? policyOf(z.policy).first ?? 1 : 1 }
  vanLoad(d: Bld): number { const z = this.zoneOf.get(d.id); return VAN_LOAD + (z ? policyOf(z.policy).van ?? 0 : 0) }
  zonePace(z: Zone): number { const f = z.use === this.focus && (z.use === 'log' || z.use === 'res') ? FOCUS : 1; return z.use === 'log' ? (z.mark ? MARK_VAN : 1) * f : f * (z.use === 'res' ? ZONE_PACE * (z.mark ? MARK_PACE : 1) : 1) * (policyOf(z.policy).pace ?? 1) }
  private pace(c: Carrier): number { const z = this.zoneOf.get(c.van || c.home); return z ? this.zonePace(z) : 1 }

  // ---------- 開墾 ----------
  /** 還不能用的地方：新大陸上沒開墾的，和小鎮裡等級還沒到的 */
  shut(x: number, y: number) { if (this.geo.wild(x, y)) return !this.open.has(ckAt(x, y)); if (this.tier >= HILL || !this.geo.home || side(x)) return false; const b = boundsOf(this.tier); return x < b.x0 || y < b.y0 || x > b.x1 || y > b.y1 }
  /** 新大陸還能再開墾幾塊 */
  get lots() { return tierOf(this.tier).lots - this.open.size }
  landFee() { if (this.free) return { ingot: 0, tube: 0 }; const n = this.open.size; return { ingot: Math.min(40, 10 + 5 * n), tube: Math.min(30, 6 + 4 * n) } }
  /** 和已開墾的地方相鄰才能開墾 */
  canOpen(k: number): Msg | null {
    const cx = ckx(k), cy = cky(k); if (!this.wide) return msg('e.wildLate'); if (!this.geo.has(cx, cy) || this.open.has(k)) return msg('e.gone'); if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => this.geo.has(cx + a!, cy + b!) && this.open.has(ck(cx + a!, cy + b!)))) return msg('e.wildFar'); if (this.lots < 1) return msg('e.lots', { n: this.tier + 1, m: this.open.size })
    const f = this.landFee(); for (const i of ['ingot', 'tube'] as const) if (this.stock[i] < f[i]) return msg(`e.short.${i}`, { a: this.stock[i], b: f[i] }); return null
  }
  openLand(k: number): Msg | null { const e = this.canOpen(k); if (e) return e; const f = this.landFee(); this.stock.ingot -= f.ingot; this.stock.tube -= f.tube; this.open.add(k); this.touch(); return null }
  /** 前期委託都完成後，過橋的第一塊地直接開放 */
  private settle() { if (this.wide && !this.open.size) { this.open.add(ck(this.geo.x0, 0)); this.touch() } }

  private work(b: Bld) {
    for (let f = 0; f < b.floors.length; f++) {
      const k = b.floors[f] as Craft, d = DEFS[k], w = b.work[f]!, out = d.out!
      if (!w.on) {
        const cnt = b.floors.filter((q) => q === k).length; if (b.inv[out] - this.cap(b, out) >= outCap(k) * cnt) { w.st = 2; w.miss = null; continue }
        const m = d.in.find(([i, q]) => b.inv[i] < q); if (m) { w.st = 1; w.miss = m[0]; continue } for (const [i, q] of d.in) { b.inv[i] -= q; this.used(i, q) } w.on = true; w.st = 0; w.miss = null
      }
      w.p += (d.rate * this.power * this.boost(b, out)) / 60 / TPS; if (w.p >= 1) { w.p = 0; w.on = false; b.inv[out]++; this.made[out]++; this.hist[ITEMS.indexOf(out)]![Math.floor(this.tick / (5 * TPS)) % 12]!++ }
    }
  }
  private walls() {
    const big = this.big; for (const a of this.list('walls', () => [...this.blds.values()].filter((b) => b.kind !== 'house' && b.kind !== 'hall'))) { let rep = 1; if (big && !this.hot[ckAt(a.x, a.y)]) { if ((this.tick / 6 + a.id) % 10) continue; rep = 10 } const L = this.near(a); if (!L.length) continue
      for (const it of ITEMS) for (let u = 0; u < rep; u++) { if (this.extra(a, it) < (this.owed(it) > 0 || this.rush(it) ? LOAD + 1 : 1)) break; let best: Bld | null = null, bs = 0; for (const b of L) { if (pass(a, b)) continue; const n = this.need(b, it); if (!n) continue; const s = (b.first ? 100 : 0) + (b.kind === 'hall' ? 0.1 : dock(b) || b.kind === 'wonder' ? 0.5 : 1 + n / this.cap(b, it)); if (s > bs) { bs = s; best = b } } if (!best) break; a.inv[it]--; this.receive(best, it, 1); if (rep === 1) this.ev.push({ t: 'wall', a: a.id, b: best.id, item: it }) } }
  }

  // ---------- 纜車 ----------
  get power() { return this.order >= POWERED ? POWER : 1 }
  stations(m: number): Bld[] { return this.list(`st${m}`, () => [...this.blds.values()].filter((b) => b.kind === 'station' && side(b.x) === m)) }
  lineOf(id: number) { return this.lines.find((l) => l.a === id || l.b === id) }
  /** 兩岸還沒配對的纜車站依建造順序接成一條線 */
  private wire() {
    const ok = (l: Line) => this.blds.has(l.a) && this.blds.has(l.b); for (const l of this.lines) if (!ok(l)) for (const c of this.carriers) if (c.post === l.b || l.cabs.some((q) => q.who === c.id)) { this.cancel(c); this.alight(c); c.post = 0; this.toHome(c) } this.lines = this.lines.filter(ok); const free = (m: number) => this.stations(m).filter((b) => !this.lineOf(b.id)), A = free(0), B = free(1)
    for (let k = 0; k < Math.min(A.length, B.length); k++) { const a = A[k]!, b = B[k]!; this.lines.push({ a: a.id, b: b.id, len: Math.hypot(a.x - b.x, a.y - b.y), cabs: [] }) } for (const b of this.blds.values()) if (b.kind === 'station' && !this.lineOf(b.id)) b.want = bag()
    this.vans = this.vans.filter((c) => this.blds.has(c.van)); for (const d of this.depots()) for (let n = this.vans.filter((c) => c.van === d.id).length; n < VANS + d.floors.length - 1; n++) { const t = this.access(d)[0] ?? -1; this.vans.push({ id: this.cseq++, home: d.id, post: 0, bike: true, a: t, b: t, p: 0, d: 0, st: 'idle', src: 0, dst: 0, item: 'ore', n: 0, t0n: 0, t: 0, wait: false, v: n % 4, van: d.id, eta: 0 }) }
  }
  /** 每條線該掛幾節車廂 */
  quota(k: number) { const n = this.lines.length; return Math.min(MAX_CABS, FREE_CABS + Math.floor(this.cabins / n) + (k < this.cabins % n ? 1 : 0)) }
  private wants() {
    for (const l of this.lines) for (const [s, o] of [[l.a, l.b], [l.b, l.a]] as const) {
      const S = this.blds.get(s)!, O = this.blds.get(o)!, w = bag(), fly = bag(); for (const c of l.cabs) if (c.n && (c.p < 0.5) === (s === l.a)) fly[c.item] += c.n
      for (const t of this.blds.values()) if (t.kind !== 'house' && t.kind !== 'station' && !(this.big && Math.abs(t.x - O.x) + Math.abs(t.y - O.y) > 90) && side(t.x) === side(O.x) && this.touch2(O, t)) for (const it of ITEMS) w[it] += this.need(t, it)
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
  private ready2(l: Line): Carrier[] { const T = this.carriers.filter((c) => !this.valley.holds(c) && !c.post && c.a >= 0 && side(this.blds.get(c.home)!.x) === 0); return T.length < 3 ? [] : T.filter((c) => c.st !== 'ride' && this.steps(l.a, c.b) < FAR).sort((a, b) => +(a.st !== 'idle') - +(b.st !== 'idle') || +a.bike - +b.bike || this.steps(l.a, a.b) - this.steps(l.a, b.b)) }
  /** 派一個人過去；兩邊車站都要接街道，他才走得到、也搬得到東西 */
  send(l: Line): Msg | null {
    const a = this.blds.get(l.a), b = this.blds.get(l.b); if (!a || !b) return msg('e.gone'); if (!this.access(a).length) return msg('e.goTown'); if (!this.access(b).length) return msg('e.goHill'); const c = this.ready2(l)[0]; if (!c) return msg('e.goNone')
    if (c.st !== 'dst' && c.st !== 'unload') this.cancel(c); c.post = l.b; this.touch(); return null
  }
  /** 叫一個人回小鎮：還沒出發的先叫回來 */
  recall(l: Line): Msg | null { const L = this.crew(l), c = L.find((q) => q.st !== 'ride' && q.a >= 0 && side(xOf(q.b)) === 0) ?? L.find((q) => q.st === 'idle') ?? L[0]; if (!c) return msg('e.goBack'); if (c.st === 'board' || c.st === 'src' || c.st === 'load') this.cancel(c); c.post = 0; this.touch(); return null }
  private alight(c: Carrier) { for (const l of this.lines) for (const q of l.cabs) if (q.who === c.id) q.who = 0 }
  /** 人在錯的那一岸：走去這一岸的車站等車廂。沒有線可搭就留在原地 */
  private cross(c: Carrier): boolean { const m = side(xOf(c.b)); if (m === side(this.blds.get(this.base(c))?.x ?? 0)) return false; const l = this.lines.find((q) => (c.post ? q.b === c.post : this.steps(m ? q.b : q.a, c.b) < FAR)), s = l && (m ? l.b : l.a); if (!s || this.steps(s, c.b) === FAR) return false; c.st = 'board'; c.src = s; return true }

  // ---------- 送貨員 ----------
  private cancel(c: Carrier) {
    c.eta = 0; if (c.van) { const s = this.blds.get(c.src); if (s && c.src && c.t0n) s.up[c.item] += c.t0n; for (const b of [s, this.blds.get(c.dst)]) if (b?.door === c.id) b.door = 0; c.n = c.t0n = 0; c.st = 'idle'; c.src = c.dst = 0; c.wait = false; return }
    const s = this.blds.get(c.src), d = this.blds.get(c.dst); for (const b of [s, d]) if (b?.door === c.id) b.door = 0
    if (c.st === 'src' || c.st === 'load') { if (s) s.res[c.item] -= c.t0n; if (d) d.inc[c.item] -= c.t0n } else if (c.st === 'dst' || c.st === 'unload') { if (d) d.inc[c.item] -= c.n; if (s && c.n) s.inv[c.item] += c.n }
    c.n = 0; c.t0n = 0; if (c.st !== 'ride') c.st = 'idle'; c.src = c.dst = 0; c.wait = false
  }
  private toHome(c: Carrier) { this.alight(c); c.st = 'idle'; const b = this.blds.get(this.base(c)), t = b ? this.access(b)[0] : undefined; c.a = c.b = t ?? -1; c.p = 0 }
  private job(c: Carrier): boolean {
    if (c.van) return this.haul(c); let bs = 0, S = null as Bld | null, T = null as Bld | null, I: Item = 'ore', A = 0
    const weigh = (s: Bld, it: Item, e: number, d1: number, t: Bld) => {
      if (t === s || pass(s, t)) return; const n = this.need(t, it), home = t.kind === 'house'; if (!n || (home && n < TRIP)) return; const lot = LOAD + this.share(s, t), q = Math.min(lot, e, n); if (e < Math.min(LOAD, n) && it !== 'bike' && this.tick - s.last[it] < 12 * TPS) return
      const d2 = this.dist(t, s); if (d2 > 60) return; const o = this.main?.item === it && this.main.n - this.got - t.inc[it] > 0, w = t.kind === 'hall' && this.board.need(it) - t.inc[it] > 0, up = this.board.first
      const pr = (home ? (this.folk.first ? 5 : 1.6) * (1.2 - (t.inv[it] + t.inc[it]) / this.cap(t, it)) : t.kind === 'hall' ? (it === 'bike' ? 2.2 : this.owed(it) > 0 ? 5 : this.rush(it) ? 4 : o ? (up ? 1 : 1.5) : w && !(this.store(it) && t.inv[it] + t.inc[it] < 10) ? 1.2 : t.inv[it] + t.inc[it] < (it === 'tube' ? FLOOR_TUBES * 2 : HOUSE_INGOTS) ? 1.7 : 0.45) : dock(t) || t.kind === 'wonder' ? 1.4 : 1 + 1.5 * (1 - (t.inv[it] + t.inc[it]) / this.cap(t, it))) * (t.first ? 3 : 1) * this.eager(t), sc = (pr * q) / (d1 + d2 + 12); if (sc > bs) { bs = sc; S = s; T = t; I = it; A = q }
    }
    if (!this.big) for (const s of this.blds.values()) {
      if (s.kind === 'hall' || s.kind === 'house') continue; const d1 = this.steps(s.id, c.b); if (d1 === FAR) continue
      for (const it of ITEMS) { const e = this.extra(s, it); if (e >= 1) for (const t of this.blds.values()) weigh(s, it, e, d1, t) }
    } else for (let r = 0; r < 3 && !S; r++) for (const k of ringOf(ckAt(xOf(c.b), yOf(c.b)), r)) for (const [s, it] of this.offers.get(k) ?? NONE) {
      const e = this.extra(s, it); if (e < 1 || this.blds.get(s.id) !== s) continue; const d1 = this.steps(s.id, c.b); if (d1 === FAR) continue
      for (const g of ringOf(k, 1)) for (const t of this.asks.get(g * 16 + ITEMS.indexOf(it)) ?? NONE) if (this.blds.get(t.id) === t) weigh(s, it, e, d1, t)
    }
    if (!S || !T) return false; S.res[I] += A; T.inc[I] += A; S.last[I] = this.tick; c.src = S.id; c.dst = T.id; c.item = I; c.t0n = A; c.n = 0; c.st = 'src'; return true
  }
  speed(c: Carrier) { const n = this.crowd[c.b]!; return (c.van ? RIDE * 1.3 : c.bike ? RIDE : WALK) * this.pace(c) * (this.order > 2 ? 1.25 : 1) * (this.board.brisk > 0 ? BRISK : 1) * (c.van ? 1 : this.folk.pace) * (n > 2 ? Math.max(0.4, 2 / n) : 1) }
  private move(c: Carrier) {
    if (c.st === 'ride') return; if (c.a < 0) { if ((this.tick + c.id) % 20 === 0) this.toHome(c); return }
    if (c.st === 'idle' || c.st === 'home') { if ((this.tick + c.id) % 8 === 0) { const h = this.base(c); if (!this.cross(c) && !this.job(c) && c.st === 'idle' && this.blds.has(h) && this.steps(h, c.b, this.big) > 0 && this.steps(h, c.b, this.big) < FAR) c.st = 'home' } if (c.st === 'idle') return }
    if (c.st === 'load' || c.st === 'unload') { if (--c.t > 0) return; if (c.st === 'load') this.pickup(c); else this.handoff(c); return }
    const goal = c.st === 'src' ? c.src : c.st === 'dst' ? c.dst : c.st === 'board' ? c.src : this.base(c), far = this.big && (!!c.van || c.st === 'home'), at = (i: number) => this.steps(goal, i, far); if (at(c.b) === FAR) { this.cancel(c); if (!this.walk(c.b)) this.toHome(c); return }
    c.wait = false
    if (c.a !== c.b) { c.p += this.speed(c) / TPS; if (c.p < 1) return; c.p -= 1; c.a = c.b }
    const here = at(c.a); if (here === 0) { c.p = 0; if (c.st === 'home') { c.st = 'idle'; return } if (c.st === 'board') { c.wait = true; return } const b = this.blds.get(goal)!; if (b.door) { c.wait = true; return } b.door = c.id; c.t = Math.round(LOAD_SEC * TPS); c.st = c.st === 'src' ? 'load' : 'unload'; return }
    const x = xOf(c.a), y = yOf(c.a); let nb = -1, nd = c.d; for (const e of [c.d, (c.d + 1) % 4, (c.d + 3) % 4, (c.d + 2) % 4]) { const u = x + DX[e]!, v = y + DY[e]!; if (at(idx(u, v)) < here) { nb = idx(u, v); nd = e; break } } if (nb < 0) return; c.b = nb; c.d = nd
  }

  // ---------- 存檔 ----------
  save(): Save {
    return { ver: VER, valley: this.valley.save(), tier: this.tier, ...(this.kept.size ? { kept: [...this.kept] } : {}), board: this.board.save(), ...(this.folk.told ? { folk: this.folk.save() } : {}), ...(this.decor.size ? { decor: [...this.decor] } : {}), cabins: this.cabins, lines: this.lines.map((l) => [l.a, l.b]), tick: this.tick, seed: this.geo.seed, home: this.geo.home, size: this.geo.size, ...(this.geo.bio === 'green' ? {} : { bio: this.geo.bio }), ...(this.phase ? { phase: this.phase } : {}), open: [...this.open], road: [...this.paved].sort((a, b) => a - b), order: this.order, got: this.got, riders: this.riders, made: { ...this.made }, zones: this.zones(true).map(({ id, use, name, policy, ids }) => ({ id, use, name, policy, ids })), zseq: this.zseq, fuses: this.plants.map((g) => ({ r: g.recipe, ids: g.ids })), seq: this.seq, carriers: this.carriers.map((c) => ({ home: c.home, bike: c.bike, v: c.v, ...(c.post ? { post: c.post } : {}) })),
      blds: [...this.blds.values()].map((b) => { const inv = { ...b.inv }; for (const c of this.carriers) if (c.src === b.id && c.n) inv[c.item] += c.n; for (let f = 0; f < b.floors.length; f++) if (b.work[f]!.on) for (const [i, q] of DEFS[b.floors[f]!].in) inv[i] += q; const up = { ...b.up }; if (b.kind === 'depot') for (const c of this.vans) if (c.src === b.id && c.t0n) up[c.item] += c.t0n; for (const l of this.lines) for (const c of l.cabs) if (c.n && (c.p < 0.5 ? l.a : l.b) === b.id) up[c.item] += c.n; return { id: b.id, kind: b.kind, up, x: b.x, y: b.y, floors: [...b.floors], inv, first: b.first, v: b.v, rot: b.rot, solo: b.solo } }) }
  }
  static load(raw: Save): Sim {
    const o = migrate(raw); if (!Array.isArray(o.blds) || o.blds[0]?.kind !== 'hall') throw new Error('bad save'); const s = new Sim(new Geo(o.seed ?? 7, o.home !== false, o.size ?? 8, o.bio)); if (o.valley) Object.assign(s.valley, structuredClone(o.valley)); s.phase = o.phase ?? 0; s.tier = o.tier ?? 1; s.kept = new Set(o.kept ?? []); for (const k of o.open ?? []) s.open.add(k); for (const i of o.road) if (s.geo.inside(xOf(i), yOf(i))) s.pave(i, 1)
    for (const q of o.blds) { if (!DEFS[q.kind]) throw new Error('unknown building'); const b = s.add(q.kind, q.x, q.y, q.id); b.floors = q.floors.slice(0, MAXF); b.work = b.floors.map(newWork); b.inv = { ...bag(), ...q.inv }; b.up = { ...bag(), ...q.up }; b.first = q.first; b.v = q.v; b.rot = (q.rot ?? 0) & 3; b.solo = !!q.solo }
    s.regroup([...s.blds.keys()]); for (const f of o.fuses ?? []) { const r = fuseOf(f.r), L = f.ids.map((i) => s.blds.get(i)); if (r && L.every((b) => b) && fits(r, L as Bld[], s.land)) s.weld(r, f.ids, false) }
    s.cabins = o.cabins ?? 0; for (const [a, b] of o.lines ?? []) { const A = s.blds.get(a), B = s.blds.get(b); if (A?.kind === 'station' && B?.kind === 'station') s.lines.push({ a, b, len: Math.hypot(A.x - B.x, A.y - B.y), cabs: [] }) } s.wire(); s.seq = o.seq; s.tick = o.tick; s.order = o.order; s.got = o.got; s.riders = o.riders; s.made = { ...bag(), ...o.made }; s.zoneL = (o.zones ?? []).map((z) => ({ ...z, mark: 0 })); s.zseq = o.zseq ?? 1; s.touch(); s.zones(true); s.ev = []; for (const c of o.carriers) if (s.blds.has(c.home)) s.spawn(c.home, c.bike, c.v, c.post && s.lines.some((l) => l.b === c.post) ? c.post : 0); s.board.load(o.board); s.folk.load(o.folk); for (const [i, k] of o.decor ?? []) if (DECORS.includes(k) && !s.occ[i] && !s.road[i]) s.decor.set(i, k); return s
  }
  why(w: Work, b: Bld): Msg { const j = w.st === 2 ? this.jam(b) : null; return w.st === 0 ? msg('w.run') : j?.k === 'store' ? msg('w.store', { i: `@i.${j.i}`, a: this.stock[j.i], b: this.store(j.i) }) : j ? msg('w.sated') : w.st === 2 ? msg('w.full') : w.miss ? msg('w.miss', { i: `@i.${w.miss}` }) : msg('w.wait') }
}

