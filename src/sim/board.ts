// 委託板：支線訂單和鎮上的事件。只有起始小鎮有，教學（前三個委託）結束、鎮公所 2 級之後才開始。
// 通則：主線永遠在；做不完、不理它都沒有懲罰，已經交的貨會還回去；數量依目前的產線估算，不會要做不出來的東西。純模擬，調整步調只改這裡的常數
import { msg, type Key, type Msg } from '../i18n'
import type { Who } from './cast'
import { DEFS, TPS, type Item } from './data'
import { tierOf } from './hall'
import { idx, side, xOf, yOf } from './map'
import { MARKS, MARK_IDS, MARK_REST, type MarkId, type Note } from './marks'
import { LEARN, type Sim } from './sim'

/** 獎勵：多一位送貨員、倉庫變大、廣場裝飾、全鎮送貨加速 */
export type Gift = 'men' | 'store' | 'deco' | 'brisk'
export type Happening = 'trader' | 'fest' | 'night' | 'break'
/** 先幫誰送：主線、支線、事件 */
export type Focus = 'main' | 'side' | 'event'
/** 支線訂單。on 是接下了；left 還剩幾步，沒接的時候是多久後換一張 */
export interface Side { item: Item; n: number; got: number; left: number; limit: number; gift: Gift; on: boolean; /** 修的是哪個地標；沒有期限 */ mark?: MarkId }
/** 事件。soon 大於 0 是預告；cell 是壞掉的那格街道；deals 是和商人還能換幾次 */
export interface Event { t: Happening; soon: number; left: number; item: Item; n: number; got: number; gift: Gift; cell: number; deals: number }
export interface Gifts { men: number; store: number; deco: number }
export interface SavedBoard { clock: number; side: Side | null; event: Event | null; focus: Focus; rest: number; wait: number; turn: number; seq: number; gifts: Gifts; brisk: number; /** 每個地標交了幾個 */ marks?: Partial<Record<MarkId, number>>; /** 年表：o0 是第一個委託，其他是地標 */ log?: Record<string, Note> }

const S = (sec: number) => sec * TPS
/** 一天的長度、天黑、天亮（秒）；畫面的夜色用同一個時鐘 */
export const DAY = 260, DUSK = 170, DAWN = 252
/** 每種獎勵最多拿幾次；拿滿就換別的 */
export const MOST: Gifts = { men: 6, store: 5, deco: 8 }
/** 倉庫獎勵一次大多少、加速的倍率和秒數 */
export const ROOM = 6, BRISK = 1.3, BRISK_SEC = 180
/** 支線：每種獎勵給多少時間（秒），以及要用掉這段時間產量的幾成 */
export const TERMS: Record<Gift, { sec: number; part: number }> = { men: { sec: 360, part: 0.3 }, store: { sec: 300, part: 0.24 }, deco: { sec: 240, part: 0.18 }, brisk: { sec: 240, part: 0.18 } }
/** 沒接的訂單多久換一張、完成後和跳過後多久有下一張（秒） */
export const OFFER = 150, REST = 80, SKIP = 12
/** 誰會要這種東西；沒列的不會出現在支線 */
export const ASKS: Partial<Record<Item, Who>> = { ingot: 'wen', tube: 'shi', gear: 'di', tire: 'ling', bike: 'wen', copper: 'shi', wire: 'di', food: 'ling', post: 'wen', chip: 'di', goods: 'ling' }
/** 一張支線最多要幾個 */
export const MAX_ASK = 30
const POOL = Object.keys(ASKS) as Item[], GIFTS: Gift[] = ['deco', 'store', 'men']
/** 事件輪流來。第一次和之後每次隔多久（秒） */
export const CYCLE: Happening[] = ['trader', 'night', 'break', 'fest'], FIRST = 100, GAP = 150
/** 預告和持續多久（秒）；夜市跟著天黑和天亮 */
export const SPAN: Record<Happening, { soon: number; last: number }> = { trader: { soon: 30, last: 150 }, night: { soon: 30, last: DAWN - DUSK }, break: { soon: 40, last: 120 }, fest: { soon: 40, last: 300 } }
/** 修一段路要幾根鋼管、商人來一次換幾回、一回要倉庫的幾成 */
export const FIX = 4, DEALS = 2, LOT = 0.3
/** 腳踏車節之後才有節慶訂單 */
export const FEST_AFTER = 5
const EVENT_BY: Record<Happening, Who> = { trader: 'wen', night: 'ling', break: 'shi', fest: 'wen' }
export const sideBy = (q: Side): Who => q.mark ? MARKS[q.mark].by : ASKS[q.item] ?? 'wen'
export const eventBy = (q: Event): Who => EVENT_BY[q.t]
export const gk = (g: Gift) => `v2.${g}` as Key

/** 這種東西現在每分鐘最多做得出幾個：一路往上游看，取最慢的一段。沒有算和別人共用原料的部分 */
export function yieldOf(s: Sim, it: Item): number {
  let own = 0, k: keyof typeof DEFS | null = null; for (const b of s.blds.values()) for (const f of b.floors) if (DEFS[f].out === it) { own += DEFS[f].rate * s.power * s.boost(b, it); k = f }
  return k ? DEFS[k].in.reduce((a, [i, q]) => Math.min(a, yieldOf(s, i) / q), own) : 0
}

export class Board {
  /** 第一盞路燈亮了之後才開始有日夜 */ clock = 0; side: Side | null = null; event: Event | null = null; focus: Focus = 'main'; private rest = S(20); private wait = S(FIRST); private turn = 0; private seq = 0; gifts: Gifts = { men: 0, store: 0, deco: 0 }; /** 送貨加速還剩幾步 */ brisk = 0; /** 要的東西變了就加 1 */ v = 0; marks: Partial<Record<MarkId, number>> = {}; log: Record<string, Note> = {}; /** 今天的日期，測試可以換掉 */ now = () => Date.now(); private markRest = 0
  /** 哪些街道最常有人送貨，挑壞掉的路段用；不存檔 */ private foot = new Map<number, number>()
  constructor(private s: Sim) {}
  /** 今天過了幾秒 */
  get hour() { return (this.clock / TPS) % DAY }
  /** 委託板開了沒 */
  get open() { return this.s.geo.home && !this.s.free && this.s.tier >= 2 && this.s.order >= LEARN }
  /** 事件正在收貨 */
  get buying() { const e = this.event; return !!e && e.soon <= 0 && (e.t === 'fest' || e.t === 'night') }
  /** 主線以外還有單子在收貨 */
  get busy() { return !!this.side?.on || this.buying }
  /** 正在收的單子，優先的排前面 */
  private jobs(): { k: Focus; q: { item: Item; n: number; got: number } }[] { const L: { k: Focus; q: Side | Event }[] = []; if (this.side?.on) L.push({ k: 'side', q: this.side }); if (this.buying) L.push({ k: 'event', q: this.event! }); return L.length > 1 && this.focus === 'event' ? L.reverse() : L }
  /** 支線和事件還要幾個 */
  need(it: Item): number { let n = 0; if (this.side?.on && this.side.item === it) n += this.side.n - this.side.got; if (this.buying && this.event!.item === it) n += this.event!.n - this.event!.got; return n }
  /** 優先送的那張單子；主線優先時是 null */
  get first(): { item: Item; n: number; got: number } | null { return this.focus === 'side' && this.side?.on ? this.side : this.focus === 'event' && this.buying ? this.event : null }
  /** 送貨員送來 n 個，支線和事件收下幾個 */
  take(it: Item, n: number): number { let used = 0; for (const { k, q } of this.jobs()) if (q.item === it && used < n) { const u = Math.min(n - used, q.n - q.got); q.got += u; used += u; if (q.got >= q.n) this.done(k) } return used }
  /** 現在能從庫存交付幾個 */
  spare(k: Focus): number { const q = k === 'side' ? (this.side?.on ? this.side : null) : this.buying ? this.event : null; return q && this.s.store(q.item) ? Math.max(0, Math.min(this.s.stock[q.item], q.n - q.got)) : 0 }
  give(k: Focus): Msg | null { const n = this.spare(k), q = k === 'side' ? this.side : this.event; if (!n || !q) return msg('e.giveNone'); this.s.stock[q.item] -= n; q.got += n; if (q.got >= q.n) this.done(k); return null }

  // ---------- 玩家的選擇 ----------
  accept() { const q = this.side; if (!q || q.on) return; q.on = true; q.left = q.limit; this.v++ }
  // ---------- 地標 ----------
  fixed(m: MarkId) { return (this.marks[m] ?? 0) >= MARKS[m].n }
  /** 輪到這個地標了沒 */
  due(m: MarkId) { return this.open && this.s.order >= MARKS[m].from && !this.fixed(m) }
  /** 這個地標現在交了幾個 */
  gave(m: MarkId) { return this.side?.mark === m ? this.side.got : this.marks[m] ?? 0 }
  /** 玩家從年表或地圖開始修；手上有一般支線就要先做完 */
  repair(m: MarkId): Msg | null { if (!this.due(m)) return msg('e.gone'); const q = this.side; if (q?.mark === m) { this.accept(); return null } if (q?.on && !q.mark) return msg('e.sideBusy'); if (q) this.drop(); this.side = this.job(m); this.accept(); return null }
  private job(m: MarkId): Side { const k = MARKS[m]; return { item: k.item, n: k.n, got: this.marks[m] ?? 0, left: S(OFFER), limit: S(OFFER), gift: this.pick([k.gift, 'men', 'store', 'deco']), on: false, mark: m } }
  /** 記進年表 */
  note(k: string) { this.log[k] ??= { at: this.s.tick, day: this.now() } }
  /** 換一張，或不做了；交過的還回去 */
  drop() { const q = this.side; if (!q) return; if (q.mark) { this.marks[q.mark] = q.got; this.markRest = S(MARK_REST) } else if (q.on) this.back(q.item, q.got); this.side = null; this.rest = S(SKIP); this.settle('side') }
  /** 開沙盒：手上的單子先收起來，交過的還回去，地標的進度留著 */
  hush() { this.drop(); const e = this.event; if (e) { if (e.t === 'night') this.back(e.item, e.got); if (e.t === 'break') this.s.crack(-1); this.event = null; this.wait = S(GAP) } this.focus = 'main'; this.v++ }
  prefer(k: Focus) { this.focus = k === 'side' && !this.side?.on ? 'main' : k === 'event' && !this.buying ? 'main' : k; this.v++ }
  /** 和商人換一次，玩家自己選要什麼 */
  trade(g: Gift): Msg | null {
    const e = this.event, i = e?.item; if (!e || !i || e.t !== 'trader' || e.soon > 0 || e.deals < 1) return msg('e.gone'); if (!this.can(g)) return msg('e.giftMax'); if (this.s.stock[i] < e.n) return msg('e.trade', { i: `@i.${i}`, a: this.s.stock[i], b: e.n })
    this.s.stock[i] -= e.n; this.grant(g); if (--e.deals < 1) this.close(msg('n2.traderBye')); return null
  }
  /** 修路；預告的時候就先加固也可以 */
  mend(): Msg | null { const e = this.event; if (e?.t !== 'break') return msg('e.gone'); if (this.s.stock.tube < FIX) return msg('e.short.tube', { a: this.s.stock.tube, b: FIX }); this.s.stock.tube -= FIX; this.close(msg(e.soon > 0 ? 'n2.braced' : 'n2.fixed'), true); return null }

  // ---------- 獎勵 ----------
  can(g: Gift) { return g === 'brisk' || this.gifts[g] < MOST[g] }
  private pick(L: Gift[]): Gift { return L.find((g) => this.can(g)) ?? 'brisk' }
  private grant(g: Gift) { if (g === 'brisk') this.brisk = S(BRISK_SEC); else { this.gifts[g]++; if (g === 'men') this.s.hire(1); else this.s.touch() } }
  private done(k: Focus) {
    const q = k === 'side' ? this.side : this.event; if (!q) return; this.grant(q.gift); this.s.folk.thank(); const m = k === 'side' ? msg('n2.sideDone', { w: `@w.${sideBy(this.side!)}`, g: `@${gk(q.gift)}` }) : msg(this.event!.t === 'night' ? 'n2.nightDone' : 'n2.festDone', { g: `@${gk(q.gift)}` }); if (k === 'side') { const id = this.side!.mark; this.side = null; if (id) { this.marks[id] = MARKS[id].n; this.note(id); this.rest = S(REST); this.settle(k); this.s.ev.push({ t: 'mark', m: id, g: q.gift }); return } this.rest = S(REST); this.say(m, true); this.settle(k) } else this.close(m, true)
  }
  /** 沒做完：貨還回去。鐵錠這類回倉庫，零件和腳踏車回到做它的工坊 */
  private back(it: Item, n: number) { const s = this.s; if (!n) return; const b = s.store(it) ? s.hall : [...s.blds.values()].find((q) => s.makes(q, it)) ?? s.hall; b.inv[it] += n }
  private settle(k: Focus) { if (this.focus === k) this.focus = 'main'; this.v++ }
  private say(m: Msg, good = false) { this.s.ev.push({ t: 'news', m, good }) }
  private close(m: Msg, good = false) { if (this.event?.t === 'break') this.s.crack(-1); this.event = null; this.wait = S(GAP); this.say(m, good); this.settle('event') }

  // ---------- 每步 ----------
  step() {
    const s = this.s; if (s.order > 0) this.clock++; if (s.cold || !this.open) return; if (this.brisk > 0) this.brisk--; if (s.tick % TPS === 0) for (const c of s.carriers) if ((c.st === 'src' || c.st === 'dst') && c.b >= 0 && s.road[c.b]) this.foot.set(c.b, (this.foot.get(c.b) ?? 0) + 1)
    if (this.markRest > 0) this.markRest--
    const q = this.side; if (q) { if (q.mark && q.on) q.left = q.limit; else if (--q.left <= 0) { if (q.on) { this.back(q.item, q.got); this.say(msg('n2.sideLate', { w: `@w.${sideBy(q)}` })); this.rest = S(REST) } else { this.rest = S(SKIP); if (q.mark) this.markRest = S(MARK_REST) } this.side = null; this.settle('side') } } else if (--this.rest <= 0 && !this.offer()) this.rest = S(10)
    const e = this.event; if (!e) { if (--this.wait <= 0 && s.tick % TPS === 0) this.next(); return }
    if (e.t === 'break' && !s.road[e.cell]) { this.close(msg('n2.breakGone')); return } // 玩家自己把那格拆了
    if (e.soon > 0) { if (--e.soon <= 0) { this.v++; if (e.t === 'break') s.crack(e.cell); this.say(msg(`n2.${e.t}On`)) } return }
    if (--e.left <= 0) { if (e.t === 'night') this.back(e.item, e.got); // 遊行的腳踏車已經騎走了
      this.close(msg(e.t === 'break' ? 'n2.breakAuto' : e.t === 'trader' ? 'n2.traderBye' : e.t === 'night' ? 'n2.nightEnd' : 'n2.festEnd')) }
  }
  /** 出一張支線：產線接通、而且和主線要的東西不同 */
  private offer(): boolean {
    const s = this.s, main = s.main?.item, m = this.markRest > 0 ? undefined : MARK_IDS.find((k) => this.due(k) && MARKS[k].item !== main && s.ready(MARKS[k].item)); if (m) { this.side = this.job(m); this.v++; this.say(msg('n3.new', { w: `@w.${MARKS[m].by}`, m: `@mk.${m}` })); return true }
    const g = this.pick([0, 1, 2].map((k) => GIFTS[(this.seq + k) % 3]!)), T = TERMS[g], L = POOL.filter((i) => i !== main && s.ready(i)); for (let k = 0; k < L.length; k++) {
      const i = L[(this.seq * 5 + k) % L.length]!, n = Math.min(MAX_ASK, s.store(i) || MAX_ASK, Math.floor((yieldOf(s, i) * T.part * T.sec) / 60)); if (n < 3) continue; this.side = { item: i, n, got: 0, left: S(OFFER), limit: S(T.sec), gift: g, on: false }; this.seq++; this.v++; this.say(msg('n2.sideNew', { w: `@w.${ASKS[i]}` })); return true
    } return false
  }
  /** 下一個事件；條件不合的先跳過 */
  private next() {
    for (let k = 0; k < CYCLE.length; k++) {
      const t = CYCLE[(this.turn + k) % CYCLE.length]!, h = this.hour; if (t === 'night' && !(h >= DUSK - SPAN.night.soon && h < DUSK - 10)) { if (k === 0 && h < DUSK) return; continue } // 等天快黑
      const e = this.plan(t, h); if (!e) continue; this.turn = (this.turn + k + 1) % CYCLE.length; this.event = e; this.v++; this.say(msg(`n2.${t}Soon`, { i: `@i.${e.item}` })); return
    } this.wait = S(20)
  }
  /** 倉庫裡比較滿的那一種 */
  private rich(not?: Item): Item { const s = this.s, f = (i: Item) => s.stock[i] / s.store(i); return not === 'ingot' ? 'tube' : not === 'tube' ? 'ingot' : f('tube') >= f('ingot') ? 'tube' : 'ingot' }
  private plan(t: Happening, h: number): Event | null {
    const s = this.s, w = SPAN[t], e: Event = { t, soon: S(w.soon), left: S(w.last), item: 'tube', n: 0, got: 0, gift: 'brisk', cell: -1, deals: 0 }
    if (t === 'trader') { e.item = this.rich(); e.n = Math.round(tierOf(s.tier).store[e.item as 'tube'] * LOT); e.deals = DEALS; return e }
    if (t === 'night') { e.item = this.rich(s.main?.item); e.soon = Math.round((DUSK - h) * TPS); const y = yieldOf(s, e.item); if (!s.ready(e.item)) return null; e.n = Math.max(6, Math.min(Math.round(tierOf(s.tier).store[e.item as 'tube'] * 0.45), Math.round((y * w.last * 0.5) / 60))); e.gift = this.pick(['store', 'deco']); return e }
    if (t === 'fest') { if (s.order < FEST_AFTER || s.main?.item === 'bike' || !s.ready('bike')) return null; e.item = 'bike'; e.n = Math.max(3, Math.min(40, Math.floor((yieldOf(s, 'bike') * w.last * 0.35) / 60))); e.gift = this.pick(['men', 'deco']); return e }
    // 壞掉的是最常有人送貨的路；山上、廣場和新大陸不會壞
    // 盡量不挑緊鄰廣場的那一格：那裡人多又有掛旗，看不清楚
    const ok = [...this.foot].filter(([i]) => s.road[i] && !s.geo.fix[i] && !side(xOf(i)) && !s.geo.wild(xOf(i), yOf(i))), out = ok.filter(([i]) => ![-1, 0, 1].some((a) => [-1, 0, 1].some((b) => s.geo.fix[idx(xOf(i) + a, yOf(i) + b)]))), L = (out.length ? out : ok).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 6); this.foot.clear(); if (!L.length) return null; e.cell = L[(this.seq * 3 + this.turn) % L.length]![0]; return e
  }

  // ---------- 存檔 ----------
  save(): SavedBoard { const { clock, side, event, focus, rest, wait, turn, seq, gifts, brisk, marks, log } = this; return structuredClone({ clock, side, event, focus, rest, wait, turn, seq, gifts, brisk, marks, log }) }
  load(o: SavedBoard | undefined) { if (!o) return; const { clock, side, event, focus, rest, wait, turn, seq, gifts, brisk, marks, log } = structuredClone(o); Object.assign(this, { clock, side, event, focus, rest, wait, turn, seq, gifts: { ...this.gifts, ...gifts }, brisk, marks: marks ?? {}, log: log ?? {} }); if (event?.t === 'break' && event.soon <= 0 && this.s.road[event.cell]) this.s.crack(event.cell) }
}
