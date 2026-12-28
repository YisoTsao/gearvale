import { describe, expect, test } from 'vitest'
import { CHEER, FOLK_FROM, JOY_SPEED, TRIP, WANTS, WANT_IDS } from '../src/sim/folk'
import { ORDERS } from '../src/sim/orders'
import { Sim } from '../src/sim/sim'
import type { Kind } from '../src/sim/data'
import { chain, mountain, put, road, run } from './helpers'
/** 蓋到委託 4 完成就停 */
const town = () => { const s = Sim.fresh(), f = s.folk; const st = s.step.bind(s); class Stop extends Error {} s.step = () => { st(); if (s.order >= FOLK_FROM) throw new Stop() }; try { chain(s) } catch (e) { if (!(e instanceof Stop)) throw e } s.step = st; expect(f.open).toBe(true); return s }
const rich = (s: Sim) => { s.stock.ingot = s.stock.tube = 40 }
const garden = (s: Sim) => { const b = put(s, 'garden', 31, 11); road(s, [31, 11], [27, 19]); return b }, shop = (s: Sim) => { const b = put(s, 'shop', 30, 6); road(s, [30, 6], [27, 19]); return b }

describe('D-1 居民需求', () => {
  test('委託 4 之前沒有需求，也還不能蓋', () => { const s = Sim.fresh(); expect(s.folk.open).toBe(false); expect(s.lock('garden')!.k).toBe('e.folk'); expect(s.lock('shop')!.k).toBe('e.folk'); expect(s.folk.homes()).toHaveLength(0); expect(s.folk.pace).toBe(1) })
  test('不理也沒有懲罰：幸福度是 0，速度照舊，沒有謝禮，民宅不會占用送貨員', () => { const s = town(); run(s, 400); expect(s.folk.joy).toBe(0); expect(s.folk.pace).toBe(1); expect(s.folk.gift()).toBeNull(); expect(s.carriers.some((c) => s.blds.get(c.dst)?.kind === 'house')).toBe(false) })
  test('剛開放時的材料，菜園、雜貨鋪、民宅各都買得起，但買了一種就買不起另一種', () => {
    const s = town(), L: Kind[] = ['garden', 'shop', 'house'], can = (g: Kind[]) => (['ingot', 'tube'] as const).every((i) => g.reduce((n, k) => n + s.cost(k)[i], 0) <= s.stock[i]); for (const k of L) expect(can([k])).toBe(true); for (const a of L) for (const b of L) if (a !== b) expect(can([a, b])).toBe(false)
  })
  test('菜送到家，幸福度升到 60；再有日用品就滿分，送貨快兩成', () => {
    const s = town(); rich(s); garden(s); run(s, 300); expect(s.folk.met('food')).toBe(1); expect(s.folk.joy).toBeCloseTo(WANTS.food.joy, 0); expect(s.folk.happy).toBe(true); rich(s); shop(s); for (let k = 0; k < 40 && s.folk.joy < 99; k++) run(s, 30); expect(s.folk.joy).toBeGreaterThan(95); expect(s.folk.pace).toBeCloseTo(1 + JOY_SPEED, 1)
  })
  test('斷了供應，幸福度慢慢退回 0，速度退回原本，不會更慢', () => { const s = town(); rich(s); const g = garden(s); run(s, 300); expect(s.folk.joy).toBeGreaterThanOrEqual(CHEER - 1); s.remove(g.id); run(s, 1100); expect(s.folk.joy).toBe(0); expect(s.folk.pace).toBe(1) })
  test('滿 60 分完成單子才有謝禮，而且不會超過倉庫上限', () => { const s = town(); s.folk.joy = CHEER - 1; expect(s.folk.gift()).toBeNull(); s.folk.joy = CHEER; s.stock.ingot = 0; s.stock.tube = s.store('tube') - 2; const g = s.folk.gift()!; expect(g.ingot).toBeGreaterThan(0); expect(g.tube).toBe(2); s.folk.thank(); expect(s.stock.tube).toBe(s.store('tube')); s.stock.tube = s.store('tube') + 5; expect(s.folk.gift()!.tube).toBe(0) })
  test('緊貼民宅的菜園直接遞過去，不用送貨員', () => { const s = town(), h = s.folk.homes()[0]!; rich(s); s.geo.soil.fill(2); let at: [number, number] | null = null; for (let x = h.x - 3; x <= h.x + h.n && !at; x++) for (const y of [h.y - 3, h.y + h.n]) if (!s.canPlace('garden', x, y)) { const b = put(s, 'garden', x, y); if (s.near(b).includes(h)) { at = [x, y]; break } s.undo() } expect(at).not.toBeNull(); s.carriers = []; run(s, 120); expect(h.inv.food).toBeGreaterThan(TRIP) })
  test('山上的民宅不算，存量不會超過門口放得下的量', () => { const s = town(); s.tier = 3; rich(s); garden(s); const b = put(s, 'house', -20, 20); expect(s.folk.counts(b)).toBe(false); run(s, 400); expect(b.inv.food).toBe(0); for (const h of s.folk.homes()) for (const w of WANT_IDS) expect(h.inv[w]).toBeLessThanOrEqual(s.folk.cap(h, w)) })
  test('存檔再讀，幸福度、設定和門口的菜都在；沒有這些資料的舊存檔從 0 開始', () => { const s = town(); rich(s); garden(s); run(s, 200); s.folk.first = true; const o = JSON.parse(JSON.stringify(s.save())), q = Sim.load(o); expect(q.folk.joy).toBe(s.folk.joy); expect(q.folk.first).toBe(true); expect(q.folk.homes().reduce((n, b) => n + b.inv.food, 0)).toBe(s.folk.homes().reduce((n, b) => n + b.inv.food, 0)); delete o.folk; for (const b of o.blds) { delete b.inv.goods } const p = Sim.load(o); expect(p.folk.joy).toBe(0); run(p, 5); expect(Number.isFinite(p.folk.joy)).toBe(true); expect(p.hall.inv.goods).toBe(0) })
  for (const [n, want, first] of [['只蓋菜園', ['garden']], ['菜園和雜貨鋪', ['garden', 'shop']], ['先送到家裡', ['garden', 'shop'], true]] as [string, string[], boolean?][]) test(`${n}：九個委託都能完成，不會卡死，也不會比不理慢 10% 以上`, () => {
    const s = Sim.fresh(), q = [...want], st = s.step.bind(s); s.folk.first = !!first; s.step = () => { st(); s.ev = []; const k = q[0] as Kind | undefined; if (k && s.order >= FOLK_FROM && s.tick % 20 === 0 && !s.lock(k) && !s.short(k)) { q.shift(); if (k === 'garden') garden(s); else shop(s) } }
    expect(chain(s)).toBe(true); expect(mountain(s)).toBe(true); expect(s.order).toBe(ORDERS.length); expect(q).toHaveLength(0); expect(s.tick / 1200).toBeLessThan(31.9 * 1.1)
  })
})
