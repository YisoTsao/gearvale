// 世界：很多座城市，每座是一個獨立的 Sim，不合成一張大地圖。正在看的那座完整模擬，其他的用簡化模擬。
// 城市之間只透過運送單交換貨物：裝船時從出發的港站扣掉，到達時加進目的地，中間一定在某張運送單上，所以總量不會憑空增減。
// 居民屬於各自的民宅，不會跨城市移動。沒有貨幣，和外國港口是以物易物。
import SITES_XY from '../data/sites.json'
import { msg, type Key, type Msg } from '../i18n'
import { ITEMS, PORTS, PORT_UP, TPS, USE_IDS, isPort, type Item, type Kind, type Port, type Use } from './data'
import { Geo, type Bio } from './geo'
import { earned, finished, type Feat, type FeatId } from './goal'
import { MAXT, TIERS, WIDE, HELP } from './hall'
import { OPEN_MT, OPEN_WILD } from './orders'
import { AID, WONDER } from './wonder'
import { Sim, bag, type Bag, type Bld, type Save } from './sim'
export { AID, WONDER }

// ---------- 資料 ----------
export type CityId = 'home' | 'ridge' | 'dune' | 'delta' | 'frost' | 'isle'
export type PartnerId = 'bell' | 'amber' | 'aurora'
export type SiteId = CityId | PartnerId
/** 運輸方式。cap：一趟載幾個；speed：每秒走多少（地圖寬是 100）；land：只能在同一塊大陸上 */
export const MODES: Record<Port, { cap: number; speed: number; land?: true }> = {
  coach: { cap: 16, speed: 0.9, land: true }, harbor: { cap: 40, speed: 0.7 }, rail: { cap: 60, speed: 1.6, land: true }, air: { cap: 20, speed: 4 },
}
/** 可以建立的城市。地貌決定有哪些礦：沙漠和雪地沒有沃土，蔬果和橡膠要從別的城市運 */
export const CITIES: Record<CityId, { bio: Bio; seed: number; land: boolean }> = {
  home: { bio: 'green', seed: 7, land: true }, ridge: { bio: 'autumn', seed: 11, land: true }, dune: { bio: 'desert', seed: 23, land: true }, delta: { bio: 'green', seed: 31, land: false }, frost: { bio: 'snow', seed: 43, land: false }, isle: { bio: 'green', seed: 59, land: false },
}
/** 外國港口的交易單，一張完成換下一張：他們要什麼、換什麼給你 */
export const PARTNERS: Record<PartnerId, { modes: Port[]; deals: [Item, number, Item, number][] }> = {
  bell: { modes: ['harbor'], deals: [['gear', 20, 'ingot', 50], ['tire', 24, 'tube', 30], ['food', 30, 'copper', 30], ['bike', 8, 'wire', 20]] },
  amber: { modes: ['harbor', 'air'], deals: [['tube', 40, 'copper', 50], ['food', 40, 'wire', 24], ['post', 20, 'tube', 60], ['wire', 30, 'chip', 10]] },
  aurora: { modes: ['air'], deals: [['post', 24, 'chip', 12], ['chip', 16, 'cabin', 8], ['bike', 16, 'ingot', 90], ['cabin', 8, 'chip', 18]] },
}
/** 做完一輪之後，每張單子多要、也多給多少（最多四次） */
export const GROW = 0.25
/** 建立新城市要運過去的材料；到了之後就是新鎮公所的庫存 */
export const SETTLE = { ingot: 36, tube: 30 } as const
/** 每座港站最多幾條航線；目的地堆了幾趟的量就先不送；裝不滿時最多等幾秒 */
export const SLOTS = 2, STACK = 2, WAIT = 40
/** 單程的車船卸完貨後，再過幾步才離開畫面 */
const LEAVE = 80
/** 發展階段：第 n 項是從第 n+1 階段升到下一階段的條件。文字在字典的 q.<階段>.<第幾條> */
export const STAGES: { now: (w: World) => number; goal: number }[][] = [
  [{ now: (w) => w.count('harbor'), goal: 1 }, { now: (w) => w.dealsDone, goal: 1 }],
  [{ now: (w) => w.cities.length, goal: 2 }, { now: (w) => w.zones('ind'), goal: 1 }, { now: (w) => w.moved, goal: 40 }],
  [{ now: (w) => w.zones('tec'), goal: 1 }, { now: (w) => w.trips.rail, goal: 3 }],
  [{ now: (w) => w.cities.length, goal: 3 }, { now: (w) => w.linked(), goal: 3 }],
  [{ now: (w) => w.trips.air, goal: 3 }, { now: (w) => Object.values(w.deals).filter((d) => d.done > 0).length, goal: 3 }],
  [{ now: (w) => w.phase, goal: WONDER.length }],
]
export const TOP = STAGES.length
export const CITY_IDS = Object.keys(CITIES) as CityId[], PARTNER_IDS = Object.keys(PARTNERS) as PartnerId[]
export const isCity = (s: SiteId): s is CityId => s in CITIES
export const posOf = (s: SiteId): [number, number] => (SITES_XY as unknown as Record<string, [number, number]>)[s]!
/** 兩地距離（地圖寬是 100，高是 62.5） */
export const gap = (a: SiteId, b: SiteId) => { const [x, y] = posOf(a), [u, v] = posOf(b); return Math.hypot(x - u, (y - v) * 0.625) }
/** 這種運輸到不到得了 */
export function reaches(m: Port, a: CityId, b: SiteId): boolean { if (a === b) return false; if (!isCity(b)) return PARTNERS[b].modes.includes(m); return !MODES[m].land || (CITIES[a].land && CITIES[b].land) }
/** 單程幾步 */
export const legs = (m: Port, a: SiteId, b: SiteId) => Math.round((gap(a, b) / MODES[m].speed) * TPS)

// ---------- 狀態 ----------
export interface City { id: CityId; sim: Sim }
/** 航線：從哪座城市的哪個港站，把什麼送到哪裡。送往外國港口時貨物跟著對方的交易單 */
export interface Route { id: number; from: CityId; port: number; mode: Port; to: SiteId; item: Item; on: boolean; /** 上次出發 */ last: number }
/** 運送單。at 到達、end 空車回到出發地；done 是已經卸貨 */
export interface Ship { id: number; route: number; mode: Port; from: SiteId; to: SiteId; item: Item; n: number; go: number; at: number; end: number; done: boolean; /** 載著建城材料 */ settle?: { ingot: number; tube: number } }
export interface Deal { i: number; got: number; done: number }
export type WorldEv = { t: 'tier'; n: number } | { t: 'city'; id: CityId } | { t: 'deal'; id: PartnerId; item: Item; n: number } | { t: 'wonder'; n: number } | { t: 'ship'; ship: Ship; up: boolean } | { t: 'feat'; id: FeatId }
export interface SavedWorld { tick: number; cur: CityId; seq: number; routes: Route[]; ships: Ship[]; deals: Record<PartnerId, Deal>; trips: Record<Port, number>; moved: number; links: string[]; out: Bag; in: Bag; built: Bag; aid: Partial<Record<CityId, number>>; cities: { id: CityId; s: Save }[] }
/** 航線現在的狀況 */
export type RouteState = 'load' | 'go' | 'back' | 'full' | 'noport' | 'off' | 'done'

export class World {
  /** 完工預覽：沒在看的城市先停著，六座滿滿的城市才跑得動；航線照常 */ still = false
  tick = 0; cur: CityId = 'home'; cities: City[]; routes: Route[] = []; ships: Ship[] = []; seq = 1; ev: WorldEv[] = []
  deals: Record<PartnerId, Deal> = { bell: { i: 0, got: 0, done: 0 }, amber: { i: 0, got: 0, done: 0 }, aurora: { i: 0, got: 0, done: 0 } }
  trips: Record<Port, number> = { coach: 0, harbor: 0, rail: 0, air: 0 }; /** 城市之間送到了幾個 */ moved = 0; /** 送達過的城市對 */ links = new Set<string>()
  /** 總帳：賣到國外、從國外換來、用在世界工程的 */ out = bag(); in = bag(); built = bag(); /** 這一期各城市支援了多少 */ aid: Partial<Record<CityId, number>> = {}
  /** 完成的成就（goal.ts） */ feats: Partial<Record<FeatId, Feat>> = {}
  constructor(home: Sim) { this.cities = [{ id: 'home', sim: home }]; this.rules() }
  static fresh() { return new World(Sim.fresh()) }
  get home(): Sim { return this.cities[0]!.sim }
  get sim(): Sim { return this.city(this.cur)!.sim }
  city(id: SiteId): City | undefined { return this.cities.find((c) => c.id === id) }
  /** 過橋之後，世界地圖才開放 */
  get open() { return this.home.wide }
  /** 發展階段跟著鎮公所走：第 4 級是第 1 階段 */
  get stage() { return Math.max(1, this.home.tier - WIDE + 1) }
  /** 港站升級後一趟載更多 */
  capOf(b: { kind: Kind; floors: readonly unknown[] } | undefined, m: Port) { return Math.round(MODES[m].cap * (1 + PORT_UP * ((b?.floors.length ?? 1) - 1))) }
  get dealsDone() { return PARTNER_IDS.reduce((a, p) => a + this.deals[p].done, 0) }
  get phase() { return Math.max(...this.cities.map((c) => c.sim.phase)) }
  ports(c: City): Bld[] { return [...c.sim.blds.values()].filter((b) => isPort(b.kind)) }
  count(k: Kind) { return this.cities.reduce((a, c) => a + [...c.sim.blds.values()].filter((b) => b.kind === k).length, 0) }
  zones(u: Use) { return this.cities.reduce((a, c) => a + c.sim.zones().filter((z) => z.use === u).length, 0) }
  /** 和起始小鎮用航線連在一起的城市數 */
  linked() { const S = new Set<string>(['home']); for (let n = 0; n !== S.size; ) { n = S.size; for (const l of this.links) { const [a, b] = l.split('>') as [string, string]; if (S.has(a) || S.has(b)) { S.add(a); S.add(b) } } } return S.size }

  /** 換一座城市看：原本那座改用簡化模擬 */
  view(id: CityId) { if (!this.city(id)) return; this.cur = id; this.chill() }
  private chill() { for (const c of this.cities) { const cold = c.id !== this.cur; if (c.sim.cold !== cold) { c.sim.cold = cold; c.sim.touch() } if (cold) c.sim.watch([]); else c.sim.watchAll() } }

  // ---------- 每步 ----------
  step() {
    this.tick++; for (const c of this.cities) { if (this.still && c.id !== this.cur) continue; c.sim.step(); if (c.id !== this.cur) c.sim.ev = [] }
    if (this.tick % 20 === 0) { this.rules(); this.cheer(this.still) } if (!this.open) return; if (this.tick % 10 === 0) for (const c of this.cities) this.load(c)
    let gone = false; for (const s of this.ships) { if (!s.done && this.tick >= s.at) this.arrive(s); if (this.tick >= s.end) gone = true } if (gone) this.ships = this.ships.filter((s) => this.tick < s.end)
  }
  /** 這條航線這一趟要載什麼、載多少；0 是先不送 */
  lot(r: Route): { item: Item; n: number } {
    const cap = this.capOf(this.city(r.from)?.sim.blds.get(r.port), r.mode); if (!isCity(r.to)) { const d = this.deal(r.to), fly = this.ships.reduce((a, s) => a + (s.to === r.to && !s.done && s.item === d.item ? s.n : 0), 0); return { item: d.item, n: Math.max(0, Math.min(cap, d.n - d.got - fly)) } }
    const q = this.dest(r); return { item: r.item, n: !q || q.inv[r.item] >= cap * STACK ? 0 : cap }
  }
  /** 目的地的港站 */
  private dest(r: { to: SiteId; mode: Port }): Bld | undefined { const c = this.city(r.to); return c && this.ports(c).find((b) => b.kind === r.mode) }
  trip(r: Route): Ship | undefined { return this.ships.find((s) => s.route === r.id) }
  state(r: Route): RouteState { const s = this.trip(r); if (s) return s.done ? 'back' : 'go'; if (!r.on) return 'off'; if (isCity(r.to) && !this.dest(r)) return 'noport'; return this.lot(r).n ? 'load' : isCity(r.to) ? 'full' : 'done' }
  /** 港站備貨：把航線要的貨掛成需求，送貨員會送來；備好了就出發 */
  private load(c: City) {
    this.routes = this.routes.filter((r) => r.from !== c.id || c.sim.blds.get(r.port)?.kind === r.mode)
    for (const b of this.ports(c)) {
      const R = this.routes.filter((r) => r.port === b.id && r.from === c.id && r.on), want = bag(), L = R.map((r) => ({ r, ...this.lot(r) })); for (const q of L) want[q.item] += q.n; b.want = want
      for (const it of ITEMS) { if (b.up[it] > want[it]) { b.inv[it] += b.up[it] - want[it]; b.up[it] = want[it] } else if (b.up[it] < want[it]) { const n = Math.min(want[it] - b.up[it], Math.max(0, b.inv[it] - b.res[it])); b.inv[it] -= n; b.up[it] += n } }
      for (const { r, item, n } of L) { if (!n || this.trip(r)) continue; if (b.up[item] < n && !(b.up[item] > 0 && this.tick - r.last > WAIT * TPS)) continue; const k = Math.min(n, b.up[item]), t = legs(r.mode, r.from, r.to); b.up[item] -= k; r.last = this.tick; this.ship({ id: this.seq++, route: r.id, mode: r.mode, from: r.from, to: r.to, item, n: k, go: this.tick, at: this.tick + t, end: this.tick + 2 * t, done: false }) }
    }
  }
  private ship(s: Ship) { this.ships.push(s); this.ev.push({ t: 'ship', ship: s, up: true }) }
  /** 卸貨。目的地的港站被拆掉時，直接送進鎮公所，不會弄丟 */
  private drop(to: CityId, mode: Port, item: Item, n: number) { const c = this.city(to)!, b = this.dest({ to, mode }) ?? c.sim.hall; b.inv[item] += n }
  private arrive(s: Ship) {
    s.done = true; this.ev.push({ t: 'ship', ship: s, up: false }); if (s.settle && isCity(s.to)) { this.settle(s.to, s.settle); return }
    if (!isCity(s.to)) { const d = this.deal(s.to), n = d.item === s.item ? Math.min(s.n, d.n - d.got) : 0, q = this.deals[s.to]; this.out[s.item] += n; q.got += n; this.trips[s.mode]++; if (n < s.n) this.drop(s.from as CityId, s.mode, s.item, s.n - n); if (q.got >= d.n) this.close(s.to, s.from as CityId, s.mode); return }
    this.drop(s.to, s.mode, s.item, s.n); if (!isCity(s.from)) { this.in[s.item] += s.n; return }
    this.trips[s.mode]++; this.moved += s.n; this.links.add(`${s.from}>${s.to}`); if (this.city(s.to)!.sim.task) this.aid[s.from] = (this.aid[s.from] ?? 0) + s.n
  }

  // ---------- 外國港口 ----------
  deal(p: PartnerId) { const d = this.deals[p], L = PARTNERS[p].deals, [item, n, get, m] = L[d.i % L.length]!, k = 1 + GROW * Math.min(4, Math.floor(d.done / L.length)); return { item, n: Math.round(n * k), get, m: Math.round(m * k), got: d.got } }
  /** 交易單完成：對方用自己的船把東西送過來 */
  private close(p: PartnerId, to: CityId, mode: Port) { const d = this.deal(p), q = this.deals[p], t = legs(mode, p, to); q.i++; q.done++; q.got = 0; this.ship({ id: this.seq++, route: 0, mode, from: p, to, item: d.get, n: d.m, go: this.tick, at: this.tick + t, end: this.tick + t + LEAVE, done: false }); this.ev.push({ t: 'deal', id: p, item: d.get, n: d.m }) }

  // ---------- 航線與新城市 ----------
  canRoute(from: CityId, port: number, to: SiteId, item?: Item): Msg | null {
    const c = this.city(from), b = c?.sim.blds.get(port); if (!b || !isPort(b.kind)) return msg('e.gone'); if (!reaches(b.kind, from, to)) return msg('e.reach', { b: `@b.${b.kind}`, c: `@v.${to}` }); if (this.routes.filter((r) => r.from === from && r.port === port).length >= SLOTS) return msg('e.slots', { n: SLOTS })
    if (isCity(to) && !this.city(to)) return msg('e.noCity'); if (isCity(to) && !this.dest({ to, mode: b.kind })) return msg('e.noPort', { c: `@v.${to}`, b: `@b.${b.kind}` }); if (this.routes.some((r) => r.from === from && r.port === port && r.to === to && (!isCity(to) || r.item === item))) return msg('e.sameRoute'); return null
  }
  addRoute(from: CityId, port: number, to: SiteId, item: Item): Msg | null { const e = this.canRoute(from, port, to, item); if (e) return e; const mode = this.city(from)!.sim.blds.get(port)!.kind as Port; this.routes.push({ id: this.seq++, from, port, mode, to, item, on: true, last: this.tick }); return null }
  delRoute(id: number) { this.routes = this.routes.filter((r) => r.id !== id) }
  /** 哪些港站能把建城材料送過去 */
  private launch(to: CityId): { c: City; b: Bld } | undefined { for (const c of [this.city(this.cur)!, ...this.cities]) for (const b of this.ports(c)) if (reaches(b.kind as Port, c.id, to)) return { c, b }; return undefined }
  canSettle(to: CityId): Msg | null {
    if (this.city(to) || this.ships.some((s) => s.settle && s.to === to)) return msg('e.gone'); if (this.stage < 2) return msg('e.tierCity', { n: WIDE + 1 }); const L = this.launch(to); if (!L) return msg(CITIES[to].land ? 'e.needPort' : 'e.needSea')
    for (const k of ['ingot', 'tube'] as const) if (L.c.sim.stock[k] < SETTLE[k]) return msg('e.settle', { c: `@v.${L.c.id}`, i: `@i.${k}`, a: L.c.sim.stock[k], b: SETTLE[k] }); return null
  }
  startCity(to: CityId): Msg | null { const e = this.canSettle(to); if (e) return e; const { c, b } = this.launch(to)!, mode = b.kind as Port, t = legs(mode, c.id, to); for (const k of ['ingot', 'tube'] as const) c.sim.stock[k] -= SETTLE[k]; this.ship({ id: this.seq++, route: 0, mode, from: c.id, to, item: 'ingot', n: 0, go: this.tick, at: this.tick + t, end: this.tick + t + LEAVE, done: false, settle: { ...SETTLE } }); return null }
  private settle(id: CityId, g: { ingot: number; tube: number }) { const q = CITIES[id], s = Sim.fresh(new Geo(q.seed, false, 8, q.bio)); s.order = OPEN_WILD; s.tier = this.home.tier; s.board.clock = this.home.board.clock; s.free = this.home.free; s.hall.inv = { ...bag(), ...g }; this.cities.push({ id, sim: s }); this.chill(); this.rules(); this.ev.push({ t: 'city', id }) }

  // ---------- 發展階段、專精、世界工程 ----------
  /** 鎮公所升到下一級要達成的條件；k 是文字的 key。第 9 級之後剩下世界工程 */
  goals(): { k: Key; now: number; goal: number }[] {
    const h = this.home, t = h.tier, Q: [Key, number, number][] = t === 1 ? [['h.q2.0', h.order, 3]] : t === 2 ? [['h.q3.0', h.order, OPEN_MT], ['h.q3.1', h.carriers.length, 12]] : t === 3 ? [['h.q4.0', h.order, OPEN_WILD]] : (STAGES[this.stage - 1] ?? []).map((q, i) => [`q.${this.stage}.${i}` as Key, q.now(this), q.goal])
    return Q.map(([k, now, goal]) => ({ k, now: Math.min(goal, now), goal }))
  }
  /** 升級要付的材料 */
  fee() { return Object.entries(TIERS[this.home.tier]?.cost ?? {}) as [Item, number][] }
  canUpgrade(): Msg | null {
    if (this.home.tier >= MAXT) return msg('e.hallMax'); if (this.goals().some((q) => q.now < q.goal)) return msg('e.hallGoal')
    for (const [i, n] of this.fee()) if (this.home.stock[i] < n) return msg('e.hallShort', { i: `@i.${i}`, a: this.home.stock[i], b: n }); return null
  }
  /** 條件都到了，現在就能升級 */
  get ready() { return !this.canUpgrade() }
  /** 升級鎮公所。由玩家決定什麼時候升，不會自動發生 */
  upgrade(): Msg | null { const e = this.canUpgrade(); if (e) return e; const h = this.home; for (const [i, n] of this.fee()) h.stock[i] -= n; h.tier++; h.hire(HELP); h.touch(); this.rules(); this.ev.push({ t: 'tier', n: h.tier }); return null }
  /** 專精：棟數最多而且夠大的那種分區 */
  private spec(s: Sim): Use | null { let u: Use | null = null, n = 9; for (const k of USE_IDS) { const q = s.zones().reduce((a, z) => a + (z.use === k ? z.ids.length : 0), 0); if (q > n) { n = q; u = k } } return u }
  /** 每秒檢查一次：升階、開放哪些建築、專精、世界工程進度 */
  rules() {
    this.home.ask = this.home.tier < MAXT && this.goals().every((q) => q.now >= q.goal)
    const wonder = this.cities.find((c) => [...c.sim.blds.values()].some((b) => b.kind === 'wonder'))
    for (const c of this.cities) {
      if (c.sim.tier !== this.home.tier) { c.sim.tier = this.home.tier; c.sim.touch() }
      const G: Sim['gate'] = {}; for (const p of PORTS) if (MODES[p].land && !CITIES[c.id].land) G[p] = msg('e.island', { b: `@b.${p}` })
      if (wonder) G.wonder = msg('e.wonderOne'); c.sim.gate = G; c.sim.focus = this.open ? this.spec(c.sim) : null
      const q = c === wonder ? WONDER[c.sim.phase] : undefined; c.sim.task = q?.need ?? null; if (!q) continue
      const b = [...c.sim.blds.values()].find((k) => k.kind === 'wonder')!, need = Object.entries(q.need) as [Item, number][]; if (need.some(([i, n]) => b.inv[i] < n) || this.helpers() < q.aid) continue
      for (const [i, n] of need) { b.inv[i] -= n; this.built[i] += n } c.sim.phase++; this.aid = {}; c.sim.task = WONDER[c.sim.phase]?.need ?? null; this.ev.push({ t: 'wonder', n: c.sim.phase })
    }
  }
  /** 這一期有幾座城市幫過忙 */
  helpers() { return Object.values(this.aid).filter((n) => n >= AID).length }

  /** 新做到的成就。old 是更新前就做到的：補記，不通知 */
  cheer(old = false) { for (const id of earned(this)) { this.feats[id] = { at: old ? -1 : this.home.tick, day: this.now() }; if (!old) this.ev.push({ t: 'feat', id }) } }
  /** 今天的日期，測試時可以換掉 */ now = () => Date.now()
  /** 自由沙盒：通關才能開，隨時能關。所有城市一起 */
  sandbox(on: boolean): Msg | null { if (on && !finished(this)) return msg('e.sandbox'); for (const c of this.cities) { c.sim.free = on; if (on) c.sim.board.hush(); c.sim.touch() } return null }

  // ---------- 存檔 ----------
  /** 起始小鎮照原本的格式存在最外層，其他城市放在 world 裡 */
  save(): Save {
    const { tick, cur, seq, routes, ships, deals, trips, moved, aid } = this; const o: Save = { ...this.home.save(), feats: { ...this.feats }, ...(this.home.free ? { free: true } : {}) }; if (!this.open) return o
    return { ...o, world: { tick, cur, seq, routes: routes.map((r) => ({ ...r })), ships: ships.map((s) => ({ ...s })), deals: structuredClone(deals), trips: { ...trips }, moved, links: [...this.links], out: { ...this.out }, in: { ...this.in }, built: { ...this.built }, aid: { ...aid }, cities: this.cities.slice(1).map((c) => ({ id: c.id, s: c.sim.save() })) } }
  }
  static load(o: Save): World {
    const w = new World(Sim.load(o)), q = o.world; if (o.feats) w.feats = { ...o.feats }; if (!q) { if (!o.feats) w.cheer(true); return w }
    for (const c of q.cities) if (CITIES[c.id]) w.cities.push({ id: c.id, sim: Sim.load(c.s) }); const has = (s: SiteId) => !isCity(s) || !!w.city(s)
    Object.assign(w, { tick: q.tick, seq: q.seq, moved: q.moved, trips: { ...w.trips, ...q.trips }, deals: { ...w.deals, ...q.deals }, aid: q.aid ?? {}, out: { ...bag(), ...q.out }, in: { ...bag(), ...q.in }, built: { ...bag(), ...q.built }, links: new Set(q.links), routes: q.routes.filter((r) => has(r.from) && has(r.to)), ships: q.ships.filter((s) => MODES[s.mode] && (s.settle || has(s.to))) }); w.cur = w.city(q.cur) ? q.cur : 'home'; w.chill(); w.rules(); if (o.free && finished(w)) for (const c of w.cities) c.sim.free = true; if (!o.feats) w.cheer(true); w.ev = []; return w
  }
}
