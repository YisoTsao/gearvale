// 完工預覽：把六座城市的每一塊地都開墾、沿街蓋滿、升到最高等級，讓人先看到最後的樣子（網址加 ?full）。
// 只用遊戲裡真的蓋得出來的建物和規則，不是另外畫的圖；不讀也不寫存檔。同一座城市每次算出來都一樣
import { DEFS, ITEMS, TPS, USES, maxOf, type Item, type Kind, type Port, type Use } from './data'
import { FUSES } from './fuse'
import { Geo } from './geo'
import { MAXT } from './hall'
import { CH, WX, WY, ck, idx } from './map'
import { MARKS, MARK_IDS } from './marks'
import { ORDERS } from './orders'
import { MOST } from './board'
import { Sim, type Bld } from './sim'
import { CITIES, CITY_IDS, PARTNERS, PARTNER_IDS, WONDER, World, isCity, type CityId, type SiteId } from './world'

const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** 街道之間的一塊地 */
interface Block { x: number; y: number; w: number; h: number }
/** 街區的主題；wood 是留給樹林的公園 */
type Theme = Use | 'wood'
/** 民宅的排法，一格是一棟。會自動融合成不同造型的大房子 */
const HOMES: string[][] = [['###', '#.#', '###'], ['###', '#.#'], ['####'], ['##', '##'], ['###', '#..'], ['###', '.#.'], ['###', '###'], ['##', '#.'], ['#'], ['##'], ['###', '#..', '#..']]
/** 每種街區依序蓋什麼。礦場、農場這些要看土，由 SOIL 另外決定 */
const MIX: Record<Exclude<Theme, 'wood' | 'res' | 'agr'>, Kind[]> = {
  ind: ['smelt', 'smelt', 'gear', 'tube', 'smelt', 'gear', 'cabin', 'wire'], com: ['tire', 'bike', 'shop', 'tire', 'bike', 'bike', 'tire'],
  tou: ['inn'], tec: ['lab'], log: ['depot', 'depot', 'coach', 'depot', 'depot', 'depot', 'rail', 'depot', 'depot', 'air', 'depot'],
}
const ON: Record<number, Kind[]> = { 1: ['mine'], 2: ['farm', 'rubber', 'garden', 'farm'], 3: ['copper'] }
/** 沒有礦也沒有沃土的區塊，輪流當這幾種街區 */
const TURN: Theme[] = ['res', 'com', 'tou', 'res', 'tec', 'log', 'res', 'com']
/** 一位送貨員配幾棟民宅。照規則滿級民宅會住 10 位，全城上萬人會太擠也跑不動 */
const FOLK = 2, MIN_FOLK = 24, MAX_FOLK = 480, OLD_TOWN = 150

class Builder {
  private s: Sim; private g: Geo; private seed: number; private n = 0
  constructor(s: Sim) { this.s = s; this.g = s.geo; this.seed = s.geo.seed }
  private rnd(x: number, y: number, k = 0) { return hash(x, y, this.seed * 17 + k) }
  private rich() { this.s.stock.ingot = this.s.stock.tube = 9999 }
  /** 蓋一棟並升到最高；蓋不下就回傳 null */
  put(k: Kind, x: number, y: number, rot = 0): Bld | null {
    this.rich(); if (this.s.place(k, x, y, rot)) return null; const b = this.s.blds.get(this.s.occ[idx(x, y)]!)!
    return b
  }
  /** 一起升級：先補齊同一群裡最矮的 */
  raise(L: Iterable<Bld>) { for (const b of [...L]) for (let i = b.floors.length; i < maxOf(b.kind); i++) { this.rich(); if (this.s.addFloor(b.id)) break } }
  private free(x: number, y: number) { return this.g.inside(x, y) && !this.s.shut(x, y) && !this.g.fix[idx(x, y)] && !this.s.occ[idx(x, y)] }
  street(L: [number, number][]) { const P = L.filter(([x, y]) => this.free(x, y)).map(([x, y]) => idx(x, y)); if (P.length) this.s.addRoad(P) }
  /** 從 (x, y) 附近找得到的第一個地方 */
  near(k: Kind, x: number, y: number, r = 14, ok: (x: number, y: number) => boolean = () => true): Bld | null { this.rich(); for (let d = 0; d <= r; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (Math.max(Math.abs(i), Math.abs(j)) === d && ok(x + i, y + j) && !this.s.canPlace(k, x + i, y + j)) return this.put(k, x + i, y + j); return null }
  /** 蓋下去之後有沒有臨街 */
  private fronts(x: number, y: number, n: number) { for (let k = 0; k < n; k++) for (const [a, b] of [[x + k, y - 1], [x + n, y + k], [x + k, y + n], [x - 1, y + k]] as const) if (this.g.inside(a, b) && this.s.walk(idx(a, b))) return true; return false }
  /** 這塊地主要是哪一種土 */
  private soil(q: Block) { const n = [0, 0, 0, 0]; for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) if (this.g.inside(x, y)) n[this.g.soil[idx(x, y)]!]!++; const k = n.indexOf(Math.max(n[1]!, n[2]!, n[3]!), 1); return n[k]! >= 9 ? k : 0 }
  fill(q: Block, th: Theme) {
    if (th === 'wood') return; const k = this.soil(q); if (k) this.ground(q, ON[k]!.filter((e) => !this.s.lock(e)))
    if (th === 'agr') return // 農業區沒有沃土的地方留給田野和樹
    if (th === 'res') this.homes(q); else this.shops(q, MIX[th].filter((e) => !this.s.lock(e)))
  }
  /** 有礦或沃土的地方先蓋採集的建物 */
  private ground(q: Block, L: Kind[]) { for (const y of q.h >= 6 ? [q.y, q.y + q.h - 3] : [q.y]) for (let x = q.x; x + 3 <= q.x + q.w; x++) { if (!this.fronts(x, y, 3)) continue; if (this.put(L[this.n % L.length]!, x, y)) { this.n++; x += 2 + (this.rnd(x, y, 5) < 0.4 ? 1 : 0) } } }
  /** 沿著上下兩條街各排一列。同種的緊貼著，才能融合成大工廠；不同的偶爾留一格種樹 */
  private shops(q: Block, L: Kind[]) {
    const low = L.every((k) => DEFS[k].solo), one = low && this.rnd(q.x, q.y, 8) < 0.75 // 旅店、研究所、貨運站不會融合，排疏一點，留地方種樹
    for (const top of one ? [false] : q.h >= 6 ? [false, true] : [false]) for (let x = q.x; x < q.x + q.w; ) {
      const k = L[this.n % L.length]!, n = DEFS[k].size, y = top ? q.y + q.h - n : q.y; if (x + n > q.x + q.w || (q.h < 2 * n && top)) { if (n > 2) { const f = L.find((e) => DEFS[e].size === 2); if (f && x + 2 <= q.x + q.w && this.fronts(x, top ? q.y + q.h - 2 : q.y, 2)) this.put(f, x, top ? q.y + q.h - 2 : q.y) } break }
      if (this.fronts(x, y, n) && this.put(k, x, y)) { this.n++; x += n; if (low) x += this.rnd(x, y, 2) < 0.6 ? 1 : this.rnd(x, y, 9) < 0.4 ? 2 : 0; else if (L[this.n % L.length] !== k && this.rnd(x, y, 2) < 0.45) x++ } else { x++; this.n++ }
    }
  }
  /** 一排不同造型的大房子，中間留花園 */
  private homes(q: Block) {
    for (let x = q.x, k = 0; x + 2 <= q.x + q.w; k++) {
      const o = Math.floor(this.rnd(x, q.y, 3) * HOMES.length); let P: string[] | null = null; for (let i = 0; i < HOMES.length && !P; i++) { const c = HOMES[(o + i) % HOMES.length]!; if (c[0]!.length * 2 <= q.x + q.w - x && c.length * 2 <= q.h) P = c } if (!P) break
      const w = P[0]!.length * 2, h = P.length * 2; this.house(P, x, q.y, false)
      if (q.h - h >= 3) { const g = q.h - h - 1, R = HOMES.filter((c) => c[0]!.length * 2 === w && c.length * 2 <= g && c !== P), T = R[Math.floor(this.rnd(x, q.y, 4) * R.length)]; if (T) this.house(T, x, q.y + q.h - T.length * 2, true) }
      x += w + 1
    }
  }
  private house(P: string[], x: number, y: number, flip: boolean) { const v = Math.floor(this.rnd(x, y, 6) * 4), R = flip ? [...P].reverse() : P; R.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '#') return; const b = this.put('house', x + i * 2, y + j * 2); if (b && !this.s.group(b.id)) b.v = v })) }
  /** 能融合的工坊都融合，大的配方優先 */
  fuse() { for (const r of [...FUSES].sort((a, b) => b.priority - a.priority)) for (const b of [...this.s.blds.values()]) { if (!r.needs[b.kind] || this.s.recipe(b.id)) continue; const o = this.s.options(b).find((q) => q.r.id === r.id && q.ids.every((i) => !this.s.recipe(i))); if (o) { this.rich(); this.s.fuse(r.id, o.ids) } } }
  /** 每一區都蓋上地標；沒有空地就拆掉一棟民宅或工坊讓出來 */
  marks() {
    for (const z of this.s.zones(true)) {
      if (z.mark) continue; const k = USES[z.use].mark, n = DEFS[k].size, B = z.ids.map((i) => this.s.blds.get(i)!).filter(Boolean), mx = B.reduce((a, b) => a + b.x, 0) / B.length, my = B.reduce((a, b) => a + b.y, 0) / B.length; B.sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my))
      let done = false; for (const b of B.slice(0, 12)) { if (this.near(k, b.x, b.y, 5, (x, y) => this.fronts(x, y, n))) { done = true; break } }
      if (!done) for (const b of B) if (b.n >= n && !this.s.recipe(b.id) && !this.s.group(b.id) && B.length > USES[z.use].need) { const { x, y } = b; if (!this.s.remove(b.id) && this.put(k, x, y)) break }
    }
    for (const z of this.s.zones(true)) this.s.setZone(z.id, { policy: z.use === 'res' || z.use === 'tou' ? 'green' : 'none' })
  }
  /** 每一間工坊都有料，一打開就在運作 */
  stock() { for (const b of this.s.blds.values()) { if (b.kind === 'hall') continue; for (const i of ITEMS) { const c = this.s.cap(b, i); if (c) b.inv[i] = c; else if (this.s.makes(b, i)) b.inv[i] = 4 } } }
  /** 規則裡每棟滿級民宅住 10 位，這裡只留一部分 */
  folk() { const s = this.s, homes = [...s.blds.values()].filter((b) => b.kind === 'house').length, want = Math.min(MAX_FOLK, Math.max(MIN_FOLK, Math.ceil(homes / FOLK))), step = s.carriers.length / want, near = s.geo.home ? s.carriers.filter((c) => s.blds.get(c.home)!.x < WX) : [], every = (L: typeof near, n: number) => (L.length <= n ? L : Array.from({ length: n }, (_, i) => L[Math.floor((i * L.length) / n)]!)); if (step > 1) { const a = every(near, OLD_TOWN), k = new Set(near); s.carriers = [...a, ...every(s.carriers.filter((c) => !k.has(c)), want)] } for (const c of s.carriers) c.bike = true }
}

/** 把鎮公所直接設成最高級，所有土地開墾完 */
function open(s: Sim) {
  s.order = ORDERS.length; s.tier = MAXT; const g = s.geo; for (let cy = g.y0; cy <= g.y1; cy++) for (let cx = g.x0; cx <= g.x1; cx++) s.open.add(ck(cx, cy)); s.touch()
}
/** 新大陸和其他城市的街道：每個區塊兩條直的、四條橫的，連成一張網。水上不鋪 */
function wild(s: Sim, b: Builder) {
  const g = s.geo, X0 = WX + g.x0 * CH, Y0 = WY + g.y0 * CH, X1 = X0 + g.size * CH, Y1 = Y0 + g.size * CH
  for (let y = Y0 + 7; y < Y1; y += 8) b.street(Array.from({ length: X1 - X0 }, (_, i): [number, number] => [X0 + i, y])); for (let x = X0; x < X1; x += 16) b.street(Array.from({ length: Y1 - Y0 }, (_, i): [number, number] => [x, Y0 + i]))
  const L: [Block, Theme][] = []; for (let cy = g.y0; cy <= g.y1; cy++) for (let cx = g.x0; cx <= g.x1; cx++) {
    const v = g.vein(cx, cy), own: Theme = v ? (v.k === 2 ? 'agr' : 'ind') : TURN[(cx * 3 + cy * 5 + g.seed + 800) % TURN.length]!, rim = TURN[(cx * 5 + cy * 3 + g.seed + 801) % TURN.length]!
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const q = { x: WX + cx * CH + 1 + i * 16, y: WY + cy * CH + j * 8, w: 15, h: 7 }, far = v ? Math.hypot(q.x + 7 - v.x, q.y + 3 - v.y) : 0, r = hash(q.x, q.y, g.seed * 3), w = g.at(q.x + 7, q.y + 3).wood, park = g.home && q.x >= PARK.x0 && q.x < PARK.x1 && q.y >= PARK.y0 && q.y < PARK.y1, front = !g.home && q.x === 9 && (q.y === 4 || q.y === 12), th = v && far > 11 ? rim : own // 廣場前面、展覽塔周圍和樹多的地方留成公園；商業街之間穿插民宅
      L.push([q, park || front || (w > 0.75 ? r < 0.6 : r < 0.09) ? 'wood' : th === 'com' && r > 0.5 ? 'res' : th]) }
  }
  return L
}
/** 礦山和小鎮：避開廣場、鎮公所和手繪底圖的河谷 */
const TOWN_X = [0, 8, 14, 25, 33, 40], TOWN_Y = [3, 11, 19, 27, 35], TOWN: Theme[][] = [
  ['ind', 'res', 'res', 'agr', 'agr'], ['ind', 'ind', 'com', 'agr', 'agr'], ['ind', 'res', 'wood', 'tou', 'com'], ['res', 'com', 'res', 'res', 'tou'], ['ind', 'ind', 'res', 'agr', 'agr'], ['ind', 'res', 'tou', 'res', 'agr'],
]
function town(b: Builder) {
  for (const y of TOWN_Y) b.street(Array.from({ length: 40 }, (_, x): [number, number] => [x, y])); for (const x of TOWN_X.slice(1, 5)) b.street(Array.from({ length: 40 }, (_, y): [number, number] => [x, y]))
  const L: [Block, Theme][] = [], ys = [-1, ...TOWN_Y, 40]; for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) { const x = i ? TOWN_X[i]! + 1 : 0, y = ys[j]! + 1; L.push([{ x, y, w: TOWN_X[i + 1]! - x, h: ys[j + 1]! - y }, TOWN[j]![i]!]) } return L
}
function hill(b: Builder) {
  const X = [-26, -18], Y = [10, 18, 26]; for (const y of Y) b.street(Array.from({ length: 24 }, (_, i): [number, number] => [-33 + i, y])); for (const x of X) b.street(Array.from({ length: 28 }, (_, i): [number, number] => [x, 5 + i]))
  const xs = [-34, ...X, -9], ys = [4, ...Y, 33], T: Theme[][] = [['ind', 'ind', 'res'], ['ind', 'ind', 'ind'], ['res', 'ind', 'ind'], ['ind', 'ind', 'res']], L: [Block, Theme][] = []
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const x = xs[i]! + 1, y = ys[j]! + 1; L.push([{ x, y, w: xs[i + 1]! - x, h: ys[j + 1]! - y }, T[j]![i]!]) } return L
}

/** 世界工程的位置：過橋後的第一個路口 */
export const TOWER = { x: 90, y: 13 }
/** 塔的周圍留成公園，前面才不會被高樓擋住 */
const PARK = { x0: 89, y0: -4, x1: 119, y1: 18 }
/** 已經蓋好的城市。其他城市等到要看的時候才蓋，打開網頁才不用等 */
const built = new WeakSet<Sim>()
/** 港站先蓋好，航線才接得起來 */
function ports(s: Sim, b: Builder, id: CityId) {
  const home = s.geo.home, x = home ? 100 : 30, L: [Port, number, number][] = [['coach', x + (home ? 6 : 12), 20], ['rail', x + (home ? 10 : 16), 20], ['air', x + (home ? 6 : 12), 12], ['harbor', x + 10, 0]]; for (const [k, X, Y] of L) if (!s.gate[k] && (CITIES[id].land || k === 'harbor' || k === 'air')) b.near(k, X, Y, k === 'harbor' ? 90 : 14, (_, y) => k === 'harbor' || [0, 4].includes(((y - WY) % 8 + 8) % 8))
}
/** 把一座城市蓋完。回傳有沒有真的動工 */
export function finish(s: Sim): boolean {
  if (built.has(s)) return false; built.add(s); const b = new Builder(s), home = s.geo.home
  const L = [...(home ? [...town(b), ...hill(b)] : []), ...wild(s, b)]
  if (home) { for (const y of [4, 14, 28]) { b.near('station', 0, y, 6, (x) => x >= 0); b.near('station', -13, y + 2, 6, (x) => x < -9) } s.cabins = 24 }
  for (const [q, th] of L) b.fill(q, th); b.raise(s.blds.values()); b.fuse(); b.marks(); b.stock(); b.folk(); s.stock.ingot = s.store('ingot'); s.stock.tube = s.store('tube'); s.stock.food = s.stock.post = s.stock.chip = 12; s.ev = []; return true
}
/** 完工的世界：六座城市、所有港站和航線、外國港口的交易、三期世界工程 */
export function fullWorld(): World {
  const w = World.fresh(), h = w.home; w.still = true; open(h); h.board.gifts = { ...MOST }; for (const m of MARK_IDS) h.board.marks[m] = MARKS[m].n; h.folk.joy = 100; h.folk.told = true; h.phase = WONDER.length
  for (const id of CITY_IDS) if (id !== 'home') { const q = CITIES[id], s = Sim.fresh(new Geo(q.seed, false, 8, q.bio)); open(s); w.cities.push({ id, sim: s }) } w.rules()
  for (const c of w.cities) { const b = new Builder(c.sim), g = c.sim.geo; const y = 19; b.street(Array.from({ length: 48 }, (_, i): [number, number] => [(g.home ? WX : 8) + i, y])); if (g.home) b.put('wonder', TOWER.x, TOWER.y); ports(c.sim, b, c.id) } w.rules()
  for (const p of PARTNER_IDS) w.deals[p] = { i: 0, got: 0, done: PARTNERS[p].deals.length }
  const port = (c: CityId, k: Port) => w.ports(w.city(c)!).find((b) => b.kind === k), line = (a: CityId, k: Port, to: SiteId, i: Item) => { const b = port(a, k); if (b) w.addRoute(a, b.id, to, i) }
  line('home', 'rail', 'ridge', 'food'); line('home', 'coach', 'dune', 'tire'); line('home', 'harbor', 'delta', 'gear'); line('home', 'air', 'aurora', 'post'); line('home', 'air', 'frost', 'post'); line('home', 'harbor', 'bell', 'gear'); line('ridge', 'rail', 'home', 'ingot'); line('ridge', 'coach', 'dune', 'tube'); line('dune', 'rail', 'home', 'copper'); line('dune', 'air', 'amber', 'wire'); line('delta', 'harbor', 'isle', 'food'); line('frost', 'harbor', 'home', 'ingot'); line('isle', 'air', 'home', 'chip')
  for (const r of w.routes) if (isCity(r.to)) { w.links.add(`${r.from}>${r.to}`); w.trips[r.mode] += 3 } w.moved = 900; finish(h); tend(w); w.view('home'); w.rules(); w.ev = []; return w
}
/** 每隔幾秒照顧一次：航線一直有貨可送，鎮上不出支線和搶修，讓人安心看風景 */
export const TEND = 5 * TPS
export function tend(w: World) {
  for (const r of w.routes) { const b = w.city(r.from)?.sim.blds.get(r.port), i = w.lot(r).item; if (b) b.inv[i] = Math.max(b.inv[i], 120); const t = isCity(r.to) && w.city(r.to); if (t) for (const q of w.ports(t)) if (q.kind === r.mode && !w.routes.some((e) => e.port === q.id && e.from === r.to && e.item === r.item)) q.inv[r.item] = 0 }
  const b = w.home.board; b.side = null; if (b.event && b.event.t !== 'night') b.event = null
}
