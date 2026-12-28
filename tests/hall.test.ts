import { FOLK_KINDS } from '../src/sim/folk'
import { describe, expect, it } from 'vitest'
import { DEFS, MAXF, maxOf, type Kind } from '../src/sim/data'
import { BOUNDS, MAXT, TIERS, areaTier, boundsOf, capTier, floorFee, needOf, tierOf } from '../src/sim/hall'
import { CH, WX, WY, ck, idx } from '../src/sim/map'
import { Sim, VER, type Save } from '../src/sim/sim'
import { STAGES, TOP, World } from '../src/sim/world'
import { chain, put, run } from './helpers'

const KINDS = Object.keys(DEFS) as Kind[]
const at = (tier: number, order = [0, 3, 6, 9][Math.min(3, tier - 1)]!) => { const s = Sim.fresh(); s.order = order; s.tier = tier; s.step(); s.stock.ingot = s.stock.tube = 900; return s }
const copy = (s: Sim) => JSON.parse(JSON.stringify(s.save())) as Save

describe('等級表', () => {
  it('每種建物剛好在一級開放，上限和地塊只會變多，第 4 級起和發展階段一對一', () => {
    const all = TIERS.flatMap((q) => q.opens); expect(new Set(all).size).toBe(all.length); for (const k of KINDS) if (k !== 'hall' && !FOLK_KINDS.includes(k)) expect(all, k).toContain(k)
    for (const k of FOLK_KINDS) expect(all, `${k} 由委託 4 開放，不在等級表`).not.toContain(k)
    for (let i = 1; i < MAXT; i++) { expect(TIERS[i]!.cap).toBeGreaterThanOrEqual(TIERS[i - 1]!.cap); expect(TIERS[i]!.lots).toBeGreaterThanOrEqual(TIERS[i - 1]!.lots); expect(TIERS[i]!.look).toBeGreaterThanOrEqual(TIERS[i - 1]!.look); expect(Object.keys(TIERS[i]!.cost).length).toBeGreaterThan(1) }
    expect(MAXT - 3).toBe(TOP); expect(STAGES.length).toBe(TOP); expect(tierOf(MAXT).cap).toBe(MAXF); expect(capTier(5)).toBe(8)
  })
  it('升級材料都做得出來：要的東西在前一級就開放', () => { TIERS.forEach((q, i) => { for (const it of Object.keys(q.cost)) { const k = (Object.keys(DEFS) as Kind[]).find((d) => DEFS[d].out === it)!; expect(needOf(k), `第 ${i + 1} 級要 ${it}`).toBeLessThanOrEqual(i) } }) })
})

describe('鎖定', () => {
  it('等級不夠不能蓋，說明要第幾級；到了就能蓋', () => { const s = at(1); expect(s.canPlace('bike', 10, 24)).toEqual({ k: 'e.tier', v: { n: 2, b: '@b.bike' } }); s.tier = 2; expect(s.canPlace('bike', 10, 24)).toBeNull() })
  it('小鎮範圍一級一級變大：建物和街道都不能蓋在外面', () => {
    const s = at(1); expect(s.canPlace('house', 29, 22)).toEqual({ k: 'e.area', v: { n: 2 } }); expect(s.canPlace('house', 10, 36)).toMatchObject({ k: 'e.area', v: { n: 3 } }); s.addRoad([idx(29, 22)]); expect(s.road[idx(29, 22)]).toBeFalsy()
    s.tier = 2; expect(s.canPlace('house', 29, 22)).toBeNull(); expect(s.canPlace('house', 10, 36)?.k).toBe('e.area'); s.tier = 3; expect(s.canPlace('house', 10, 36)).toBeNull()
    expect(areaTier(27, 5)).toBe(1); expect(areaTier(28, 5)).toBe(2); expect(areaTier(3, 0)).toBe(3); expect(boundsOf(9)).toBe(BOUNDS[2])
  })
  it('建物最高幾級由鎮公所決定，越高越貴，拆掉一級退回同樣的鋼管，也能復原', () => {
    const s = at(1), m = put(s, 'mine', 4, 10); expect(s.addFloor(m.id)).toEqual({ k: 'e.cap', v: { n: 2, m: 2 } }); s.tier = 9; const was = s.stock.tube; let paid = 0
    for (let n = 2; n <= MAXF; n++) { expect(s.addFloor(m.id)).toBeNull(); paid += floorFee(n); expect(s.stock.tube).toBe(was - paid) } expect(paid).toBe(42); expect(s.addFloor(m.id)?.k).toBe('e.maxFloor'); expect(m.floors).toEqual(Array(5).fill('mine'))
    s.dropFloor(m.id); expect(s.stock.tube).toBe(was - paid + 18); s.undo(); expect([m.floors.length, s.stock.tube]).toEqual([5, was - paid]); s.remove(m.id); expect(s.stock.tube).toBe(was)
  })
  it('升級永遠不會變成別種建物', () => { for (const k of KINDS) { if (k === 'hall') continue; const s = at(9), b = s.blds.values().next().value!; b.kind = k; b.floors = [k as never]; for (const q of KINDS) if (q !== k) expect(s.addFloor(b.id, q as never), `${k}+${q}`).not.toBeNull(); expect(b.floors).toEqual([k]) } })
})

describe('只有一張圖的建物也能升級', () => {
  it('農場產量照級數變多', () => { const s = at(4), soil = (x: number, y: number) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) s.geo.soil[idx(x + i, y + j)] = 2 }; let f = null as null | [number, number]; for (let y = 1; y < 28 && !f; y++) for (let x = WX; x < WX + CH - 3; x++) { soil(x, y); if (!s.canPlace('farm', x, y)) { f = [x, y]; break } } const b = put(s, 'farm', ...f!); run(s, 20); const one = s.made.food; expect(s.addFloor(b.id)).toBeNull(); expect(s.addFloor(b.id)).toBeNull(); expect(s.addFloor(b.id)?.k).toBe('e.maxFloor'); b.inv.food = 0; const a = s.made.food; run(s, 20); expect(s.made.food - a).toBeGreaterThanOrEqual(one * 2) })
  it('貨運站多一輛車，港站一趟多載一半；拆掉一級就收回', () => { const s = at(4), w = new World(s), d = put(s, 'depot', WX + 6, 14), n = () => s.vans.filter((c) => c.van === d.id).length; const was = n(); s.addFloor(d.id); expect(n()).toBe(was + 1); s.dropFloor(d.id); expect(n()).toBe(was); expect(w.capOf({ kind: 'harbor', floors: [1, 1, 1] }, 'harbor')).toBe(80); expect(maxOf('park')).toBe(1); expect(maxOf('station')).toBe(1) })
})

describe('升級鎮公所', () => {
  it('條件和材料都到了才能升，不會自己升；升了扣材料、多兩位送貨員', () => {
    const s = Sim.fresh(), w = new World(s); expect(w.upgrade()?.k).toBe('e.hallGoal'); s.order = 3; s.hall.inv.ingot = s.hall.inv.tube = 0; w.rules(); expect(s.ask).toBe(true); expect(w.upgrade()).toMatchObject({ k: 'e.hallShort', v: { a: 0, b: TIERS[1]!.cost.ingot } })
    s.hall.inv.ingot = s.hall.inv.tube = 50; for (let i = 0; i < 100; i++) w.step(); expect(s.tier).toBe(1); const n = s.carriers.length, t = s.stock.tube; w.ev = []; expect(w.upgrade()).toBeNull(); expect(s.tier).toBe(2); expect(s.carriers.length).toBe(n + 2); expect(s.stock.tube).toBe(t - TIERS[1]!.cost.tube!); expect(w.ev).toEqual([{ t: 'tier', n: 2 }]); expect(s.ask).toBe(false)
  })
  it('一路升到第 9 級，之後沒有下一級', () => { const w = new World(at(3)); w.goals = () => []; for (let n = 4; n <= MAXT; n++) { for (const [i, q] of w.fee()) w.home.stock[i] += q; expect(w.upgrade()).toBeNull(); expect(w.home.tier).toBe(n); expect(w.stage).toBe(n - 3) } expect(w.upgrade()?.k).toBe('e.hallMax'); w.home.step(); expect(w.home.open.size).toBe(1) })
  it('新大陸能開墾幾塊看等級', () => { const s = at(4); while (s.lots > 0) { let k = -1; for (let cy = s.geo.y0; cy <= s.geo.y1 && k < 0; cy++) for (let cx = s.geo.x0; cx <= s.geo.x1; cx++) if (!s.canOpen(ck(cx, cy))) { k = ck(cx, cy); break } s.stock.ingot = s.stock.tube = 900; expect(s.openLand(k)).toBeNull() } expect(s.open.size).toBe(6); let e = null as string | null; for (let cx = s.geo.x0; cx <= s.geo.x1; cx++) for (let cy = s.geo.y0; cy <= s.geo.y1; cy++) { const q = s.canOpen(ck(cx, cy)); if (q?.k === 'e.lots') e = q.k; expect(q).not.toBeNull() } expect(e).toBe('e.lots'); s.tier = 5; expect(s.lots).toBe(4) })
  it('第 4 級的 6 塊地就碰得到水邊、鐵礦和沃土，不會卡住', () => {
    const s = at(4), g = s.geo, seen = new Map<number, number>([[ck(g.x0, 0), 1]]), Q: [number, number][] = [[g.x0, 0]]; let sea = 99, iron = 99, farm = 99
    for (const [cx, cy] of Q) { const n = seen.get(ck(cx, cy))!; s.open.add(ck(cx, cy)); for (let y = 0; y < CH && sea > n; y++) for (let x = 0; x < CH; x++) if (!s.canPlace('harbor', WX + cx * CH + x, WY + cy * CH + y)) sea = Math.min(sea, n); const v = g.vein(cx, cy)?.k; if (v === 1) iron = Math.min(iron, n); if (v === 2) farm = Math.min(farm, n); if (n < 6) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = ck(cx + a, cy + b); if (g.has(cx + a, cy + b) && !seen.has(k)) { seen.set(k, n + 1); Q.push([cx + a, cy + b]) } } }
    console.log(`最近的水邊 ${sea} 塊、鐵 ${iron} 塊、沃土 ${farm} 塊`); expect(sea).toBeLessThanOrEqual(4); expect(iron).toBeLessThanOrEqual(6); expect(farm).toBeLessThanOrEqual(6)
  })
})

describe('舊存檔', () => {
  const v8 = (o: Save, p: Partial<Save> = {}) => { const { tier: _t, kept: _k, ...r } = o; return { ...r, ver: 8, ...p } as Save }
  it('依照進度換算等級', () => { for (const [order, tier] of [[0, 1], [3, 2], [5, 2], [6, 3], [8, 3], [9, 4]] as const) { const q = Sim.load(v8(copy(at(4)), { order, blds: copy(at(1)).blds })); expect(q.tier, `委託 ${order}`).toBe(tier) } const w = new World(at(8)); w.cities.push({ id: 'ridge', sim: at(8) }); const o = JSON.parse(JSON.stringify(w.save())) as Save; expect(World.load({ ...v8(o), world: { ...o.world!, stage: 5 } } as unknown as Save).home.tier).toBe(8) })
  it('已經蓋在外圍、混了別種樓層、等級還沒到的建物都留著照常運作，也還能再蓋', () => {
    const s = at(4); const f = put(s, 'smelt', 7, 10); put(s, 'mine', 4, 10); put(s, 'house', 30, 36); f.floors = ['smelt', 'gear', 'gear']; f.work = f.floors.map(() => ({ ...f.work[0]! })); const o = v8(copy(s), { order: 2, open: [] }); o.blds.push({ ...o.blds.find((b) => b.kind === 'mine')!, id: 900, kind: 'bike', x: 24, y: 10, floors: ['bike'] } as never)
    const q = Sim.load(o); expect(q.tier).toBe(2); expect(q.save().ver).toBe(VER); const g = [...q.blds.values()].find((b) => b.kind === 'smelt')!; expect(g.floors).toEqual(['smelt', 'gear', 'gear']); expect([...q.blds.values()].some((b) => b.x === 30 && b.y === 36)).toBe(true); run(q, 60); expect(q.made.gear).toBeGreaterThan(s.made.gear); q.tier = 9; q.stock.tube = 99; expect(q.addFloor(g.id)).toBeNull(); expect(g.floors.at(-1)).toBe('smelt')
    const r = Sim.load({ ...v8(copy(at(4))), order: 7, blds: [...copy(at(1)).blds, { ...o.blds.at(-1)!, kind: 'depot', x: WX + 6, y: 14, floors: ['depot'] } as never] }); expect(r.tier).toBe(3); expect(r.kept.has('depot')).toBe(true); expect(r.lock('depot')).toBeNull(); expect(r.lock('farm')?.k).toBe('e.tier'); expect(Sim.load(copy(r)).kept.has('depot')).toBe(true)
  })
})
it('條件一到就優先送材料：照一般玩法蓋出來的小鎮，第 3 級等不到兩分鐘', () => { const s = Sim.fresh(); expect(chain(s)).toBe(true); const w = new World(s); while (s.order < 6 && s.tick < 40000) w.step(); let t = 0; while (!w.ready && t < 200 * 20) { w.step(); t++ } expect(t / 20).toBeLessThan(120); expect(w.upgrade()).toBeNull() })
