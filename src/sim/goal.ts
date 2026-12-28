// 長期目標：下一個大目標、最終目標、小鎮評級和成就。全部只讀模擬的狀態，不影響產量和委託的步調。
import type { Key } from '../i18n'
import type { Item } from './data'
import { MAXT } from './hall'
import { idx } from './map'
import { MARK_IDS } from './marks'
import { ORDERS } from './orders'
import type { Sim } from './sim'
import { WONDER } from './wonder'
import type { World } from './world'

/** 評級的方向：繁榮、綠化、物流效率 */
export type Axis = 'rich' | 'green' | 'flow'
/** 幾位送貨員算大鎮；三項平均到幾分是第 1、2…5 顆星 */
const BIG_TOWN = 60, STARS_AT = [0, 25, 45, 62, 78]
const part = (n: number, m: number) => Math.max(0, Math.min(1, n / m))

// ---------- 目標 ----------
/** 下一個大目標：升鎮公所、蓋展覽塔的下一期，全部完成後換成還沒拿到的成就；都拿到了就沒有 */
export type Aim = { k: 'hall'; n: number; p: number } | { k: 'tower'; n: number; p: number } | { k: 'feat'; id: FeatId; p: number } | { k: 'all'; p: 1 }
/** 世界展覽塔三期都完工，就是通關 */
export const finished = (w: World) => w.phase >= WONDER.length
export function nextAim(w: World): Aim {
  const h = w.home; if (h.tier < MAXT) { const L = [...w.goals().map((q) => q.now / q.goal), ...w.fee().map(([i, n]) => part(h.stock[i], n))]; return { k: 'hall', n: h.tier + 1, p: L.reduce((a, b) => a + b, 0) / Math.max(1, L.length) } }
  if (!finished(w)) return { k: 'tower', n: w.phase + 1, p: towerPart(w) }
  const L = FEAT_IDS.filter((id) => !w.feats[id]).map((id) => ({ id, p: progress(w, id).p })).sort((a, b) => b.p - a.p); return L[0] ? { k: 'feat', ...L[0] } : { k: 'all', p: 1 }
}
/** 這一期的材料備了幾成；還沒動工是 0 */
function towerPart(w: World): number { for (const c of w.cities) for (const b of c.sim.blds.values()) if (b.kind === 'wonder' && c.sim.task) { const L = Object.entries(c.sim.task) as [Item, number][]; return L.reduce((a, [i, n]) => a + part(b.inv[i], n), 0) / Math.max(1, L.length) } return 0 }
/** 走到最終目標的幾成：鎮公所 9 級，再加展覽塔 3 期 */
export const journey = (w: World) => ({ now: w.home.tier - 1 + w.phase, goal: MAXT - 1 + WONDER.length })

// ---------- 小鎮評級 ----------
export interface Rate { v: number; /** 最值得先做的事，滿分時是空的 */ tip: Key | null }
/** 三個方向各 0..100，stars 是平均換成的 1..5 顆星 */
export interface Rating { rich: Rate; green: Rate; flow: Rate; stars: number }
/** 幾個項目加總；建議挑離滿分最遠的那一項 */
function score(L: [now: number, max: number, tip: Key][]): Rate { const [now, max, tip] = [...L].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]!; return { v: Math.round(L.reduce((a, q) => a + q[0], 0)), tip: max - now < 0.5 ? null : tip } }
/** 建築和街道周圍兩格內，還有幾成是草地和樹；沒有建築算全部 */
function leafy(s: Sim): number {
  const near = new Set<number>(); for (const b of s.blds.values()) for (let y = b.y - 2; y < b.y + b.n + 2; y++) for (let x = b.x - 2; x < b.x + b.n + 2; x++) if (s.geo.inside(x, y) && !s.geo.fix[idx(x, y)]) near.add(idx(x, y))
  let n = 0; for (const i of near) if (!s.occ[i] && !s.road[i]) n++; return near.size ? n / near.size : 1
}
export function rating(w: World): Rating {
  const s = w.home; let plant = 0; for (const b of s.blds.values()) plant += b.kind === 'park' ? 2 : b.kind === 'garden' || b.kind === 'rubber' || b.kind === 'farm' ? 1 : 0
  const rich = score([[45 * part(s.carriers.length, BIG_TOWN), 45, 'rt.men'], [30 * part(s.tier - 1, MAXT - 1), 30, 'rt.tier'], [25 * part(s.folk.joy, 100), 25, s.folk.open ? 'rt.joy' : 'rt.joyLate']])
  const green = score([[50 * part(leafy(s), 0.6), 50, 'rt.space'], [25 * part(plant, 5), 25, 'rt.plant'], [25 * part(s.board.gifts.deco + s.decor.size / 3, 8), 25, 'rt.deco']])
  const shops = s.shops(), off = s.issues().length; let run = 0, lack = 0; for (const i of new Set(shops.flatMap((b) => s.outs(b)))) { const q = s.spent(i); run += q.run; lack += q.lack.reduce((a, p) => a + p[1], 0) }
  // 還沒有工坊就沒有物流可言；倉庫滿了而停工不扣分
  const flow = shops.length ? score([[40 * (1 - part(off, s.blds.size - 1)), 40, 'rt.cut'], [35 * (run + lack > 0 ? run / (run + lack) : 0), 35, 'rt.lack'], [25 * part(s.carriers.filter((c) => c.bike).length, s.carriers.length), 25, 'rt.bike']]) : { v: 0, tip: 'rt.start' as Key }
  const mean = (rich.v + green.v + flow.v) / 3; return { rich, green, flow, stars: STARS_AT.filter((n) => mean >= n).length }
}
export const AXES: readonly Axis[] = ['rich', 'green', 'flow']

// ---------- 成就 ----------
/** 每一項：現在做到多少、要多少。只列遊戲裡真的做得到的事 */
const FEATS = {
  first: [(w) => w.home.order, 1], works: [(w) => w.home.order, ORDERS.length], men: [(w) => w.home.carriers.length, 20], town: [(w) => w.home.carriers.length, BIG_TOWN],
  bikes: [(w) => w.home.carriers.filter((c) => c.bike).length, 12], ride: [(w) => w.home.made.bike, 200], block: [(w) => Math.max(0, ...[...w.home.groups.all.values()].map((g) => g.ids.length)), 4], fuse: [(w) => w.cities.reduce((n, c) => n + c.sim.plants.length, 0), 1],
  high: [(w) => Math.max(1, ...[...w.home.blds.values()].map((b) => b.floors.length)), 4], side: [(w) => { const g = w.home.board.gifts; return g.men + g.store + g.deco }, 5], marks: [(w) => MARK_IDS.filter((m) => w.home.board.fixed(m)).length, MARK_IDS.length], joy: [(w) => Math.floor(w.home.folk.joy + 0.5), 100],
  zones: [(w) => w.cities.reduce((n, c) => n + c.sim.zones().length, 0), 3], deal: [(w) => w.dealsDone, 5], cities: [(w) => w.cities.length, 3], world: [(w) => w.cities.length, 6],
  hall: [(w) => w.home.tier, MAXT], tower: [(w) => w.phase, WONDER.length], stars: [(w) => rating(w).stars, 5],
} satisfies Record<string, [now: (w: World) => number, goal: number]>
export type FeatId = keyof typeof FEATS
export const FEAT_IDS = Object.keys(FEATS) as FeatId[]
/** 完成的時間；at 是第幾步，-1 是這個功能上線前就做到的 */
export interface Feat { at: number; day: number }
export function progress(w: World, id: FeatId) { const [f, goal] = FEATS[id], now = Math.min(goal, f(w)); return { now, goal, p: now / goal } }
/** 這一刻新做到的 */
export const earned = (w: World): FeatId[] => FEAT_IDS.filter((id) => !w.feats[id] && progress(w, id).p >= 1)
