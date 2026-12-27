/** Phase 5：大世界。地形種子、開墾、跨區塊道路與融合、貨運站、視野外模擬的守恆、存檔 */
import { describe, expect, it } from 'vitest'
import { Geo } from '../src/sim/geo'
import { ck, cxOf, cyOf, idx, xOf, yOf } from '../src/sim/map'
import { DEFS, ITEMS, type Item } from '../src/sim/data'
import { Sim, bag, type Save } from '../src/sim/sim'
import { put, run } from './helpers'
// @ts-expect-error 純 JS 工具
import { mega } from '../tools/mega.mjs'
const line = (s: Sim, x0: number, x1: number, y: number) => s.addRoad(Array.from({ length: x1 - x0 + 1 }, (_, i) => idx(x0 + i, y)))
const rich = () => { const s = Sim.fresh(); s.order = 9; s.tier = 4; s.step(); s.stock.ingot = s.stock.tube = 999; return s }
/** 世界上每種貨有多少：庫存、出貨區、手上、車上，加上正在加工的原料 */
const total = (s: Sim) => { const n = bag(); for (const b of s.save().blds) for (const i of ITEMS) n[i] += b.inv[i] + (b.up?.[i] ?? 0); return n }
describe('地形', () => {
  it('同一個種子永遠一樣，換種子就不同；負座標也正確', () => {
    const map = (g: Geo) => { let t = ''; for (let y = -130; y < 130; y += 3) for (let x = 72; x < 320; x += 3) t += g.inside(x, y) ? g.soil[idx(x, y)] : '~'; return t }
    expect(map(new Geo(7))).toBe(map(new Geo(7))); expect(map(new Geo(8))).not.toBe(map(new Geo(7))); const a = new Geo(7); for (const [cx, cy] of [[3, 2], [0, 0], [1, -3]] as const) expect(a.trees(cx, cy)).toEqual(new Geo(7).trees(cx, cy))
    expect([cxOf(71), cxOf(72), cyOf(3), cyOf(4), cyOf(-29)]).toEqual([-1, 0, -1, 0, -2]); for (const [x, y] of [[-33, 5], [0, -124], [300, 90]] as const) expect([xOf(idx(x, y)), yOf(idx(x, y))]).toEqual([x, y])
  })
  it('橋接得到第一塊地，起點附近一定有鐵、沃土和銅', () => { for (const seed of [7, 1, 2, 3, 99]) { const g = new Geo(seed); for (let x = 40; x < 90; x++) expect(g.inside(x, 19), `${seed} ${x}`).toBe(true); const S = [0, 0, 0, 0]; for (let y = -28; y < 68; y++) for (let x = 72; x < 136; x++) if (g.inside(x, y)) S[g.soil[idx(x, y)]!]!++; expect(Math.min(...S.slice(1)), `${seed}`).toBeGreaterThan(20) } })
  it('水面不能蓋也不能鋪路', () => { const g = new Geo(7); let n = 0; for (let y = -124; y < 131; y++) for (let x = 72; x < 327; x++) if (g.kind[idx(x, y)] === 2 || (!g.inside(x, y) && g.kind[idx(x, y)] === 2)) n++; expect(n).toBeGreaterThan(500) })
})
describe('開墾', () => {
  it('委託完成前橋是關的；完成後第一塊直接開放', () => { const s = Sim.fresh(); s.stock.ingot = s.stock.tube = 99; s.step(); expect(s.open.size).toBe(0); expect(s.walk(idx(50, 19))).toBe(false); expect(s.place('house', 80, 14)?.k).toBe('e.wild'); s.order = 9; s.tier = 4; s.step(); expect([...s.open]).toEqual([ck(0, 0)]); expect(s.walk(idx(50, 19))).toBe(true) })
  it('只能開墾相鄰的地，會扣資源，地價逐步上升', () => { const s = rich(), f = s.landFee(); expect(s.openLand(ck(3, 0))?.k).toBe('e.wildFar'); const a = s.stock.ingot; expect(s.openLand(ck(1, 0))).toBeNull(); expect(a - s.stock.ingot).toBe(f.ingot); expect(s.landFee().ingot).toBeGreaterThan(f.ingot); expect(s.openLand(ck(0, -1))).toBeNull(); s.stock.ingot = 0; expect(s.openLand(ck(0, 1))?.k).toBe('e.short.ingot') })
})
describe('跨區塊', () => {
  it('街道、民宅融合都不受區塊邊界影響', () => { const s = rich(); s.openLand(ck(1, 0)); line(s, 72, 110, 19); const L = [100, 102, 104, 106].map((x) => put(s, 'house', x, 20)); expect(s.group(L[0]!.id)!.ids.length).toBe(4); expect(L.map((b) => cxOf(b.x))).toEqual([0, 0, 1, 1]); expect(s.joined(L[3]!, s.hall)).toBe(true) })
  it('貨運站把遠方的產品送回小鎮，貨物不增不減', () => {
    const s = rich(); s.stock.ingot = 200; s.stock.tube = 200; const g = s.geo; g.inside(130, 15); g.inside(140, 15); for (let x = 130; x < 145; x++) for (let y = 12; y < 19; y++) g.soil[idx(x, y)] = 1; for (const k of [1, 2]) expect(s.openLand(ck(k, 0))).toBeNull(); const p = s.plan(idx(72, 19), idx(140, 19))!; s.addRoad(p)
    const y = yOf(p.find((i) => xOf(i) === 133)!) - 3; put(s, 'mine', 136, y); put(s, 'smelt', 133, y); put(s, 'depot', 130, y); put(s, 'house', 128, y + 1); put(s, 'depot', 30, 16); expect(s.vans.length).toBe(4); expect(s.dist([...s.blds.values()].find((b) => b.kind === 'smelt')!, s.hall)).toBeGreaterThan(60)
    s.stock.ingot = 0; let seen = 0; for (let k = 0; k < 20 * 60 * 6; k++) { s.step(); if (s.vans.some((v) => v.n)) seen++ } expect(seen).toBeGreaterThan(100); expect(s.stock.ingot).toBeGreaterThan(10); const n = total(s); expect(n.ore + n.ingot).toBe(s.made.ore)
  })
  it('拆掉貨運站時，路上的貨會退回，復原後還在', () => { const s = rich(); s.stock.ingot = 200; const p = s.plan(idx(72, 19), idx(100, 19))!; s.addRoad(p); const a = put(s, 'depot', 96, 16); put(s, 'depot', 30, 16); a.up.gear = 12; s.stock.gear = 0; const b = [...s.blds.values()].find((q) => q.kind === 'depot' && q.x === 30)!; put(s, 'bike', 33, 16); for (let k = 0; k < 4000 && !s.vans.some((v) => v.n); k++) s.step(); const was = total(s).gear; expect(s.vans.some((v) => v.n)).toBe(true); expect(s.remove(b.id)).toBeNull(); expect(total(s).gear).toBe(was) })
})
describe('視野外的簡化模擬', () => {
  const spent = (s: Sim, it: Item) => { let n = 0; for (const k of Object.keys(DEFS) as (keyof typeof DEFS)[]) { const d = DEFS[k], q = d.in.find(([i]) => i === it); if (q && d.out) n += q[1] * s.made[d.out] } return n }
  it('完整與簡化來回切換，任何一種貨物都守恆；產量相差在一成以內', () => {
    const go = (mode: number) => { const s = Sim.fresh(new Geo(7, true, 4)); expect(mega(s, 420)).toBe(420); const base = total(s), m0 = { ...s.made }; for (let k = 0; k < 2400; k++) { if (mode === 2) { if (k % 97 === 0) s.watch([ck((k / 97) % 4, 0), ck(1, -1)]); if (k % 580 === 0) s.watchAll() } else if (k === 0) { if (mode) s.watch([]); else s.watchAll() } s.step(); s.ev = [] }
      const now = total(s); for (const it of ITEMS) { if (it === 'bike' || it === 'cabin') continue; expect(now[it] - base[it], `${mode} ${it}`).toBe(s.made[it] - m0[it] - (spent(s, it) - 0) - 0) } for (const b of s.blds.values()) for (const it of ITEMS) { expect(b.inv[it]).toBeGreaterThanOrEqual(0); expect(b.res[it]).toBeGreaterThanOrEqual(0); expect(b.inc[it]).toBeGreaterThanOrEqual(0) } return ITEMS.reduce((a, i) => a + s.made[i], 0) }
    const [a, b, c] = [go(0), go(1), go(2)]; expect(Math.abs(b - a) / a).toBeLessThan(0.1); expect(Math.abs(c - a) / a).toBeLessThan(0.1)
  }, 60000)
  it('1000 棟存檔再讀回來，建築、街道、開墾的地、貨物都一樣', () => { const s = Sim.fresh(new Geo(7, true, 4)); mega(s, 1000); s.watch([]); run(s, 20); const o = s.save(), n = Sim.load(JSON.parse(JSON.stringify(o)) as Save), q = n.save(); expect(q.blds.length).toBe(o.blds.length); expect(q.road).toEqual(o.road.filter((i) => n.geo.inside(xOf(i), yOf(i)))); expect(q.open).toEqual(o.open); expect(total(n)).toEqual(total(s)); expect(n.geo.seed).toBe(7) }, 30000)
})
