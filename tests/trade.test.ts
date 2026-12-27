import { expect, test } from 'vitest'
import { ITEMS, type Item, type Kind } from '../src/sim/data'
import { Geo } from '../src/sim/geo'
import { ck, idx } from '../src/sim/map'
import { Sim, type Bld } from '../src/sim/sim'
import { AID, CITIES, CITY_IDS, MODES, PARTNERS, PARTNER_IDS, SETTLE, STACK, STAGES, TOP, WONDER, World, gap, isCity, legs, reaches, type CityId } from '../src/sim/world'
type Any = any
const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20; i++) w.step() }
/** 過橋之後的世界，升到第 n 階段 */
const start = (stage = 1) => { const w = World.fresh(); w.home.order = 9; w.home.tier = 4; w.home.stock.ingot = 400; w.home.stock.tube = 400; w.home.step(); w.home.tier = stage + 3; w.rules(); return w }
/** 不管地點直接放一棟；地點的規則另外測 */
const put = (s: Sim, k: Kind, x: number, y: number): Bld => { const b = (s as Any).add(k, x, y) as Bld; (s as Any).regroup([b.id]); return b }
const join = (w: World, id: CityId) => { const s = Sim.fresh(new Geo(CITIES[id].seed, false, 8, CITIES[id].bio)); s.order = 9; s.tier = 4; s.step(); w.cities.push({ id, sim: s }); w.view(w.cur); w.rules(); return s }
/** 這種貨現在總共有幾個：倉庫、待運、送貨員手上、運送單上 */
const all = (w: World, it: Item) => w.cities.reduce((a, c) => a + [...c.sim.blds.values()].reduce((n, b) => n + b.inv[it] + b.up[it], 0) + c.sim.carriers.reduce((n, q) => n + (q.item === it ? q.n : 0), 0) + c.sim.vans.reduce((n, q) => n + (q.item === it ? q.t0n : 0), 0), 0) + w.ships.reduce((a, s) => a + (s.item === it && !s.done ? s.n : 0), 0)

test('資料：每座城市都有位置、旁邊有水可以蓋河港，航程合理', () => {
  for (const id of CITY_IDS) { const c = CITIES[id], g = new Geo(c.seed, id === 'home', 8, c.bio), x0 = id === 'home' ? 72 : 8; let water = 0; for (let y = -28; y < 68; y++) for (let x = x0; x < x0 + 64; x++) if (!g.inside(x, y) && g.kind[idx(x, y)] === 2) water++; expect(water, id).toBeGreaterThan(30) }
  for (const p of PARTNER_IDS) { expect(PARTNERS[p].modes.length).toBeGreaterThan(0); for (const m of PARTNERS[p].modes) { const s = legs(m, 'home', p) / 20; expect(s).toBeGreaterThan(5); expect(s).toBeLessThan(90) } }
  for (const a of CITY_IDS) for (const b of CITY_IDS) if (a !== b) expect(gap(a, b)).toBeGreaterThan(5)
})
test('地貌：沙漠和雪地沒有沃土，每座城市起點旁邊一定有鐵', () => {
  for (const id of CITY_IDS) if (id !== 'home') { const g = new Geo(CITIES[id].seed, false, 8, CITIES[id].bio), K = new Set<number>(); for (let cy = g.y0; cy <= g.y1; cy++) for (let cx = g.x0; cx <= g.x1; cx++) { const v = g.vein(cx, cy); if (v) K.add(v.k) } expect(K.has(1)).toBe(true); expect(K.has(2)).toBe(!['desert', 'snow'].includes(CITIES[id].bio)) }
})
test('陸運到不了離島，飛機才到得了最遠的港口', () => { expect(reaches('coach', 'home', 'ridge')).toBe(true); expect(reaches('rail', 'home', 'delta')).toBe(false); expect(reaches('harbor', 'home', 'delta')).toBe(true); expect(reaches('harbor', 'home', 'aurora')).toBe(false); expect(reaches('air', 'home', 'aurora')).toBe(true) })

test('兩城之間運貨：總數一個不差，目的地堆滿就停', () => {
  const w = start(2), R = join(w, 'ridge'), a = put(w.home, 'coach', 80, 10), b = put(R, 'coach', 30, 24); a.inv.post = 300; expect(w.addRoute('home', a.id, 'ridge', 'post')).toBeNull()
  let went = 0; for (let k = 0; k < 400; k++) { run(w, 1); expect(all(w, 'post')).toBe(300); if (w.ships.some((s) => !s.done && s.n)) went++ } expect(went).toBeGreaterThan(10)
  expect(w.trips.coach).toBeGreaterThan(1); expect(R.hall.inv.post + b.inv.post + R.hall.inc.post).toBeGreaterThan(0); expect(b.inv.post).toBeLessThanOrEqual(MODES.coach.cap * (STACK + 1)); expect(w.state(w.routes[0]!)).toBe('full'); expect(w.linked()).toBe(2)
})
test('目的地港站拆掉時，路上的貨送進鎮公所', () => {
  const w = start(2), R = join(w, 'ridge'), a = put(w.home, 'coach', 80, 10), b = put(R, 'coach', 30, 24); a.inv.chip = 16; w.addRoute('home', a.id, 'ridge', 'chip'); run(w, 3); expect(w.ships.length).toBe(1); R.remove(b.id); run(w, 60); expect(R.hall.inv.chip).toBe(16); expect(w.state(w.routes[0]!)).toBe('noport')
  w.home.remove(a.id); run(w, 1); expect(w.routes.length).toBe(0)
})
test('以物易物：交滿一張單，對方送回說好的東西，總帳對得起來', () => {
  const w = start(1), h = put(w.home, 'harbor', 80, 10), [item, n, get, m] = PARTNERS.bell.deals[0]!; h.inv[item] = n + 7; expect(w.addRoute('home', h.id, 'bell', 'ore')).toBeNull(); run(w, 200)
  expect(w.deals.bell.done).toBe(1); expect(w.out[item]).toBe(n); expect(w.in[get]).toBe(m); expect(all(w, item)).toBe(7); expect(all(w, get)).toBeGreaterThanOrEqual(m); expect(w.deal('bell').item).toBe(PARTNERS.bell.deals[1]![0])
})
test('兩座城市同時供應同一張單，不會多送', () => {
  const w = start(4), R = join(w, 'dune'), a = put(w.home, 'harbor', 80, 10), b = put(R, 'air', 30, 24); w.deals.amber.i = 2; a.inv.post = 90; b.inv.post = 90; w.addRoute('home', a.id, 'amber', 'post'); w.addRoute('dune', b.id, 'amber', 'post'); for (let k = 0; k < 120; k++) { run(w, 1); expect(all(w, 'post') + w.out.post).toBe(180) } expect(w.out.post).toBe(20)
})
test('建立新城市：材料真的從鎮公所運過去，沒有多也沒有少', () => {
  const w = start(1); expect(w.canSettle('ridge')?.k).toBe('e.tierCity'); w.home.tier = 5; expect(w.canSettle('ridge')?.k).toBe('e.needPort'); put(w.home, 'coach', 80, 10); expect(w.canSettle('delta')?.k).toBe('e.needSea'); const was = { ...w.home.stock }
  expect(w.startCity('ridge')).toBeNull(); expect(w.home.stock.ingot).toBe(was.ingot - SETTLE.ingot); expect(w.city('ridge')).toBeUndefined(); expect(w.canSettle('ridge')).not.toBeNull(); run(w, 40)
  const s = w.city('ridge')!.sim; expect(s.stock.ingot).toBe(SETTLE.ingot); expect(s.stock.tube).toBe(SETTLE.tube); expect(s.carriers.length).toBe(6); expect(s.open.has(ck(-2, 0))).toBe(true)
})
test('沒在看的城市照樣生產，產量和正在看時差不多', () => {
  const make = (watch: boolean) => { const w = start(2), R = join(w, 'ridge'), g = R.geo; let at: [number, number] | null = null; for (let y = 5; y < 34 && !at; y++) for (let x = 9; x < 37 && !at; x++) if (!R.canPlace('mine', x, y)) at = [x, y]; expect(at).not.toBeNull(); expect(R.place('mine', ...at!)).toBeNull(); void g
    R.stock.ingot = R.stock.tube = 99; const p = R.plan(idx(at![0] + 1, at![1] + 1), idx(23, 17))!; R.addRoad(p); const m = [...R.blds.values()].at(-1)!; let sm: Bld | undefined; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]] as const) if (!sm && !R.place('smelt', m.x + dx, m.y + dy)) sm = [...R.blds.values()].at(-1)!; if (!sm) throw new Error('no room'); const q = R.plan(idx(sm.x + 1, sm.y + 1), idx(23, 17)); if (q) R.addRoad(q); R.stock.ingot = 0; if (watch) w.view('ridge'); run(w, 240); return R.made.ingot }
  const hot = make(true), cold = make(false); expect(hot).toBeGreaterThan(20); expect(Math.abs(cold - hot) / hot).toBeLessThan(0.2)
})
test('切換城市時貨物不會變多變少', () => {
  const w = start(2), R = join(w, 'ridge'), a = put(w.home, 'coach', 80, 10); put(R, 'coach', 27, 12); R.addRoad(R.plan(idx(28, 13), idx(23, 17))!); a.inv.post = 200; w.addRoute('home', a.id, 'ridge', 'post'); for (let k = 0; k < 60; k++) { w.view(k % 2 ? 'home' : 'ridge'); run(w, 2 + (k % 3)); expect(all(w, 'post')).toBe(200) } expect(R.hall.inv.post).toBeGreaterThan(0)
})
test('地點規則：河港要靠水、階段沒到不能蓋、離島沒有鐵路、別的城市沒有纜車', () => {
  const w = start(1), s = w.home; let dry: [number, number] | null = null, wet: [number, number] | null = null; for (let k = 0; k < 400; k++) (s.open as Set<number>).add(k); for (let y = 0; y < 60; y++) for (let x = 74; x < 140; x++) { const e = s.canPlace('harbor', x, y); if (!e) wet ??= [x, y]; else if (e.k === 'e.shore') dry ??= [x, y] } expect(dry).not.toBeNull(); expect(wet).not.toBeNull(); expect(s.canPlace('rail', ...dry!)?.k).toBe('e.tier'); w.home.tier = 6; w.rules(); expect(s.canPlace('rail', ...dry!)).toBeNull()
  const D = join(w, 'delta'); D.step(); D.stock.ingot = D.stock.tube = 99; w.rules(); expect(D.canPlace('rail', 28, 24)?.k).toBe('e.island'); expect(D.canPlace('station', 28, 24)?.k).toBe('e.stHome')
})
test('階段照條件一階一階升，最後一階靠世界工程', () => {
  const w = start(1); expect(STAGES.length).toBe(TOP); put(w.home, 'harbor', 80, 10); const up = () => { for (const [i, n] of w.fee()) w.home.stock[i] += n; return w.upgrade() }; expect(up()?.k).toBe('e.hallGoal'); w.deals.bell.done = 1; w.rules(); expect(w.stage).toBe(1); expect(up()).toBeNull(); expect(w.stage).toBe(2)
  join(w, 'ridge'); w.moved = 40; const old = w.zones.bind(w); w.zones = () => 1; expect(up()).toBeNull(); expect(w.stage).toBe(3); w.trips.rail = 3; expect(up()).toBeNull(); expect(w.stage).toBe(4); join(w, 'delta'); w.links.add('home>ridge').add('delta>ridge'); expect(up()).toBeNull(); expect(w.stage).toBe(5); w.trips.air = 3; w.deals.amber.done = w.deals.aurora.done = 1; expect(up()).toBeNull(); expect(w.stage).toBe(6); expect(w.upgrade()?.k).toBe('e.hallMax'); expect(w.stage).toBe(6); w.zones = old
})
test('世界工程：材料和支援的城市都夠了才進下一期，三期完成', () => {
  const w = start(6), b = put(w.home, 'wonder', 84, 10); w.rules(); for (let p = 0; p < WONDER.length; p++) {
    expect(w.home.need(b, Object.keys(WONDER[p]!.need)[0] as Item)).toBeGreaterThan(0); for (const [i, n] of Object.entries(WONDER[p]!.need)) b.inv[i as Item] = n; w.rules(); expect(w.phase).toBe(p); w.aid = Object.fromEntries((['ridge', 'dune', 'delta'] as const).slice(0, WONDER[p]!.aid).map((c) => [c, AID])); w.rules(); expect(w.phase).toBe(p + 1); expect(ITEMS.every((i) => b.inv[i] === 0)).toBe(true) }
  expect(w.home.task).toBeNull(); expect(w.goals()[0]).toEqual({ k: 'q.6.0', now: 3, goal: 3 }); expect(w.built.chip).toBe(30); expect(w.home.canPlace('wonder', 90, 10)?.k).toBe('e.wonderOne')
})
test('存檔讀檔：城市、航線、路上的運送單和交易進度都在', () => {
  const w = start(2), R = join(w, 'ridge'), a = put(w.home, 'coach', 80, 10), h = put(w.home, 'harbor', 86, 10); put(R, 'coach', 30, 24); a.inv.post = 60; h.inv.gear = 12; w.addRoute('home', a.id, 'ridge', 'post'); w.addRoute('home', h.id, 'bell', 'ore'); run(w, 45); w.view('ridge'); const n = all(w, 'post'), o = JSON.parse(JSON.stringify(w.save())), q = World.load(o)
  expect(q.cur).toBe('ridge'); expect(q.sim.geo.bio).toBe('autumn'); expect(q.stage).toBe(2); expect(q.routes).toEqual(w.routes); expect(q.ships).toEqual(w.ships); expect(q.deals).toEqual(w.deals); expect(all(q, 'post')).toBe(n); run(q, 200); expect(all(q, 'post')).toBe(n); expect(q.city('home')!.sim.cold).toBe(true); expect(o.ver).toBe(9)
  expect(World.load(Sim.fresh().save()).cities.length).toBe(1); expect([...CITY_IDS].every(isCity)).toBe(true)
})
test('整條路真的走得通：紅葉嶺的熔鐵坊出貨，送貨員搬到貨運站，貨車載回齒輪谷', () => {
  for (const cur of ['ridge', 'home'] as const) {
    const w = start(2), R = join(w, 'ridge'), a = put(w.home, 'coach', 26, 22), at = (k: Kind, nx: number, ny: number) => { R.stock.ingot = R.stock.tube = 99; let b: [number, number] | null = null, d0 = 1e9; for (let y = 5; y < 35; y++) for (let x = 9; x < 38; x++) { const d = Math.abs(x - nx) + Math.abs(y - ny); if (d < d0 && !R.canPlace(k, x, y)) { b = [x, y]; d0 = d } } expect(R.place(k, ...b!)).toBeNull(); return [...R.blds.values()].at(-1)! }, way = (b: Bld) => { const p = R.plan(idx(b.x + 1, b.y + 1), idx(23, 17)); if (p) R.addRoad(p) }
    const m = at('mine', 30, 9), s = at('smelt', m.x - 5, m.y), c = at('coach', 20, 10); way(m); way(s); way(c); R.stock.ingot = 40; w.view(cur); expect(w.addRoute('ridge', c.id, 'home', 'ingot')).toBeNull(); run(w, 420)
    expect(R.made.ingot).toBeGreaterThan(30); expect(w.trips.coach, cur).toBeGreaterThan(0); expect(w.moved).toBeGreaterThanOrEqual(8); expect(a.kind).toBe('coach')
  }
})
