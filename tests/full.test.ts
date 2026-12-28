import { describe, expect, test } from 'vitest'
import { DEFS, USE_IDS, maxOf, type Kind } from '../src/sim/data'
import { finish, fullWorld } from '../src/sim/full'
import { MARK_IDS } from '../src/sim/marks'
import { ORDERS } from '../src/sim/orders'
import { CITY_IDS, WONDER } from '../src/sim/world'
import type { Sim } from '../src/sim/sim'

const kinds = (s: Sim) => new Set([...s.blds.values()].map((b) => b.kind)), short = (s: Sim) => [...s.blds.values()].filter((b) => b.floors.length < maxOf(b.kind)).length
describe('完工預覽（?full）', () => {
  const w = fullWorld(), h = w.home
  test('六座城市都在，鎮公所、委託、土地和世界工程都到頂', () => {
    expect(w.cities.map((c) => c.id).sort()).toEqual([...CITY_IDS].sort()); expect(h.order).toBe(ORDERS.length); expect(w.canUpgrade()?.k).toBe('e.hallMax'); expect(w.phase).toBe(WONDER.length); expect(w.goals().every((q) => q.now >= q.goal)).toBe(true); for (const c of w.cities) expect(c.sim.open.size).toBe(64)
  })
  test('起始城市每一種建物都有，而且全部是最高級', () => { const K = kinds(h); expect((Object.keys(DEFS) as Kind[]).filter((k) => !K.has(k))).toEqual([]); expect(short(h)).toBe(0); expect(h.lines.length).toBe(3); expect(h.blds.size).toBeGreaterThan(2500) })
  test('四個地標都修好了，居民開口過而且幸福度是滿的', () => { expect(MARK_IDS.every((m) => h.board.fixed(m))).toBe(true); expect(h.folk.told).toBe(true); expect(h.folk.joy).toBe(100) })
  test('七種分區都成形，也都有地標', () => { const Z = h.zones(true); for (const u of USE_IDS) expect(Z.some((z) => z.use === u && z.mark), u).toBe(true) })
  test('其他城市到了才蓋，只蓋一次；港站在蓋完之後還在，航線照跑', () => { const s = w.city('isle')!.sim; expect(s.blds.size).toBeLessThan(20); expect(finish(s)).toBe(true); expect(finish(s)).toBe(false); expect(s.blds.size).toBeGreaterThan(1500); expect(short(s)).toBe(0); expect(w.routes.length).toBeGreaterThan(9); for (const r of w.routes) expect(w.city(r.from)!.sim.blds.get(r.port)?.kind).toBe(r.mode); for (let i = 0; i < 60; i++) w.step(); expect(w.ships.length).toBeGreaterThan(5) })
}, 60000)
