import { describe, expect, it } from 'vitest'
import atlas from '../src/data/atlas.json'
import fine from '../src/data/fine.json'
import { DEFS, ITEMS, type Kind } from '../src/sim/data'
import { FUSES, FUSIBLE, fuseOf } from '../src/sim/fuse'
import { idx } from '../src/sim/map'
import { migrate, Sim, VER, type Save } from '../src/sim/sim'
import { merged } from '../src/render/house'
import { put, road, run } from './helpers'
const rich = () => { const s = Sim.fresh(); s.order = 6; s.tier = 3; s.stock.ingot = s.stock.tube = 900; for (const [x, y] of [[29, 20], [29, 17], [32, 20], [32, 17]] as const) put(s, 'house', x, y); return s }
const goods = (s: Sim) => ITEMS.map((i) => s.save().blds.reduce((a, b) => a + b.inv[i] + (b.up?.[i] ?? 0), 0))
const reload = (s: Sim) => Sim.load(JSON.parse(JSON.stringify(s.save())) as Save)
/** 礦場、熔鐵坊、齒輪坊排在一起，接到廣場 */
const works = () => { const s = rich(), m = put(s, 'mine', 4, 10), f = put(s, 'smelt', 7, 10), g = put(s, 'gear', 10, 10); road(s, [11, 11], [15, 19]); return { s, m, f, g } }
const smelters = (n: number) => { const s = rich(), L = Array.from({ length: n }, (_, i) => put(s, 'smelt', 1 + i * 3, 14)); road(s, [2, 15], [15, 19]); return { s, L } }

describe('融合配方', () => {
  it('每個配方的資料都完整，種類和成品都存在', () => { for (const r of FUSES) { expect(Object.keys(r.needs).every((k) => k in DEFS)).toBe(true); expect(Object.keys(r.speed).length).toBeGreaterThan(0); for (const [i, v] of Object.entries(r.speed)) { expect(v).toBeGreaterThan(1); expect(Object.keys(r.needs).some((k) => DEFS[k as Kind].out === i)).toBe(true) } } expect(new Set(FUSES.map((r) => r.id)).size).toBe(FUSES.length) })
  it('規格要的六種組合都做得出來', () => {
    const spots: Record<string, [Kind, number, number][]> = { twin: [['smelt', 4, 14], ['smelt', 7, 14]], steel: [['smelt', 4, 14], ['smelt', 7, 14], ['smelt', 7, 11]], iron: [['mine', 4, 10], ['smelt', 7, 10]], machine: [['mine', 4, 10], ['smelt', 7, 10], ['gear', 7, 13]], rubberworks: [['rubber', 30, 8], ['tire', 28, 9]], service: [['rubber', 30, 8], ['tire', 28, 9], ['bike', 25, 9]] }
    for (const [id, L] of Object.entries(spots)) { const s = rich(), B = L.map(([k, x, y]) => put(s, k, x, y)), o = s.options(B[0]!).find((q) => q.r.id === id)!; expect(o, id).toBeTruthy(); expect(s.canFuse(o.r, o.ids)!.k).toBe('e.fuseRoad'); road(s, [L[0]![1] + 1, L[0]![2] + 1], [16, 19]); expect(s.fuse(o.r.id, o.ids), id).toBeNull(); for (const b of B) expect(s.group(b.id)!.shape).toBe(id) }
  })
  it('不會自動融合；兩個配方都符合時，兩個都列給玩家選', () => { const { s, f } = works(); run(s, 5); expect(s.plants.length).toBe(0); expect(s.options(f).map((q) => q.r.id)).toEqual(['machine', 'iron']) })
  it('隔著街道或只有角落碰到，不能融合', () => { const s = rich(), a = put(s, 'smelt', 4, 14); put(s, 'smelt', 7, 11); expect(s.options(a)).toEqual([]); road(s, [7, 14], [7, 16]); put(s, 'smelt', 8, 14); expect(s.options(a)).toEqual([]) })
  it('一棟不會同時屬於兩座工廠；整座選進去才能升級，費用折抵', () => {
    const { s, L } = smelters(4), id = L.map((b) => b.id), t = s.stock.tube; s.fuse('twin', [id[0]!, id[1]!]); expect(s.stock.tube).toBe(t - 8); expect(s.options(L[2]!).every((q) => !q.ids.includes(id[0]!) || q.ids.includes(id[1]!))).toBe(true); s.fuse('steel', [id[0]!, id[1]!, id[2]!]); expect(s.stock.tube).toBe(t - 20); expect(s.plants.length).toBe(1); s.undo(); expect([s.plants[0]!.shape, s.stock.tube]).toEqual(['twin', t - 8]); s.redo(); expect([s.plants[0]!.shape, s.stock.tube]).toEqual(['steel', t - 20]); s.split(id[0]!); expect(s.stock.tube).toBe(t)
  })
  it('條件不夠時說明原因，什麼都不會扣', () => { const { s, L } = smelters(2), ids = L.map((b) => b.id), r = fuseOf('twin')!; s.stock.tube = 7; expect(s.fuse('twin', ids)).toMatchObject({ k: 'e.short.tube' }); expect(s.stock.tube).toBe(7); s.stock.tube = 50; s.order = 0; expect(s.fuse('twin', ids)).toMatchObject({ k: 'e.fuseLock' }); s.order = 6; s.tier = 3; s.carriers.splice(3); expect(s.canFuse(r, ids)!.k).toBe('e.fuseMen') })
})

describe('融合後的生產', () => {
  it('產量真的變快，倍率和資料一致', () => { const make = (join: boolean) => { const { s, L } = smelters(2); if (join) s.fuse('twin', L.map((b) => b.id)); for (let i = 0; i < 120 * 20; i++) { for (const b of L) { b.inv.ore = 9; b.inv.ingot = 0 } s.step() } return s.made.ingot }; const a = make(false), b = make(true); expect(b / a).toBeGreaterThan(1.22); expect(b / a).toBeLessThan(1.28) })
  it('裡面沒臨街的工坊也送得出貨', () => { const { s, m, f, g } = works(); s.split(m.id); expect(s.access(m).length).toBe(0); s.fuse('machine', [m.id, f.id, g.id]); expect(s.access(m)).toEqual(expect.arrayContaining(s.access(g))); expect(s.access(m).length).toBeGreaterThan(0); run(s, 120); expect(s.made.gear).toBeGreaterThan(5) })
  it('反覆融合、拆分 1000 次，貨物和進度一個都不差', () => { const { s, m, f, g } = works(); road(s, [8, 11], [15, 19]); run(s, 60); const a = goods(s), p = [m, f, g].map((b) => b.work.map((w) => [w.p, w.on])), n = s.carriers.length; for (let i = 0; i < 1000; i++) { expect(s.fuse(i % 2 ? 'machine' : 'iron', i % 2 ? [m.id, f.id, g.id] : [m.id, f.id])).toBeNull(); s.split(m.id) } expect(goods(s)).toEqual(a); expect([m, f, g].map((b) => b.work.map((w) => [w.p, w.on]))).toEqual(p); expect(s.carriers.length).toBe(n) })
  it('拆掉其中一棟：工廠解散、退費，其他工坊照常；復原後工廠也回來', () => { const { s, m, f, g } = works(), t = s.stock.tube; s.fuse('machine', [m.id, f.id, g.id]); s.remove(g.id); expect(s.plants.length).toBe(0); expect(s.stock.tube).toBe(t); s.undo(); expect(s.plants.length).toBe(1); expect(s.stock.tube).toBe(t - 16); s.removeAll(m.id); expect(s.blds.has(f.id)).toBe(false); expect(s.stock.tube).toBe(t); s.undo(); expect(s.group(g.id)!.shape).toBe('machine'); expect(s.stock.tube).toBe(t - 16) })
  it('只搬其中一棟會被擋下，整座可以一起搬', () => { const { s, L } = smelters(2), ids = L.map((b) => b.id); s.fuse('twin', ids); expect(s.relocate([{ id: ids[0]!, x: 4, y: 24, rot: 0 }])!.k).toBe('e.fusePart'); expect(s.relocate([{ id: ids[0]!, x: 4, y: 24, rot: 0 }, { id: ids[1]!, x: 7, y: 24, rot: 0 }])).toBeNull(); expect(s.group(ids[0]!)!.shape).toBe('twin') })
  it('亂蓋亂拆亂融合 1500 次，帳目都正確', () => {
    let r = 11; const R = (n: number) => (r = (r * 48271) % 2147483647) % n, s = rich(); s.stock.tube = s.stock.ingot = 5000; const K = [...FUSIBLE] as Kind[]
    const worth = () => s.stock.tube + [...s.blds.values()].reduce((a, b) => a + (b.floors.length - 1) * 6, 0) + s.plants.reduce((a, g) => a + (fuseOf(g.recipe)!.cost.tube ?? 0), 0), w = worth()
    for (let i = 0; i < 1500; i++) { const B = [...s.blds.values()].filter((b) => FUSIBLE.has(b.kind)), b = B[R(B.length || 1)], q = R(10); if (q < 4 || !b) s.place(K[R(K.length)]!, R(38), R(38)); else if (q === 4) s.remove(b.id); else if (q === 5) s.split(b.id); else if (q === 6) s.undo(); else if (q === 7) s.redo(); else { const o = s.options(b); if (o.length) { const p = o[R(o.length)]!; s.fuse(p.r.id, p.ids) } }
      const seen = new Set<number>(); for (const g of s.plants) for (const id of g.ids) { expect(seen.has(id)).toBe(false); seen.add(id); expect(s.blds.has(id)).toBe(true) } expect(worth()).toBe(w) }
  }, 30000)
})

describe('存檔與畫面', () => {
  it('讀回來工廠相同，壞掉的紀錄會略過', () => { const { s, m, f, g } = works(); s.fuse('machine', [m.id, f.id, g.id]); run(s, 40); const o = reload(s); expect(o.plants.map((q) => [q.shape, q.ids])).toEqual([['machine', [m.id, f.id, g.id]]]); expect(goods(o)).toEqual(goods(s)); const j = JSON.parse(JSON.stringify(s.save())) as Save; j.fuses = [{ r: 'nope', ids: [m.id] }, { r: 'twin', ids: [m.id, 9999] }]; expect(Sim.load(j).plants.length).toBe(0) })
  it('第 4 版存檔會自動轉換', () => { const j = rich().save(); j.ver = 4; delete j.fuses; expect(migrate(j)).toMatchObject({ ver: VER, fuses: [] }) })
  it('每一種工廠、樓層要用的圖都存在', () => { const { s, m, f, g } = works(), F = { ...atlas.frames, ...fine.frames } as Record<string, unknown>; s.fuse('machine', [m.id, f.id, g.id]); s.addFloor(f.id, 'smelt'); const c = s.group(m.id)!, L = [m, f, g]; for (const b of L) for (const p of merged(b, c, L, s.doors(L)).parts) expect(F[p.n], p.n).toBeTruthy(); for (const k of FUSIBLE) expect(F[`jm_${k}`], k).toBeTruthy(); expect(idx(0, 0)).toBeGreaterThan(0) })
})
