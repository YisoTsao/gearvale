import { describe, expect, test } from 'vitest'
import { MARKS, MARK_IDS, minute } from '../src/sim/marks'
import { ORDERS } from '../src/sim/orders'
import { Sim } from '../src/sim/sim'
import { chain, mountain, run } from './helpers'
const done = (s: Sim) => MARK_IDS.filter((m) => s.board.fixed(m))
/** 有人拜託就接；mode 是先送誰 */
const player = (s: Sim, mode: 'main' | 'side') => { const st = s.step.bind(s), at: string[] = []; s.step = () => { st(); const b = s.board; if (b.side && !b.side.on) b.accept(); if (b.side?.on && b.focus !== mode) b.prefer(mode); for (const e of s.ev) if (e.t === 'mark') at.push(`${e.m}@${Math.round(s.tick / 1200)}`); s.ev = [] }; return at }

describe('C-3 地標修復線', () => {
  test('地標照委託進度一個一個開放，要的東西都和開放時的主線不同', () => {
    for (const m of MARK_IDS) { expect(ORDERS[MARKS[m].from]?.item).not.toBe(MARKS[m].item); expect(MARKS[m].from).toBeGreaterThanOrEqual(3) }
    const s = Sim.fresh(); for (const m of MARK_IDS) expect(s.board.repair(m)).not.toBeNull(); s.tier = 2; s.order = 4; expect(MARK_IDS.filter((m) => s.board.due(m))).toEqual(['mill'])
  })
  test('照著玩，四個地標都修得完，九個委託也都完成；年表和實際狀態一致', () => {
    const s = Sim.fresh(); s.board.now = () => 1000; const at = player(s, 'side'); expect(chain(s)).toBe(true); expect(mountain(s)).toBe(true); for (let k = 0; k < 60 && done(s).length < 4; k++) run(s, 30); console.log(at.join(' '), Math.round(s.tick / 1200)); expect(done(s)).toEqual(MARK_IDS)
    const L = s.board.log; expect(Object.keys(L).sort()).toEqual([...ORDERS.map((_, i) => `o${i}`), ...MARK_IDS].sort()); for (let i = 1; i < ORDERS.length; i++) expect(L[`o${i}`]!.at).toBeGreaterThan(L[`o${i - 1}`]!.at); expect(minute(L.o0!)).toBeGreaterThan(0); expect(L.mill!.day).toBe(1000)
  })
  const town = () => { const s = Sim.fresh(); expect(chain(s)).toBe(true); s.board.event = null; return s }
  test('沒有期限；先放著會記住進度，之後接著修；修好拿到獎勵，不會再出現', () => {
    const s = town(), b = s.board; if (b.side) b.drop(); expect(b.repair('mill')).toBeNull(); expect(b.side!.mark).toBe('mill'); b.side!.got = 9; run(s, 1); const g = b.side!.got; b.drop(); expect(b.gave('mill')).toBe(g); expect(b.log.mill).toBeUndefined(); expect(b.repair('mill')).toBeNull(); expect(b.side!.got).toBe(g)
    b.side!.n = MARKS.mill.n; const store = b.gifts.store; b.prefer('side'); for (let k = 0; k < 40 && !b.fixed('mill'); k++) run(s, 20); expect(b.fixed('mill')).toBe(true); expect(b.gifts.store).toBe(store + 1); expect(b.due('mill')).toBe(false); expect(b.repair('mill')).not.toBeNull(); expect(b.log.mill).toBeTruthy()
  })
  test('放很久也不會逾時', () => { const s = town(), b = s.board; if (b.side) b.drop(); b.repair('mill'); b.side!.item = 'chip'; run(s, 700); expect(b.side?.mark).toBe('mill') })
  test('手上有一般支線時要先做完，不會被蓋掉', () => { const s = town(), b = s.board; b.side = { item: 'tube', n: 9, got: 3, left: 999, limit: 999, gift: 'deco', on: true }; expect(b.repair('mill')!.k).toBe('e.sideBusy'); expect(b.side!.got).toBe(3) })
  test('存檔再讀，地標進度和年表都在；沒有這些資料的舊存檔也能讀', () => {
    const s = town(), b = s.board; if (b.side) b.drop(); b.repair('mill'); b.side!.got = 5; const o = JSON.parse(JSON.stringify(s.save())), q = Sim.load(o)!; expect(q.board.gave('mill')).toBe(5); expect(q.board.log).toEqual(b.log); delete o.board.marks; delete o.board.log; o.board.side = null; const p = Sim.load(o)!; expect(p.board.log).toEqual({}); expect(p.board.due('mill')).toBe(true)
  })
})
