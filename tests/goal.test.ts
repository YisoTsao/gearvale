import { describe, expect, test } from 'vitest'
import { FEAT_IDS, earned, finished, journey, nextAim, progress, rating } from '../src/sim/goal'
import { MAXT } from '../src/sim/hall'
import { idx } from '../src/sim/map'
import { World, WONDER } from '../src/sim/world'
import { chain, put, road, run } from './helpers'
const won = () => { const w = World.fresh(); w.home.order = 9; w.home.tier = MAXT; w.home.step(); w.home.phase = WONDER.length; w.home.stock.ingot = w.home.stock.tube = 200; w.rules(); return w }
const copy = (w: World) => World.load(JSON.parse(JSON.stringify(w.save())))

describe('D-2 目標', () => {
  test('每一級都有下一個大目標和最終目標，走到終點剛好 11 步', () => {
    const w = World.fresh(); for (let n = 1; n < MAXT; n++) { w.home.tier = n; const a = nextAim(w); expect(a).toMatchObject({ k: 'hall', n: n + 1 }); expect(a.p).toBeGreaterThanOrEqual(0); expect(a.p).toBeLessThanOrEqual(1); expect(journey(w)).toEqual({ now: n - 1, goal: 11 }) }
    w.home.tier = MAXT; for (let p = 0; p < WONDER.length; p++) { w.home.phase = p; expect(nextAim(w)).toMatchObject({ k: 'tower', n: p + 1 }); expect(finished(w)).toBe(false) }
    w.home.phase = WONDER.length; expect(finished(w)).toBe(true); expect(nextAim(w).k).toBe('feat'); for (const id of FEAT_IDS) w.feats[id] = { at: 1, day: 1 }; expect(nextAim(w).k).toBe('all'); expect(journey(w)).toEqual({ now: 11, goal: 11 })
  })
})
describe('D-2 評級', () => {
  test('新小鎮是低分，每一項都在 0 到 100，沒滿分的都有建議', () => { const w = World.fresh(), r = rating(w); expect(r.stars).toBeLessThan(3); for (const q of [r.rich, r.green, r.flow]) { expect(q.v).toBeGreaterThanOrEqual(0); expect(q.v).toBeLessThanOrEqual(100); expect(q.tip).not.toBeNull() } expect(r.flow.tip).toBe('rt.start') })
  test('蓋膠園綠化會變高，路斷了物流會變低', () => {
    const w = World.fresh(), s = w.home; chain(s); const a = rating(w); expect(a.flow.v).toBeGreaterThan(50); const g = rating(w).green.v, b = [...s.blds.values()].find((q) => q.kind === 'rubber')!; s.remove(b.id); expect(rating(w).green.v).toBeLessThan(g); s.undo(); expect(rating(w).green.v).toBe(g)
    const f = rating(w).flow.v; s.delRoad([...s.paved]); expect(rating(w).flow.v).toBeLessThan(f)
  })
  test('五顆星做得到', () => { const w = won(), s = w.home; chain(s); s.tier = MAXT; s.board.gifts.deco = 8; s.folk.joy = 100; put(s, 'garden', 31, 11); while (s.carriers.length < 60) s.hire(1); for (const c of s.carriers) c.bike = true; const r = rating(w); expect(r.stars, JSON.stringify(r)).toBe(5) })
})
describe('D-2 成就', () => {
  test('完成第一個委託就拿到，只通知一次；存檔再讀還在', () => {
    const w = World.fresh(); w.home.order = 1; for (let k = 0; k < 80; k++) w.step(); expect(w.ev.filter((e) => e.t === 'feat')).toEqual([{ t: 'feat', id: 'first' }]); const q = copy(w); expect(q.feats.first).toEqual(w.feats.first); for (let k = 0; k < 40; k++) q.step(); expect(q.ev.filter((e) => e.t === 'feat')).toEqual([])
  })
  test('更新前就做到的，讀檔時安靜補上，不跳通知', () => { const w = won(), o = JSON.parse(JSON.stringify(w.save())); delete o.feats; const q = World.load(o); expect(q.feats.tower!.at).toBe(-1); expect(q.feats.hall!.at).toBe(-1); expect(q.ev).toEqual([]); expect(q.feats.world).toBeUndefined() })
  test('進度不會超過目標，沒做到的不會先給', () => { const w = World.fresh(); expect(earned(w)).toEqual([]); for (const id of FEAT_IDS) { const p = progress(w, id); expect(p.now).toBeLessThanOrEqual(p.goal); expect(p.p).toBeLessThan(1) } })
})
describe('D-2 自由沙盒', () => {
  test('通關前開不了', () => { const w = World.fresh(); expect(w.sandbox(true)!.k).toBe('e.sandbox'); expect(w.home.free).toBe(false) })
  test('蓋、升級、開墾、融合都不花材料，拆掉也不會多出材料', () => {
    const w = won(), s = w.home; expect(w.sandbox(true)).toBeNull(); s.stock.ingot = s.stock.tube = 0; const b = put(s, 'house', 22, 14); expect(s.addFloor(b.id)).toBeNull(); expect(s.landFee()).toEqual({ ingot: 0, tube: 0 }); s.remove(b.id); expect([s.stock.ingot, s.stock.tube]).toEqual([0, 0]); s.undo(); expect([s.stock.ingot, s.stock.tube]).toEqual([0, 0])
    expect(w.sandbox(false)).toBeNull(); expect(s.cost('house').ingot).toBeGreaterThan(0)
  })
  test('沒有支線和活動；手上的收起來，地標交過的留著', () => { const w = won(), s = w.home, b = s.board; b.side = null; expect(b.repair('mill')).toBeNull(); b.side!.got = 7; w.sandbox(true); expect(b.side).toBeNull(); expect(b.gave('mill')).toBe(7); run(s, 600); expect(b.side).toBeNull(); expect(b.event).toBeNull(); w.sandbox(false); run(s, 900); expect(b.side ?? b.event).not.toBeNull() })
  test('裝飾：只能擺在草地，可以復原，蓋東西會讓開，存檔讀得回來', () => {
    const w = won(), s = w.home, i = idx(22, 14); expect(s.putDecor(i, 'pine')!.k).toBe('e.decorFree'); w.sandbox(true); expect(s.putDecor(i, 'pine')).toBeNull(); expect(s.putDecor(idx(9, 19), 'lamp')!.k).toBe('e.road'); s.undo(); expect(s.decor.size).toBe(0); s.redo(); s.putDecor(idx(30, 14), 'bench')
    const q = copy(w); expect([...q.home.decor]).toEqual([...s.decor]); expect(q.home.free).toBe(true); put(s, 'house', 22, 14); expect(s.decor.has(i)).toBe(false); road(s, [30, 14], [30, 15]); expect(s.decor.size).toBe(0)
  })
})
