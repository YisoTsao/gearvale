// 居民需求：腳踏車上路（委託 4）之後，小鎮這一岸的民宅開始想要菜和日用品。
// 通則：不理它沒有任何懲罰，送貨速度就是原本的樣子；滿足了才有加成。純模擬，調整步調只改這裡的常數
import type { Msg } from '../i18n'
import { msg } from '../i18n'
import { TPS, type Item, type Kind } from './data'
import { yieldOf } from './board'
import { tierOf } from './hall'
import { side } from './map'
import type { Bld, Sim } from './sim'

export type Want = 'food' | 'goods'
/** 每一層樓每分鐘用掉幾個、門口最多放幾個、占幸福度的幾分 */
export const WANTS: Record<Want, { rate: number; cap: number; joy: number }> = { food: { rate: 1, cap: 8, joy: 60 }, goods: { rate: 0.5, cap: 8, joy: 40 } }
export const WANT_IDS = Object.keys(WANTS) as Want[]
/** 完成第幾個委託後開始，這兩種工坊也在這時候開放 */
export const FOLK_FROM = 4
export const FOLK_KINDS: readonly Kind[] = ['garden', 'shop']
/** 幸福度滿分時送貨快幾成；到 CHEER 分以上，每完成一張單子鎮民送來謝禮，鐵錠和鋼管各是倉庫上限的幾成 */
export const JOY_SPEED = 0.2, CHEER = 60, THANKS = 0.15
/** 幸福度每秒最多變幾分：上升、下降 */
const UP = 0.6, DOWN = 0.3
/** 門口少了幾個以上，送貨員才跑一趟 */
export const TRIP = 4
export const isWant = (it: Item): it is Want => it === 'food' || it === 'goods'
export interface SavedFolk { joy: number; first: boolean; told: boolean }

export class Folk {
  /** 幸福度 0..100 */ joy = 0; /** 先送到家裡，還是先趕委託 */ first = false; /** 說過開場白了 */ told = false
  constructor(private s: Sim) {}
  get open() { return this.s.geo.home && this.s.tier >= 2 && this.s.order >= FOLK_FROM }
  /** 這兩種工坊只有起始小鎮能蓋，要等居民開口 */
  lock(k: Kind): Msg | null { return FOLK_KINDS.includes(k) && !this.open ? msg(this.s.geo.home ? 'e.folk' : 'e.folkHome', { b: `@b.${k}`, n: FOLK_FROM }) : null }
  /** 有需求的民宅；山上的自給自足 */
  counts(b: Bld) { return b.kind === 'house' && this.open && !side(b.x) }
  cap(b: Bld, w: Want) { return WANTS[w].cap * b.floors.length }
  homes(): Bld[] { return this.open ? [...this.s.blds.values()].filter((b) => this.counts(b)) : [] }
  /** 全鎮每分鐘要用掉幾個 */
  demand(w: Want) { return this.homes().reduce((n, b) => n + b.floors.length * WANTS[w].rate, 0) }
  /** 菜園、農場和雜貨鋪全力做，每分鐘各做幾個 */
  supply(): Record<Want, number> { return { food: yieldOf(this.s, 'food'), goods: yieldOf(this.s, 'goods') } }
  /** 有幾成的樓層不缺這種東西 */
  met(w: Want) { let a = 0, n = 0; for (const b of this.homes()) { n += b.floors.length; if (b.inv[w] > 0) a += b.floors.length } return n ? a / n : 0 }
  /** 照現在的供應，幸福度會走到幾分 */
  get goal() { return WANT_IDS.reduce((n, w) => n + this.met(w) * WANTS[w].joy, 0) }
  /** 送貨員的速度倍率 */
  get pace() { return 1 + (this.open ? (JOY_SPEED * this.joy) / 100 : 0) }
  /** 完成一張單子時鎮民送的謝禮，不會超過倉庫上限 */
  gift(): { ingot: number; tube: number } | null { if (!this.happy) return null; const s = this.s, n = (i: 'ingot' | 'tube') => Math.max(0, Math.min(Math.round(tierOf(s.tier).store[i] * THANKS), s.store(i) - s.stock[i])); return { ingot: n('ingot'), tube: n('tube') } }
  thank() { const g = this.gift(), s = this.s; if (!g || !(g.ingot + g.tube)) return; s.stock.ingot += g.ingot; s.stock.tube += g.tube; s.ev.push({ t: 'news', m: msg('n4.thanks', { a: g.ingot, b: g.tube }), good: true }) }
  get happy() { return this.open && this.joy >= CHEER }
  step() {
    const s = this.s; if (s.cold || !this.open) return; if (!this.told) { this.told = true; s.ev.push({ t: 'folk' }) }
    for (const b of s.blds.values()) if (b.kind === 'house' && this.counts(b)) for (const w of WANT_IDS) { const every = Math.max(1, Math.round((60 * TPS) / (WANTS[w].rate * b.floors.length))); if ((s.tick + b.id * 97) % every === 0 && b.inv[w] > 0) { b.inv[w]--; s.used(w, 1) } }
    if (s.tick % TPS === 0) { const d = this.goal - this.joy; this.joy = Math.max(0, Math.min(100, this.joy + Math.max(-DOWN, Math.min(UP, d)))) }
  }
  save(): SavedFolk { return { joy: this.joy, first: this.first, told: this.told } }
  load(o: SavedFolk | undefined) { if (o) { this.joy = Math.max(0, Math.min(100, Number(o.joy) || 0)); this.first = !!o.first; this.told = !!o.told } }
}
