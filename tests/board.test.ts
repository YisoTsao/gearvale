import { describe, expect, test } from 'vitest'
import { FIX, FIRST, GAP, SPAN, TERMS, yieldOf, type Focus } from '../src/sim/board'
import { TPS } from '../src/sim/data'
import { xOf, yOf } from '../src/sim/map'
import { Sim } from '../src/sim/sim'
import { Geo } from '../src/sim/geo'
import { chain, mountain, run } from './helpers'

/** 每一步都讓 f 看一次，回傳發生過的消息 */
function watch(s: Sim, f: (s: Sim, news: string[]) => void) { const st = s.step.bind(s), L: string[] = []; s.step = () => { st(); const n = s.ev.filter((e) => e.t === 'news').map((e) => (e as { m: { k: string } }).m.k); s.ev = []; L.push(...n); f(s, n) }; return L }
/** 腳踏車產線蓋好的小鎮（鎮公所 2 級） */
const town = () => { const s = Sim.fresh(); expect(chain(s)).toBe(true); return s }
const until = (s: Sim, ok: () => boolean, sec: number) => { for (let i = 0; i < sec * TPS && !ok(); i++) s.step(); return ok() }
/** 直接把某種事件排進來 */
const event = (s: Sim, t: 'trader' | 'break', soon = 5) => { const b = s.board; b.event = { t, soon: soon * TPS, left: SPAN[t].last * TPS, item: 'tube', n: 5, got: 0, gift: 'brisk', cell: -1, deals: 2 }; return b.event }

describe('B-2 可以選的支線訂單', () => {
  test('教學期間和鎮公所 1 級時沒有；升到 2 級後 60 秒內出現', () => {
    const s = Sim.fresh(); let early = 0, at = -1, up = -1; watch(s, () => { const b = s.board; if (s.order < 3 || s.tier < 2) { if (b.side || b.event) early++ } else { if (up < 0) up = s.tick; if (b.side && at < 0) at = s.tick } }); chain(s)
    expect(early).toBe(0); expect(at).toBeGreaterThan(0); expect((at - up) / TPS).toBeLessThan(60)
  })
  test('每張訂單都和主線不同、產線已經接通、數量不超過時間內做得出來的一半；獎勵三種輪流', () => {
    const s = Sim.fresh(), bad: string[] = [], gifts = new Set<string>(); let n = 0; watch(s, () => { const q = s.board.side; if (!q || q.on) return; n++; gifts.add(q.gift); const most = (yieldOf(s, q.item) * TERMS[q.gift].sec) / 60; if (q.item === s.main?.item && q.left > 149 * TPS) bad.push(`同主線 ${q.item}`); if (q.left > 149 * TPS && q.n > most / 2) bad.push(`${q.item} ${q.n} > ${most}`); if (q.left > 149 * TPS && !s.ready(q.item)) bad.push(`沒接通 ${q.item}`); s.board.accept() })
    chain(s); mountain(s); expect(bad).toEqual([]); expect(n).toBeGreaterThan(3); expect(gifts.size).toBe(3)
  })
  test.each([['不理支線', 'none'], ['接了但主線優先', 'main'], ['永遠支線優先', 'side']] as [string, 'none' | Focus][])('%s：九個委託都能完成', (_, p) => {
    const s = Sim.fresh(), L = watch(s, () => { const b = s.board; if (p === 'none') return; if (b.side && !b.side.on) b.accept(); if (b.side?.on && b.focus !== p) b.prefer(p) })
    expect(chain(s)).toBe(true); expect(mountain(s)).toBe(true); if (p !== 'none') expect(L.filter((k) => k === 'n2.sideDone').length).toBeGreaterThan(p === 'side' ? 5 : 0)
  })
  test('做完拿到獎勵；放棄或逾時沒有懲罰，交過的貨還回來', () => {
    const s = town(), b = s.board; expect(until(s, () => !!b.side, 200)).toBe(true); s.stock.ingot = 20; s.stock.tube = 15
    b.side = { item: 'tube', n: 10, got: 0, left: 999, limit: 999, gift: 'store', on: false }; b.accept(); const cap = s.store('tube'); expect(b.give('side')).toBeNull(); expect(s.stock.tube).toBe(5); expect(b.gifts.store).toBe(1); expect(s.store('tube')).toBe(cap + 6); expect(b.side).toBeNull()
    const men = s.carriers.length; b.side = { item: 'ingot', n: 5, got: 0, left: 999, limit: 999, gift: 'men', on: true }; b.give('side'); expect(s.carriers.length).toBe(men + 1)
    b.side = { item: 'tube', n: 40, got: 0, left: 999, limit: 999, gift: 'deco', on: true }; b.give('side'); expect(s.stock.tube).toBe(0); b.drop(); expect(s.stock.tube).toBe(5); expect(b.side).toBeNull()
    const L = watch(s, () => {}); b.side = { item: 'tube', n: 40, got: 7, left: 2, limit: 999, gift: 'deco', on: true }; const had = s.stock.tube, o = s.order; run(s, 1); expect(L).toContain('n2.sideLate'); expect(s.stock.tube).toBeGreaterThanOrEqual(had + 7); expect(s.order).toBe(o); expect(b.gifts.deco).toBe(0)
  })
})

describe('B-3 事件', () => {
  test('30 分鐘內一定遇到事件，全部都有預告；四種都會發生', () => {
    const s = Sim.fresh(); let first = 0; const L = watch(s, (_, n) => { if (!first && n.some((k) => k.endsWith('On'))) first = s.tick / TPS / 60 }); chain(s); mountain(s); run(s, 600); expect(first).toBeGreaterThan(0); expect(first).toBeLessThan(30)
    for (const t of ['trader', 'night', 'break', 'fest']) { expect(L).toContain(`n2.${t}Soon`); expect(L.indexOf(`n2.${t}Soon`)).toBeLessThan(L.indexOf(`n2.${t}On`)) } expect(FIRST + GAP).toBeLessThan(600)
  })
  test('行商：用庫存換獎勵，換完就走；不夠或還沒到不能換', () => {
    const s = town(), b = s.board, e = event(s, 'trader'); s.stock.tube = 12; expect(b.trade('deco')).not.toBeNull(); e.soon = 0; expect(b.trade('deco')).toBeNull(); expect(b.gifts.deco).toBe(1); expect(b.trade('brisk')).toBeNull(); expect(b.brisk).toBeGreaterThan(0); expect(s.stock.tube).toBe(2); expect(b.event).toBeNull()
  })
  const broke = () => { const s = town(); s.stock.tube = 0; let c = -1; for (let i = 0; i < 900 * TPS && c < 0; i++) { s.step(); for (const m of s.carriers) if (c < 0 && m.b >= 0 && s.road[m.b] && !s.geo.fix[m.b] && yOf(m.b) < 19 && xOf(m.b) > 0) c = m.b } expect(c).toBeGreaterThan(0); const e = event(s, 'break', 1); e.cell = c; return { s, e } }
  test('路塌了：那格不能走，修好或先加固都行；沒有鋼管也會自己補好', () => {
    const { s, e } = broke(); run(s, 2); expect(s.broken).toBe(e.cell); const f = s.stock.tube; if (f < FIX) expect(s.board.mend()).not.toBeNull(); s.stock.tube = FIX; expect(s.board.mend()).toBeNull(); expect(s.broken).toBe(-1); expect(s.road[e.cell]).toBeTruthy()
    const a = broke(); expect(until(a.s, () => !a.s.board.event, SPAN.break.last + 10)).toBe(true); expect(a.s.broken).toBe(-1)
    const p = broke(); p.s.stock.tube = FIX; expect(p.s.board.mend()).toBeNull(); run(p.s, 3); expect(p.s.broken).toBe(-1)
  })
  test('路塌的時候存檔再讀，狀態一樣；之後照樣會補好', () => {
    const { s } = broke(); run(s, 2); const o = JSON.parse(JSON.stringify(s.save())), q = Sim.load(o)!; expect(q.broken).toBe(s.broken); expect(q.board.save()).toEqual(s.board.save()); expect(until(q, () => q.broken < 0, SPAN.break.last + 10)).toBe(true)
  })
  test('舊存檔沒有委託板的資料也讀得進來，之後照常出現支線', () => {
    const s = town(), o = JSON.parse(JSON.stringify(s.save())); delete o.board; const q = Sim.load(o)!; expect(q.board.gifts).toEqual({ men: 0, store: 0, deco: 0 }); expect(until(q, () => !!q.board.side, 120)).toBe(true)
  })
  test('新開拓的城市沒有支線和事件', () => { const s = Sim.fresh(new Geo(11, false, 8, 'autumn')); s.tier = 5; s.order = 9; run(s, 400); expect(s.board.open).toBe(false); expect(s.board.side ?? s.board.event).toBeNull() })
})

test('主線優先時，支線要的原料不會把主線餓死：倉庫的保留量先補滿', () => {
  const s = town(), b = s.board; s.order = 5; s.got = 0; s.stock.ingot = 0; s.stock.tube = 0; b.side = { item: 'ingot', n: 30, got: 0, left: 9999, limit: 9999, gift: 'store', on: true }; run(s, 60); expect(s.stock.ingot >= 10 || b.side!.got === 0).toBe(true); run(s, 180); expect(s.order > 5 || s.got > 5).toBe(true)
})
