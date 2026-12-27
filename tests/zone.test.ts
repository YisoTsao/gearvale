import { describe, expect, it } from 'vitest'
import { USES, type Kind } from '../src/sim/data'
import { idx } from '../src/sim/map'
import { Sim, type Bld, type Save } from '../src/sim/sim'
import { findZones, type SavedZone } from '../src/sim/zone'
const lot = (id: number, kind: Kind, x: number, y: number, n = 2) => ({ id, kind, x, y, n }), row = (k: Kind, n: number, x0 = 0, y = 0, id = 1) => Array.from({ length: n }, (_, i) => lot(id + i, k, x0 + i * 3, y))
const next = () => { let n = 100; return () => n++ }, find = (L: ReturnType<typeof lot>[], old: SavedZone[] = [], net = (_: unknown) => 0) => findZones(L, net, old, next())
/** 測試用的平坦小鎮：關掉地形限制，一條長街 */
const town = () => { const s = Sim.fresh(); s.order = 9; s.tier = 4; s.step(); s.stock.ingot = s.stock.tube = 900; return s }
const put = (s: Sim, k: Kind, x: number, y: number): Bld => { s.stock.ingot = s.stock.tube = 900; const e = s.place(k, x, y); if (e) throw new Error(`${k} ${x},${y} ${JSON.stringify(e)}`); return s.blds.get(s.occ[idx(x, y)]!)! }
const homes = (s: Sim, n = 8) => { s.addRoad(Array.from({ length: 14 }, (_, i) => idx(26 + i, 24))); return Array.from({ length: n }, (_, i) => put(s, 'house', 26 + (i % 4) * 3, i < 4 ? 22 : 25)) }

describe('分區辨識', () => {
  it('同類、夠近、街道相通、數量夠才成區', () => {
    expect(find(row('house', 7))).toHaveLength(0); expect(find(row('house', 8))).toHaveLength(1); expect(find(row('house', 8), [], (b) => (b as { id: number }).id % 2)).toHaveLength(0)
    expect(find([...row('house', 4), ...row('house', 4, 40, 0, 20)])).toHaveLength(0); expect(find([...row('rubber', 3), ...row('farm', 2, 0, 4, 20)].map((b) => ({ ...b, n: 3 })))[0]?.use).toBe('agr')
  })
  it('七種分區都組得出來', () => { const K: Record<string, Kind> = { res: 'house', com: 'tire', ind: 'gear', agr: 'farm', log: 'depot', tou: 'inn', tec: 'lab' }; for (const u of Object.keys(USES) as (keyof typeof USES)[]) expect(find(row(K[u]!, USES[u].need))[0]?.use, u).toBe(u) })
  it('混太多別種就不算；已經成區的，少到四分之三才解散', () => {
    const mix = [...row('house', 8), ...row('gear', 8, 0, 2, 50)]; expect(find(mix)).toHaveLength(0); const old = find(row('house', 8)); old[0]!.name = '我的街'; const six = find(row('house', 6), old); expect(six[0]?.name).toBe('我的街'); expect(six[0]?.id).toBe(old[0]!.id); expect(find(row('house', 5), old)).toHaveLength(0)
  })
  it('合併時保留較大的，裂開時最大的一塊留著原名', () => {
    const a: SavedZone = { id: 1, use: 'res', name: '大', policy: 'green', ids: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, b: SavedZone = { id: 2, use: 'res', name: '小', policy: 'none', ids: [10, 11, 12, 13, 14, 15, 16, 17] }; const one = find(row('house', 17), [a, b]); expect(one).toHaveLength(1); expect(one[0]).toMatchObject({ id: 1, name: '大', policy: 'green' })
    const two = find([...row('house', 9), ...row('house', 8, 60, 0, 10)], one); expect(two.map((z) => z.name)).toEqual(['大', '']); expect(new Set(two.map((z) => z.id)).size).toBe(2)
  })
})
describe('分區的效果', () => {
  it('蓋滿 8 棟民宅成為住宅區；公園只能蓋在旁邊、一區一座，拆掉退還', () => {
    const s = town(); expect(s.canPlace('park', 30, 27)?.k).toBe('e.mark'); homes(s); const z = s.zones(true)[0]!; expect(z.use).toBe('res'); expect(s.ev.some((e) => e.t === 'zone' && e.up)).toBe(true); expect(s.zonePace(z)).toBeCloseTo(1.05)
    s.stock.ingot = s.stock.tube = 100; expect(s.place('park', 30, 27)).toBeNull(); expect([s.stock.ingot, s.stock.tube]).toEqual([84, 92]); const q = s.zones(true)[0]!; expect(q.mark).toBeGreaterThan(0); expect(s.zonePace(q)).toBeCloseTo(1.05 * 1.1); expect(s.canPlace('park', 33, 27)?.k).toBe('e.markOne'); s.undo(); expect([s.stock.ingot, s.stock.tube]).toEqual([100, 100]); expect(s.zones(true)[0]!.mark).toBe(0)
  })
  it('名稱和政策會存檔；舊存檔沒有分區也能讀', () => { const s = town(); homes(s); const z = s.zones(true)[0]!; s.setZone(z.id, { name: ' @暖暖街 ', policy: 'bike' }); const o = JSON.parse(JSON.stringify(s.save())) as Save, n = Sim.load(o); expect(n.zones()[0]).toMatchObject({ id: z.id, name: '暖暖街', policy: 'bike' }); const old = { ...o, ver: 6 as const }; delete old.zones; delete old.zseq; expect(Sim.load(old).zones()[0]?.name).toBe('') })
  it('同區合併配送一趟載 6 個，貨物不會多也不會少', () => {
    const s = town(); s.addRoad(Array.from({ length: 20 }, (_, i) => idx(20 + i, 27))); const A = [put(s, 'gear', 26, 25), put(s, 'gear', 29, 25), put(s, 'tube', 32, 25), put(s, 'tube', 35, 25), put(s, 'gear', 26, 28), put(s, 'gear', 29, 28), put(s, 'tube', 32, 28), put(s, 'smelt', 35, 28)]; put(s, 'house', 23, 25); put(s, 'house', 23, 28); s.addRoad(Array.from({ length: 8 }, (_, i) => idx(20, 20 + i)).filter((i) => !s.walk(i))); expect(s.zones(true)[0]?.use).toBe('ind'); const sm = A[7]!; expect(s.share(sm, A[2]!)).toBe(2)
    sm.inv.ingot = 60; for (const b of A) if (b !== sm) b.first = true; let most = 0; const total = () => { let n = s.stock.ingot - 900; for (const b of s.blds.values()) if (b.kind !== 'hall') { n += b.inv.ingot; for (let f = 0; f < b.floors.length; f++) if (b.work[f]!.on) n += b.kind === 'gear' ? 2 : b.kind === 'tube' ? 1 : 0 } for (const c of s.carriers) if (c.item === 'ingot') { n += c.n; most = Math.max(most, c.n) } return n + s.made.tube + s.made.gear * 2 }
    s.stock.ingot = 900; for (const k of ['ingot', 'tube'] as const) s.hall.inc[k] = 0; const t0 = total(); for (let k = 0; k < 1600; k++) { s.step(); for (const c of s.carriers) if (c.item === 'ingot') most = Math.max(most, c.n) } expect(total()).toBe(t0); expect(most).toBe(6)
    s.setZone(s.zones()[0]!.id, { policy: 'rush' }); expect(s.share(sm, A[2]!)).toBe(0); expect(s.boost(A[0]!, 'gear')).toBeCloseTo(1.1 * 1.15)
  })
})
