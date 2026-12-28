import { describe, expect, it } from 'vitest'
import { DICT } from '../src/i18n'
import { readFileSync, readdirSync } from 'node:fs'
import { TIERS } from '../src/sim/hall'
import { flow, necks } from '../src/sim/flow'
import { idx } from '../src/sim/map'
import { ORDERS } from '../src/sim/orders'
import { Sim } from '../src/sim/sim'
import { put, road, run, upHall } from './helpers'

/** 線上版卡住的那種小鎮：只有一座第 1 級礦場，車行升到第 2 級，鋼管滿倉時接到第 6 個委託 */
function stuck(): Sim {
  const s = Sim.fresh(), until = (n: number) => { for (let t = 0; s.order < n && t < 3000; t++) run(s, 1); expect(s.order).toBe(n) }
  put(s, 'mine', 4, 10); put(s, 'smelt', 7, 10); road(s, [8, 11], [9, 19]); until(1); put(s, 'gear', 10, 10); road(s, [10, 10], [9, 19]); until(2); put(s, 'tube', 10, 14); until(3); upHall(s)
  put(s, 'rubber', 30, 8); put(s, 'tire', 28, 9); const b = put(s, 'bike', 26, 13); road(s, [27, 14], [27, 19]); road(s, [28, 9], [27, 19]); until(4); while (s.stock.tube < 6) run(s, 1); expect(s.addFloor(b.id)).toBe(null); until(5); s.stock.tube = s.store('tube'); return s
}
const small = () => { const s = Sim.fresh(); put(s, 'mine', 4, 10); put(s, 'smelt', 7, 10); road(s, [8, 11], [9, 19]); return s }

describe('滿倉與從庫存交付', () => {
  it('滿倉時接到委託 6，可以立刻從庫存交付並完成', () => { const s = stuck(), have = s.stock.tube; expect(s.spare).toBe(30); expect(s.give()).toBe(null); expect(s.order).toBe(6); expect(s.stock.tube).toBe(have - 30) }, 20000)
  it('庫存不夠就先交一部分，剩下的靠送達補', () => { const s = stuck(); s.stock.tube = 12; expect(s.give()).toBe(null); expect([s.order, s.got, s.stock.tube]).toEqual([5, 12, 0]); expect(s.give()?.k).toBe('e.giveNone') }, 20000)
  it('教學委託：沒接通產線、或庫存一次不夠，都不能用庫存跳過', () => { const s = Sim.fresh(); expect(s.spare).toBe(0); s.stock.ingot = 40; expect(s.spare).toBe(0); const q = small(); q.stock.ingot = 10; expect(q.spare).toBe(0); q.stock.ingot = 20; expect(q.spare).toBe(20) })
  it('鐵錠滿倉：熔鐵坊和上游礦場都說是倉庫滿了；花掉之後恢復', () => {
    const s = small(); s.order = 3; s.stock.ingot = s.store('ingot'); run(s, 240); const B = [...s.blds.values()].filter((b) => b.kind === 'mine' || b.kind === 'smelt'); for (const b of B) { expect(b.work[0]!.st).toBe(2); expect(s.jam(b)).toEqual({ k: 'store', i: 'ingot' }); expect(s.why(b.work[0]!, b).k).toBe('w.store') }
    s.stock.ingot = 0; run(s, 1); expect(s.jam(B[0]!)?.k).not.toBe('store'); const n = s.made.ingot; run(s, 60); expect(s.made.ingot).toBeGreaterThan(n + 5)
  })
  it('倉庫不會自己超過上限；上限隨鎮公所變大，而且一定存得到下一級的費用', () => {
    const s = small(); s.order = 3; for (let k = 0; k < 300; k++) { run(s, 1); expect(s.stock.ingot).toBeLessThanOrEqual(s.store('ingot')) } TIERS.forEach((q, i) => { const c = TIERS[i + 1]?.cost; for (const k of ['ingot', 'tube'] as const) { if (c) expect(q.store[k]).toBeGreaterThan(c[k]!); if (i) expect(q.store[k]).toBeGreaterThan(TIERS[i - 1]!.store[k]) } })
  })
})
describe('瓶頸分析', () => {
  it('卡在鐵礦：指出鐵礦場，而不是軋管坊', () => { const s = stuck(); s.stock.tube = 0; run(s, 120); expect(necks(s).map((q) => [q.why, q.i])).toEqual([['slow', 'ore']]) }, 20000)
  it('庫存夠就先建議交付', () => { const s = stuck(); expect(necks(s)[0]).toMatchObject({ why: 'give', i: 'tube' }) }, 20000)
  it('沒蓋、沒接通', () => { const s = Sim.fresh(); expect(necks(s)).toMatchObject([{ why: 'none', i: 'ingot' }]); put(s, 'mine', 4, 10); put(s, 'smelt', 9, 10); expect(necks(s)[0]!.why).toBe('cut') })
  it('人手不足：貨堆著、大家都在忙', () => { const s = small(); s.order = 3; for (const c of s.carriers.slice(1)) s.carriers.splice(s.carriers.indexOf(c), 1); s.order = 0; s.tier = 3; s.stock.tube = 99; for (const k of ['mine', 'smelt'] as const) { const b = [...s.blds.values()].find((q) => q.kind === k)!; s.addFloor(b.id); s.addFloor(b.id) } s.got = -999; run(s, 150); expect(necks(s)).toMatchObject([{ why: 'men', i: 'ingot' }]) })
  it('表上的產量、消耗和實際相符', () => { const s = small(); run(s, 180); const m = s.made.ore, f0 = s.made.ingot; run(s, 60); const R = flow(s).rows, ore = R.find((r) => r.i === 'ore')!; expect(Math.abs(ore.make - (s.made.ore - m))).toBeLessThanOrEqual(2); expect(Math.abs(ore.use - (s.made.ingot - f0))).toBeLessThanOrEqual(3) })
})
describe('街道與連通', () => {
  it('民宅貼著廣場或鎮公所就算連通，斜角和隔一格不算', () => { for (const [x, y, ok] of [[13, 16, 1], [15, 14, 1], [23, 22, 1], [16, 23, 1], [22, 24, 1], [25, 14, 0], [20, 26, 1], [11, 24, 0]] as const) { const s = Sim.fresh(), b = put(s, 'house', x, y); expect([x, y, s.access(b).length > 0]).toEqual([x, y, !!ok]); expect(s.issues().some((q) => q.b === b.id)).toBe(!ok) } })
  it('拉到噴水池也接得到廣場；接不到會說原因', () => {
    const s = Sim.fresh(); s.tier = 2; put(s, 'tire', 28, 9); expect(s.plan(idx(28, 9), idx(19, 18))!.length).toBeGreaterThan(3); expect(s.noPath(idx(28, 9), idx(-20, 18)).k).toBe('e.roadCross'); expect(s.noPath(idx(28, 9), idx(28, 2)).k).toBe('e.area')
    const w = Sim.fresh(); w.stock.ingot = 999; put(w, 'house', 6, 24); for (const [x, y] of [[4, 23], [4, 25], [8, 23], [8, 25], [6, 22], [6, 26]] as const) put(w, 'house', x, y); const a = idx(6, 24); for (const b of w.blds.values()) b.solo = true; w.touch(); (w as unknown as { regroup(i: number[]): void }).regroup([...w.blds.keys()]); expect(w.plan(a, idx(15, 18))).toBe(null); expect(w.noPath(a, idx(15, 18)).k).toBe('e.roadShut')
  })
})
describe('文字', () => {
  it('兩本字典的 key 一樣多', () => { expect(Object.keys(DICT.en).length).toBe(Object.keys(DICT.zh).length); expect(Object.keys(DICT.en).sort()).toEqual(Object.keys(DICT.zh).sort()) })
  it('字典以外沒有寫死的中文', () => {
    const L: string[] = [], walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = `${d}/${e.name}`; if (e.isDirectory()) { if (e.name !== 'i18n' && e.name !== 'font') walk(f) } else if (/\.tsx?$/.test(e.name)) { const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1'); for (const m of s.match(/[\u3400-\u9fff]+/g) ?? []) L.push(`${f} ${m}`) } } }; walk('src'); expect(L).toEqual([])
  })
  it('用到的每個委託都有字', () => { ORDERS.forEach((_, i) => { for (const l of ['zh', 'en'] as const) expect(DICT[l][`o${i}.t` as 'o0.t']).toBeTruthy() }) })
})
