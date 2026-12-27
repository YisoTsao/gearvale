import type { Key } from '../i18n'
import type { Item } from './data'
import type { Sim } from './sim'
/** 完成第幾個委託：修好山上的鋼纜（鎮公所可以升第 3 級）、通電、全部完成（可以升第 4 級） */
export const OPEN_MT = 6, POWERED = 8, OPEN_WILD = 9
/** live：看即時產量的步驟，數字會上下跳，退回時不另外提醒 */
export interface Step { ok: (s: Sim) => boolean; live?: true }
/** 文字在字典裡：o{n}.t 標題、.w 委託人、.s 說明、.get 獎勵、.chg 小鎮的改變、.{k} 第 k 步 */
export interface Order { item: Item; n: number; /** 要先把鎮公所升到第幾級 */ tier?: number; steps: Step[] }
export const okey = (i: number, p: string | number) => `o${i}.${p}` as Key
const has = (s: Sim, k: string) => [...s.blds.values()].some((b) => b.floors.includes(k as never))
export const ORDERS: Order[] = [
  { item: 'ingot', n: 20, steps: [{ ok: (s) => has(s, 'mine') }, { ok: (s) => s.fed('ingot') }, { ok: (s) => s.ready('ingot') }, { ok: (s) => s.ready('ingot') && s.got > 0 }] },
  { item: 'gear', n: 16, steps: [{ ok: (s) => s.fed('gear') }, { ok: (s) => s.ready('gear') }] },
  { item: 'tube', n: 30, steps: [{ ok: (s) => s.ready('tube') }, { ok: (s) => s.carriers.length > 8 }] },
  { item: 'bike', n: 6, tier: 2, steps: [{ ok: (s) => has(s, 'rubber') }, { ok: (s) => s.fed('tire') }, { ok: (s) => s.ready('bike') }] },
  { item: 'bike', n: 30, steps: [{ ok: (s) => [...s.blds.values()].some((b) => b.kind !== 'house' && b.floors.length > 1) }, { ok: (s) => s.rate('bike') >= 10, live: true }] },
  { item: 'tube', n: 30, steps: [{ ok: (s) => s.rate('tube') >= 20, live: true }] },
  { item: 'copper', n: 40, tier: 3, steps: [{ ok: (s) => [...s.blds.values()].some((b) => b.kind === 'station' && b.x > -5 && s.access(b).length > 0) }, { ok: (s) => s.lines.length > 0 }, { ok: (s) => s.ready('copper') }] },
  { item: 'wire', n: 36, steps: [{ ok: (s) => s.fed('wire') }, { ok: (s) => s.rate('wire') >= 10, live: true }] },
  { item: 'cabin', n: 12, steps: [{ ok: (s) => s.fed('cabin') }, { ok: (s) => [...s.blds.values()].some((b) => b.kind === 'house' && b.x < -5) || s.carriers.some((c) => c.post) }, { ok: (s) => s.rate('cabin') >= 4, live: true }] },
]
